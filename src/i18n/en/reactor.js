// English for Part 7 — final-exam review EE3017, paper 2222: reactor R-101
// (src/sim/machines/reactor.js, src/labs/processReactor.js, src/labs/lecturesReactor.js).
// Code blocks keep the same code and the same number of lines as the Vietnamese ones; only comments
// and user-facing string literals are translated.

const code = (lang, src) => '```' + lang + '\n' + src.replace(/^\n/, '').replace(/\s+$/, '') + '\n```';

export const MACHINES_EN_REACTOR = {
  reactor: {
    title: 'Reactor R-101 — level, N2 pressure, temperature',
    summary: '1 m³ reactor vessel (EE3017 exam, paper 2222). Loop 100: LIT-100 monitors the level. Loop 101: PT-101 → PIC-101 (PD) in cascade with two controllers FIC-101A (P, feeds Nitrogen through FCV-101A) and FIC-101B (P, vents to VENT through FCV-101B) — PIC output < 0 feeds gas, > 0 vents gas. Loop 102: TT-102 → TIC-102 (PD) → TCV-102 (PWM 0–100 %) driving the heat pad. Valves V-1 (hot water in) and V-2 (out to the user) are normally closed, 4–20 mA, set manually from the HMI. Every controller samples at 100 ms.',
    io: {
      LIT100: 'LIT-100 level (SM 1231 AI ch0, 4–20 mA): 0..27648 = 0..100 %',
      PT101: 'PT-101 vessel pressure (AI ch1, 4–20 mA): 0..27648 = 0..10 bar',
      TT102: 'TT-102 temperature (AI ch2, 4–20 mA): 0..27648 = 0..150 °C',
      FT101A: 'FT-101A N2 feed flow (AI ch3, 4–20 mA): 0..27648 = 0..150 Nm³/h',
      FT101B: 'FT-101B VENT gas flow (AI ch4, 4–20 mA): 0..27648 = 0..150 Nm³/h',
      H_LevelHi: 'High-level alarm lamp/horn LAH-100',
      FCV101A: 'FCV-101A N2 feed valve (SM 1232 AQ ch0, 4–20 mA): 0..27648 = 0..100 %',
      FCV101B: 'FCV-101B VENT valve (AQ ch1, 4–20 mA): 0..27648 = 0..100 %',
      V1: 'V-1 hot water inlet valve, normally closed (AQ ch2, 4–20 mA): 0..27648 = 0..100 %',
      V2: 'V-2 valve to the user, normally closed (AQ ch3, 4–20 mA): 0..27648 = 0..100 %',
      TCV102: 'TCV-102 PWM1 pulse width (pin %Q0.4) for the heat pad: 0..100 = 0..100 %',
    },
    buttons: { ColdWater: 'Hot water cools down (70 → 40 °C)', N2Low: 'Nitrogen supply pressure drops 50 %', GasLoad: 'Reaction produces gas (+15 Nm³/h)' },
    faults: {
      ttFail: 'TT-102 wire break (AI reads 32767)',
      ptFail: 'PT-101 wire break (AI reads 32767)',
      fcvAStuck: 'Valve FCV-101A stuck at 0 %',
      heaterOpen: 'Heat pad open circuit (no heat)',
    },
  },
};

export const EXACT_REACTOR = {
  /* ---- trend labels / event log (reactor.js) ---- */
  'Áp suất ×10': 'Pressure ×10',
  'Nhiệt độ': 'Temperature',
  'FCV-101A và FCV-101B cùng mở — nạp N2 rồi xả thẳng ra VENT, lãng phí khí (cần phân dải split-range)': 'FCV-101A and FCV-101B open together — N2 is fed and vented straight to VENT, wasting gas (split range needed)',
  'BỒN ĐẦY — chất lỏng tràn vào đường khí, PLC không khóa V-1 khi mức cao': 'VESSEL FULL — liquid overflows into the gas line, the PLC did not lock V-1 at high level',
  'Tấm gia nhiệt chạy khi bồn gần cạn — quá nhiệt cục bộ (cần khóa TCV-102 khi mức thấp)': 'Heat pad running with the vessel almost empty — local overheating (TCV-102 must be locked at low level)',

  /* ---- grading L31 ---- */
  'Chu kỳ lấy mẫu đúng đề: OB ngắt chu kỳ 100 ms và "Ctrl".Ts = 0,1 s': 'Sampling time as specified: cyclic interrupt OB 100 ms and "Ctrl".Ts = 0.1 s',
  'Chuẩn hóa analog: "Ctrl".L (%), "Ctrl".P (bar), "Ctrl".T (°C)': 'Analog scaling: "Ctrl".L (%), "Ctrl".P (bar), "Ctrl".T (°C)',
  'V-1, V-2 xuất 4–20 mA theo "Ctrl".V1_SP / V2_SP (đặt từ giao diện)': 'V-1, V-2 output 4–20 mA from "Ctrl".V1_SP / V2_SP (set from the HMI)',
  'TIC-102: vọt lố ≤ 4 °C khi TSP 60 → 80 °C': 'TIC-102: overshoot ≤ 4 °C for TSP 60 → 80 °C',
  'TIC-102: vào dải ±2 °C trong 150 s': 'TIC-102: within ±2 °C in 150 s',
  'TIC-102: sai lệch tĩnh ≤ 1,5 °C (bộ PD cần độ lệch U0 phù hợp)': 'TIC-102: steady-state error ≤ 1.5 °C (the PD controller needs a suitable bias U0)',
  'Ngõ ra PWM êm khi xác lập (σ < 6 %) — lọc trước khâu D': 'Smooth PWM output at steady state (σ < 6 %) — filter before the D term',
  'Mức vượt mức an toàn LH = 80 %: khóa V-1 (dù V1_SP = 100 %) và bật H_LevelHi; mức không vượt 83 %': 'Level above the safe level LH = 80 %: V-1 locked (even with V1_SP = 100 %) and H_LevelHi on; level stays ≤ 83 %',
  'V-1 vẫn mở hoặc H_LevelHi tắt khi mức > 81 %': 'V-1 still open or H_LevelHi off with level > 81 %',
  'Mức xuống dưới LH − LHyst: bỏ khóa, V-1 lại theo V1_SP, H_LevelHi tắt': 'Level below LH − LHyst: lock released, V-1 follows V1_SP again, H_LevelHi off',
  'V-1 không mở lại khi mức đã thấp': 'V-1 does not reopen once the level is low',
  'Mức < LL = 15 %: tắt TCV-102 (không gia nhiệt khi bồn gần cạn)': 'Level < LL = 15 %: TCV-102 off (no heating with the vessel almost empty)',
  'Mức không xuống dưới 13 %': 'Level did not fall below 13 %',
  'TCV102 vẫn > 0 khi mức < 13 %': 'TCV102 still > 0 with level < 13 %',
  'Không xuất van / PWM trước khi nhấn Start': 'No valve / PWM output before Start is pressed',
  'Có ngõ ra bật trước khi nhấn Start': 'An output was on before Start was pressed',

  /* ---- grading L32 ---- */
  'Chuẩn hóa FT-101A / FT-101B (Nm³/h) và PT-101 (bar)': 'Scaling of FT-101A / FT-101B (Nm³/h) and PT-101 (bar)',
  'Áp thấp hơn SP (u < 0): mở FCV-101A nạp N2, FCV-101B đóng': 'Pressure below SP (u < 0): FCV-101A opens to feed N2, FCV-101B closed',
  'Đạt PSP = 3,0 bar (±0,06 bar) — PD trên quá trình tích phân không có sai lệch tĩnh': 'Reaches PSP = 3.0 bar (±0.06 bar) — PD on an integrating process has no steady-state error',
  'PSP 3 → 4 bar: vọt lố ≤ 0,2 bar': 'PSP 3 → 4 bar: overshoot ≤ 0.2 bar',
  'PSP 3 → 4 bar: vào dải ±0,06 bar trong 40 s': 'PSP 3 → 4 bar: within ±0.06 bar in 40 s',
  'PSP 4 → 2,5 bar (u > 0): xả qua FCV-101B, FCV-101A đóng; vào ±0,06 bar trong 40 s': 'PSP 4 → 2.5 bar (u > 0): vent through FCV-101B, FCV-101A closed; within ±0.06 bar in 40 s',
  'Nhiễu: nạp V-1 60 % (mức dâng) lệch ≤ 0,2 bar; phản ứng sinh khí +15 Nm³/h: sau 30 s lệch ≤ 0,2 bar': 'Disturbances: filling via V-1 at 60 % (rising level) deviation ≤ 0.2 bar; reaction gas +15 Nm³/h: deviation ≤ 0.2 bar after 30 s',
  'FIC-101B (bộ P + bias) bám điểm đặt lưu lượng khi xả ổn định: sai lệch trung bình < 2 Nm³/h': 'FIC-101B (P + bias) tracks the flow setpoint while venting steadily: mean error < 2 Nm³/h',
  'FIC-101B không nhận điểm đặt khi có khí sinh ra (FSPB ≈ 0)': 'FIC-101B gets no setpoint while gas is produced (FSPB ≈ 0)',
  'Không bao giờ mở đồng thời FCV-101A và FCV-101B (> 5 % quá 1 s)': 'FCV-101A and FCV-101B never open together (> 5 % for more than 1 s)',
  'Không mở van khí trước khi nhấn Start': 'No gas valve opens before Start is pressed',
  'Có van mở trước khi nhấn Start': 'A valve was open before Start was pressed',
};

