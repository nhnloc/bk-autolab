// Bài giảng Phần 7 — Ôn tập thi cuối kỳ EE3017 (Đo lường và Điều khiển bằng Máy tính), đề mã 2222.
// Nội dung bám đúng từng câu của đề; gộp vào LECTURES qua lectures.js. Hình: assets/lectures/*.svg (tools/lecture-figures.mjs).
// Khối mã viết bằng String.raw để giữ nguyên dấu "\" (vd. "\r\n" trong C/C#).

const code = (lang, src) => '```' + lang + '\n' + src.replace(/^\n/, '').replace(/\s+$/, '') + '\n```';

/* ------------------------------------------------------------------ */
/* Mã nguồn dùng trong bài giảng                                       */
/* ------------------------------------------------------------------ */

const SCL_L31_MAIN = String.raw`
// OB1 "Main" — Câu 1.1 (chuẩn hóa) + Câu 1.2 (vòng 100) + xuất ngõ ra
IF "Start" AND "Stop" AND "EStop" AND "AutoMan" THEN "Ctrl".Run := TRUE; END_IF;
IF NOT "Stop" OR NOT "EStop" THEN "Ctrl".Run := FALSE; END_IF;
"H_Run" := "Ctrl".Run;

// Chuẩn hóa 0..27648 -> đơn vị kỹ thuật
"Ctrl".L := SCALE_X(MIN := 0.0, VALUE := NORM_X(MIN := 0, VALUE := "LIT100", MAX := 27648), MAX := 100.0);  // %
"Ctrl".P := SCALE_X(MIN := 0.0, VALUE := NORM_X(MIN := 0, VALUE := "PT101", MAX := 27648), MAX := 10.0);    // bar
"Ctrl".T := SCALE_X(MIN := 0.0, VALUE := NORM_X(MIN := 0, VALUE := "TT102", MAX := 27648), MAX := 150.0);   // °C

// Câu 1.2 — giám sát mức: báo động + khóa V-1, có vùng trễ để van không đóng/mở liên tục
IF "Ctrl".L >= "Ctrl".LH THEN
  "Ctrl".LevelHi := TRUE;
ELSIF "Ctrl".L <= "Ctrl".LH - "Ctrl".LHyst THEN
  "Ctrl".LevelHi := FALSE;
END_IF;
"H_LevelHi" := "Ctrl".LevelHi;

// V-1, V-2: người vận hành đặt % trên giao diện; V-1 bị khóa khi mức cao
IF "Ctrl".Run AND NOT "Ctrl".LevelHi THEN
  "V1" := REAL_TO_INT(LIMIT(MN := 0.0, IN := "Ctrl".V1_SP, MX := 100.0) * 276.48);
ELSE
  "V1" := 0;                       // 0 -> 4 mA -> van thường đóng đóng hẳn
END_IF;
IF "Ctrl".Run THEN
  "V2" := REAL_TO_INT(LIMIT(MN := 0.0, IN := "Ctrl".V2_SP, MX := 100.0) * 276.48);
ELSE
  "V2" := 0;
END_IF;

// Câu 1.3 — xuất độ rộng xung cho TCV-102 (PWM1, %QW1000, đơn vị phần trăm)
IF "Ctrl".Run THEN "TCV102" := REAL_TO_INT("Ctrl".TOUT); ELSE "TCV102" := 0; END_IF;
`;

const SCL_L31_OB30 = String.raw`
// OB30 "TIC102" — Cyclic interrupt 100 ms. Bộ PD rời rạc cho vòng nhiệt độ 102.
// 1) Lọc thông thấp bậc 1 (giảm nhiễu trước khâu D)
"Ctrl".TPVf := "Ctrl".TPVf + "Ctrl".Ts / ("Ctrl".Tf + "Ctrl".Ts) * ("Ctrl".T - "Ctrl".TPVf);
// 2) Sai lệch và khâu D theo PV (không giật khi đổi điểm đặt)
"Ctrl".E := "Ctrl".TSP - "Ctrl".TPVf;
"Ctrl".D := -"Ctrl".Kd * ("Ctrl".TPVf - "Ctrl".TPVf1) / "Ctrl".Ts;
"Ctrl".TPVf1 := "Ctrl".TPVf;
// 3) Độ lệch U0 từ đặc tính tĩnh T = Ta + K·u (Ta = 30 °C, K = 1 °C/%)
"Ctrl".U0 := ("Ctrl".TSP - 30.0) / 1.0;
// 4) Luật PD + giới hạn; khóa gia nhiệt khi dừng hoặc mức thấp (tấm nhiệt không chạy khô)
IF "Ctrl".Run AND "Ctrl".L >= "Ctrl".LL THEN
  "Ctrl".TOUT := LIMIT(MN := 0.0, IN := "Ctrl".U0 + "Ctrl".Kp * "Ctrl".E + "Ctrl".D, MX := 100.0);
ELSE
  "Ctrl".TOUT := 0.0;
END_IF;
`;

const CS_S7 = String.raw`
// Câu 1.4 — Phần mềm giám sát vòng 102 (WinForms, .NET), thư viện S7.Net (NuGet: S7netplus)
using S7.Net;
using S7.Net.Types;

public class CtrlDb                       // ánh xạ DB1 "Ctrl" (KHÔNG tối ưu) — đúng thứ tự, đúng kiểu
{
    public bool  Run;                     // DBX0.0
    public float L, P, T;                 // DBD2, DBD6, DBD10
    public float LH, LHyst, LL;           // DBD14, DBD18, DBD22
    public bool  LevelHi;                 // DBX26.0
    public float V1_SP, V2_SP, TSP, Ts, Tf, Kp, Kd, U0; // DBD28 … DBD56
    public float TPVf, TPVf1, E, D, TOUT; // DBD60 … DBD76
}

public partial class FormLoop102 : Form
{
    private Plc plc;
    private readonly CtrlDb db = new CtrlDb();
    private readonly System.Windows.Forms.Timer timerScan = new System.Windows.Forms.Timer { Interval = 200 };

    private void btnConnect_Click(object sender, EventArgs e)
    {
        try
        {
            plc = new Plc(CpuType.S71200, txtIp.Text, 0, 1);   // rack 0, slot 1
            plc.Open();
            if (!plc.IsConnected) throw new Exception("Không kết nối được PLC");
            timerScan.Tick += TimerScan_Tick;
            timerScan.Start();
            lblStatus.Text = "Online";
        }
        catch (Exception ex) { MessageBox.Show(ex.Message, "Lỗi kết nối"); }
    }

    private void TimerScan_Tick(object sender, EventArgs e)
    {
        try
        {
            plc.ReadClass(db, 1);                              // đọc cả DB1 trong 1 lần
            lblT.Text   = db.T.ToString("0.0") + " °C";
            lblTSP.Text = db.TSP.ToString("0.0") + " °C";
            lblPWM.Text = db.TOUT.ToString("0.0") + " %";
            lblL.Text   = db.L.ToString("0.0") + " %";
            barLevel.Value = (int)Math.Max(0, Math.Min(100, db.L));
            lblLAH.BackColor = db.LevelHi ? Color.Red : Color.LimeGreen;     // vòng 100
            chart1.Series["T"].Points.AddY(db.T);
            chart1.Series["TSP"].Points.AddY(db.TSP);
            chart1.Series["PWM"].Points.AddY(db.TOUT);
            if (chart1.Series["T"].Points.Count > 600)
                foreach (var s in chart1.Series) s.Points.RemoveAt(0);
        }
        catch (Exception ex) { lblStatus.Text = "Mất kết nối: " + ex.Message; }
    }

    private void btnWrite_Click(object sender, EventArgs e)       // thiết lập vòng 102 + V-1, V-2
    {
        plc.Write("DB1.DBD36", float.Parse(txtTSP.Text));   // TSP
        plc.Write("DB1.DBD48", float.Parse(txtKp.Text));    // Kp
        plc.Write("DB1.DBD52", float.Parse(txtKd.Text));    // Kd
        plc.Write("DB1.DBD28", (float)trkV1.Value);         // V1_SP (%)
        plc.Write("DB1.DBD32", (float)trkV2.Value);         // V2_SP (%)
    }

    private void FormLoop102_FormClosing(object sender, FormClosingEventArgs e)
    {
        timerScan.Stop();
        plc?.Close();
    }
}
`;

