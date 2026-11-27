// L33 — Card đo lường/điều khiển STM32F103C8T6 ẢO (Bài 2, đề EE3017 mã 2222) gắn vào bồn R-101.
// Mô phỏng đúng firmware trong bài giảng (lecturesReactor.js, Câu 2.2): ADC 12 bit qua shunt 150 Ω,
// DAC MCP4728 12 bit (Vref 2,048 V) + bộ V/I 100 Ω, PWM 0..1000 ‰, USART 57600-N-8-1, khung 16 byte
// "@" + CMD(3) + kênh(2) + giá trị(8) + "\r\n", watchdog liên lạc 2 s.
// SerialWire: đường RS232 hai chiều, trễ theo số byte (10 bit/byte ở 57600 bps).
// CardLink: phía máy tính — tương đương lớp C# CardLink (Câu 2.3), dạng Promise.

export const BAUD = 57600;
export const BYTE_MS = 10_000 / BAUD;          // ≈ 0,1736 ms / byte
export const AI_TAGS = ['LIT100', 'PT101', 'TT102', 'FT101A', 'FT101B'];
export const AO_TAGS = ['FCV101A', 'FCV101B', 'V1', 'V2'];
export const DAC_4MA = 800, DAC_20MA = 4000, ADC_4MA = 745, ADC_20MA = 3723;

const pad = (n, w) => String(Math.max(0, Math.floor(n))).padStart(w, '0').slice(-w);
export const frame = (cmd, ch, val) => `@${cmd}${pad(ch, 2)}${pad(val, 8)}\r\n`;
/** Hiển thị khung: \r\n → ␍␊ */
export const showFrame = (s) => s.replace(/\r/g, '␍').replace(/\n/g, '␊');

/** Đường truyền RS232: write(bytes) → sau trễ truyền, gọi onByte của đầu bên kia từng byte. speed: hệ số thời gian mô phỏng. */
export class SerialWire {
  constructor() { this.ends = { pc: null, card: null }; this.speed = 1; this.busyUntil = { pc: 0, card: 0 }; this.timers = new Set(); }
  connect(side, onByte) { this.ends[side] = onByte; }
  /** from: 'pc' | 'card' */
  write(from, str) {
    const to = from === 'pc' ? 'card' : 'pc';
    const now = performance.now();
    const start = Math.max(now, this.busyUntil[from]);
    const dur = (str.length * BYTE_MS) / this.speed;
    this.busyUntil[from] = start + dur;
    const id = setTimeout(() => { this.timers.delete(id); const cb = this.ends[to]; if (cb) for (const ch of str) cb(ch); }, Math.max(0, start + dur - now));
    this.timers.add(id);
    return dur;
  }
  dispose() { for (const id of this.timers) clearTimeout(id); this.timers.clear(); this.ends = { pc: null, card: null }; }
}