export const PATTERNS_REACTOR = [
  ['Van an toàn PSV mở ở {0} bar — áp suất vượt {1} bar', 'Safety valve PSV opened at {0} bar — pressure above {1} bar'],
  ['Nhiệt độ bồn {0} °C — quá nhiệt', 'Vessel temperature {0} °C — overheating'],
  ['L = {0} (thật {1}), P = {2} (thật {3}), T = {4} (thật {5})', 'L = {0} (actual {1}), P = {2} (actual {3}), T = {4} (actual {5})'],
  ['FPVA = {0} (thật {1}), P = {2} (thật {3})', 'FPVA = {0} (actual {1}), P = {2} (actual {3})'],
  ['Sai lệch trung bình 30 s cuối {0} °C', 'Mean error over the last 30 s {0} °C'],
  ['Mức cao nhất {0} % — chưa tới 80 %?', 'Max level {0} % — did not reach 80 %?'],
  ['Mức cao nhất {0} %', 'Max level {0} %'],
  ['FCV-101A trung bình {0} %, FCV-101B lớn nhất {1} %', 'FCV-101A mean {0} %, FCV-101B max {1} %'],
  ['Áp suất cuối {0} bar', 'Final pressure {0} bar'],
  ['FCV-101B lớn nhất {0} %, FCV-101A lớn nhất {1} %, xác lập {2} s', 'FCV-101B max {0} %, FCV-101A max {1} %, settling {2} s'],
  ['Lệch lớn nhất khi nạp nước {0} bar; lệch khi sinh khí {1} bar', 'Max deviation while filling water {0} bar; deviation with gas production {1} bar'],
  ['Sai lệch trung bình {0} Nm³/h', 'Mean error {0} Nm³/h'],
  ['Hai van cùng mở {0} s', 'Both valves open for {0} s'],
];

const SAFE = 'Start (Auto, Stop and Emergency stop not pressed) starts control; Stop/Emergency stop close every valve (normally closed), PWM = 0; releasing Emergency stop does not restart.';

export const LABS_EN_REACTOR = {
  L31: {
    title: 'Exam review Problem 1: PLC S7-1200 — I/O, level monitoring, temperature loop 102 (PD + PWM)',
    objectives: ['Q 1.1: choose the I/O and expansion modules, draw the 4–20 mA wiring diagram, assign memory addresses', 'Q 1.2: level monitoring, lock V-1 when the level exceeds the safe level', 'Q 1.3: loop 102 — discrete PD controller with Ts = 100 ms in OB30, PWM output', 'Q 1.4: prepare the DB for the C# monitoring software (S7 protocol)'],
    tasks: [
      'Q 1.1 — look at the tag table (already configured): LIT-100, PT-101, TT-102, FT-101A, FT-101B into SM 1231 AI8; FCV-101A, FCV-101B, V-1, V-2 out of SM 1232 AQ4; TCV-102 is PWM1 (%QW1000). Draw the wiring diagram as in the lecture.',
      'Scaling: "Ctrl".L (%), "Ctrl".P (bar), "Ctrl".T (°C).',
      'Q 1.2 — L ≥ LH (80 %) → LevelHi, H_LevelHi, "V1" := 0 however large V1_SP is; L ≤ LH − LHyst → V-1 follows V1_SP again. V-2 follows V2_SP.',
      'Q 1.3 — OB30 "TIC102" (100 ms): filter TT-102, PD with bias U0, TOUT 0..100 %; Main outputs "TCV102" := REAL_TO_INT(TOUT). L < LL → TOUT = 0.',
      'TIC-102 requirements: TSP 60 → 80 °C with overshoot ≤ 4 °C, within ±2 °C in 150 s, steady-state error ≤ 1.5 °C.',
      'Q 1.4 — open the HMI tab and the watch table: these are the DB variables the C# program reads/writes over S7 (DB1, "Optimized block access" off).',
      SAFE,
    ],
    hints: ['Thermal model: steady state T = 30 + 1·u (°C, u = % PWM), τ ≈ 60 s at 50 % level, dead time ≈ 2 s. A sensible bias: U0 = (TSP − 30)/1.', 'Suggested tuning: Kp ≈ 8 %/°C, Kd ≈ 40 %·s/°C, Tf ≈ 1 s. Without a filter the D term amplifies noise at Ts = 100 ms.', 'The grader changes V1_SP / V2_SP like an operator on the HMI.'],
  },
  L32: {
    title: 'Exam review Problem 3: pressure loop 101 — cascade PIC (PD) → FIC-101A/B (P), split range',
    objectives: ['Q 3.1: algorithm flowchart + PLC program for loop 101: cascade control + split range', 'Reverse-acting PIC: u < 0 feeds N2 through FIC-101A, u > 0 vents through FIC-101B', 'PD controller on an integrating process (closed-vessel pressure) and P controller with bias for the flow loops', 'Q 3.2: C# HMI to set up and monitor loop 101'],
    tasks: [
      'Main already contains scaling, start/stop, V-1/V-2, the high-level lock and the outputs "FCV101A"/"FCV101B" from OUTA/OUTB.',
      'OB30 "Loop101" (100 ms): PIC-101 PD → POUT (−100..+100 %) → split range with dead band → FSPA / FSPB → FIC-101A / FIC-101B P controllers → OUTA / OUTB.',
      'Requirements: from 1 bar up to PSP = 3 bar using FCV-101A; 3 → 4 bar with overshoot ≤ 0.2 bar, settling 40 s; 4 → 2.5 bar venting through FCV-101B; the two valves are never open together.',
      'Disturbances: filling with hot water (rising level compresses the gas) and "Reaction produces gas" — pressure deviation ≤ 0.2 bar.',
      'Experiment: PKd = 0 — what happens? Why does PD (no I) remove the error after a setpoint change but leave an error while gas is produced continuously?',
      SAFE,
    ],
    hints: ['With no feed/vent the pressure stays still → integrating process: 1 % opening of FCV-101A ≈ 1.2 Nm³/h ≈ 0.7 mbar/s at 50 % level.', 'Suggested: PKp ≈ 300 %/bar, PKd ≈ 40 %·s/bar, Tf ≈ 0.3 s; FKp ≈ 0.3 %/(Nm³/h), DB ≈ 1 %.', 'A pure P FIC (no bias) never reaches its setpoint: OUT = Kp·e needs e ≠ 0 to open the valve.'],
  },
  L33: {
    title: 'Exam review Problem 2: STM32 card + RS232 57600-N-8-1, monitoring software for loops 100 and 102',
    objectives: ['Q 2.1: card design — 5 inputs 4–20 mA, 4 outputs 4–20 mA, 1 PWM output, RS232, ADC/DAC ≥ 10 bit', 'Q 2.2: STM32 firmware (HAL): ADC + DMA, external DAC, PWM, UART interrupt, handling @CMD…\\r\\n frames', 'Q 2.3: C# functions to open the connection, read inputs, write outputs', 'Q 2.4: monitoring software for loops 100 and 102 (PD running on the computer)'],
    tasks: [
      'Connect the virtual COM port (57600-N-8-1) to the virtual STM32 card attached to vessel R-101.',
      'Type command frames in the terminal: @CON0000000000 (connect), @RAI0300000000 (read TT-102), @RAA0000000000 (read all 5 inputs), @WAO0300002400 (V-1 = 50 %), @PWM0100000500 (TCV-102 = 50 %) — watch the replies, the TX/RX lamps and the valves on the P&ID.',
      'Start the monitoring software: loop 100 (level, V-1 lock) and loop 102 (PD, Ts = 100 ms) run on the "computer" — talking to the card only through frames.',
      'Match each frame in the log with the C# code and the firmware in the lecture.',
    ],
    hints: ['A frame is always 16 bytes: "@" + 3 command bytes + 10 data bytes + "\\r\\n".', '12-bit ADC: 4–20 mA through a 150 Ω resistor → 0.6–3.0 V → codes 745..3723.'],
  },
};