const SCL_L32 = String.raw`
// OB30 "Loop101" — Cyclic interrupt 100 ms. PIC-101 (PD) -> phân dải -> FIC-101A / FIC-101B (P)
// ---- PIC-101: tác động NGHỊCH (áp cao -> u > 0 -> xả) ----
"Ctrl".PPVf := "Ctrl".PPVf + "Ctrl".Ts / ("Ctrl".Tf + "Ctrl".Ts) * ("Ctrl".P - "Ctrl".PPVf);
"Ctrl".PE := "Ctrl".PPVf - "Ctrl".PSP;
"Ctrl".PD := "Ctrl".PKd * ("Ctrl".PPVf - "Ctrl".PPVf1) / "Ctrl".Ts;
"Ctrl".PPVf1 := "Ctrl".PPVf;

IF "Ctrl".Run THEN
  "Ctrl".POUT := LIMIT(MN := -100.0, IN := "Ctrl".PKp * "Ctrl".PE + "Ctrl".PD, MX := 100.0);

  // ---- Phân dải (split range) có vùng chết ----
  IF "Ctrl".POUT < -"Ctrl".DB THEN                  // áp thấp: nạp Nitrogen
    "Ctrl".FSPA := -"Ctrl".POUT / 100.0 * "Ctrl".FMaxA;
    "Ctrl".FSPB := 0.0;
  ELSIF "Ctrl".POUT > "Ctrl".DB THEN                // áp cao: xả ra VENT
    "Ctrl".FSPB := "Ctrl".POUT / 100.0 * "Ctrl".FMaxB;
    "Ctrl".FSPA := 0.0;
  ELSE                                               // trong vùng chết: cả hai van đóng
    "Ctrl".FSPA := 0.0;
    "Ctrl".FSPB := 0.0;
  END_IF;

  // ---- FIC-101A / FIC-101B: bộ P + độ lệch theo đặc tính van (feed-forward) ----
  IF "Ctrl".FSPA > 0.0 THEN
    "Ctrl".OUTA := LIMIT(MN := 0.0, IN := "Ctrl".FSPA / "Ctrl".FMaxA * 100.0
                                         + "Ctrl".FKp * ("Ctrl".FSPA - "Ctrl".FPVA), MX := 100.0);
  ELSE
    "Ctrl".OUTA := 0.0;
  END_IF;
  IF "Ctrl".FSPB > 0.0 THEN
    "Ctrl".OUTB := LIMIT(MN := 0.0, IN := "Ctrl".FSPB / "Ctrl".FMaxB * 100.0
                                         + "Ctrl".FKp * ("Ctrl".FSPB - "Ctrl".FPVB), MX := 100.0);
  ELSE
    "Ctrl".OUTB := 0.0;
  END_IF;
ELSE
  "Ctrl".POUT := 0.0; "Ctrl".FSPA := 0.0; "Ctrl".FSPB := 0.0; "Ctrl".OUTA := 0.0; "Ctrl".OUTB := 0.0;
END_IF;
`;

const SCL_L32_OUT = String.raw`
// OB1 — xuất hai van khí (0..27648 = 4..20 mA)
IF "Ctrl".Run THEN
  "FCV101A" := REAL_TO_INT(LIMIT(MN := 0.0, IN := "Ctrl".OUTA, MX := 100.0) * 276.48);
  "FCV101B" := REAL_TO_INT(LIMIT(MN := 0.0, IN := "Ctrl".OUTB, MX := 100.0) * 276.48);
ELSE
  "FCV101A" := 0; "FCV101B" := 0;
END_IF;
`;

const CS_L32 = String.raw`
// Câu 3.2 — thiết lập và giám sát vòng 101 (S7.Net). DB1 vòng 101 (không tối ưu):
//   P DBD6 · PSP DBD20 · PKp DBD32 · PKd DBD36 · POUT DBD56 · DB DBD60
//   FSPA DBD72 · FSPB DBD76 · FPVA DBD80 · FPVB DBD84 · FKp DBD88 · OUTA DBD92 · OUTB DBD96
private float ReadReal(int offset) => ((uint)plc.Read($"DB1.DBD{offset}")).ConvertToFloat();

private void TimerScan_Tick(object sender, EventArgs e)
{
    byte[] b = plc.ReadBytes(DataType.DataBlock, 1, 0, 100);    // 1 lần đọc cho cả vòng 101
    float P    = S7.Net.Types.Real.FromByteArray(b.Skip(6).Take(4).ToArray());
    float PSP  = S7.Net.Types.Real.FromByteArray(b.Skip(20).Take(4).ToArray());
    float u    = S7.Net.Types.Real.FromByteArray(b.Skip(56).Take(4).ToArray());
    float FSPA = S7.Net.Types.Real.FromByteArray(b.Skip(72).Take(4).ToArray());
    float FSPB = S7.Net.Types.Real.FromByteArray(b.Skip(76).Take(4).ToArray());
    float FPVA = S7.Net.Types.Real.FromByteArray(b.Skip(80).Take(4).ToArray());
    float FPVB = S7.Net.Types.Real.FromByteArray(b.Skip(84).Take(4).ToArray());

    lblP.Text = P.ToString("0.00") + " bar";
    lblU.Text = u.ToString("0.0") + " %";
    lblMode.Text = u < 0 ? "NẠP N2 (FIC-101A)" : u > 0 ? "XẢ VENT (FIC-101B)" : "GIỮ (hai van đóng)";
    lblMode.ForeColor = u < 0 ? Color.Green : u > 0 ? Color.DarkOrange : Color.Gray;
    lblFA.Text = $"{FSPA:0.0} / {FPVA:0.0} Nm³/h";
    lblFB.Text = $"{FSPB:0.0} / {FPVB:0.0} Nm³/h";
    chart1.Series["P"].Points.AddY(P);
    chart1.Series["PSP"].Points.AddY(PSP);
    chart1.Series["u"].Points.AddY(u);
}

private void btnWrite101_Click(object sender, EventArgs e)
{
    float psp = float.Parse(txtPSP.Text);
    if (psp < 0 || psp > 7.5f) { MessageBox.Show("PSP phải trong 0 … 7,5 bar (PSV mở ở 8 bar)"); return; }
    plc.Write("DB1.DBD20", psp);
    plc.Write("DB1.DBD32", float.Parse(txtPKp.Text));
    plc.Write("DB1.DBD36", float.Parse(txtPKd.Text));
    plc.Write("DB1.DBD88", float.Parse(txtFKp.Text));
    plc.Write("DB1.DBD60", float.Parse(txtDB.Text));
}
`;