/** Card ảo: đọc m.inputs (mã PLC 0..27648 ↔ 4..20 mA) qua mạch shunt + ADC; ghi m.outputs qua DAC + V/I. */
export class VirtualCard {
  constructor(m, wire, { onEvent } = {}) {
    this.m = m; this.wire = wire; this.onEvent = onEvent || (() => {});
    this.ao = [DAC_4MA, DAC_4MA, DAC_4MA, DAC_4MA];
    this.pwm = 0;
    this.rxBuf = ''; this.frames = []; this.lastFrame = 0; this.safe = true; this.powered = true;
    this.seed = 12345;
    wire.connect('card', (ch) => this.isr(ch));
    this.timer = setInterval(() => this.loop(), 5);
    this.apply();
  }
  rnd() { this.seed = (this.seed * 1103515245 + 12345) & 0x7fffffff; return this.seed / 0x7fffffff; }
  /** mA đo được của kênh AI (1..5). */
  mA(ch) {
    const raw = +this.m.inputs[AI_TAGS[ch - 1]] || 0;
    if (raw >= 32767) return 0;                                  // đứt dây: không có dòng
    return 4 + (16 * raw) / 27648;
  }
  /** Mã ADC 12 bit: V = I·150 Ω, Vref 3,3 V, nhiễu ±1 LSB. */
  adc(ch) {
    const v = (this.mA(ch) / 1000) * 150;
    return Math.max(0, Math.min(4095, Math.round((v / 3.3) * 4095 + (this.rnd() - 0.5) * 2)));
  }
  /** Dòng ra (mA) của kênh AO theo mã DAC: I = (mã·2,048/4096)/100 Ω. */
  aoMA(i) { return (this.ao[i] * 2.048 / 4096 / 100) * 1000; }
  apply() {
    for (let i = 0; i < 4; i++) {
      const raw = Math.round(((this.aoMA(i) - 4) / 16) * 27648);
      this.m.outputs[AO_TAGS[i]] = Math.max(0, Math.min(32511, raw));
    }
    this.m.outputs.TCV102 = this.pwm / 10;
  }
  /* ---- giống HAL_UART_RxCpltCallback ---- */
  isr(ch) {
    this.onEvent({ type: 'rxbyte' });
    if (ch === '@') this.rxBuf = '';
    if (this.rxBuf.length < 16) this.rxBuf += ch;
    if (this.rxBuf.length === 16 && this.rxBuf[0] === '@' && this.rxBuf.endsWith('\r\n')) { this.frames.push(this.rxBuf); this.rxBuf = ''; }
  }
  /** sink: khi nối cổng COM thật (SerialBridge) — phản hồi đi ra cổng đó thay vì đường truyền ảo. */
  send(s) { this.onEvent({ type: 'tx', frame: s }); if (this.sink) this.sink(s); else this.wire.write('card', s); }
  sendValue(cmd, ch, val) { this.send(frame(cmd, ch, val)); }
  /* ---- giống Card_Loop ---- */
  loop() {
    while (this.frames.length) this.process(this.frames.shift());
    if (this.lastFrame && performance.now() - this.lastFrame > 2000 / (this.wire.speed || 1)) {
      this.safeState(); this.lastFrame = 0; this.onEvent({ type: 'watchdog' });
    }
    this.apply();
  }
  safeState() { this.ao = [DAC_4MA, DAC_4MA, DAC_4MA, DAC_4MA]; this.pwm = 0; this.safe = true; this.apply(); }
  /* ---- giống Frame_Process ---- */
  process(f) {
    this.onEvent({ type: 'rx', frame: f });
    const cmd = f.slice(1, 4), chS = f.slice(4, 6), valS = f.slice(6, 14);
    if (!/^\d{2}$/.test(chS) || !/^\d{8}$/.test(valS)) { this.sendValue('ERR', 0, 1); return; }
    const ch = +chS, val = +valS;
    this.lastFrame = performance.now();
    switch (cmd) {
      case 'CON': this.send('@CONSTM32F103C\r\n'); break;
      case 'RAI': if (ch < 1 || ch > 5) this.sendValue('ERR', 0, 3); else this.sendValue('RAI', ch, this.adc(ch)); break;
      case 'RAA': for (let i = 1; i <= 5; i++) this.sendValue('RAI', i, this.adc(i)); break;
      case 'WAO':
        if (ch < 1 || ch > 4) { this.sendValue('ERR', 0, 3); break; }
        if (val > 4095) { this.sendValue('ERR', 0, 4); break; }
        this.ao[ch - 1] = val; this.safe = false; this.apply(); this.sendValue('WAO', ch, val); break;
      case 'PWM':
        if (ch !== 1) { this.sendValue('ERR', 0, 3); break; }
        if (val > 1000) { this.sendValue('ERR', 0, 4); break; }
        this.pwm = val; this.safe = false; this.pwmFrames = (this.pwmFrames || 0) + 1; this.apply(); this.sendValue('PWM', ch, val); break;
      case 'RST': this.safeState(); this.sendValue('RST', 0, 0); break;
      default: this.sendValue('ERR', 0, 2);
    }
  }
  dispose() { clearInterval(this.timer); this.safeState(); }
}