/* ------------------------------------------------------------------ */
/* Code used in the lectures (same code and line count as the original) */
/* ------------------------------------------------------------------ */

const SCL_L31_MAIN = String.raw`
// OB1 "Main" — Q 1.1 (scaling) + Q 1.2 (loop 100) + outputs
IF "Start" AND "Stop" AND "EStop" AND "AutoMan" THEN "Ctrl".Run := TRUE; END_IF;
IF NOT "Stop" OR NOT "EStop" THEN "Ctrl".Run := FALSE; END_IF;
"H_Run" := "Ctrl".Run;

// Scaling 0..27648 -> engineering units
"Ctrl".L := SCALE_X(MIN := 0.0, VALUE := NORM_X(MIN := 0, VALUE := "LIT100", MAX := 27648), MAX := 100.0);  // %
"Ctrl".P := SCALE_X(MIN := 0.0, VALUE := NORM_X(MIN := 0, VALUE := "PT101", MAX := 27648), MAX := 10.0);    // bar
"Ctrl".T := SCALE_X(MIN := 0.0, VALUE := NORM_X(MIN := 0, VALUE := "TT102", MAX := 27648), MAX := 150.0);   // °C

// Q 1.2 — level monitoring: alarm + V-1 lock, with hysteresis so the valve does not keep opening/closing
IF "Ctrl".L >= "Ctrl".LH THEN
  "Ctrl".LevelHi := TRUE;
ELSIF "Ctrl".L <= "Ctrl".LH - "Ctrl".LHyst THEN
  "Ctrl".LevelHi := FALSE;
END_IF;
"H_LevelHi" := "Ctrl".LevelHi;

// V-1, V-2: the operator sets % on the HMI; V-1 is locked at high level
IF "Ctrl".Run AND NOT "Ctrl".LevelHi THEN
  "V1" := REAL_TO_INT(LIMIT(MN := 0.0, IN := "Ctrl".V1_SP, MX := 100.0) * 276.48);
ELSE
  "V1" := 0;                       // 0 -> 4 mA -> normally closed valve fully closed
END_IF;
IF "Ctrl".Run THEN
  "V2" := REAL_TO_INT(LIMIT(MN := 0.0, IN := "Ctrl".V2_SP, MX := 100.0) * 276.48);
ELSE
  "V2" := 0;
END_IF;

// Q 1.3 — pulse width output for TCV-102 (PWM1, %QW1000, in percent)
IF "Ctrl".Run THEN "TCV102" := REAL_TO_INT("Ctrl".TOUT); ELSE "TCV102" := 0; END_IF;
`;

const SCL_L31_OB30 = String.raw`
// OB30 "TIC102" — Cyclic interrupt 100 ms. Discrete PD controller for temperature loop 102.
// 1) First-order low-pass filter (reduces noise before the D term)
"Ctrl".TPVf := "Ctrl".TPVf + "Ctrl".Ts / ("Ctrl".Tf + "Ctrl".Ts) * ("Ctrl".T - "Ctrl".TPVf);
// 2) Error and D term on PV (no kick when the setpoint changes)
"Ctrl".E := "Ctrl".TSP - "Ctrl".TPVf;
"Ctrl".D := -"Ctrl".Kd * ("Ctrl".TPVf - "Ctrl".TPVf1) / "Ctrl".Ts;
"Ctrl".TPVf1 := "Ctrl".TPVf;
// 3) Bias U0 from the static characteristic T = Ta + K·u (Ta = 30 °C, K = 1 °C/%)
"Ctrl".U0 := ("Ctrl".TSP - 30.0) / 1.0;
// 4) PD law + limits; heating locked when stopped or at low level (the heat pad must not run dry)
IF "Ctrl".Run AND "Ctrl".L >= "Ctrl".LL THEN
  "Ctrl".TOUT := LIMIT(MN := 0.0, IN := "Ctrl".U0 + "Ctrl".Kp * "Ctrl".E + "Ctrl".D, MX := 100.0);
ELSE
  "Ctrl".TOUT := 0.0;
END_IF;
`;

const CS_S7 = String.raw`
// Q 1.4 — Monitoring software for loop 102 (WinForms, .NET), S7.Net library (NuGet: S7netplus)
using S7.Net;
using S7.Net.Types;

public class CtrlDb                       // maps DB1 "Ctrl" (NOT optimized) — same order, same types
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
            if (!plc.IsConnected) throw new Exception("Cannot connect to the PLC");
            timerScan.Tick += TimerScan_Tick;
            timerScan.Start();
            lblStatus.Text = "Online";
        }
        catch (Exception ex) { MessageBox.Show(ex.Message, "Connection error"); }
    }

    private void TimerScan_Tick(object sender, EventArgs e)
    {
        try
        {
            plc.ReadClass(db, 1);                              // read the whole DB1 in one go
            lblT.Text   = db.T.ToString("0.0") + " °C";
            lblTSP.Text = db.TSP.ToString("0.0") + " °C";
            lblPWM.Text = db.TOUT.ToString("0.0") + " %";
            lblL.Text   = db.L.ToString("0.0") + " %";
            barLevel.Value = (int)Math.Max(0, Math.Min(100, db.L));
            lblLAH.BackColor = db.LevelHi ? Color.Red : Color.LimeGreen;     // loop 100
            chart1.Series["T"].Points.AddY(db.T);
            chart1.Series["TSP"].Points.AddY(db.TSP);
            chart1.Series["PWM"].Points.AddY(db.TOUT);
            if (chart1.Series["T"].Points.Count > 600)
                foreach (var s in chart1.Series) s.Points.RemoveAt(0);
        }
        catch (Exception ex) { lblStatus.Text = "Connection lost: " + ex.Message; }
    }

    private void btnWrite_Click(object sender, EventArgs e)       // set up loop 102 + V-1, V-2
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
// OB30 "Loop101" — Cyclic interrupt 100 ms. PIC-101 (PD) -> split range -> FIC-101A / FIC-101B (P)
// ---- PIC-101: REVERSE acting (high pressure -> u > 0 -> vent) ----
"Ctrl".PPVf := "Ctrl".PPVf + "Ctrl".Ts / ("Ctrl".Tf + "Ctrl".Ts) * ("Ctrl".P - "Ctrl".PPVf);
"Ctrl".PE := "Ctrl".PPVf - "Ctrl".PSP;
"Ctrl".PD := "Ctrl".PKd * ("Ctrl".PPVf - "Ctrl".PPVf1) / "Ctrl".Ts;
"Ctrl".PPVf1 := "Ctrl".PPVf;

IF "Ctrl".Run THEN
  "Ctrl".POUT := LIMIT(MN := -100.0, IN := "Ctrl".PKp * "Ctrl".PE + "Ctrl".PD, MX := 100.0);

  // ---- Split range with dead band ----
  IF "Ctrl".POUT < -"Ctrl".DB THEN                  // low pressure: feed Nitrogen
    "Ctrl".FSPA := -"Ctrl".POUT / 100.0 * "Ctrl".FMaxA;
    "Ctrl".FSPB := 0.0;
  ELSIF "Ctrl".POUT > "Ctrl".DB THEN                // high pressure: vent to VENT
    "Ctrl".FSPB := "Ctrl".POUT / 100.0 * "Ctrl".FMaxB;
    "Ctrl".FSPA := 0.0;
  ELSE                                               // inside the dead band: both valves closed
    "Ctrl".FSPA := 0.0;
    "Ctrl".FSPB := 0.0;
  END_IF;

  // ---- FIC-101A / FIC-101B: P controller + bias from the valve characteristic (feed-forward) ----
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
// OB1 — output of the two gas valves (0..27648 = 4..20 mA)
IF "Ctrl".Run THEN
  "FCV101A" := REAL_TO_INT(LIMIT(MN := 0.0, IN := "Ctrl".OUTA, MX := 100.0) * 276.48);
  "FCV101B" := REAL_TO_INT(LIMIT(MN := 0.0, IN := "Ctrl".OUTB, MX := 100.0) * 276.48);
ELSE
  "FCV101A" := 0; "FCV101B" := 0;
END_IF;
`;

