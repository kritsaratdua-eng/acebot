// AcebottBMP280.ts
// BMP280 数字压力传感器类

enum BMP280_I2C_ADDRESS {
    ADDR_0x76 = 0x76,
    ADDR_0x77 = 0x77
}

class AcebottBMP280 {
    private i2cAddr: number = BMP280_I2C_ADDRESS.ADDR_0x76
    private dig_T1: number = 0
    private dig_T2: number = 0
    private dig_T3: number = 0
    private dig_P1: number = 0
    private dig_P2: number = 0
    private dig_P3: number = 0
    private dig_P4: number = 0
    private dig_P5: number = 0
    private dig_P6: number = 0
    private dig_P7: number = 0
    private dig_P8: number = 0
    private dig_P9: number = 0
    private temperature: number = 0
    private pressure: number = 0
    private initialized: boolean = false

    constructor(addr?: BMP280_I2C_ADDRESS) {
        if (addr !== undefined) {
            this.i2cAddr = addr
        }
        this.init()  // 自动初始化并开始工作
        serial.writeString("BMP280 init")
    }

    private setreg(reg: number, dat: number): void {
        let buf = pins.createBuffer(2)
        buf[0] = reg
        buf[1] = dat
        pins.i2cWriteBuffer(this.i2cAddr, buf)
    }

    private getreg(reg: number): number {
        pins.i2cWriteNumber(this.i2cAddr, reg, NumberFormat.UInt8BE)
        return pins.i2cReadNumber(this.i2cAddr, NumberFormat.UInt8BE)
    }

    private init(): void {
        // 读取校准数据 (从寄存器 0x88 开始读取 24 字节)
        pins.i2cWriteNumber(this.i2cAddr, 0x88, NumberFormat.UInt8BE)
        let buf = pins.i2cReadBuffer(this.i2cAddr, 24)

        if (buf && buf.length >= 24) {
            this.dig_T1 = buf.getNumber(NumberFormat.UInt16LE, 0)
            this.dig_T2 = buf.getNumber(NumberFormat.Int16LE, 2)
            this.dig_T3 = buf.getNumber(NumberFormat.Int16LE, 4)
            this.dig_P1 = buf.getNumber(NumberFormat.UInt16LE, 6)
            this.dig_P2 = buf.getNumber(NumberFormat.Int16LE, 8)
            this.dig_P3 = buf.getNumber(NumberFormat.Int16LE, 10)
            this.dig_P4 = buf.getNumber(NumberFormat.Int16LE, 12)
            this.dig_P5 = buf.getNumber(NumberFormat.Int16LE, 14)
            this.dig_P6 = buf.getNumber(NumberFormat.Int16LE, 16)
            this.dig_P7 = buf.getNumber(NumberFormat.Int16LE, 18)
            this.dig_P8 = buf.getNumber(NumberFormat.Int16LE, 20)
            this.dig_P9 = buf.getNumber(NumberFormat.Int16LE, 22)
        }

        // 自动配置传感器为正常模式
        this.setreg(0xF4, 0x2F)  // 正常模式，温度 oversampling x1，压力 oversampling x1
        this.setreg(0xF5, 0x0C)  // 设置滤波器和待机时间

        basic.pause(50) // 延迟50ms确保第一次测量完成
        this.initialized = true
    }

    private update(): void {
        if (!this.initialized) {
            return
        }

        // Read raw pressure and temperature values (6 bytes from 0xF7 to 0xFC) in a single transaction
        pins.i2cWriteNumber(this.i2cAddr, 0xF7, NumberFormat.UInt8BE)
        let data = pins.i2cReadBuffer(this.i2cAddr, 6)

        if (!data || data.length < 6) {
            return
        }

        let adc_P = (data[0] << 12) + (data[1] << 4) + (data[2] >> 4)
        let adc_T = (data[3] << 12) + (data[4] << 4) + (data[5] >> 4)

        // Double precision temperature compensation formula from Bosch BMP280 datasheet
        let var1_T = (adc_T / 16384.0 - this.dig_T1 / 1024.0) * this.dig_T2
        let var2_T = ((adc_T / 131072.0 - this.dig_T1 / 8192.0) * (adc_T / 131072.0 - this.dig_T1 / 8192.0)) * this.dig_T3
        let t_fine = (var1_T + var2_T) | 0
        this.temperature = t_fine / 5120.0

        // Double precision pressure compensation formula from Bosch BMP280 datasheet
        let var1_P = (t_fine / 2.0) - 64000.0
        let var2_P = var1_P * var1_P * this.dig_P6 / 32768.0
        var2_P = var2_P + var1_P * this.dig_P5 * 2.0
        var2_P = (var2_P / 4.0) + (this.dig_P4 * 65536.0)
        var1_P = (this.dig_P3 * var1_P * var1_P / 524288.0 + this.dig_P2 * var1_P) / 524288.0
        var1_P = (1.0 + var1_P / 32768.0) * this.dig_P1

        if (var1_P != 0.0) {
            let p = 1048576.0 - adc_P
            p = (p - (var2_P / 4096.0)) * 6250.0 / var1_P
            let var1_P_adj = this.dig_P9 * p * p / 2147483648.0
            let var2_P_adj = p * this.dig_P8 / 32768.0
            this.pressure = p + (var1_P_adj + var2_P_adj + this.dig_P7) / 16.0
        } else {
            this.pressure = 0
        }
    }

    // 公共方法 - 直接获取温度（整数，单位°C）
    getTemperature(): number {
        this.update()
        return Math.round(this.temperature)
    }

    // 公共方法 - 直接获取压力（单位 Pa）
    getPressure(): number {
        this.update()
        return Math.round(this.pressure)
    }

    // 获取带两位小数的温度
    getTemperatureFloat(): number {
        this.update()
        return Math.round(this.temperature * 100) / 100
    }

    // 获取压力值（单位：hPa，即百帕，保留两位小数）
    getPressureHpa(): number {
        this.update()
        return Math.round(this.pressure) / 100
    }

    // 设置 I2C 地址（会自动重新初始化）
    setAddress(addr: BMP280_I2C_ADDRESS): void {
        this.i2cAddr = addr
        this.init()  // 重新初始化
    }

}