const C_FW = String.raw`
/* Câu 2.2 — Firmware card R-101, STM32F103C8T6, HAL (STM32CubeIDE) */
#include "main.h"
#include <string.h>
#include <stdio.h>

#define N_AI   5            /* LIT-100, PT-101, TT-102, FT-101A, FT-101B  (PA0..PA4) */
#define N_AO   4            /* FCV-101A, FCV-101B, V-1, V-2  (MCP4728 kênh A..D)     */
#define DAC_4MA   800       /* 0,4 V / 2,048 V · 4096 -> 4 mA qua Rs = 100 Ω          */
#define DAC_20MA  4000
#define MCP4728_ADDR (0x60 << 1)

extern ADC_HandleTypeDef  hadc1;
extern I2C_HandleTypeDef  hi2c1;
extern TIM_HandleTypeDef  htim3;
extern UART_HandleTypeDef huart1;

volatile uint16_t adcBuf[N_AI];          /* DMA vòng ghi liên tục            */
uint16_t aoCode[N_AO] = { DAC_4MA, DAC_4MA, DAC_4MA, DAC_4MA };
uint16_t pwmDuty = 0;                    /* 0..1000 = 0..100,0 %             */

static uint8_t  rxByte, rxBuf[16], rxFrame[16], rxIdx = 0;
static volatile uint8_t frameReady = 0;
static volatile uint32_t lastFrameTick = 0;

/* ---------- Khởi động: gọi sau MX_xxx_Init() ---------- */
void Card_Init(void)
{
    HAL_ADCEx_Calibration_Start(&hadc1);
    HAL_ADC_Start_DMA(&hadc1, (uint32_t *)adcBuf, N_AI);       /* scan 5 kênh, continuous, circular */
    uint8_t vref = 0x8F;                                       /* Write VREF: cả 4 kênh dùng 2,048 V nội */
    HAL_I2C_Master_Transmit(&hi2c1, MCP4728_ADDR, &vref, 1, 10);
    AO_WriteAll();                                             /* mọi van 4 mA = đóng (thường đóng) */
    HAL_TIM_PWM_Start(&htim3, TIM_CHANNEL_1);                  /* TIM3: PSC 7199, ARR 9999 -> 1 Hz */
    PWM_Write(0);
    HAL_UART_Receive_IT(&huart1, &rxByte, 1);
}

/* ---------- Đọc ngõ vào / xuất ngõ ra ---------- */
uint16_t AI_Read(uint8_t ch)              /* ch = 1..5, trả mã ADC 12 bit 0..4095 */
{
    return (ch >= 1 && ch <= N_AI) ? adcBuf[ch - 1] : 0xFFFF;
}

void AO_WriteAll(void)                    /* MCP4728 Fast Write: 4 kênh × 2 byte */
{
    uint8_t b[8];
    for (int i = 0; i < N_AO; i++) {
        b[2 * i]     = (aoCode[i] >> 8) & 0x0F;          /* C2C1 = 00, PD1PD0 = 00, D11..D8 */
        b[2 * i + 1] = aoCode[i] & 0xFF;                 /* D7..D0 */
    }
    HAL_I2C_Master_Transmit(&hi2c1, MCP4728_ADDR, b, 8, 10);
}

uint8_t AO_Write(uint8_t ch, uint16_t code)   /* ch = 1..4, code 0..4095 */
{
    if (ch < 1 || ch > N_AO || code > 4095) return 0;
    aoCode[ch - 1] = code;
    AO_WriteAll();
    return 1;
}

void PWM_Write(uint16_t duty)             /* duty 0..1000 -> CCR1 0..10000 */
{
    if (duty > 1000) duty = 1000;
    pwmDuty = duty;
    __HAL_TIM_SET_COMPARE(&htim3, TIM_CHANNEL_1, (uint32_t)duty * 10);
}

/* ---------- Truyền về máy tính: "@" + CMD(3) + DATA(10) + "\r\n" ---------- */
static void Send_Frame(const char *cmd, const char *data10)
{
    char tx[17];
    snprintf(tx, sizeof tx, "@%.3s%.10s\r\n", cmd, data10);
    HAL_UART_Transmit(&huart1, (uint8_t *)tx, 16, 20);         /* 16 byte ≈ 2,8 ms ở 57600 bps */
}
static void Send_Value(const char *cmd, uint32_t ch, uint32_t val)
{
    char d[11];
    snprintf(d, sizeof d, "%02lu%08lu", ch % 100, val % 100000000UL);
    Send_Frame(cmd, d);
}
static void Send_Error(uint32_t code) { Send_Value("ERR", 0, code); }

/* ---------- Ngắt UART: chỉ gom byte, đặt cờ ---------- */
void HAL_UART_RxCpltCallback(UART_HandleTypeDef *huart)
{
    if (huart->Instance == USART1) {
        if (rxByte == '@') rxIdx = 0;
        if (rxIdx < 16) rxBuf[rxIdx++] = rxByte;
        if (rxIdx == 16 && rxBuf[0] == '@' && rxBuf[14] == '\r' && rxBuf[15] == '\n') {
            memcpy(rxFrame, rxBuf, 16);
            frameReady = 1;
            rxIdx = 0;
        }
        HAL_UART_Receive_IT(&huart1, &rxByte, 1);
    }
}

/* ---------- Xử lý dữ liệu nhận được từ máy tính ---------- */
static int Digits(const uint8_t *p, int n, uint32_t *out)
{
    uint32_t v = 0;
    for (int i = 0; i < n; i++) { if (p[i] < '0' || p[i] > '9') return 0; v = v * 10 + (p[i] - '0'); }
    *out = v; return 1;
}

static void Frame_Process(const uint8_t *f)
{
    uint32_t ch, val;
    if (!Digits(&f[4], 2, &ch) || !Digits(&f[6], 8, &val)) { Send_Error(1); return; }
    lastFrameTick = HAL_GetTick();
    if (!memcmp(&f[1], "CON", 3)) {                 /* kết nối */
        Send_Frame("CON", "STM32F103C");
    } else if (!memcmp(&f[1], "RAI", 3)) {          /* đọc 1 ngõ vào */
        if (ch < 1 || ch > N_AI) { Send_Error(3); return; }
        Send_Value("RAI", ch, AI_Read(ch));
    } else if (!memcmp(&f[1], "RAA", 3)) {          /* đọc cả 5 ngõ vào */
        for (uint32_t i = 1; i <= N_AI; i++) Send_Value("RAI", i, AI_Read(i));
    } else if (!memcmp(&f[1], "WAO", 3)) {          /* xuất 1 ngõ ra 4–20 mA */
        if (ch < 1 || ch > N_AO) { Send_Error(3); return; }
        if (!AO_Write(ch, val)) { Send_Error(4); return; }
        Send_Value("WAO", ch, val);                 /* phản hồi = lặp lại khung (ACK) */
    } else if (!memcmp(&f[1], "PWM", 3)) {          /* độ rộng xung TCV-102 */
        if (ch != 1) { Send_Error(3); return; }
        if (val > 1000) { Send_Error(4); return; }
        PWM_Write(val);
        Send_Value("PWM", ch, val);
    } else if (!memcmp(&f[1], "RST", 3)) {          /* về trạng thái an toàn */
        Safe_State();
        Send_Value("RST", 0, 0);
    } else {
        Send_Error(2);                              /* lệnh không biết */
    }
}

void Safe_State(void)                               /* mọi van 4 mA (đóng), tắt gia nhiệt */
{
    for (int i = 0; i < N_AO; i++) aoCode[i] = DAC_4MA;
    AO_WriteAll();
    PWM_Write(0);
}

/* ---------- Vòng lặp chính ---------- */
void Card_Loop(void)                                /* gọi trong while(1) của main() */
{
    if (frameReady) { frameReady = 0; Frame_Process(rxFrame); }
    if (lastFrameTick && HAL_GetTick() - lastFrameTick > 2000) {   /* mất liên lạc 2 s */
        Safe_State();
        lastFrameTick = 0;
    }
}
`;

const CS_CARD = String.raw`
// Câu 2.3 — Lớp giao tiếp máy tính ↔ card (System.IO.Ports)
using System.IO.Ports;
using System.Text;
using System.Collections.Concurrent;

public class CardLink
{
    private readonly SerialPort sp = new SerialPort();
    private readonly StringBuilder rx = new StringBuilder();
    private readonly BlockingCollection<string> frames = new BlockingCollection<string>();
    public readonly int[] Ai = new int[6];           // mã ADC kênh 1..5 (0..4095)

    // ---- khung truyền: "@" + CMD(3) + kênh(2) + giá trị(8) + "\r\n" = 16 byte ----
    private static string Frame(string cmd, int ch, long val) => $"@{cmd}{ch:00}{val:00000000}\r\n";

    // ---- 1. Khởi tạo kết nối ----
    public bool Connect(string port)
    {
        sp.PortName = port; sp.BaudRate = 57600;
        sp.Parity = Parity.None; sp.DataBits = 8; sp.StopBits = StopBits.One;
        sp.Encoding = Encoding.ASCII; sp.NewLine = "\r\n";
        sp.DataReceived += OnData;
        sp.Open();
        sp.DiscardInBuffer();
        sp.Write(Frame("CON", 0, 0));
        return frames.TryTake(out string f, 500) && f.StartsWith("@CON");   // chờ trả lời 500 ms
    }
    public void Disconnect() { if (sp.IsOpen) { sp.Write(Frame("RST", 0, 0)); sp.Close(); } }

    // nhận byte -> ghép thành khung 16 byte (luồng nền của SerialPort)
    private void OnData(object s, SerialDataReceivedEventArgs e)
    {
        rx.Append(sp.ReadExisting());
        int at;
        while ((at = rx.ToString().IndexOf('@')) >= 0 && rx.Length - at >= 16)
        {
            string f = rx.ToString(at, 16);
            rx.Remove(0, at + 16);
            if (f.EndsWith("\r\n")) frames.Add(f.Substring(0, 14));       // "@CMDCCVVVVVVVV"
        }
    }

    // ---- 2. Đọc các ngõ vào ----
    public int ReadInput(int ch)
    {
        sp.Write(Frame("RAI", ch, 0));
        if (frames.TryTake(out string f, 200) && f.StartsWith("@RAI"))
            return Ai[ch] = int.Parse(f.Substring(6, 8));
        throw new TimeoutException($"Card không trả lời RAI{ch:00}");
    }
    public void ReadAllInputs()                       // 1 lệnh @RAA -> 5 khung @RAI
    {
        sp.Write(Frame("RAA", 0, 0));
        for (int i = 0; i < 5; i++)
        {
            if (!frames.TryTake(out string f, 200)) throw new TimeoutException("RAA");
            int ch = int.Parse(f.Substring(4, 2));
            Ai[ch] = int.Parse(f.Substring(6, 8));
        }
    }

    // ---- 3. Xuất các ngõ ra ----
    public bool WriteAO(int ch, double percent)       // ch 1..4: FCV-101A, FCV-101B, V-1, V-2
    {
        int code = (int)Math.Round(800 + Math.Max(0, Math.Min(100, percent)) / 100.0 * 3200);   // 4..20 mA
        sp.Write(Frame("WAO", ch, code));
        return frames.TryTake(out string f, 200) && f == $"@WAO{ch:00}{code:00000000}";        // ACK = lặp lại
    }
    public bool WritePWM(double percent)              // TCV-102: 0..100 % -> 0..1000
    {
        int duty = (int)Math.Round(Math.Max(0, Math.Min(100, percent)) * 10);
        sp.Write(Frame("PWM", 1, duty));
        return frames.TryTake(out string f, 200) && f.StartsWith("@PWM");
    }

    // quy đổi mã ADC -> đơn vị kỹ thuật (4 mA = 745, 20 mA = 3723)
    public static double Scale(int code, double min, double max) => min + (code - 745) / (3723.0 - 745.0) * (max - min);
}
`;

