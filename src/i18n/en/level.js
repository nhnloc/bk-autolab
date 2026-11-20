// English for the level / flow labs (src/sim/machines/tank.js, src/labs/processLevel.js, src/labs/lecturesLevel.js).

export const MACHINES_EN_LEVEL = {
  tank: {
    title: 'Storage tank — level and flow control',
    summary: 'Supply pump P-301 feeds water through flow meter FT-301 (0–200 L/min) and control valve FV-301 into tank T-301 (2 m high). Discharge pump P-302 draws a fixed flow (the load); valve XV-303 adds extra users. Level transmitter LT-301 (0–2000 mm), level switches LSL-301, LSH-301, LSHH-301. Level is a slow integrating process; flow is a fast, noisy process.',
    io: {
      LSL301: 'LSL-301 level switch low 200 mm (1 = switch submerged)',
      LSH301: 'LSH-301 level switch high 1600 mm (1 = switch submerged)',
      LSHH301: 'LSHH-301 level switch high-high 1850 mm (NC — 1 = normal, 0 = about to overflow)',
      P301_Fb: 'Supply pump P-301 running (contactor auxiliary contact)',
      LT301: 'LT-301 water level: 0..27648 = 0..2000 mm',
      FT301: 'FT-301 inflow: 0..27648 = 0..200 L/min',
      ZT301: 'ZT-301 actual position of valve FV-301: 0..27648 = 0..100 %',
      P301: 'Supply pump P-301 contactor',
      H_Level: 'Level OK lamp (amber)',
      FV301: 'FV-301 control valve opening setpoint: 0..27648 = 0..100 %',
    },
    buttons: { Drain: 'Discharge pump P-302 (60 L/min load)', Demand: 'Open XV-303 (+40 L/min)', SupplyDrop: 'Supply pressure drop (flow disturbance)', TestLSHH: 'Test switch LSHH-301' },
    faults: {
      stiction: 'Valve FV-301 sticking (4 % dead band)',
      ltNoisy: 'Strong surface waves — LT-301 very noisy',
      ftFail: 'Flow meter FT-301 failed (reads 0)',
      pumpTrip: 'Pump P-301 thermal overload tripped',
    },
  },
};