const CS_L32 = String.raw`
// Q 3.2 — set up and monitor loop 101 (S7.Net). DB1 for loop 101 (not optimized):
//   P DBD6 · PSP DBD20 · PKp DBD32 · PKd DBD36 · POUT DBD56 · DB DBD60
//   FSPA DBD72 · FSPB DBD76 · FPVA DBD80 · FPVB DBD84 · FKp DBD88 · OUTA DBD92 · OUTB DBD96
private float ReadReal(int offset) => ((uint)plc.Read($"DB1.DBD{offset}")).ConvertToFloat();

private void TimerScan_Tick(object sender, EventArgs e)
{
    byte[] b = plc.ReadBytes(DataType.DataBlock, 1, 0, 100);    // one read for the whole loop 101
    float P    = S7.Net.Types.Real.FromByteArray(b.Skip(6).Take(4).ToArray());
    float PSP  = S7.Net.Types.Real.FromByteArray(b.Skip(20).Take(4).ToArray());
    float u    = S7.Net.Types.Real.FromByteArray(b.Skip(56).Take(4).ToArray());
    float FSPA = S7.Net.Types.Real.FromByteArray(b.Skip(72).Take(4).ToArray());
    float FSPB = S7.Net.Types.Real.FromByteArray(b.Skip(76).Take(4).ToArray());
    float FPVA = S7.Net.Types.Real.FromByteArray(b.Skip(80).Take(4).ToArray());
    float FPVB = S7.Net.Types.Real.FromByteArray(b.Skip(84).Take(4).ToArray());

    lblP.Text = P.ToString("0.00") + " bar";
    lblU.Text = u.ToString("0.0") + " %";
    lblMode.Text = u < 0 ? "FEED N2 (FIC-101A)" : u > 0 ? "VENT (FIC-101B)" : "HOLD (both valves closed)";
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
    if (psp < 0 || psp > 7.5f) { MessageBox.Show("PSP must be within 0 … 7.5 bar (PSV opens at 8 bar)"); return; }
    plc.Write("DB1.DBD20", psp);
    plc.Write("DB1.DBD32", float.Parse(txtPKp.Text));
    plc.Write("DB1.DBD36", float.Parse(txtPKd.Text));
    plc.Write("DB1.DBD88", float.Parse(txtFKp.Text));
    plc.Write("DB1.DBD60", float.Parse(txtDB.Text));
}
`;

const C_FW = String.raw`
/* Q 2.2 — Firmware for card R-101, STM32F103C8T6, HAL (STM32CubeIDE) */
#include "main.h"
#include <string.h>
#include <stdio.h>

#define N_AI   5            /* LIT-100, PT-101, TT-102, FT-101A, FT-101B  (PA0..PA4) */
#define N_AO   4            /* FCV-101A, FCV-101B, V-1, V-2  (MCP4728 channels A..D) */
#define DAC_4MA   800       /* 0.4 V / 2.048 V · 4096 -> 4 mA through Rs = 100 Ω      */
#define DAC_20MA  4000
#define MCP4728_ADDR (0x60 << 1)

extern ADC_HandleTypeDef  hadc1;
extern I2C_HandleTypeDef  hi2c1;
extern TIM_HandleTypeDef  htim3;
extern UART_HandleTypeDef huart1;

volatile uint16_t adcBuf[N_AI];          /* circular DMA writes continuously */
uint16_t aoCode[N_AO] = { DAC_4MA, DAC_4MA, DAC_4MA, DAC_4MA };
uint16_t pwmDuty = 0;                    /* 0..1000 = 0..100.0 %             */

static uint8_t  rxByte, rxBuf[16], rxFrame[16], rxIdx = 0;
static volatile uint8_t frameReady = 0;
static volatile uint32_t lastFrameTick = 0;

/* ---------- Start-up: call after MX_xxx_Init() ---------- */
void Card_Init(void)
{
    HAL_ADCEx_Calibration_Start(&hadc1);
    HAL_ADC_Start_DMA(&hadc1, (uint32_t *)adcBuf, N_AI);       /* scan 5 channels, continuous, circular */
    uint8_t vref = 0x8F;                                       /* Write VREF: all 4 channels use internal 2.048 V */
    HAL_I2C_Master_Transmit(&hi2c1, MCP4728_ADDR, &vref, 1, 10);
    AO_WriteAll();                                             /* every valve 4 mA = closed (normally closed) */
    HAL_TIM_PWM_Start(&htim3, TIM_CHANNEL_1);                  /* TIM3: PSC 7199, ARR 9999 -> 1 Hz */
    PWM_Write(0);
    HAL_UART_Receive_IT(&huart1, &rxByte, 1);
}

/* ---------- Read inputs / write outputs ---------- */
uint16_t AI_Read(uint8_t ch)              /* ch = 1..5, returns 12-bit ADC code 0..4095 */
{
    return (ch >= 1 && ch <= N_AI) ? adcBuf[ch - 1] : 0xFFFF;
}

void AO_WriteAll(void)                    /* MCP4728 Fast Write: 4 channels × 2 bytes */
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

/* ---------- Send to the computer: "@" + CMD(3) + DATA(10) + "\r\n" ---------- */
static void Send_Frame(const char *cmd, const char *data10)
{
    char tx[17];
    snprintf(tx, sizeof tx, "@%.3s%.10s\r\n", cmd, data10);
    HAL_UART_Transmit(&huart1, (uint8_t *)tx, 16, 20);         /* 16 bytes ≈ 2.8 ms at 57600 bps */
}
static void Send_Value(const char *cmd, uint32_t ch, uint32_t val)
{
    char d[11];
    snprintf(d, sizeof d, "%02lu%08lu", ch % 100, val % 100000000UL);
    Send_Frame(cmd, d);
}
static void Send_Error(uint32_t code) { Send_Value("ERR", 0, code); }

/* ---------- UART interrupt: only collect bytes, set a flag ---------- */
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

/* ---------- Handle data received from the computer ---------- */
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
    if (!memcmp(&f[1], "CON", 3)) {                 /* connect */
        Send_Frame("CON", "STM32F103C");
    } else if (!memcmp(&f[1], "RAI", 3)) {          /* read 1 input */
        if (ch < 1 || ch > N_AI) { Send_Error(3); return; }
        Send_Value("RAI", ch, AI_Read(ch));
    } else if (!memcmp(&f[1], "RAA", 3)) {          /* read all 5 inputs */
        for (uint32_t i = 1; i <= N_AI; i++) Send_Value("RAI", i, AI_Read(i));
    } else if (!memcmp(&f[1], "WAO", 3)) {          /* write 1 output 4–20 mA */
        if (ch < 1 || ch > N_AO) { Send_Error(3); return; }
        if (!AO_Write(ch, val)) { Send_Error(4); return; }
        Send_Value("WAO", ch, val);                 /* reply = echo of the frame (ACK) */
    } else if (!memcmp(&f[1], "PWM", 3)) {          /* TCV-102 pulse width */
        if (ch != 1) { Send_Error(3); return; }
        if (val > 1000) { Send_Error(4); return; }
        PWM_Write(val);
        Send_Value("PWM", ch, val);
    } else if (!memcmp(&f[1], "RST", 3)) {          /* back to the safe state */
        Safe_State();
        Send_Value("RST", 0, 0);
    } else {
        Send_Error(2);                              /* unknown command */
    }
}

void Safe_State(void)                               /* every valve 4 mA (closed), heating off */
{
    for (int i = 0; i < N_AO; i++) aoCode[i] = DAC_4MA;
    AO_WriteAll();
    PWM_Write(0);
}

/* ---------- Main loop ---------- */
void Card_Loop(void)                                /* called in the while(1) of main() */
{
    if (frameReady) { frameReady = 0; Frame_Process(rxFrame); }
    if (lastFrameTick && HAL_GetTick() - lastFrameTick > 2000) {   /* link lost for 2 s */
        Safe_State();
        lastFrameTick = 0;
    }
}
`;