const CS_PC = String.raw`
// Câu 2.4 — chương trình giám sát và điều khiển vòng 100 và 102 trên máy tính (Ts = 100 ms)
private readonly CardLink card = new CardLink();
private readonly System.Windows.Forms.Timer timerScan = new System.Windows.Forms.Timer { Interval = 100 };
private double TSP = 60, Kp = 8, Kd = 40, Tf = 1.0, Ts = 0.1, LH = 80, LHyst = 5, LL = 15;
private double Tf_pv, Tf_pv1, V1Set, V2Set;
private bool levelHi;

private void btnConnect_Click(object sender, EventArgs e)
{
    if (!card.Connect(cboPort.Text)) { MessageBox.Show("Card không trả lời @CON"); return; }
    Tf_pv = Tf_pv1 = 30;
    timerScan.Tick += Scan; timerScan.Start();
}

private void Scan(object sender, EventArgs e)
{
    card.ReadAllInputs();
    double L = CardLink.Scale(card.Ai[1], 0, 100);      // LIT-100 (%)
    double T = CardLink.Scale(card.Ai[3], 0, 150);      // TT-102 (°C)

    // ----- Vòng 100: giám sát mức, khóa V-1 -----
    if (L >= LH) levelHi = true; else if (L <= LH - LHyst) levelHi = false;
    lblLAH.BackColor = levelHi ? Color.Red : Color.LimeGreen;
    card.WriteAO(3, levelHi ? 0 : V1Set);               // V-1
    card.WriteAO(4, V2Set);                             // V-2

    // ----- Vòng 102: PD rời rạc + lọc -----
    Tf_pv += Ts / (Tf + Ts) * (T - Tf_pv);
    double err = TSP - Tf_pv;
    double d = -Kd * (Tf_pv - Tf_pv1) / Ts;
    Tf_pv1 = Tf_pv;
    double u = (TSP - 30) / 1.0 + Kp * err + d;         // U0 + Kp·e + D
    u = L < LL ? 0 : Math.Max(0, Math.Min(100, u));
    card.WritePWM(u);

    // ----- Giao diện -----
    lblL.Text = $"{L:0.0} %";  lblT.Text = $"{T:0.0} °C";  lblU.Text = $"{u:0.0} %";
    barLevel.Value = (int)Math.Max(0, Math.Min(100, L));
    chart1.Series["T"].Points.AddY(T); chart1.Series["TSP"].Points.AddY(TSP); chart1.Series["PWM"].Points.AddY(u);
}
`;

/* ------------------------------------------------------------------ */
/* Bài giảng                                                           */
/* ------------------------------------------------------------------ */

const EXAM = `Đề thi cuối kỳ HK2 2024–2025, môn **Đo lường và Điều khiển bằng Máy tính (EE3017)**, mã đề **2222**, 90 phút, được dùng tài liệu.

Hệ thống: bồn phản ứng nằm ngang có **3 vòng**:

| Vòng | Thiết bị | Chức năng |
|---|---|---|
| **100** | LIT-100 (4–20 mA) | Giám sát mức |
| **101** | PT-101 → **PIC-101** → FIC-101A (FT-101A, FCV-101A) / FIC-101B (FT-101B, FCV-101B) | Điều khiển **tầng** áp suất: ngõ ra PIC **< 0** → FIC-101A nạp **Nitrogen**; **> 0** → FIC-101B xả ra **VENT** |
| **102** | TT-102 → **TIC-102** → TCV-102 (PWM 0–100 %) → HEAT PAD | Điều khiển nhiệt độ |
| — | V-1 (HOT WATER), V-2 (TO USER) | Van điều khiển **thường đóng**, 4–20 mA, chỉnh **bằng tay từ giao diện** |

Bộ điều khiển: **PIC, TIC dùng PD**; **FIC dùng P**; mọi bộ điều khiển lấy mẫu **Ts = 100 ms**.

Cấu trúc đề: **Bài 1 (4 đ)** PLC S7-1200 + S7 protocol + C# → lab **L31**. **Bài 2 (4 đ)** card tự thiết kế AVR/STM, RS232 57600-N-8-1, khung "@ CMD(3) DATA(10) \\r\\n" → lab **L33**. **Bài 3 (3 đ, tự chọn)** hoàn thiện vòng 101 → lab **L32**. (Bài 4 về PCI9052 bị gạch — không ôn.)

Máy **R-101** trong phòng lab ảo dựng đúng P&ID này: bấm **P&ID / 3D** ở góc khung máy để đổi cách xem.`;