export const EXACT_LEVEL = {
  'Mức': 'Level',
  'Lưu lượng': 'Flow',
  'Lưu lượng đặt': 'Flow setpoint',
  'Độ mở van': 'Valve opening',
  'Bơm P-301 chạy khi van FV-301 đóng — bơm quay "tắc đầu đẩy", nóng và hỏng phớt': 'Pump P-301 running with valve FV-301 closed — dead-headed pump overheats and damages its seal',
  'Bồn cạn — bơm xả P-302 chạy khô': 'Tank empty — discharge pump P-302 running dry',
  'TRÀN BỒN T-301 — PLC không dừng cấp nước khi LSHH-301 tác động': 'TANK T-301 OVERFLOW — the PLC did not stop the supply when LSHH-301 tripped',
  'LSHH-301 tác động: dừng bơm, đóng van, H_Fault chốt tới khi Reset': 'LSHH-301 trips: pump stopped, valve closed, H_Fault latched until Reset',
  'Không dừng bơm / không đóng van / không bật H_Fault khi LSHH-301 = 0': 'Pump not stopped / valve not closed / H_Fault not on when LSHH-301 = 0',
  'Mức dao động trong vùng 800–1200 mm (SP = 1000, Hyst = 400)': 'Level cycles within 800–1200 mm (SP = 1000, Hyst = 400)',
  'Chạy bơm ở SP − Hyst/2, dừng ở SP + Hyst/2': 'Pump started at SP − Hyst/2, stopped at SP + Hyst/2',
  'Van mở trước khi chạy bơm (không chạy bơm khi van đóng)': 'Valve opened before the pump starts (pump never runs against a closed valve)',
  'Ngưỡng theo "Ctrl".Hyst (Hyst = 200 → dừng ở 1100 mm)': 'Thresholds follow "Ctrl".Hyst (Hyst = 200 → stop at 1100 mm)',
  'Không chạy bơm trước khi nhấn Start': 'Pump does not run before Start is pressed',
  'P301 hoặc H_Run bật trước khi nhấn Start': 'P301 or H_Run on before Start was pressed',
  'Vọt lố ≤ 8 L/min khi FSP 50 → 90 L/min': 'Overshoot ≤ 8 L/min for FSP 50 → 90 L/min',
  'Vào dải ±4 L/min trong 8 s': 'Within ±4 L/min in 8 s',
  'Sai lệch tĩnh < 1,5 L/min': 'Steady-state error < 1.5 L/min',
  'Lệnh van êm khi xác lập (độ lệch chuẩn < 1,5 %)': 'Smooth valve command at steady state (standard deviation < 1.5 %)',
  'Áp nguồn giảm: lưu lượng trở lại ±3 L/min trong 6 s': 'Supply pressure drop: flow back within ±3 L/min in 6 s',
  'Vọt lố ≤ 120 mm khi SP 1000 → 1300 mm': 'Overshoot ≤ 120 mm for SP 1000 → 1300 mm',
  'Vào dải ±20 mm trong 60 s': 'Within ±20 mm in 60 s',
  'Sai lệch tĩnh < 8 mm': 'Steady-state error < 8 mm',
  'Thêm tải 40 L/min: lệch lớn nhất ≤ 100 mm, sau 80 s trở lại ±10 mm': 'Extra 40 L/min load: max deviation ≤ 100 mm, back within ±10 mm after 80 s',
  'Mode = 1 (bộ P) trên quá trình tích phân: còn sai lệch tĩnh khi có tải': 'Mode = 1 (P controller) on an integrating process: steady-state error remains under load',
  'Hai chu kỳ lấy mẫu: vòng trong 20–500 ms, vòng ngoài 200–5000 ms, ngoài chậm hơn ≥ 5 lần, khớp TsF / TsL': 'Two sampling times: inner loop 20–500 ms, outer loop 200–5000 ms, outer ≥ 5 times slower, matching TsF / TsL',
  'Vòng trong bám lưu lượng đặt (sai lệch trung bình < 3 L/min)': 'Inner loop tracks the flow setpoint (mean error < 3 L/min)',
  'Vọt lố mức ≤ 120 mm khi SP 1000 → 1300 mm': 'Level overshoot ≤ 120 mm for SP 1000 → 1300 mm',
  'Vào dải ±20 mm trong 75 s': 'Within ±20 mm in 75 s',
  'Áp nguồn giảm 35 %: mức lệch ≤ 15 mm (vòng trong khử nhiễu)': 'Supply pressure 35 % lower: level deviation ≤ 15 mm (inner loop rejects it)',
  'Thêm tải 40 L/min: sau 80 s mức trở lại ±10 mm': 'Extra 40 L/min load: level back within ±10 mm after 80 s',
};