const CS_CARD = String.raw`
// Q 2.3 — Computer ↔ card communication class (System.IO.Ports)
using System.IO.Ports;
using System.Text;
using System.Collections.Concurrent;

public class CardLink
{
    private readonly SerialPort sp = new SerialPort();
    private readonly StringBuilder rx = new StringBuilder();
    private readonly BlockingCollection<string> frames = new BlockingCollection<string>();
    public readonly int[] Ai = new int[6];           // ADC codes of channels 1..5 (0..4095)

    // ---- frame: "@" + CMD(3) + channel(2) + value(8) + "\r\n" = 16 bytes ----
    private static string Frame(string cmd, int ch, long val) => $"@{cmd}{ch:00}{val:00000000}\r\n";

    // ---- 1. Open the connection ----
    public bool Connect(string port)
    {
        sp.PortName = port; sp.BaudRate = 57600;
        sp.Parity = Parity.None; sp.DataBits = 8; sp.StopBits = StopBits.One;
        sp.Encoding = Encoding.ASCII; sp.NewLine = "\r\n";
        sp.DataReceived += OnData;
        sp.Open();
        sp.DiscardInBuffer();
        sp.Write(Frame("CON", 0, 0));
        return frames.TryTake(out string f, 500) && f.StartsWith("@CON");   // wait 500 ms for the reply
    }
    public void Disconnect() { if (sp.IsOpen) { sp.Write(Frame("RST", 0, 0)); sp.Close(); } }

    // receive bytes -> assemble 16-byte frames (SerialPort background thread)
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

    // ---- 2. Read the inputs ----
    public int ReadInput(int ch)
    {
        sp.Write(Frame("RAI", ch, 0));
        if (frames.TryTake(out string f, 200) && f.StartsWith("@RAI"))
            return Ai[ch] = int.Parse(f.Substring(6, 8));
        throw new TimeoutException($"Card did not answer RAI{ch:00}");
    }
    public void ReadAllInputs()                       // 1 command @RAA -> 5 frames @RAI
    {
        sp.Write(Frame("RAA", 0, 0));
        for (int i = 0; i < 5; i++)
        {
            if (!frames.TryTake(out string f, 200)) throw new TimeoutException("RAA");
            int ch = int.Parse(f.Substring(4, 2));
            Ai[ch] = int.Parse(f.Substring(6, 8));
        }
    }

    // ---- 3. Write the outputs ----
    public bool WriteAO(int ch, double percent)       // ch 1..4: FCV-101A, FCV-101B, V-1, V-2
    {
        int code = (int)Math.Round(800 + Math.Max(0, Math.Min(100, percent)) / 100.0 * 3200);   // 4..20 mA
        sp.Write(Frame("WAO", ch, code));
        return frames.TryTake(out string f, 200) && f == $"@WAO{ch:00}{code:00000000}";        // ACK = echo
    }
    public bool WritePWM(double percent)              // TCV-102: 0..100 % -> 0..1000
    {
        int duty = (int)Math.Round(Math.Max(0, Math.Min(100, percent)) * 10);
        sp.Write(Frame("PWM", 1, duty));
        return frames.TryTake(out string f, 200) && f.StartsWith("@PWM");
    }

    // convert ADC code -> engineering units (4 mA = 745, 20 mA = 3723)
    public static double Scale(int code, double min, double max) => min + (code - 745) / (3723.0 - 745.0) * (max - min);
}
`;

const CS_PC = String.raw`
// Q 2.4 — program on the computer that monitors and controls loops 100 and 102 (Ts = 100 ms)
private readonly CardLink card = new CardLink();
private readonly System.Windows.Forms.Timer timerScan = new System.Windows.Forms.Timer { Interval = 100 };
private double TSP = 60, Kp = 8, Kd = 40, Tf = 1.0, Ts = 0.1, LH = 80, LHyst = 5, LL = 15;
private double Tf_pv, Tf_pv1, V1Set, V2Set;
private bool levelHi;

private void btnConnect_Click(object sender, EventArgs e)
{
    if (!card.Connect(cboPort.Text)) { MessageBox.Show("Card did not answer @CON"); return; }
    Tf_pv = Tf_pv1 = 30;
    timerScan.Tick += Scan; timerScan.Start();
}

private void Scan(object sender, EventArgs e)
{
    card.ReadAllInputs();
    double L = CardLink.Scale(card.Ai[1], 0, 100);      // LIT-100 (%)
    double T = CardLink.Scale(card.Ai[3], 0, 150);      // TT-102 (°C)

    // ----- Loop 100: level monitoring, V-1 lock -----
    if (L >= LH) levelHi = true; else if (L <= LH - LHyst) levelHi = false;
    lblLAH.BackColor = levelHi ? Color.Red : Color.LimeGreen;
    card.WriteAO(3, levelHi ? 0 : V1Set);               // V-1
    card.WriteAO(4, V2Set);                             // V-2

    // ----- Loop 102: discrete PD + filter -----
    Tf_pv += Ts / (Tf + Ts) * (T - Tf_pv);
    double err = TSP - Tf_pv;
    double d = -Kd * (Tf_pv - Tf_pv1) / Ts;
    Tf_pv1 = Tf_pv;
    double u = (TSP - 30) / 1.0 + Kp * err + d;         // U0 + Kp·e + D
    u = L < LL ? 0 : Math.Max(0, Math.Min(100, u));
    card.WritePWM(u);

    // ----- HMI -----
    lblL.Text = $"{L:0.0} %";  lblT.Text = $"{T:0.0} °C";  lblU.Text = $"{u:0.0} %";
    barLevel.Value = (int)Math.Max(0, Math.Min(100, L));
    chart1.Series["T"].Points.AddY(T); chart1.Series["TSP"].Points.AddY(TSP); chart1.Series["PWM"].Points.AddY(u);
}
`;

/* ------------------------------------------------------------------ */
/* Lectures                                                            */
/* ------------------------------------------------------------------ */

const EXAM = `Final exam, semester 2, 2024–2025, course **Computer-based Measurement and Control (EE3017)**, paper **2222**, 90 minutes, open book.

System: a horizontal reactor vessel with **3 loops**:

| Loop | Devices | Function |
|---|---|---|
| **100** | LIT-100 (4–20 mA) | Level monitoring |
| **101** | PT-101 → **PIC-101** → FIC-101A (FT-101A, FCV-101A) / FIC-101B (FT-101B, FCV-101B) | **Cascade** pressure control: PIC output **< 0** → FIC-101A feeds **Nitrogen**; **> 0** → FIC-101B vents to **VENT** |
| **102** | TT-102 → **TIC-102** → TCV-102 (PWM 0–100 %) → HEAT PAD | Temperature control |
| — | V-1 (HOT WATER), V-2 (TO USER) | **Normally closed** control valves, 4–20 mA, adjusted **manually from the HMI** |

Controllers: **PIC and TIC use PD**; **FIC uses P**; every controller samples at **Ts = 100 ms**.

Structure of the paper: **Problem 1 (4 pts)** PLC S7-1200 + S7 protocol + C# → lab **L31**. **Problem 2 (4 pts)** self-designed AVR/STM card, RS232 57600-N-8-1, frame "@ CMD(3) DATA(10) \\r\\n" → lab **L33**. **Problem 3 (3 pts, optional)** complete loop 101 → lab **L32**. (Problem 4 on the PCI9052 is crossed out — not reviewed.)

Machine **R-101** in the virtual lab is built exactly from this P&ID: click **P&ID / 3D** in the corner of the machine frame to switch views.`;