export const REACTOR_LECTURES = {
  L31: {
    durationMin: 60,
    outcomes: [
      { code: 'L31.1', text: 'Câu 1.1: xác định đủ ngõ vào/ra cho 3 vòng, chọn CPU và module mở rộng, vẽ sơ đồ đấu nối 4–20 mA 2 dây, gán địa chỉ %IW/%QW.' },
      { code: 'L31.2', text: 'Câu 1.2: lập trình giám sát mức có vùng trễ và khóa van V-1 khi vượt mức an toàn.' },
      { code: 'L31.3', text: 'Câu 1.3: trình bày trình tự TIA Portal; viết bộ PD rời rạc Ts = 100 ms trong OB30, xuất PWM qua bộ phát xung.' },
      { code: 'L31.4', text: 'Câu 1.4: viết phần mềm C# giám sát và điều khiển vòng 102 qua S7 protocol (S7.Net): kết nối, đọc DB, ghi điểm đặt.' },
    ],
    sections: [
      { title: '0. Đề bài và P&ID', body: EXAM },
      {
        title: 'Câu 1.1 — Ngõ vào, ngõ ra, sơ đồ đấu nối, địa chỉ',
        body: `### Đếm I/O từ P&ID
| Loại | Thiết bị | Số lượng |
|---|---|---|
| AI 4–20 mA | LIT-100, PT-101, TT-102, FT-101A, FT-101B | **5** |
| AQ 4–20 mA | FCV-101A, FCV-101B, V-1, V-2 | **4** |
| DQ xung PWM | TCV-102 (độ rộng xung 0–100 %) | **1** |
| DI | Start, Stop, Reset, E-Stop, Auto/Man (vận hành, an toàn) | 5 |
| DQ | H_Run, H_Fault, H_LevelHi (báo mức cao) | 3 |

### Chọn phần cứng
- **CPU 1214C DC/DC/DC**: ngõ ra **transistor** — bắt buộc để phát xung PWM (bản relay không phát xung được). CPU chỉ có 2 AI 0–10 V, **không có AQ** → cần module.
- **SM 1231 AI 8 × 13 bit** (6ES7 231-4HF32): 5 kênh dùng, 3 kênh dự phòng; mỗi kênh đặt *Current 4..20 mA*.
- **SM 1232 AQ 4 × 14 bit** (6ES7 232-4HD32): vừa đủ 4 van 4–20 mA.
- **PWM1** của bộ phát xung trong CPU → chân Q0.4 → **SSR** DC/AC → tấm gia nhiệt 220 VAC.

![Sơ đồ đấu nối: nguồn 24 V, CPU, SM 1231 (transmitter 2 dây), SM 1232 (bộ định vị van), PWM → SSR](assets/lectures/r101-wiring.svg)

### Bảng địa chỉ
| Tag | Địa chỉ | Kiểu | Dải mã | Đơn vị kỹ thuật |
|---|---|---|---|---|
| LIT100 | %IW96 | Int | 0..27648 | 0..100 % |
| PT101 | %IW98 | Int | 0..27648 | 0..10 bar |
| TT102 | %IW100 | Int | 0..27648 | 0..150 °C |
| FT101A | %IW102 | Int | 0..27648 | 0..150 Nm³/h |
| FT101B | %IW104 | Int | 0..27648 | 0..150 Nm³/h |
| FCV101A | %QW96 | Int | 0..27648 | 0..100 % |
| FCV101B | %QW98 | Int | 0..27648 | 0..100 % |
| V1 | %QW100 | Int | 0..27648 | 0..100 % |
| V2 | %QW102 | Int | 0..27648 | 0..100 % |
| TCV102 | %QW1000 | Int | 0..100 | độ rộng xung % |
| Start/Stop/Reset/EStop/AutoMan | %I0.0…%I0.4 | Bool | | |
| H_Run / H_Fault / H_LevelHi | %Q0.0 / %Q0.1 / %Q0.2 | Bool | | |

Ghi nhớ: 4 mA = 0, 20 mA = 27648; > 27648 là vượt dải; **32767 = đứt dây** (chẩn đoán phải bật trong cấu hình kênh). Địa chỉ %IW96/%QW96 là địa chỉ TIA tự gán cho module ở slot 2/3 — sinh viên có thể đổi, miễn bảng tag khớp.`,
      },
      {
        title: 'Câu 1.2 — Giám sát mức, khóa V-1',
        body: `Yêu cầu: **giám sát mức**; mức cao hơn **mức an toàn** → **khóa V-1** (ngừng cấp nước nóng), dù người vận hành đang mở V-1 trên giao diện.

Thiết kế:
- Mức an toàn LH = 80 % (biến trong DB để giao diện chỉnh được); báo động LAH-100 (đèn/còi H_LevelHi).
- **Vùng trễ** LHyst = 5 %: khóa khi L ≥ 80 %, bỏ khóa khi L ≤ 75 %. Không có vùng trễ, nhiễu mức làm van đóng/mở liên tục quanh 80 %.
- Khóa nằm ở **tầng xuất** (sau giá trị người dùng đặt) — mọi đường điều khiển V-1 đều đi qua nó.
- Van thường đóng: ghi 0 (4 mA) là đóng; mất nguồn 24 V cũng đóng → an toàn.

${code('scl', SCL_L31_MAIN)}

Trên máy R-101: đặt V1_SP = 100 %, V2_SP = 0 → mức dâng 0,4 %/s; tới 80 % V-1 đóng (P&ID hiện **LOCK**, LIT-100 hiện **LAH**). Mức dâng cũng **nén khí** trong bồn → áp suất tăng (nhiễu cho vòng 101).`,
      },
      {
        title: 'Câu 1.3 — Vòng 102: trình tự TIA Portal và bộ PD',
        body: `![Trình tự thực hiện với TIA Portal](assets/lectures/r101-tia-steps.svg)

### Bộ PD rời rạc (Ts = 100 ms)
Luật PD liên tục: u = U0 + Kp·e + Kp·Td·de/dt. Rời rạc với chu kỳ Ts:

| Thành phần | Công thức trong OB30 |
|---|---|
| Lọc PV | \`TPVf(k) = TPVf(k−1) + Ts/(Tf+Ts)·(T(k) − TPVf(k−1))\` |
| Sai lệch | \`e(k) = TSP − TPVf(k)\` |
| Khâu D (theo PV) | \`D(k) = −Kd·(TPVf(k) − TPVf(k−1))/Ts\` với Kd = Kp·Td |
| Ngõ ra | \`u(k) = LIMIT(0, U0 + Kp·e(k) + D(k), 100)\` |

Ba điểm phải giải thích trong bài thi:
1. **Vì sao cần U0?** Quá trình nhiệt **tự cân bằng**: ở xác lập T = Ta + K·u. PD không có khâu I nên nếu U0 = 0 thì phải có sai lệch e = u/Kp để giữ u ≠ 0. Chọn U0 = (TSP − Ta)/K bù đúng phần này → sai lệch tĩnh gần 0.
2. **Vì sao lọc trước khâu D?** Ts = 0,1 s rất nhỏ so với hằng số thời gian nhiệt (≈ 60 s): nhiễu 0,1 °C chia cho 0,1 s rồi nhân Kd = 40 → ±40 % trên ngõ ra. Lọc Tf ≈ 1 s (≪ 60 s) không làm chậm vòng nhưng loại nhiễu.
3. **Vì sao D theo PV?** Đổi TSP là bước nhảy của e → de/dt rất lớn → PWM giật 100 % một chu kỳ (derivative kick).

![Lưu đồ OB30 TIC-102](assets/lectures/r101-tic-flow.svg)

### Khối dữ liệu DB1 "Ctrl" (bỏ Optimized block access)
| Biến | Offset | Biến | Offset |
|---|---|---|---|
| Run | DBX0.0 | TSP | DBD36 |
| L | DBD2 | Ts | DBD40 |
| P | DBD6 | Tf | DBD44 |
| T | DBD10 | Kp | DBD48 |
| LH | DBD14 | Kd | DBD52 |
| LHyst | DBD18 | U0 | DBD56 |
| LL | DBD22 | TPVf / TPVf1 | DBD60 / DBD64 |
| LevelHi | DBX26.0 | E / D | DBD68 / DBD72 |
| V1_SP / V2_SP | DBD28 / DBD32 | TOUT | DBD76 |

(Bool chiếm 1 byte, Real luôn bắt đầu ở byte chẵn → sau LevelHi@26 là V1_SP@28.)

### OB30 "TIC102" — Cyclic interrupt 100 ms
${code('scl', SCL_L31_OB30)}

**Chỉnh thông số trên máy R-101** (xác lập T = 30 + 1·u, τ ≈ 60 s, trễ ≈ 2 s): Kp ≈ 8 %/°C, Kd ≈ 40 %·s/°C, Tf ≈ 1 s → TSP 60 → 80 °C vọt lố < 4 °C, xác lập < 150 s. Thử Kd = 0 (vọt lố lớn hơn) và Tf = 0 (PWM nhảy loạn).`,
      },
      {
        title: 'Câu 1.4 — Phần mềm giám sát vòng 102 bằng C#',
        body: `### Phương án
- Kết nối **S7 protocol** (ISO-on-TCP, cổng 102) bằng thư viện mã nguồn mở **S7.Net** (NuGet *S7netplus*).
- Điều kiện phía PLC: bật **PUT/GET**, DB **không tối ưu** (truy cập theo offset). Rack 0, slot 1 cho S7-1200.
- Bộ điều khiển PD **chạy trong PLC** (OB30) — máy tính chỉ đọc/ghi DB: giám sát T, TSP, PWM, mức, LAH; thiết lập TSP, Kp, Kd, V-1, V-2. Máy tính hỏng thì vòng điều khiển vẫn chạy.
- Chu kỳ đọc 200 ms (giao diện), không cần bằng Ts.

![Lưu đồ phần mềm C#](assets/lectures/cs-s7-flow.svg)

![Giao diện mẫu cho vòng 102](assets/lectures/hmi-loop102.svg)

${code('csharp', CS_S7)}

Ghi một biến Real: \`plc.Write("DB1.DBD36", 80.0f)\`. Đọc lẻ: \`((uint)plc.Read("DB1.DBD10")).ConvertToFloat()\`; Bool: \`(bool)plc.Read("DB1.DBX26.0")\`.

Trong phòng lab ảo, tab **HMI** và **Bảng theo dõi** đóng vai trò phần mềm C#: chúng đọc/ghi đúng các biến "Ctrl".TSP, "Ctrl".V1_SP… như chương trình trên.`,
      },
      {
        title: 'Trình bày bài thi Bài 1 — danh sách kiểm',
        body: `- [1.1] Bảng I/O đủ 5 AI, 4 AQ, 1 PWM (+ nút/đèn); tên module có mã; sơ đồ đấu nối transmitter **2 dây** (nguồn vòng 24 V) và van; bảng địa chỉ + dải 0..27648.
- [1.2] Chuẩn hóa; so sánh mức với LH **có vùng trễ**; khóa V-1 ở tầng xuất; báo động.
- [1.3] Lưu đồ TIA (thiết bị → cấu hình kênh → PWM → PUT/GET → tag → DB → OB30 100 ms → OB1 → download → chỉnh); OB30 có lọc, PD, giới hạn 0..100 %, khóa mức thấp; OB1 xuất %QW1000.
- [1.4] Lưu đồ C#; bảng offset DB; code kết nối, timer đọc, ghi điểm đặt, xử lý mất kết nối.

Trên máy: viết L31 rồi bấm **Chấm thử** — bộ chấm kiểm đúng các ý trên (chuẩn hóa, khóa V-1, TIC-102, Ts = 100 ms, khóa gia nhiệt khi cạn, dừng khẩn).`,
      },
    ],
    quiz: [
      { q: 'Vì sao phải dùng CPU 1214C **DC/DC/DC** cho bài này?', options: ['Để có nhiều ngõ vào analog hơn', 'Ngõ ra transistor mới phát được xung PWM cho TCV-102', 'Để dùng được giao thức S7'], answer: 1, explain: 'Bộ phát xung PTO/PWM chỉ có trên ngõ ra transistor; bản DC/DC/RLY và AC/DC/RLY ngõ ra là relay.' },
      { q: 'TT-102 đọc được mã 32767. Điều đó nghĩa là gì?', options: ['150 °C', 'Đứt dây / vượt dải trên — phải báo lỗi và tắt gia nhiệt', '0 °C'], answer: 1, explain: 'S7-1200: 27648 = 20 mA; 32767 là mã tràn/đứt dây khi bật chẩn đoán.' },
      { q: 'Bộ PD trên lò nhiệt (quá trình tự cân bằng), U0 = 0, Kp = 8 %/°C. Cần PWM 50 % để giữ 80 °C. Sai lệch tĩnh khoảng?', options: ['0 °C', '≈ 6 °C', '≈ 50 °C'], answer: 1, explain: 'u = Kp·e → e = 50/8 ≈ 6,3 °C. Vì vậy cần U0 (hoặc khâu I).' },
      { q: 'Mức dao động 79,8 ↔ 80,2 % do nhiễu. Không có vùng trễ thì V-1…', options: ['Đóng hẳn', 'Đóng/mở liên tục theo nhiễu, mòn van', 'Mở hẳn'], answer: 1, explain: 'Vùng trễ LHyst tách ngưỡng khóa và ngưỡng bỏ khóa.' },
      { q: 'S7.Net đọc DB1 theo offset (DBD36…) cần cấu hình gì trong TIA?', options: ['Bật Optimized block access', 'Tắt Optimized block access và bật PUT/GET', 'Chỉ cần đặt IP'], answer: 1, explain: 'DB tối ưu không có offset cố định; PUT/GET cho phép truy cập S7 từ bên ngoài.' },
    ],
  },

  L32: {
    durationMin: 50,
    outcomes: [
      { code: 'L32.1', text: 'Câu 3.1: phân tích vòng 101 — điều khiển tầng, phân dải (split range), PIC tác động nghịch; vẽ sơ đồ khối và lưu đồ giải thuật.' },
      { code: 'L32.2', text: 'Viết chương trình PLC PIC-101 (PD) → FIC-101A / FIC-101B (P có độ lệch) với Ts = 100 ms, không bao giờ mở đồng thời hai van.' },
      { code: 'L32.3', text: 'Giải thích vì sao PD đủ cho áp suất bình kín (quá trình tích phân) và khi nào vẫn còn sai lệch.' },
      { code: 'L32.4', text: 'Câu 3.2: thiết kế giao diện và viết chương trình C# thiết lập, giám sát vòng 101.' },
    ],
    sections: [
      {
        title: '1. Phân tích vòng 101',
        body: `Đề: *"Vòng 101 – điều khiển và giám sát áp suất trong bồn chứa theo chiến lược điều khiển tầng; nếu ngõ ra điều khiển bộ PIC < 0 thì bộ điều khiển FIC-101A hoạt động đưa khí Nitrogen vào bồn; nếu ngõ ra PIC > 0 thì FIC-101B hoạt động xả khí ra đường VENT."*

| Khái niệm | Trong vòng 101 |
|---|---|
| Vòng ngoài (master) | **PIC-101**, đo PT-101, bộ **PD**; ngõ ra u ∈ [−100, +100] % |
| Vòng trong (slave) | **FIC-101A** (FT-101A, FCV-101A) và **FIC-101B** (FT-101B, FCV-101B), bộ **P** |
| Phân dải | u < 0 → điểm đặt FIC-101A = −u·FMaxA/100; u > 0 → điểm đặt FIC-101B = u·FMaxB/100 |
| Chiều tác động PIC | **Nghịch**: áp **cao** hơn SP phải cho u **> 0** (xả) → e = PV − SP |

![Sơ đồ khối vòng 101](assets/lectures/r101-loop101.svg)

**Vì sao điều khiển tầng?** Lưu lượng khí phụ thuộc áp nguồn N2 và áp trong bồn (van xả). Vòng FIC khử ngay các nhiễu này (vd. "Áp nguồn Nitrogen giảm 50 %") trước khi áp suất bồn kịp đổi; PIC chỉ lo "cần bao nhiêu Nm³/h".

**Vì sao PD cho PIC?** Bồn kín, không nạp/xả thì áp đứng yên → **quá trình tích phân** (dP/dt ∝ FA − FB). Quá trình đã có "khâu I" sẵn nên bộ PD đưa áp về đúng SP khi đổi điểm đặt. Khâu D giảm vọt lố. Còn sai lệch khi có **nhiễu kéo dài** (phản ứng sinh khí liên tục): cần u ≠ 0 lâu dài → e = u/Kp ≠ 0.

**Vì sao FIC là bộ P có độ lệch?** P thuần OUT = Kp·e chỉ mở van khi e ≠ 0 — không bao giờ đạt điểm đặt. Thêm độ lệch theo đặc tính van (FSP/FMax·100 %) → bộ P chỉ sửa phần sai khác nhỏ.

**Vùng chết DB** quanh u = 0: không để hai van đóng/mở xen kẽ khi áp đúng SP; đảm bảo **không bao giờ** nạp rồi xả cùng lúc (lãng phí N2).

**Cùng Ts = 100 ms** cho cả hai vòng (theo đề). Thực tế nên cho vòng trong nhanh hơn vòng ngoài ≥ 3–5 lần; ở đây vòng áp suất chậm (τ vài chục giây) nên vẫn đạt.`,
      },
      {
        title: 'Câu 3.1 — Lưu đồ giải thuật và chương trình PLC',
        body: `![Lưu đồ OB30 vòng 101](assets/lectures/r101-loop101-flow.svg)

### DB1 "Ctrl" cho vòng 101
| Biến | Ý nghĩa | Offset |
|---|---|---|
| P, PSP | áp đo, áp đặt (bar) | DBD6, DBD20 |
| PKp, PKd | hệ số PD (%/bar, %·s/bar) | DBD32, DBD36 |
| POUT | ngõ ra PIC −100..+100 % | DBD56 |
| DB | vùng chết (%) | DBD60 |
| FMaxA, FMaxB | lưu lượng lớn nhất hai van (Nm³/h) | DBD64, DBD68 |
| FSPA, FSPB | điểm đặt FIC (Nm³/h) | DBD72, DBD76 |
| FPVA, FPVB | FT-101A, FT-101B (Nm³/h) | DBD80, DBD84 |
| FKp | hệ số P của FIC | DBD88 |
| OUTA, OUTB | độ mở FCV-101A/B (%) | DBD92, DBD96 |

### OB30 "Loop101" (100 ms)
${code('scl', SCL_L32)}

${code('scl', SCL_L32_OUT)}

### Chọn thông số (máy R-101)
Hệ số tích phân của quá trình: 1 % độ mở FCV-101A ≈ 1,2 Nm³/h; khí trong bồn ≈ 0,55 m³ → dP/dt ≈ 1,013·1,2/3600/0,55 ≈ **0,6 mbar/s cho mỗi %**. Muốn hằng số thời gian vòng kín ≈ 5 s: Kp ≈ 1/(0,0006·5) ≈ **300 %/bar**; Kd ≈ 40 %·s/bar; lọc Tf = 0,3 s; FKp ≈ 0,3 %/(Nm³/h); DB = 1 %.

Kết quả: 1 → 3 bar bằng FCV-101A; 3 → 4 bar vọt lố < 0,2 bar; 4 → 2,5 bar xả bằng FCV-101B; mở V-1 (mức dâng nén khí) áp lệch < 0,2 bar.`,
      },
      {
        title: 'Câu 3.2 — Giao diện và chương trình C# cho vòng 101',
        body: `Giao diện cần có: **thiết lập** PSP, PKp, PKd, FKp, DB (kiểm tra giới hạn trước khi ghi: PSP < 7,5 bar vì van an toàn mở ở 8 bar); **giám sát** P, u của PIC, chế độ đang chạy (NẠP / XẢ / GIỮ), điểm đặt và lưu lượng đo hai FIC, đồ thị P – PSP – u.

![Giao diện mẫu vòng 101](assets/lectures/hmi-loop101.svg)

${code('csharp', CS_L32)}

Lưu đồ phần mềm giống Câu 1.4 (kết nối → timer đọc → cập nhật → ghi khi người dùng nhấn). Đọc **một khối byte** (ReadBytes 100 byte) thay vì 7 lần Read riêng: mỗi lần Read là một vòng hỏi–đáp qua mạng.`,
      },
      {
        title: 'Lỗi thường gặp',
        body: `- Viết e = SP − PV cho PIC rồi giữ quy ước "u < 0 nạp" → **ngược dấu**: áp thấp lại đi xả. Kiểm tra bằng một câu: *áp thấp hơn SP thì u phải âm*.
- Không có vùng chết / không ép FSP của nhánh kia về 0 → hai van cùng mở (máy R-101 ghi cảnh báo "lãng phí khí").
- FIC dùng P thuần không độ lệch → lưu lượng không bao giờ tới điểm đặt.
- Khâu D lấy theo sai lệch → giật van khi đổi PSP; khâu D không lọc → van rung.
- Quên giới hạn POUT ±100 % và OUT 0..100 %.`,
      },
    ],
    quiz: [
      { q: 'Áp trong bồn 2,0 bar, PSP = 3,0 bar. Với quy ước của đề, u của PIC phải…', options: ['Dương → FIC-101B xả', 'Âm → FIC-101A nạp N2', 'Bằng 0'], answer: 1, explain: 'Áp thấp cần nạp → u < 0 → nhánh FIC-101A. Do đó PIC tác động nghịch: e = PV − SP.' },
      { q: 'Vì sao bộ PD (không I) vẫn đưa áp về đúng PSP khi đổi điểm đặt?', options: ['Vì Ts nhỏ', 'Vì áp suất bình kín là quá trình tích phân', 'Vì có vòng FIC'], answer: 1, explain: 'Không nạp/xả thì áp đứng yên: chỉ cân bằng khi u ≈ 0, tức e ≈ 0.' },
      { q: 'Phản ứng sinh khí liên tục 15 Nm³/h, PKp = 300 %/bar, FMaxB = 120 Nm³/h. Sai lệch áp xác lập khoảng?', options: ['0', '≈ 0,04 bar', '≈ 1 bar'], answer: 1, explain: 'Cần FSPB = 15 → u = 12,5 % → e = 12,5/300 ≈ 0,04 bar (+ vùng chết).' },
      { q: 'FIC-101A dùng OUT = Kp·(FSP − FPV) với Kp = 0,3. FSP = 30 Nm³/h, van tuyến tính 1,2 Nm³/h mỗi %. Lưu lượng xác lập?', options: ['30 Nm³/h', '≈ 8 Nm³/h', '0'], answer: 1, explain: 'Q = 1,2·0,3·(30 − Q) → Q ≈ 7,9. Vì vậy cần độ lệch FSP/FMax·100.' },
    ],
  },

  L33: {
    durationMin: 70,
    outcomes: [
      { code: 'L33.1', text: 'Câu 2.1: thiết kế card STM32 — mạch vào 4–20 mA (ADC 12 bit), mạch ra 4–20 mA (DAC 12 bit + V/I), PWM cách ly, RS232; tính độ phân giải ≥ 10 bit.' },
      { code: 'L33.2', text: 'Thiết kế giao thức trên khung "@ CMD(3) DATA(10) \\r\\n": bảng lệnh, phản hồi, mã lỗi; kiểm tra băng thông 57600 bps với Ts = 100 ms.' },
      { code: 'L33.3', text: 'Câu 2.2: viết firmware HAL — cấu hình ngoại vi, đọc ngõ vào/xuất ngõ ra, truyền dữ liệu, xử lý khung nhận bằng ngắt.' },
      { code: 'L33.4', text: 'Câu 2.3–2.4: viết lớp C# giao tiếp card và chương trình giám sát vòng 100, 102 (PD chạy trên máy tính).' },
    ],
    sections: [
      {
        title: '1. Kiến trúc Bài 2',
        body: `Khác Bài 1: không có PLC. **Máy tính** chạy giao diện **và** bộ điều khiển; card chỉ là bộ I/O từ xa:

| Tầng | Nhiệm vụ |
|---|---|
| Cảm biến / van | LIT-100, PT-101, TT-102, FT-101A/B (4–20 mA); FCV-101A/B, V-1, V-2 (4–20 mA); TCV-102 (PWM) |
| **Card STM32** | Đổi 4–20 mA ↔ số; nhận lệnh, trả dữ liệu theo khung; trạng thái an toàn khi mất liên lạc |
| RS232 57600-N-8-1 | MAX3232 ↔ cổng COM (hoặc cáp USB–RS232) |
| **Máy tính (C#)** | Câu 2.3: hàm giao tiếp; Câu 2.4: vòng 100 (giám sát mức, khóa V-1) và vòng 102 (PD, Ts = 100 ms), giao diện |

Lab **L33**: card STM32 **ảo** gắn vào bồn R-101; bạn gõ khung lệnh ở terminal và chạy phần mềm giám sát "máy tính" để thấy từng khung đi trên dây.`,
      },
      {
        title: 'Câu 2.1 — Thiết kế card',
        body: `### Ngõ vào, ngõ ra của card
| Loại | Kênh | Thiết bị | Mạch xử lý |
|---|---|---|---|
| AI 4–20 mA | AI1..AI5 | LIT-100, PT-101, TT-102, FT-101A, FT-101B | PTC + TVS → shunt 150 Ω → RC → đệm → ADC 12 bit |
| AO 4–20 mA | AO1..AO4 | FCV-101A, FCV-101B, V-1, V-2 | DAC 12 bit (MCP4728) → V/I (op-amp + BJT, Rs 100 Ω) |
| PWM | PWM1 | TCV-102 | TIM3 → PC817 (cách ly) → SSR → HEAT PAD |
| Truyền thông | — | Máy tính | USART1 → MAX3232 → DB9 |

### Chọn vi điều khiển: STM32F103C8T6
- ADC **12 bit** (≥ 10 bit đề yêu cầu), 10 kênh, có DMA → đọc 5 kênh liên tục không tốn CPU.
- **Không có DAC** → dùng **MCP4728** (4 kênh DAC 12 bit, I2C, Vref nội 2,048 V) — một IC đủ 4 van.
- TIM3 phát PWM; USART1 cho RS232; giá rẻ, phổ biến (board "Blue Pill"). Có thể thay bằng STM32F407 (2 DAC nội) nhưng vẫn thiếu 2 kênh AO.

![Sơ đồ khối card](assets/lectures/card-block.svg)

### Mạch ngõ vào
![Mạch vào 4–20 mA](assets/lectures/card-ai.svg)

Độ phân giải đo: span 2978 mức → LIT-100: 100 %/2978 ≈ **0,034 %**; TT-102: 150/2978 ≈ **0,05 °C**. Shunt 150 Ω chọn để 20 mA = 3,0 V < 3,3 V (còn chỗ cho vượt dải tới 22 mA); transmitter 2 dây cần ≥ 12 V → nguồn vòng 24 V − 3 V = 21 V còn dư.

### Mạch ngõ ra
![Mạch ra 4–20 mA và PWM](assets/lectures/card-ao.svg)

### Linh kiện chính
| Linh kiện | Vai trò |
|---|---|
| STM32F103C8T6 + thạch anh 8 MHz | Vi điều khiển 72 MHz |
| R 150 Ω 0,1 % ×5, MCP6004, TVS SMBJ5.0A, PTC 50 mA | Ngõ vào 4–20 mA |
| MCP4728 | DAC 4 × 12 bit, Vref 2,048 V |
| LM358 ×2, BD139 ×4, R 100 Ω 0,1 % ×4 | Bộ V/I 4–20 mA |
| PC817 + MOSFET, SSR DC/AC 25 A | PWM gia nhiệt cách ly |
| MAX3232 + 4 tụ 0,1 µF, DB9 | RS232 |
| LM2596 (24 → 5 V), AMS1117-3.3 | Nguồn |`,
      },
      {
        title: '2. Giao thức truyền khung',
        body: `Khung **16 byte ASCII**, cố định theo đề:

| Byte | 0 | 1–3 | 4–13 | 14 | 15 |
|---|---|---|---|---|---|
| Nội dung | \`@\` | COMMAND | DATA = **kênh (2 chữ số) + giá trị (8 chữ số)** | \`\\r\` | \`\\n\` |

| Lệnh | Máy tính gửi | Card trả lời | Ý nghĩa |
|---|---|---|---|
| CON | \`@CON0000000000\` | \`@CONSTM32F103C\` | Kiểm tra kết nối, nhận dạng card |
| RAI | \`@RAI0300000000\` | \`@RAI0300002235\` | Đọc AI kênh 03 (TT-102) — mã ADC 0..4095 |
| RAA | \`@RAA0000000000\` | 5 khung \`@RAI01…\` … \`@RAI05…\` | Đọc cả 5 ngõ vào |
| WAO | \`@WAO0300002400\` | lặp lại khung (ACK) | AO kênh 03 (V-1) = mã DAC 2400 (= 12 mA = 50 %) |
| PWM | \`@PWM0100000500\` | lặp lại khung | TCV-102 = 500 ‰ = 50,0 % |
| RST | \`@RST0000000000\` | \`@RST0000000000\` | Về trạng thái an toàn |
| ERR | — | \`@ERR00000000nn\` | 01 sai định dạng, 02 lệnh lạ, 03 kênh sai, 04 giá trị ngoài dải |

Kênh AI: 01 LIT-100 · 02 PT-101 · 03 TT-102 · 04 FT-101A · 05 FT-101B. Kênh AO: 01 FCV-101A · 02 FCV-101B · 03 V-1 · 04 V-2.

Quy đổi: AI \`PV = Min + (mã − 745)/(3723 − 745)·(Max − Min)\`; AO \`mã = 800 + %·32\` (4 mA = 800, 20 mA = 4000).

### Băng thông
57600-N-8-1: mỗi byte 10 bit → 5760 byte/s → **1 khung = 2,78 ms**. Một chu kỳ 100 ms của vòng 102: RAA + 5 RAI + 3 lệnh ghi (V-1, V-2, PWM) + 3 ACK = 12 khung ≈ **33 ms** < 100 ms → đủ, còn dư cho FCV-101A/B nếu làm cả vòng 101.

### An toàn
Card tự về **trạng thái an toàn** (mọi van 4 mA = đóng, PWM = 0) khi không nhận khung nào trong 2 s (máy tính treo, rút cáp).`,
      },
      {
        title: 'Câu 2.2 — Firmware',
        body: `### Cấu hình ngoại vi (STM32CubeMX)
| Ngoại vi | Cấu hình | Chân |
|---|---|---|
| RCC | HSE 8 MHz, PLL ×9 → 72 MHz | PD0/PD1 |
| ADC1 | Scan 5 kênh IN0..IN4, Continuous, DMA Circular, 239,5 cycles | PA0..PA4 |
| I2C1 | Fast mode 400 kHz (MCP4728) | PB6/PB7 |
| TIM3 CH1 | PWM, PSC = 7199, ARR = 9999 → 1 Hz, CCR1 = duty·10 | PA6 |
| USART1 | 57600, 8 bit, None, 1 stop; NVIC USART1 global interrupt | PA9/PA10 |
| GPIO | LED trạng thái | PC13 |

Ý tưởng: ADC + DMA đọc liên tục → mảng \`adcBuf\` luôn mới; ngắt UART chỉ **gom byte**, đủ 16 byte đúng khung thì đặt cờ; vòng lặp chính xử lý khung và trả lời; quá 2 s không có khung → an toàn.

![Lưu đồ firmware](assets/lectures/card-fw-flow.svg)

${code('c', C_FW)}

Trong \`main()\`: sau các \`MX_…_Init()\` gọi \`Card_Init()\`; trong \`while (1)\` gọi \`Card_Loop()\`.`,
      },
      {
        title: 'Câu 2.3 — Hàm giao tiếp máy tính ↔ card (C#)',
        body: `${code('csharp', CS_CARD)}

Điểm chấm: mở cổng đúng 57600-N-8-1; **chờ phản hồi có giới hạn thời gian** (không treo giao diện khi rút cáp); ghép khung từ luồng byte (một lần DataReceived có thể chứa nửa khung hoặc nhiều khung); kiểm tra ACK.`,
      },
      {
        title: 'Câu 2.4 — Chương trình giám sát vòng 100 và 102',
        body: `Giao diện: chọn cổng COM, Kết nối; **vòng 100** — thanh mức, giá trị %, đèn LAH-100, ô đặt LH; **V-1, V-2** — thanh trượt 0–100 %; **vòng 102** — TSP, Kp, Kd, nhiệt độ, PWM, đồ thị T/TSP/PWM; nhật ký khung truyền.

![Lưu đồ phần mềm giám sát](assets/lectures/card-pc-flow.svg)

${code('csharp', CS_PC)}

So với Bài 1: bộ PD giờ **chạy trên máy tính** nên chu kỳ timer **chính là Ts** — Windows Forms Timer không chính xác (±15 ms); bài làm tốt dùng \`System.Diagnostics.Stopwatch\` đo Ts thật hoặc một luồng riêng. Lab L33 có sẵn phần mềm này (chạy trong trình duyệt) để bạn quan sát từng khung.`,
      },
    ],
    quiz: [
      { q: '4–20 mA qua shunt 150 Ω vào ADC 12 bit, Vref 3,3 V. Mã ADC ở 20 mA?', options: ['4095', '≈ 3723', '≈ 2978'], answer: 1, explain: '20 mA·150 Ω = 3,0 V → 3,0/3,3·4095 ≈ 3723.' },
      { q: 'Một khung 16 byte ở 57600-N-8-1 mất bao lâu?', options: ['≈ 0,28 ms', '≈ 2,8 ms', '≈ 28 ms'], answer: 1, explain: '16 byte × 10 bit = 160 bit; 160/57600 ≈ 2,78 ms.' },
      { q: 'Vì sao không xử lý khung ngay trong ngắt UART?', options: ['Vì HAL không cho phép', 'ISR phải ngắn; trả lời (truyền 16 byte ≈ 2,8 ms) trong ISR làm mất byte kế tiếp', 'Vì DMA đang dùng'], answer: 1, explain: 'Ở 57600 bps byte tới mỗi 174 µs; ISR chỉ gom byte, đặt cờ.' },
      { q: 'Muốn V-1 mở 25 % (4–20 mA, mã 800..4000). Khung đúng?', options: ['@WAO0300001600', '@WAO0300000025', '@WAO0100001600'], answer: 0, explain: '800 + 25·32 = 1600; kênh 03 là V-1.' },
      { q: 'Rút cáp RS232 khi gia nhiệt đang 80 %. Firmware tốt sẽ…', options: ['Giữ nguyên 80 %', 'Sau 2 s tự về an toàn: PWM = 0, mọi van 4 mA', 'Reset vi điều khiển'], answer: 1, explain: 'Watchdog liên lạc: lastFrameTick quá 2 s → Safe_State().' },
    ],
  },
};