export const PATTERNS_LEVEL = [
  ['Bơm P-301 khởi động {0} lần trong 1 phút — đóng cắt quá dày (cần vùng trễ)', 'Pump P-301 started {0} times in 1 minute — short cycling (hysteresis needed)'],
  ['Mức thấp nhất {0} mm, cao nhất {1} mm, số lần chạy bơm {2}', 'Min level {0} mm, max {1} mm, pump starts {2}'],
  ['Mức khi chạy bơm {0} mm, khi dừng {1} mm', 'Level at pump start {0} mm, at stop {1} mm'],
  ['Bơm chạy khi van đóng {0} s', 'Pump ran against a closed valve for {0} s'],
  ['Mức khi dừng bơm {0} mm', 'Level at pump stop {0} mm'],
  ['Vọt lố {0} L/min', 'Overshoot {0} L/min'],
  ['Vọt lố {0} mm', 'Overshoot {0} mm'],
  ['Sai lệch trung bình 2 s cuối {0} L/min', 'Mean error over the last 2 s {0} L/min'],
  ['Sai lệch trung bình 20 s cuối {0} mm', 'Mean error over the last 20 s {0} mm'],
  ['σ(lệnh van) = {0} %', 'σ(valve command) = {0} %'],
  ['Lệch lớn nhất {0} mm, sai lệch 20 s cuối {1} mm', 'Max deviation {0} mm, error over the last 20 s {1} mm'],
  ['Lệch lớn nhất {0} mm', 'Max deviation {0} mm'],
  ['Sai lệch 20 s cuối {0} mm', 'Error over the last 20 s {0} mm'],
  ['Sai lệch với bộ P: {0} mm', 'Error with the P controller: {0} mm'],
  ['Sai lệch FSP − FPV trung bình {0} L/min', 'Mean FSP − FPV error {0} L/min'],
  ['OB ngắt chu kỳ: {0}; TsF = {1} s, TsL = {2} s', 'Cyclic interrupt OBs: {0}; TsF = {1} s, TsL = {2} s'],
];

const SAFE = 'Start (Auto, Stop and Emergency stop not pressed) starts control; Stop/Emergency stop stop the pump and close the valve; releasing Emergency stop does not restart.';