export const LECTURES_EN_REACTOR = {
  L31: {
    outcomes: [
      'Q 1.1: identify all inputs/outputs of the 3 loops, choose the CPU and expansion modules, draw the 2-wire 4–20 mA wiring diagram, assign %IW/%QW addresses.',
      'Q 1.2: program level monitoring with hysteresis and lock valve V-1 when the safe level is exceeded.',
      'Q 1.3: describe the TIA Portal workflow; write a discrete PD controller with Ts = 100 ms in OB30 and output PWM through the pulse generator.',
      'Q 1.4: write C# software that monitors and controls loop 102 over the S7 protocol (S7.Net): connect, read the DB, write setpoints.',
    ],
    sections: [
      { title: '0. The exam paper and the P&ID', body: EXAM },
      {
        title: 'Q 1.1 — Inputs, outputs, wiring diagram, addresses',
        body: `### Counting I/O from the P&ID
| Type | Devices | Quantity |
|---|---|---|
| AI 4–20 mA | LIT-100, PT-101, TT-102, FT-101A, FT-101B | **5** |
| AQ 4–20 mA | FCV-101A, FCV-101B, V-1, V-2 | **4** |
| DQ PWM pulses | TCV-102 (pulse width 0–100 %) | **1** |
| DI | Start, Stop, Reset, E-Stop, Auto/Man (operation, safety) | 5 |
| DQ | H_Run, H_Fault, H_LevelHi (high-level alarm) | 3 |

### Choosing the hardware
- **CPU 1214C DC/DC/DC**: **transistor** outputs — required to generate PWM pulses (the relay version cannot generate pulses). The CPU has only 2 AI 0–10 V and **no AQ** → modules are needed.
- **SM 1231 AI 8 × 13 bit** (6ES7 231-4HF32): 5 channels used, 3 spare; each channel set to *Current 4..20 mA*.
- **SM 1232 AQ 4 × 14 bit** (6ES7 232-4HD32): exactly enough for the 4 valves 4–20 mA.
- **PWM1** of the CPU's pulse generator → pin Q0.4 → DC/AC **SSR** → 220 VAC heat pad.

![Wiring diagram: 24 V supply, CPU, SM 1231 (2-wire transmitters), SM 1232 (valve positioners), PWM → SSR](assets/lectures/r101-wiring.svg)

### Address table
| Tag | Address | Type | Code range | Engineering units |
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
| TCV102 | %QW1000 | Int | 0..100 | pulse width % |
| Start/Stop/Reset/EStop/AutoMan | %I0.0…%I0.4 | Bool | | |
| H_Run / H_Fault / H_LevelHi | %Q0.0 / %Q0.1 / %Q0.2 | Bool | | |

Remember: 4 mA = 0, 20 mA = 27648; > 27648 is over range; **32767 = wire break** (diagnostics must be enabled in the channel configuration). The addresses %IW96/%QW96 are the ones TIA assigns automatically to modules in slots 2/3 — students may change them as long as the tag table matches.`,
      },
      {
        title: 'Q 1.2 — Level monitoring, V-1 lock',
        body: `Requirement: **monitor the level**; when the level is above the **safe level** → **lock V-1** (stop the hot-water supply), even if the operator is opening V-1 on the HMI.

Design:
- Safe level LH = 80 % (a DB variable so the HMI can change it); alarm LAH-100 (lamp/horn H_LevelHi).
- **Hysteresis** LHyst = 5 %: lock at L ≥ 80 %, release at L ≤ 75 %. Without hysteresis, level noise makes the valve keep opening/closing around 80 %.
- The lock sits in the **output stage** (after the value set by the user) — every path controlling V-1 goes through it.
- Normally closed valve: writing 0 (4 mA) closes it; losing the 24 V supply also closes it → safe.

${code('scl', SCL_L31_MAIN)}

On machine R-101: set V1_SP = 100 %, V2_SP = 0 → the level rises 0.4 %/s; at 80 % V-1 closes (the P&ID shows **LOCK**, LIT-100 shows **LAH**). The rising level also **compresses the gas** in the vessel → the pressure rises (a disturbance for loop 101).`,
      },
      {
        title: 'Q 1.3 — Loop 102: TIA Portal workflow and the PD controller',
        body: `![Workflow in TIA Portal](assets/lectures/r101-tia-steps.svg)

### Discrete PD controller (Ts = 100 ms)
Continuous PD law: u = U0 + Kp·e + Kp·Td·de/dt. Discretised with sampling time Ts:

| Term | Formula in OB30 |
|---|---|
| PV filter | \`TPVf(k) = TPVf(k−1) + Ts/(Tf+Ts)·(T(k) − TPVf(k−1))\` |
| Error | \`e(k) = TSP − TPVf(k)\` |
| D term (on PV) | \`D(k) = −Kd·(TPVf(k) − TPVf(k−1))/Ts\` with Kd = Kp·Td |
| Output | \`u(k) = LIMIT(0, U0 + Kp·e(k) + D(k), 100)\` |

Three points to explain in the exam:
1. **Why U0?** The thermal process is **self-regulating**: at steady state T = Ta + K·u. PD has no I term, so with U0 = 0 an error e = u/Kp is needed to keep u ≠ 0. Choosing U0 = (TSP − Ta)/K supplies exactly this part → steady-state error close to 0.
2. **Why filter before the D term?** Ts = 0.1 s is very small compared with the thermal time constant (≈ 60 s): 0.1 °C of noise divided by 0.1 s and multiplied by Kd = 40 → ±40 % on the output. A filter Tf ≈ 1 s (≪ 60 s) does not slow the loop but removes the noise.
3. **Why D on PV?** A TSP change is a step in e → de/dt is huge → the PWM jumps to 100 % for one cycle (derivative kick).

![OB30 TIC-102 flowchart](assets/lectures/r101-tic-flow.svg)

### Data block DB1 "Ctrl" (Optimized block access off)
| Variable | Offset | Variable | Offset |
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

(A Bool takes 1 byte, a Real always starts on an even byte → after LevelHi@26 comes V1_SP@28.)

### OB30 "TIC102" — Cyclic interrupt 100 ms
${code('scl', SCL_L31_OB30)}

**Tuning on machine R-101** (steady state T = 30 + 1·u, τ ≈ 60 s, dead time ≈ 2 s): Kp ≈ 8 %/°C, Kd ≈ 40 %·s/°C, Tf ≈ 1 s → TSP 60 → 80 °C with overshoot < 4 °C, settling < 150 s. Try Kd = 0 (larger overshoot) and Tf = 0 (erratic PWM).`,
      },
      {
        title: 'Q 1.4 — C# monitoring software for loop 102',
        body: `### Approach
- Connect over the **S7 protocol** (ISO-on-TCP, port 102) with the open-source library **S7.Net** (NuGet *S7netplus*).
- PLC side: enable **PUT/GET**, **non-optimized** DB (access by offset). Rack 0, slot 1 for the S7-1200.
- The PD controller **runs in the PLC** (OB30) — the computer only reads/writes the DB: it monitors T, TSP, PWM, level, LAH and sets TSP, Kp, Kd, V-1, V-2. If the computer fails, the control loop keeps running.
- Read cycle 200 ms (HMI); it need not equal Ts.

![C# software flowchart](assets/lectures/cs-s7-flow.svg)

![Sample HMI for loop 102](assets/lectures/hmi-loop102.svg)

${code('csharp', CS_S7)}

Writing one Real: \`plc.Write("DB1.DBD36", 80.0f)\`. Reading a single value: \`((uint)plc.Read("DB1.DBD10")).ConvertToFloat()\`; Bool: \`(bool)plc.Read("DB1.DBX26.0")\`.

In the virtual lab, the **HMI** tab and the **Watch table** play the role of the C# software: they read/write exactly the variables "Ctrl".TSP, "Ctrl".V1_SP… like the program above.`,
      },
      {
        title: 'Writing up Problem 1 — checklist',
        body: `- [1.1] I/O table with all 5 AI, 4 AQ, 1 PWM (+ buttons/lamps); module names with order numbers; wiring diagram of **2-wire** transmitters (24 V loop supply) and valves; address table + range 0..27648.
- [1.2] Scaling; comparing the level with LH **with hysteresis**; V-1 lock in the output stage; alarm.
- [1.3] TIA flowchart (device → channel configuration → PWM → PUT/GET → tags → DB → OB30 100 ms → OB1 → download → tuning); OB30 with filter, PD, 0..100 % limits, low-level lock; OB1 outputs %QW1000.
- [1.4] C# flowchart; DB offset table; code for connecting, the read timer, writing setpoints, handling a lost connection.

On the machine: write L31 and click **Test grade** — the grader checks exactly the points above (scaling, V-1 lock, TIC-102, Ts = 100 ms, heating lock when empty, emergency stop).`,
      },
    ],
    quiz: [
      { q: 'Why must a CPU 1214C **DC/DC/DC** be used for this problem?', options: ['To get more analog inputs', 'Only transistor outputs can generate PWM pulses for TCV-102', 'To be able to use the S7 protocol'], explain: 'The PTO/PWM pulse generators exist only on transistor outputs; the DC/DC/RLY and AC/DC/RLY versions have relay outputs.' },
      { q: 'TT-102 reads code 32767. What does that mean?', options: ['150 °C', 'Wire break / above the upper range — report a fault and switch off heating', '0 °C'], explain: 'S7-1200: 27648 = 20 mA; 32767 is the overflow/wire-break code when diagnostics are enabled.' },
      { q: 'PD controller on a furnace (self-regulating process), U0 = 0, Kp = 8 %/°C. 50 % PWM is needed to hold 80 °C. The steady-state error is about?', options: ['0 °C', '≈ 6 °C', '≈ 50 °C'], explain: 'u = Kp·e → e = 50/8 ≈ 6.3 °C. That is why U0 (or an I term) is needed.' },
      { q: 'The level fluctuates 79.8 ↔ 80.2 % because of noise. Without hysteresis, V-1…', options: ['Closes fully', 'Keeps opening/closing with the noise, wearing the valve', 'Opens fully'], explain: 'The hysteresis LHyst separates the lock threshold from the release threshold.' },
      { q: 'What must be configured in TIA so that S7.Net can read DB1 by offset (DBD36…)?', options: ['Enable Optimized block access', 'Disable Optimized block access and enable PUT/GET', 'Only set the IP address'], explain: 'An optimized DB has no fixed offsets; PUT/GET allows S7 access from outside.' },
    ],
  },

  L32: {
    outcomes: [
      'Q 3.1: analyse loop 101 — cascade control, split range, reverse-acting PIC; draw the block diagram and the algorithm flowchart.',
      'Write the PLC program PIC-101 (PD) → FIC-101A / FIC-101B (P with bias) with Ts = 100 ms, never opening both valves at once.',
      'Explain why PD is enough for closed-vessel pressure (an integrating process) and when an error still remains.',
      'Q 3.2: design the HMI and write the C# program to set up and monitor loop 101.',
    ],
    sections: [
      {
        title: '1. Analysing loop 101',
        body: `The paper: *"Loop 101 – controls and monitors the pressure in the vessel with a cascade control strategy; if the control output of the PIC < 0, controller FIC-101A operates to feed Nitrogen into the vessel; if the PIC output > 0, FIC-101B operates to vent gas to the VENT line."*

| Concept | In loop 101 |
|---|---|
| Outer loop (master) | **PIC-101**, measures PT-101, **PD** controller; output u ∈ [−100, +100] % |
| Inner loops (slave) | **FIC-101A** (FT-101A, FCV-101A) and **FIC-101B** (FT-101B, FCV-101B), **P** controllers |
| Split range | u < 0 → FIC-101A setpoint = −u·FMaxA/100; u > 0 → FIC-101B setpoint = u·FMaxB/100 |
| PIC action | **Reverse**: pressure **above** SP must give u **> 0** (vent) → e = PV − SP |

![Block diagram of loop 101](assets/lectures/r101-loop101.svg)

**Why cascade control?** The gas flow depends on the N2 supply pressure and on the vessel pressure (vent valve). The FIC loop rejects these disturbances immediately (e.g. "Nitrogen supply pressure drops 50 %") before the vessel pressure has time to change; the PIC only decides "how many Nm³/h are needed".

**Why PD for the PIC?** In a closed vessel with no feed/vent the pressure stays still → **integrating process** (dP/dt ∝ FA − FB). The process already contains an "I term", so a PD controller brings the pressure exactly to SP after a setpoint change. The D term reduces overshoot. An error remains under a **sustained disturbance** (continuous gas production by the reaction): u ≠ 0 is needed permanently → e = u/Kp ≠ 0.

**Why is the FIC a P controller with bias?** A pure P controller OUT = Kp·e only opens the valve when e ≠ 0 — it never reaches the setpoint. Adding a bias from the valve characteristic (FSP/FMax·100 %) → the P controller only corrects the small remaining difference.

**Dead band DB** around u = 0: keeps the two valves from alternately opening/closing when the pressure is at SP; guarantees that gas is **never** fed and vented at the same time (wasting N2).

**Same Ts = 100 ms** for both loops (as the paper requires). In practice the inner loop should be ≥ 3–5 times faster than the outer loop; here the pressure loop is slow (τ of a few tens of seconds), so it still works.`,
      },
      {
        title: 'Q 3.1 — Algorithm flowchart and PLC program',
        body: `![OB30 flowchart of loop 101](assets/lectures/r101-loop101-flow.svg)

### DB1 "Ctrl" for loop 101
| Variable | Meaning | Offset |
|---|---|---|
| P, PSP | measured, set pressure (bar) | DBD6, DBD20 |
| PKp, PKd | PD gains (%/bar, %·s/bar) | DBD32, DBD36 |
| POUT | PIC output −100..+100 % | DBD56 |
| DB | dead band (%) | DBD60 |
| FMaxA, FMaxB | maximum flow of the two valves (Nm³/h) | DBD64, DBD68 |
| FSPA, FSPB | FIC setpoints (Nm³/h) | DBD72, DBD76 |
| FPVA, FPVB | FT-101A, FT-101B (Nm³/h) | DBD80, DBD84 |
| FKp | FIC P gain | DBD88 |
| OUTA, OUTB | FCV-101A/B opening (%) | DBD92, DBD96 |

### OB30 "Loop101" (100 ms)
${code('scl', SCL_L32)}

${code('scl', SCL_L32_OUT)}

### Choosing the parameters (machine R-101)
Integrating gain of the process: 1 % opening of FCV-101A ≈ 1.2 Nm³/h; gas in the vessel ≈ 0.55 m³ → dP/dt ≈ 1.013·1.2/3600/0.55 ≈ **0.6 mbar/s per %**. For a closed-loop time constant ≈ 5 s: Kp ≈ 1/(0.0006·5) ≈ **300 %/bar**; Kd ≈ 40 %·s/bar; filter Tf = 0.3 s; FKp ≈ 0.3 %/(Nm³/h); DB = 1 %.

Results: 1 → 3 bar using FCV-101A; 3 → 4 bar with overshoot < 0.2 bar; 4 → 2.5 bar venting through FCV-101B; opening V-1 (the rising level compresses the gas) gives a pressure deviation < 0.2 bar.`,
      },
      {
        title: 'Q 3.2 — HMI and C# program for loop 101',
        body: `The HMI needs: **settings** PSP, PKp, PKd, FKp, DB (check limits before writing: PSP < 7.5 bar because the safety valve opens at 8 bar); **monitoring** of P, the PIC output u, the active mode (FEED / VENT / HOLD), setpoint and measured flow of both FICs, a P – PSP – u chart.

![Sample HMI for loop 101](assets/lectures/hmi-loop101.svg)

${code('csharp', CS_L32)}

The software flowchart is the same as in Q 1.4 (connect → read timer → update → write when the user clicks). Read **one block of bytes** (ReadBytes 100 bytes) instead of 7 separate Read calls: each Read is a request–response round trip over the network.`,
      },
      {
        title: 'Common mistakes',
        body: `- Writing e = SP − PV for the PIC while keeping the "u < 0 feeds" convention → **wrong sign**: low pressure ends up venting. Check with one sentence: *pressure below SP means u must be negative*.
- No dead band / not forcing the other branch's FSP to 0 → both valves open (machine R-101 logs a "wasting gas" warning).
- FIC as a pure P controller without bias → the flow never reaches the setpoint.
- D term taken on the error → valve kick when PSP changes; unfiltered D term → valve chatter.
- Forgetting to limit POUT to ±100 % and OUT to 0..100 %.`,
      },
    ],
    quiz: [
      { q: 'Vessel pressure 2.0 bar, PSP = 3.0 bar. With the paper\'s convention, the PIC output u must be…', options: ['Positive → FIC-101B vents', 'Negative → FIC-101A feeds N2', 'Zero'], explain: 'Low pressure needs feeding → u < 0 → branch FIC-101A. Hence the PIC is reverse acting: e = PV − SP.' },
      { q: 'Why does a PD controller (no I) still bring the pressure exactly to PSP after a setpoint change?', options: ['Because Ts is small', 'Because closed-vessel pressure is an integrating process', 'Because of the FIC loops'], explain: 'With no feed/vent the pressure stays still: it is only in balance when u ≈ 0, i.e. e ≈ 0.' },
      { q: 'Continuous reaction gas 15 Nm³/h, PKp = 300 %/bar, FMaxB = 120 Nm³/h. The steady-state pressure error is about?', options: ['0', '≈ 0.04 bar', '≈ 1 bar'], explain: 'FSPB = 15 is needed → u = 12.5 % → e = 12.5/300 ≈ 0.04 bar (+ dead band).' },
      { q: 'FIC-101A uses OUT = Kp·(FSP − FPV) with Kp = 0.3. FSP = 30 Nm³/h, linear valve 1.2 Nm³/h per %. The steady-state flow is?', options: ['30 Nm³/h', '≈ 8 Nm³/h', '0'], explain: 'Q = 1.2·0.3·(30 − Q) → Q ≈ 7.9. That is why the bias FSP/FMax·100 is needed.' },
    ],
  },

  L33: {
    outcomes: [
      'Q 2.1: design the STM32 card — 4–20 mA input circuit (12-bit ADC), 4–20 mA output circuit (12-bit DAC + V/I), isolated PWM, RS232; show the resolution is ≥ 10 bit.',
      'Design the protocol on the "@ CMD(3) DATA(10) \\r\\n" frame: command table, replies, error codes; check the 57600 bps bandwidth against Ts = 100 ms.',
      'Q 2.2: write HAL firmware — peripheral configuration, reading inputs/writing outputs, transmitting data, handling received frames with interrupts.',
      'Q 2.3–2.4: write the C# class that talks to the card and the monitoring program for loops 100 and 102 (PD running on the computer).',
    ],
    sections: [
      {
        title: '1. Architecture of Problem 2',
        body: `Unlike Problem 1 there is no PLC. The **computer** runs the HMI **and** the controllers; the card is only a remote I/O unit:

| Layer | Task |
|---|---|
| Sensors / valves | LIT-100, PT-101, TT-102, FT-101A/B (4–20 mA); FCV-101A/B, V-1, V-2 (4–20 mA); TCV-102 (PWM) |
| **STM32 card** | Converts 4–20 mA ↔ numbers; receives commands, returns data in frames; safe state when the link is lost |
| RS232 57600-N-8-1 | MAX3232 ↔ COM port (or a USB–RS232 cable) |
| **Computer (C#)** | Q 2.3: communication functions; Q 2.4: loop 100 (level monitoring, V-1 lock) and loop 102 (PD, Ts = 100 ms), HMI |

Lab **L33**: a **virtual** STM32 card attached to vessel R-101; you type command frames in the terminal and run the "computer" monitoring software to see every frame on the wire.`,
      },
      {
        title: 'Q 2.1 — Card design',
        body: `### Card inputs and outputs
| Type | Channel | Device | Circuit |
|---|---|---|---|
| AI 4–20 mA | AI1..AI5 | LIT-100, PT-101, TT-102, FT-101A, FT-101B | PTC + TVS → 150 Ω shunt → RC → buffer → 12-bit ADC |
| AO 4–20 mA | AO1..AO4 | FCV-101A, FCV-101B, V-1, V-2 | 12-bit DAC (MCP4728) → V/I (op-amp + BJT, Rs 100 Ω) |
| PWM | PWM1 | TCV-102 | TIM3 → PC817 (isolation) → SSR → HEAT PAD |
| Communication | — | Computer | USART1 → MAX3232 → DB9 |

### Choosing the microcontroller: STM32F103C8T6
- **12-bit** ADC (≥ 10 bit as required), 10 channels, with DMA → reads 5 channels continuously without CPU load.
- **No DAC** → use the **MCP4728** (4-channel 12-bit DAC, I2C, internal Vref 2.048 V) — one IC covers all 4 valves.
- TIM3 generates the PWM; USART1 for RS232; cheap and widespread ("Blue Pill" board). It could be replaced by an STM32F407 (2 internal DACs) but that still lacks 2 AO channels.

![Card block diagram](assets/lectures/card-block.svg)

### Input circuit
![4–20 mA input circuit](assets/lectures/card-ai.svg)

Measurement resolution: span of 2978 steps → LIT-100: 100 %/2978 ≈ **0.034 %**; TT-102: 150/2978 ≈ **0.05 °C**. The 150 Ω shunt is chosen so that 20 mA = 3.0 V < 3.3 V (leaving room for over-range up to 22 mA); a 2-wire transmitter needs ≥ 12 V → 24 V loop supply − 3 V = 21 V, enough margin.

### Output circuit
![4–20 mA output and PWM circuits](assets/lectures/card-ao.svg)

### Main components
| Component | Role |
|---|---|
| STM32F103C8T6 + 8 MHz crystal | 72 MHz microcontroller |
| R 150 Ω 0.1 % ×5, MCP6004, TVS SMBJ5.0A, PTC 50 mA | 4–20 mA inputs |
| MCP4728 | DAC 4 × 12 bit, Vref 2.048 V |
| LM358 ×2, BD139 ×4, R 100 Ω 0.1 % ×4 | 4–20 mA V/I converters |
| PC817 + MOSFET, SSR DC/AC 25 A | Isolated heating PWM |
| MAX3232 + 4 capacitors 0.1 µF, DB9 | RS232 |
| LM2596 (24 → 5 V), AMS1117-3.3 | Power supply |`,
      },
      {
        title: '2. Frame protocol',
        body: `A **16-byte ASCII** frame, fixed by the paper:

| Byte | 0 | 1–3 | 4–13 | 14 | 15 |
|---|---|---|---|---|---|
| Content | \`@\` | COMMAND | DATA = **channel (2 digits) + value (8 digits)** | \`\\r\` | \`\\n\` |

| Command | Computer sends | Card replies | Meaning |
|---|---|---|---|
| CON | \`@CON0000000000\` | \`@CONSTM32F103C\` | Check the connection, identify the card |
| RAI | \`@RAI0300000000\` | \`@RAI0300002235\` | Read AI channel 03 (TT-102) — ADC code 0..4095 |
| RAA | \`@RAA0000000000\` | 5 frames \`@RAI01…\` … \`@RAI05…\` | Read all 5 inputs |
| WAO | \`@WAO0300002400\` | echo of the frame (ACK) | AO channel 03 (V-1) = DAC code 2400 (= 12 mA = 50 %) |
| PWM | \`@PWM0100000500\` | echo of the frame | TCV-102 = 500 ‰ = 50.0 % |
| RST | \`@RST0000000000\` | \`@RST0000000000\` | Back to the safe state |
| ERR | — | \`@ERR00000000nn\` | 01 bad format, 02 unknown command, 03 wrong channel, 04 value out of range |

AI channels: 01 LIT-100 · 02 PT-101 · 03 TT-102 · 04 FT-101A · 05 FT-101B. AO channels: 01 FCV-101A · 02 FCV-101B · 03 V-1 · 04 V-2.

Conversion: AI \`PV = Min + (code − 745)/(3723 − 745)·(Max − Min)\`; AO \`code = 800 + %·32\` (4 mA = 800, 20 mA = 4000).

### Bandwidth
57600-N-8-1: 10 bits per byte → 5760 bytes/s → **1 frame = 2.78 ms**. One 100 ms cycle of loop 102: RAA + 5 RAI + 3 write commands (V-1, V-2, PWM) + 3 ACK = 12 frames ≈ **33 ms** < 100 ms → enough, with room left for FCV-101A/B if loop 101 is done as well.

### Safety
The card goes to the **safe state** by itself (every valve 4 mA = closed, PWM = 0) when no frame arrives for 2 s (computer hung, cable unplugged).`,
      },
      {
        title: 'Q 2.2 — Firmware',
        body: `### Peripheral configuration (STM32CubeMX)
| Peripheral | Configuration | Pins |
|---|---|---|
| RCC | HSE 8 MHz, PLL ×9 → 72 MHz | PD0/PD1 |
| ADC1 | Scan 5 channels IN0..IN4, Continuous, DMA Circular, 239.5 cycles | PA0..PA4 |
| I2C1 | Fast mode 400 kHz (MCP4728) | PB6/PB7 |
| TIM3 CH1 | PWM, PSC = 7199, ARR = 9999 → 1 Hz, CCR1 = duty·10 | PA6 |
| USART1 | 57600, 8 bit, None, 1 stop; NVIC USART1 global interrupt | PA9/PA10 |
| GPIO | Status LED | PC13 |

Idea: ADC + DMA read continuously → array \`adcBuf\` is always fresh; the UART interrupt only **collects bytes** and sets a flag when 16 bytes form a valid frame; the main loop handles the frame and replies; no frame for more than 2 s → safe state.

![Firmware flowchart](assets/lectures/card-fw-flow.svg)

${code('c', C_FW)}

In \`main()\`: after the \`MX_…_Init()\` calls, call \`Card_Init()\`; inside \`while (1)\` call \`Card_Loop()\`.`,
      },
      {
        title: 'Q 2.3 — Computer ↔ card communication functions (C#)',
        body: `${code('csharp', CS_CARD)}

Marking points: open the port with exactly 57600-N-8-1; **wait for replies with a time limit** (the HMI must not hang when the cable is unplugged); assemble frames from the byte stream (one DataReceived event may contain half a frame or several frames); check the ACK.`,
      },
      {
        title: 'Q 2.4 — Monitoring program for loops 100 and 102',
        body: `HMI: COM port selection, Connect; **loop 100** — level bar, % value, LAH-100 lamp, LH input box; **V-1, V-2** — 0–100 % sliders; **loop 102** — TSP, Kp, Kd, temperature, PWM, T/TSP/PWM chart; frame log.

![Monitoring software flowchart](assets/lectures/card-pc-flow.svg)

${code('csharp', CS_PC)}

Compared with Problem 1: the PD controller now **runs on the computer**, so the timer period **is Ts** — the Windows Forms Timer is not accurate (±15 ms); a good answer uses \`System.Diagnostics.Stopwatch\` to measure the real Ts, or a dedicated thread. Lab L33 includes this software (running in the browser) so you can watch every frame.`,
      },
    ],
    quiz: [
      { q: '4–20 mA through a 150 Ω shunt into a 12-bit ADC, Vref 3.3 V. ADC code at 20 mA?', options: ['4095', '≈ 3723', '≈ 2978'], explain: '20 mA·150 Ω = 3.0 V → 3.0/3.3·4095 ≈ 3723.' },
      { q: 'How long does one 16-byte frame take at 57600-N-8-1?', options: ['≈ 0.28 ms', '≈ 2.8 ms', '≈ 28 ms'], explain: '16 bytes × 10 bits = 160 bits; 160/57600 ≈ 2.78 ms.' },
      { q: 'Why not handle the frame directly inside the UART interrupt?', options: ['Because HAL does not allow it', 'An ISR must be short; replying (sending 16 bytes ≈ 2.8 ms) inside the ISR loses the next byte', 'Because DMA is in use'], explain: 'At 57600 bps a byte arrives every 174 µs; the ISR only collects bytes and sets a flag.' },
      { q: 'V-1 should open 25 % (4–20 mA, codes 800..4000). Which frame is correct?', options: ['@WAO0300001600', '@WAO0300000025', '@WAO0100001600'], explain: '800 + 25·32 = 1600; channel 03 is V-1.' },
      { q: 'The RS232 cable is unplugged while heating is at 80 %. Good firmware will…', options: ['Keep 80 %', 'Go to the safe state after 2 s: PWM = 0, every valve 4 mA', 'Reset the microcontroller'], explain: 'Communication watchdog: lastFrameTick older than 2 s → Safe_State().' },
    ],
  },
};