/** Phía máy tính (tương đương lớp C# CardLink). Ghép khung từ luồng byte, chờ phản hồi có giới hạn thời gian. */
export class CardLink {
  constructor(wire, { onFrame } = {}) {
    this.wire = wire; this.rx = ''; this.queue = []; this.waiters = []; this.open = false; this.onFrame = onFrame || (() => {});
    this.ai = [0, 0, 0, 0, 0, 0];
    wire.connect('pc', (ch) => this.onByte(ch));
  }
  onByte(ch) {
    if (!this.open) return;
    this.rx += ch;
    let at;
    while ((at = this.rx.indexOf('@')) >= 0 && this.rx.length - at >= 16) {
      const f = this.rx.slice(at, at + 16); this.rx = this.rx.slice(at + 16);
      if (f.endsWith('\r\n')) { this.onFrame('rx', f); const w = this.waiters.shift(); if (w) w(f.slice(0, 14)); else this.queue.push(f.slice(0, 14)); }
    }
  }
  take(ms = 200) {
    if (this.queue.length) return Promise.resolve(this.queue.shift());
    return new Promise((res, rej) => {
      const w = (f) => { clearTimeout(tm); res(f); };
      const tm = setTimeout(() => { const i = this.waiters.indexOf(w); if (i >= 0) this.waiters.splice(i, 1); rej(new Error('timeout')); }, ms / (this.wire.speed || 1) + 30);
      this.waiters.push(w);
    });
  }
  sendRaw(s) { this.onFrame('tx', s); this.wire.write('pc', s); }
  send(cmd, ch, val) { this.sendRaw(frame(cmd, ch, val)); }
  async connect() {
    this.open = true; this.rx = ''; this.queue = [];
    this.send('CON', 0, 0);
    const f = await this.take(500);
    if (!f.startsWith('@CON')) throw new Error(f);
    return f.slice(4);
  }
  disconnect() { if (this.open) this.send('RST', 0, 0); this.open = false; this.waiters.forEach((w) => w('')); this.waiters = []; }
  async readAll() {
    this.send('RAA', 0, 0);
    for (let i = 0; i < 5; i++) {
      const f = await this.take(200);
      if (!f.startsWith('@RAI')) throw new Error(f);
      this.ai[+f.slice(4, 6)] = +f.slice(6, 14);
    }
    return this.ai;
  }
  async writeAO(ch, percent) {
    const code = Math.round(DAC_4MA + (Math.max(0, Math.min(100, percent)) / 100) * (DAC_20MA - DAC_4MA));
    this.send('WAO', ch, code);
    const f = await this.take(200);
    return f === `@WAO${pad(ch, 2)}${pad(code, 8)}`;
  }
  async writePWM(percent) {
    const duty = Math.round(Math.max(0, Math.min(100, percent)) * 10);
    this.send('PWM', 1, duty);
    const f = await this.take(200);
    return f.startsWith('@PWM');
  }
  static scale(code, min, max) { return min + ((code - ADC_4MA) / (ADC_20MA - ADC_4MA)) * (max - min); }
}

/**
 * Cầu nối Web Serial: card ảo nghe trên một cổng COM THẬT của máy (Chrome/Edge, navigator.serial).
 * Dùng với cặp cổng COM ảo (com0com: COM5 ↔ COM6): chương trình C# của sinh viên mở COM5,
 * trang web mở COM6 → mọi byte C# gửi đi vào ISR của card ảo, phản hồi của card đi ngược ra cổng.
 * port: đối tượng SerialPort của Web Serial (hoặc giả lập có open/readable/writable/close).
 */
export class SerialBridge {
  constructor(card, port, { onFrame, onClose } = {}) {
    this.card = card; this.port = port; this.onFrame = onFrame || (() => {}); this.onClose = onClose || (() => {});
    this.reader = null; this.writer = null; this.open = false; this.rxLine = '';
  }
  async start() {
    await this.port.open({ baudRate: BAUD, dataBits: 8, parity: 'none', stopBits: 1, flowControl: 'none' });
    this.writer = this.port.writable.getWriter();
    this.open = true;
    this.card.sink = (s) => { this.onFrame('rx', s); this.writer?.write(new TextEncoder().encode(s)).catch(() => this.stop()); };
    this.loop();
  }
  async loop() {
    const dec = new TextDecoder('ascii');
    try {
      while (this.open && this.port.readable) {
        this.reader = this.port.readable.getReader();
        try {
          for (;;) {
            const { value, done } = await this.reader.read();
            if (done) break;
            const s = dec.decode(value, { stream: true });
            for (const ch of s) {
              this.card.isr(ch);
              // nhật ký: ghép khung giống ISR để hiển thị khung C# gửi
              if (ch === '@') this.rxLine = '';
              this.rxLine += ch;
              if (this.rxLine.length === 16) { if (this.rxLine.endsWith('\r\n')) this.onFrame('tx', this.rxLine); this.rxLine = ''; }
            }
          }
        } finally { try { this.reader.releaseLock(); } catch { /* bỏ qua */ } this.reader = null; }
      }
    } catch { /* cổng bị rút / đóng */ }
    if (this.open) this.stop();
  }
  async stop() {
    if (!this.open) return;
    this.open = false;
    this.card.sink = null;
    try { await this.reader?.cancel(); } catch { /* bỏ qua */ }
    try { this.writer?.releaseLock(); } catch { /* bỏ qua */ }
    try { await this.port.close(); } catch { /* bỏ qua */ }
    this.card.safeState();
    this.onClose();
  }
}