export const LABS_EN_LEVEL = {
  L27: {
    title: 'Liquid level: ON/OFF with hysteresis using a pump and a valve',
    objectives: ['Read the tank P&ID: LT, LSL, LSH, LSHH, FT, FV, supply and discharge pumps', 'Two-position level control with hysteresis using the supply pump', 'Pump safety sequence: open the valve before starting the pump, minimum rest time', 'Overflow interlock LSHH'],
    tasks: [
      'Match the P&ID with the I/O table: loop LIC-301 (LT-301 → LIC-301 → FV-301), level switches LSL/LSH/LSHH-301.',
      '"Ctrl".PV (mm) := LT301 converted 0..27648 → 0..2000 mm.',
      'Fill when PV ≤ SP − Hyst/2: open valve FV301 = 27648 (100 %), then run P301; stop when PV ≥ SP + Hyst/2: stop the pump, close the valve. The pump rests ≥ 5 s between runs.',
      'LSHH301 = 0 → stop the pump, close the valve, H_Fault latched until Reset. H_Level is on when PV is inside the band.',
      'Experiment: switch off discharge pump P-302, then open XV-303 — how does the fill/drain cycle change? Estimate the level rise/fall rate (mm/s) from the trend.',
      SAFE,
    ],
    hints: ['The tank has a fixed-flow discharge pump: the level only stays still when Q_in = Q_out.', 'The grader changes "Ctrl".Hyst while running.'],
  },
  L28: {
    title: 'Flow: fast PI loop with a control valve',
    objectives: ['Characteristics of a flow loop: fast, noisy, nonlinear valve, actuator rate limit', 'Choose Ts of 50–200 ms; light filtering of the FT signal', 'Tune a flow PI: small Kp, short Ti', 'Reject supply pressure disturbances'],
    tasks: [
      'OB30 "FIC_Loop" (Ts matching "Ctrl".Ts, 20–500 ms): filter FT-301 → FPVf, PI with e = FSP − FPVf, OUT limited to 0..100 %, anti-windup.',
      'Scaling, start/stop, safety, valve and pump outputs are already written in Main.',
      'Requirements: FSP 50 → 90 L/min with overshoot ≤ 8 L/min, within ±4 L/min in 8 s; press "Supply pressure drop" — flow returns to FSP within 6 s.',
      'Experiment: Ts = 20 ms / 100 ms / 1 s; Tf = 0 / 0.3 / 2 s. Why do flow loops usually use a small Kp and strong integral action?',
      SAFE,
    ],
    hints: ['Around 60–90 L/min: 1 % opening ≈ 1.8 L/min. Suggested: Kp ≈ 0.2 %/(L/min), Ti ≈ 0.5 s.', 'The valve can only move 25 %/s: a large Kp makes the command "run ahead" of the real valve → oscillation.'],
  },
  L29: {
    title: 'Level: integrating process, P and PI control',
    objectives: ['Recognise an integrating (non-self-regulating) process: dh/dt = (Q_in − Q_out)/A', 'P control on an integrating process: no error after a setpoint change, an error when the load changes', 'Tune a PI for an integrating process with lambda', 'Filter surface waves on LT'],
    tasks: [
      'OB30 "LIC_Loop" (Ts 0.1–2 s): filter LT-301, Mode 1 = P (OUT = U0 + Kp·e), Mode 2 = PI, OUT 0..100 %.',
      'PI requirements: SP 1000 → 1300 mm with overshoot ≤ 120 mm, within ±20 mm in 60 s; extra load XV-303 (+40 L/min) deviates ≤ 100 mm and returns to SP.',
      'With Mode = 1: record the error with and without XV-303. Explain why this differs from a self-regulating tank.',
      'Experiment: compute the integrating gain Ki (mm/s per % valve) from the trend with a fixed valve opening.',
      SAFE,
    ],
    hints: ['Ki ≈ 0.3 mm/s per % opening. Lambda for an integrating process: Kp = (2λ + θ)/(Ki·(λ + θ)²), Ti = 2λ + θ (θ ≈ 2 s).', 'Suggested: λ = 10 s → Kp ≈ 0.5 %/mm, Ti ≈ 22 s.'],
  },
  L30: {
    title: 'Cascade control level → flow',
    objectives: ['Cascade structure: the outer LIC sets the setpoint of the inner FIC', 'Choose two sampling times: the inner loop ≥ 5 times faster than the outer loop', 'Tuning order: inner loop first, then the outer loop', 'Benefit: rejecting supply-side disturbances (supply pressure) before they reach the level'],
    tasks: [
      'OB30 "FIC_Inner" (TsF 20–500 ms): flow PI tracking "Ctrl".FSP → OUT.',
      'OB31 "LIC_Outer" (TsL 0.2–5 s, ≥ 5 × TsF): level PI → "Ctrl".FSP (0..180 L/min), anti-windup.',
      'Requirements: SP 1000 → 1300 mm with overshoot ≤ 120 mm; "Supply pressure drop" moves the level ≤ 15 mm; with extra load XV-303 the level returns to SP.',
      'Experiment: compare with L29 under a supply pressure drop — why does cascade control reject this disturbance so much better?',
      SAFE,
    ],
    hints: ['Outer loop model: the level rises 0.167 mm/s per L/min of imbalance. Suggested: LKp ≈ 1 (L/min)/mm, LTi ≈ 25 s; FKp ≈ 0.2, FTi ≈ 0.5 s.', 'Tune the inner loop (L28) first, then close the outer loop.'],
  },
};

export const LECTURES_EN_LEVEL = {
  L27: {
    outcomes: [
      'Read the tank P&ID: LT, LSL/LSH/LSHH, FT, FV, supply pump, discharge pump.',
      'Distinguish a self-regulating tank (gravity drain) from an integrating tank (fixed-flow discharge pump).',
      'Program ON/OFF level control with hysteresis and a safe pump sequence.',
    ],
    sections: [
      {
        title: '1. P&ID of tank T-301',
        body: `| Symbol | Device | I/O |
|---|---|---|
| LT-301 | Level transmitter (ultrasonic/hydrostatic), 0–2000 mm | %IW64 |
| LSL / LSH-301 | Level switch low 200 mm / high 1600 mm | %I0.5 / %I0.6 |
| LSHH-301 | Level switch high-high 1850 mm (NC) — overflow protection | %I0.7 |
| FT-301 | Electromagnetic flow meter, 0–200 L/min | %IW66 |
| FV-301 | Control valve with actuator (0–100 %), ZT-301 position feedback | %QW80 / %IW68 |
| P-301 | Supply pump | %Q0.2 |
| P-302 | Discharge pump (load, fixed 60 L/min) | button on the machine |

Two control loops act on one valve: **LIC-301** (level) and **FIC-301** (flow). In lab L30 they are **cascaded**: the LIC sets the setpoint of the FIC.`,
      },
      {
        title: '2. Self-regulating and integrating tanks',
        body: `Volume balance: \`A·dh/dt = Q_in − Q_out\` (A: tank cross-section).

| Outlet | Q_out | Behaviour |
|---|---|---|
| Gravity through a hand valve | \`k·√h\` — grows with level | **Self-regulating**: the level settles by itself (like the furnace, the air vessel) |
| Fixed-flow pump | Independent of level | **Integrating**: it only stays still when Q_in = Q_out exactly; a small imbalance makes the level rise/fall forever |

Tank T-301 is drained by pump P-302 → an **integrating process**: \`G(s) = Ki/s\`. With a 0.1 m² cross-section, a 100 L/min imbalance changes the level by about 16.7 mm/s.`,
      },
      {
        title: '3. ON/OFF level control with hysteresis',
        body: `Very common for storage tanks, domestic water tanks, waste-water pits — the level need not be accurate, it must just not overflow or run dry:
- PV ≤ \`SP − H/2\` → fill; PV ≥ \`SP + H/2\` → stop.
- The two switches LSL/LSH can be used directly instead of an analog transmitter.

**Safe pump sequence:**
1. Open the valve first, then start the pump (a pump running against a closed valve is "dead-headed": it overheats and damages its seal).
2. Stop the pump first, then close the valve (avoids water hammer).
3. Minimum rest time between two runs.
4. LSHH independent of the control loop: overflow protection, latched fault.`,
      },
    ],
    quiz: [
      { q: 'A tank drained by a fixed-flow pump is a…', options: ['Self-regulating process', 'Integrating process', 'Pure dead-time process'], explain: 'Q_out does not depend on the level, so dh/dt = (Q_in − Q_out)/A does not return to 0 by itself.' },
      { q: 'Correct order when starting to fill?', options: ['Start the pump, then open the valve', 'Open the valve, then start the pump', 'Both at once'], explain: 'Avoid running the pump against a blocked discharge.' },
      { q: 'A = 0.1 m², Q_in − Q_out = 60 L/min. The level changes by about?', options: ['1 mm/s', '10 mm/s', '100 mm/s'], explain: '60 L/min = 0.001 m³/s; ÷ 0.1 m² = 0.01 m/s = 10 mm/s.' },
    ],
  },
  L28: {
    outcomes: [
      'Describe a flow loop: fast, noisy, nonlinear valve, actuator rate limit.',
      'Choose Ts and filtering for a flow loop; tune a PI with small Kp and short Ti.',
      'Explain the effect of the valve characteristic and of stiction.',
    ],
    sections: [
      {
        title: '1. Characteristics of a flow loop',
        body: `- **Fast**: the flow follows the valve opening almost instantly (τ ≈ 0.3 s). The slowest element is the **valve actuator**: FV-301 needs 4 s for a full stroke (25 %/s limit).
- **Noisy**: turbulent flow makes FT fluctuate by a few %. Filter lightly (Tf 0.2–0.5 s), not heavily, because the loop is fast.
- **Nonlinear**: valve characteristic \`Q ≈ Qmax·x^1.3\` — the gain grows at large openings; a lower supply pressure also lowers the gain.

Ts is usually 50–200 ms (much shorter than the 4 s valve stroke).`,
      },
      {
        title: '2. Tuning a flow PI',
        body: `Rule of thumb for flow loops: **small Kp (0.1–0.5), short Ti (0.3–2 s)** — almost a pure integral controller.

Reason: the process has almost no inertia and a lot of noise. A large Kp amplifies the noise and makes the valve command "run ahead" of the rate-limited actuator → oscillation. The D term is hardly ever used.

Step test: move the valve 40 % → 50 %, read ΔQ to get the gain K (L/min per %). With K ≈ 1.8: Kp ≈ 0.2 %/(L/min), Ti ≈ 0.5 s.`,
      },
      {
        title: '3. Valve stiction',
        body: `A valve with static friction: a command change smaller than the dead band leaves the valve still, the integral keeps accumulating until the force is enough → the valve **jumps** a step → overshoots → repeats. Result: a **limit cycle** — a sawtooth on the valve command and a square wave on the flow.

How to recognise it on the trend: the valve command (OUT) is triangular, the valve position ZT-301 is a staircase. Remedies: valve maintenance, a positioner, less integral action or a dead band on the error. (The instructor can inject the fault "Valve FV-301 sticking".)`,
      },
    ],
    quiz: [
      { q: 'Why does a flow loop use a small Kp and a short Ti?', options: ['Fast process, lots of noise, rate-limited valve', 'Because the process is integrating', 'To save CPU time'], explain: 'A large Kp amplifies noise and outruns the actuator.' },
      { q: 'A triangular valve command with a staircase valve position indicates…', options: ['A broken FT wire', 'Valve stiction', 'Ts too small'], explain: 'The valve only moves when the force exceeds static friction.' },
      { q: 'A reasonable Ts for a flow loop with a 4 s valve stroke?', options: ['10 s', '100 ms', '1 µs'], explain: 'Much shorter than the valve dynamics but no need to go below the scan cycle.' },
    ],
  },
  L29: {
    outcomes: [
      'Identify an integrating process and its gain Ki from the trend.',
      'Explain the effect of P and PI control on an integrating process (setpoint change and load change).',
      'Tune a PI for an integrating process with lambda.',
    ],
    sections: [
      {
        title: '1. Integrating process',
        body: `\`G(s) = Ki·e^(−θs) / s\` — the output does not settle at a new value but **ramps** at a rate proportional to the input.

Identification: hold OUT constant at ΔU away from the balance point and measure the level rate: \`Ki = (dh/dt) / ΔU\` [mm/s per %]. Tank T-301: 1 % valve opening ≈ 1.8 L/min ≈ **0.3 mm/s** → Ki ≈ 0.3.

Other examples: a tank level with a discharge pump, a motor shaft position (from speed), the pressure in a closed vessel without outflow.`,
      },
      {
        title: '2. P and PI on an integrating process',
        body: `| | Setpoint change | Load change (open XV-303) |
|---|---|---|
| **P** \`OUT = U0 + Kp·e\` | No steady-state error (the process already integrates) | An error remains: \`e = (u_req − U0)/Kp\` |
| **PI** | **Overshoot** on setpoint changes (always with PI on an integrator) | The error returns to 0 |

Unlike a self-regulating tank, where a P controller always leaves an error, even after a setpoint change.

For surge tanks often **P only** (or a very soft PI) is used so that the level "floats" and absorbs flow fluctuations for downstream equipment — called **averaging level control**.`,
      },
      {
        title: '3. Lambda tuning of a PI for an integrating process',
        body: `For \`G(s) = Ki·e^(−θs)/s\` and a desired closed-loop time constant λ:
- \`Kp = (2λ + θ) / (Ki·(λ + θ)²)\`
- \`Ti = 2λ + θ\`

Tank T-301 (Ki = 0.3, θ ≈ 2 s from the valve and the filter), λ = 10 s: Kp ≈ 0.5 %/mm, Ti ≈ 22 s.

**Choosing Ts**: an integrating process is slow → Ts 0.2–1 s. **Filtering LT**: surface waves make PV fluctuate by ±5–40 mm; Tf ≈ 1 s.

Note: integral anti-windup is essential — when the tank is empty or full the valve stays saturated for a long time.`,
      },
    ],
    quiz: [
      { q: 'P control on an integrating process, setpoint change (no load change): steady-state error?', options: ['Zero', 'Non-zero', 'Infinite'], explain: 'The process itself already contains an integrator.' },
      { q: 'Valve held 10 % away from balance, the level rises 3 mm/s. Ki = ?', options: ['0.3 mm/s/%', '3 mm/s/%', '30 mm/s/%'], explain: 'Ki = 3/10 = 0.3.' },
      { q: 'Lambda: Ki = 0.3, θ = 2 s, λ = 10 s. Ti = ?', options: ['10 s', '22 s', '12 s'], explain: 'Ti = 2λ + θ = 22 s.' },
    ],
  },
  L30: {
    outcomes: [
      'Describe the cascade control structure and when cascade pays off.',
      'Choose sampling times for the inner/outer loop; tuning order.',
      'Program two cyclic interrupt OBs that cooperate through a DB, with anti-windup in both loops.',
    ],
    sections: [
      {
        title: '1. What is cascade control?',
        body: `Two nested controllers:
- **Outer loop (master) LIC-301**: measures the level, its output is the **flow setpoint** FSP.
- **Inner loop (slave) FIC-301**: measures the flow and moves the valve so that Q = FSP.

On the P&ID: a signal line from LIC-301 to the **setpoint** of FIC-301 (cascade setpoint).

**Benefit**: disturbances entering the inner loop (supply pressure drop, nonlinear valve, stiction) are removed by the inner loop within seconds — **before** they can change the level. A single LIC loop only notices the disturbance once the level has already moved.

Real examples: furnace temperature → fuel flow; reactor temperature → jacket temperature; position → speed → current (drives, servos).`,
      },
      {
        title: '2. Conditions and sampling times',
        body: `- The inner loop must be **faster** than the outer loop by at least **3–5 times** (usually 5–10).
- One cyclic interrupt OB per loop: inner OB30 (100 ms), outer OB31 (1 s). The two OBs exchange data through the DB: \`"Ctrl".FSP\`.
- The outer loop sees the inner loop as an almost instantaneous element: for the tank, \`h\` rises 0.167 mm/s per L/min of imbalance.

| Loop | Process | Ts |
|---|---|---|
| Inner FIC | valve + flow (τ ≈ 0.3 s, 4 s valve) | 50–200 ms |
| Outer LIC | integrating, Ki ≈ 0.167 mm/s/(L/min) | 0.5–2 s |`,
      },
      {
        title: '3. Tuning and operation',
        body: `1. Leave the outer loop in **manual**, tune the inner loop (as in L28) to track FSP quickly with little overshoot.
2. Close the outer loop and tune it with lambda for an integrating process: \`LKp = (2λ + θ)/(Ki·(λ + θ)²)\`, \`LTi = 2λ + θ\` (θ ≈ response time of the inner loop).
3. **Anti-windup**: when the inner loop saturates (valve 100 % open and still not enough flow), the outer loop must stop integrating — otherwise it winds up.
4. Mode changes: outer loop in manual → FSP is set by the operator; inner loop in manual → the outer loop must track the measured flow.`,
      },
    ],
    quiz: [
      { q: 'In level → flow cascade control, the output of the LIC is…', options: ['The valve opening', 'The flow setpoint for the FIC', 'The discharge pump speed'], explain: 'The outer loop sets the setpoint of the inner loop.' },
      { q: 'Which disturbance does cascade control reject much better than a single loop?', options: ['Supply pressure drop (entering the inner loop)', 'A level setpoint change', 'LT measurement noise'], explain: 'The inner loop removes supply-side disturbances before the level can change.' },
      { q: 'Outer loop Ts = 1 s. A reasonable inner loop Ts?', options: ['2 s', '1 s', '0.1 s'], explain: 'The inner loop must be at least 5 times faster.' },
    ],
  },
};
