// English translation of src/labs/lecturesProcess.js (same order and counts).

export const LECTURES_EN_PROC = {
  L21: {
    outcomes: [
      'Read a P&ID per ISA-5.1: instrument letter codes, bubble symbols, signal line types, control loops and interlocks.',
      'Scale S7-1200 analog values (0..27648) to engineering units; recognise overrange and wire break.',
      'Program ON/OFF control and explain why a process with dead time always oscillates around the setpoint.',
      'Design safety interlocks independent of the control loop (TSHH, door switch, sensor fault).',
    ],
    sections: [
      {
        title: '1. What is a P&ID?',
        body: `A **P&ID** (Piping and Instrumentation Diagram) is the "common language" of process engineers, control engineers and operators. It shows the main equipment (furnaces, tanks, pumps, compressors), piping, valves, **instruments** and the **control loops** that connect them.

Symbols follow **ANSI/ISA-5.1**. Every instrument is a **bubble** holding a letter code (function) and a loop number:

| Bubble | Meaning |
|---|---|
| Plain circle | Field-mounted device (sensor, switch, actuator) |
| Circle with a horizontal bar | Panel-mounted, visible to the operator |
| Circle inside a square | Function performed in a shared control system (PLC/DCS), shown on the HMI |
| Diamond with I | Interlock logic |

| Line | Meaning |
|---|---|
| Solid heavy | Process line (pipe, energy flow) |
| Dashed | Electrical signal (4–20 mA, 24 V) |
| Dotted with small circles | Software / data link inside the PLC |`,
      },
      {
        title: '2. Instrument letter codes',
        body: `**First letter** = measured variable; **following letters** = function.

| First letter | Variable | Following letter | Function |
|---|---|---|---|
| T | Temperature | T | Transmitter |
| P | Pressure | I | Indicator |
| F | Flow | C | Controller |
| L | Level | Y | Relay/compute — relay, converter, electrical actuator |
| S | Speed | S | Switch |
| Z | Position | H / HH / L | High / high-high / low limit |

Example on furnace F-101: **TT-101** thermocouple + transmitter; **TIC-101** temperature indicating controller (in the PLC); **TY-101** solid-state relay SSR; **TSHH-102** temperature switch high-high; **ZSC-103** position switch "door closed" (C = closed).

Devices with the same **loop number** (101) belong to one control loop: TT-101 → TIC-101 → TY-101 → heating element EH-101.`,
      },
      {
        title: '3. Analog signals in the S7-1200',
        body: `Industrial transmitters output **4–20 mA** or **0–10 V**. The analog module digitizes them into an integer:

| Value | Meaning |
|---|---|
| 0 | Start of range (0 °C, 0 bar, 4 mA) |
| 27648 | End of range (1000 °C, 10 bar, 20 mA) |
| 27649..32511 | Overrange — still readable |
| 32767 (7FFF hex) | Wire break / channel fault |

Scaling to engineering units: \`PV = lo + (raw / 27648)·(hi − lo)\`. In the PLC use two instructions:
- \`NORM_X(MIN := 0, VALUE := "TT101", MAX := 27648)\` → real 0..1
- \`SCALE_X(MIN := 0.0, VALUE := …, MAX := 1000.0)\` → °C

**Always check for channel faults before controlling.** An open thermocouple → raw = 32767 → PV reads 1185 °C: an ON/OFF heater switches off (safe), but a cooling controller would run at full power! Signal the fault and drive outputs to their safe state.`,
      },
      {
        title: '4. ON/OFF (two-position) control',
        body: `The simplest law: \`u = 100 % (PV < SP); u = 0 (PV ≥ SP)\`.

Because the process has **inertia** and **dead time** θ (heat needs time to travel from the element to the thermocouple), when PV just reaches SP the heat "on its way" keeps raising PV → **overshoot**; when PV drops below SP the heater switches on but the temperature rises only after θ → **undershoot**. Result: PV **always oscillates** around SP, with an amplitude growing with θ and with the excess power.

Add measurement noise: when PV ≈ SP, noise pushes PV back and forth across SP every scan → the output **chatters**. An SSR can cope, but a contactor or a compressor wears out quickly → use **hysteresis** (L22) or continuous PID control (L23).`,
      },
      {
        title: '5. Safety interlocks',
        body: `The control loop (TIC) keeps quality; the **interlock** keeps safety — the two functions must stay separate:
- **TSHH-102** (950 °C): its own switch, independent of TT-101. Trip → cut the heater, **latch the fault**, Reset only once the over-temperature is gone.
- **ZSC-103**: door open → cut the heater (protects people).
- The last resort is a **hardware thermal fuse** at 990 °C (in the simulation reaching it counts as a defect).

On the P&ID an interlock is drawn as a diamond with **I**, with a signal line to the device it cuts (TY-101).`,
      },
    ],
    quiz: [
      { q: 'A "PIC-201" bubble drawn as a circle inside a square means?', options: ['A mechanical pressure gauge in the field', 'A pressure indicating controller implemented in the PLC/DCS', 'A pressure switch'], explain: 'P = pressure, I = indicating, C = controller; circle in a square = function in a shared control system.' },
      { q: 'An S7-1200 analog channel reads 32767. Why?', options: ['The pressure equals the end of range', 'Wire break / channel fault', 'Noise'], explain: '27648 is the end of range; 32767 (7FFF hex) is the channel fault value.' },
      { q: 'Why does ON/OFF on the furnace always oscillate around the setpoint?', options: ['Because the PLC scans too slowly', 'Because of the inertia and dead time of the process', 'Because the SSR is faulty'], explain: 'Heat "on its way" after switching off causes overshoot; after switching on you must wait θ before it rises.' },
    ],
  },

  L22: {
    outcomes: [
      'Program ON/OFF with hysteresis (Schmitt trigger) using a memory bit.',
      'Choose the hysteresis width from the noise amplitude and the motor start limit.',
      'Estimate the cycling period from the fill/drain rates and explain the effect of receiver volume.',
    ],
    sections: [
      {
        title: '1. Hysteresis',
        body: `Use **two thresholds** instead of one:
- PV ≤ \`SP − H/2\` → compressor **on**
- PV ≥ \`SP + H/2\` → compressor **off**
- In between → **keep** the previous state (a memory bit is needed)

In SCL: \`IF PV <= SP - H/2 THEN Comp := TRUE; END_IF;\` and \`IF PV >= SP + H/2 THEN Comp := FALSE; END_IF;\`

H must be **larger than the peak-to-peak noise** on PV, otherwise chattering remains. This is exactly the mechanical "cut-in 6 bar / cut-out 8 bar" pressure switch of a real compressor (lab L03).`,
      },
      {
        title: '2. Hysteresis width ↔ number of starts',
        body: `One on–off cycle takes: \`T ≈ H / v_in + H / v_out\`, where v_in, v_out are the pressure rise/fall rates (bar/s) read from the trend.

| Small H | Large H |
|---|---|
| Steadier pressure | Larger pressure ripple |
| Many starts per hour → hot motor, worn contacts | Few starts, longer motor life |

A real compressor motor typically allows about **6–15 starts per hour**. Besides hysteresis, use a **minimum rest time** (anti short-cycle) and a **minimum run time** with a TON. (The simulation is time-compressed, so the starts per minute are higher than in reality.)`,
      },
      {
        title: '3. Receiver volume sets the dynamics',
        body: `Air mass balance: \`C·dP/dt = Q_in − Q_out\` (Q_in: compressor, Q_out: air users). The larger the capacity C, the slower the pressure changes.

| HV-202 | Capacity | Process τ | Suitable for |
|---|---|---|---|
| Open (with V-202) | Large | ≈ 20 s | ON/OFF with hysteresis, Ts ≈ 0.1–0.5 s |
| Closed (V-201 only) | Small | ≈ 2 s | VFD + PI/PID, Ts ≈ 20–100 ms |

Try closing HV-202 while running ON/OFF: the number of starts jumps — a fast process does not suit ON/OFF. That is why modern air stations use a **VFD + PID** (L24).`,
      },
    ],
    quiz: [
      { q: 'SP = 7 bar, H = 1 bar. The compressor is off and PV = 6.8 bar. The compressor will…', options: ['Start', 'Stay off', 'Run at half speed'], explain: '6.8 bar is still inside the band (6.5..7.5) → keep the previous state.' },
      { q: 'Increasing the hysteresis width H gives…', options: ['Fewer starts, larger pressure ripple', 'More starts', 'No change'], explain: 'The period T ≈ H/v_in + H/v_out grows with H.' },
      { q: 'Why does closing HV-202 make ON/OFF switch more often?', options: ['Small capacity → pressure changes fast', 'The VFD gets weaker', 'The sensor gets noisier'], explain: 'C·dP/dt = ΔQ: small C means large dP/dt.' },
    ],
  },

  L23: {
    outcomes: [
      'Describe a process with a first-order-plus-dead-time (FOPDT) model K, τ, θ.',
      'Choose the sampling time Ts from τ and θ; explain what happens when Ts is too small or too large.',
      'Discretize the PI controller from its transfer function with backward Euler / Tustin, in position and velocity form.',
      'Separate the sampling period (OB30) from the SSR pulse-width period; integral anti-windup.',
    ],
    sections: [
      {
        title: '1. FOPDT process model',
        body: `Most thermal, pressure and level processes are well approximated by **first order plus dead time**:

\`G(s) = K·e^(−θs) / (τs + 1)\`

| Parameter | Meaning | Furnace F-101 | Vessel V-201 (HV-202 closed) |
|---|---|---|---|
| K | Gain: ΔPV / ΔOUT | ≈ 9 °C/% | ≈ 0.1 bar/% |
| τ | Time constant (to 63 %) | ≈ 70 s | ≈ 2 s |
| θ | Dead time | ≈ 10 s | ≈ 0.1 s (+ 1 s VFD ramp) |

A real furnace has τ of tens of minutes; the simulation is time-compressed to fit a lab session (use ×5, ×10 on the toolbar).`,
      },
      {
        title: '2. Choosing the sampling time Ts',
        body: `A digital controller "looks" at the process only every Ts seconds. Rules of thumb:
- \`Ts ≈ τ/20 … τ/10\` (10–20 samples within the closed-loop response time)
- \`Ts ≤ θ/4\` when dead time dominates
- Slow sampling adds a delay of about **Ts/2** to the loop → less stability margin.

| Control loop | Typical Ts |
|---|---|
| Liquid flow, liquid pressure | 0.1 – 0.5 s |
| Gas pressure (small vessel), speed | 10 – 100 ms |
| Level | 1 – 5 s |
| Temperature (furnace, tank) | 1 – 10 s |
| Concentration, slow pH | 10 – 60 s |

**Too fast** (Ts ≪ τ/50): quantization makes \`e[k] − e[k−1]\` mostly noise → the D term is useless; CPU load grows. **Too slow** (Ts > τ/5): poor response, oscillation, aliasing of noise (L25).

In the PLC use a **cyclic interrupt OB (OB30..38)**: it is called exactly every Ts, whereas the OB1 scan time varies. In PLC Studio: add an OB → choose "Cyclic interrupt" and set the **Cycle time** at the top of the block. The constant \`Ts\` used in the formulas **must equal** the OB30 period.`,
      },
      {
        title: '3. Discretizing a transfer function',
        body: `Replace the operator s by an approximation in z (z⁻¹ = "previous sample"):

| Method | Replace s by | Notes |
|---|---|---|
| Forward Euler | \`(z − 1)/Ts\` | Simple, may become unstable for large Ts |
| Backward Euler | \`(1 − z⁻¹)/Ts\` | Always stable, the usual choice in PLCs |
| Tustin (bilinear) | \`(2/Ts)·(z − 1)/(z + 1)\` | Most accurate in frequency |

PI controller \`C(s) = Kp·(1 + 1/(Ti·s))\`, backward Euler for the integral:

**Position form** (used in this lab):
- \`I[k] = I[k−1] + Kp·(Ts/Ti)·e[k]\`
- \`u[k] = Kp·e[k] + I[k]\`

**Velocity form** (incremental, inherently anti-windup when u is clamped):
- \`u[k] = u[k−1] + Kp·(e[k] − e[k−1]) + Kp·(Ts/Ti)·e[k]\`

Tustin for the integral: \`I[k] = I[k−1] + Kp·Ts/(2Ti)·(e[k] + e[k−1])\`.`,
      },
      {
        title: '4. Integral windup',
        body: `When the output is already 100 % (furnace start-up, door open) and the error is still large, the integral keeps accumulating → when PV approaches SP, I is far too large and causes a **big overshoot**. Anti-windup:
- **Clamping**: limit I to 0..100 % or stop integrating while u saturates in the same direction as e.
- **Back-calculation**: \`I += (Ts/Tt)·(u_sat − u)\` (u_sat: limited output).`,
      },
      {
        title: '5. Control period: SSR pulse-width modulation',
        body: `An SSR is only ON/OFF. To get an average power of OUT %, use **time-proportioning**: in every period \`PwmT\`, switch on for \`OUT/100·PwmT\` seconds.

Choosing PwmT:
- **Much shorter** than the inertia of the heater/process (here the element ≈ 8 s) → the temperature does not ripple with the pulses.
- **Much longer** than the time resolution: OB31 runs every 100 ms, PwmT = 2 s → 5 % resolution.
- SSR: 1–5 s; contactor: ≥ 20–60 s (mechanical life).
- Usually \`PwmT ≥ Ts\` so that each OUT value is "played" for at least one full period.

Two different periods, two different OBs: **OB30 (Ts = 1 s)** computes the PI, **OB31 (100 ms)** generates the pulses.`,
      },
    ],
    quiz: [
      { q: 'A furnace has τ = 70 s, θ = 10 s. Which Ts is most reasonable?', options: ['10 ms', '1 s', '30 s'], explain: 'τ/20..τ/10 = 3.5..7 s and θ/4 = 2.5 s → about 1 s is a safe choice.' },
      { q: 'OB30 has a 500 ms cycle but "Ctrl".Ts = 1.0. The PI will…', options: ['Behave the same', 'Integrate twice as fast (real Ti is halved)', 'Integrate twice as slowly'], explain: 'It is called twice per second and each call adds Kp·1.0/Ti·e → double integration.' },
      { q: 'Pulse-width output with PwmT = 60 s on a furnace whose element has τ ≈ 8 s will…', options: ['Make the temperature ripple strongly with the pulses', 'Be better than PwmT = 2 s', 'Make no difference'], explain: 'PwmT must be much shorter than the process inertia.' },
    ],
  },

  L24: {
    outcomes: [
      'Compare P, PI and PD control for steady-state error, response speed and noise sensitivity.',
      'Discretize the derivative term and explain "derivative kick".',
      'Choose Ts for a fast VFD loop; limit the analog output.',
    ],
    sections: [
      {
        title: '1. The three terms P, I, D',
        body: `\`u(t) = Kp·[ e + (1/Ti)∫e dt + Td·de/dt ]\`

| Controller | Advantages | Drawbacks |
|---|---|---|
| **P** \`u = U0 + Kp·e\` | Simple, fast | **Steady-state error** when the load differs from the operating point U0: \`e_ss = (u_req − U0)/Kp\` (u_req: required output) |
| **PI** | Removes the steady-state error | Slower, overshoots if Ti is small |
| **PD** \`u = U0 + Kp·e + D\` | Fast response, less overshoot (anticipation) | Still a steady-state error; **amplifies measurement noise** |
| **PID** | All three | The D term must be filtered (L25) |

Raising Kp to shrink the P error → oscillation, instability. That is why the I term is needed.`,
      },
      {
        title: '2. Discretizing the D term',
        body: `Backward Euler: \`D[k] = Kp·Td·(e[k] − e[k−1]) / Ts\`

- **Noise gain**: a noise δ on PV changes D by \`Kp·Td·δ/Ts\`. The smaller Ts, the more sensitive D is to noise → do not sample uselessly fast.
- **Derivative kick**: when SP steps, e steps too → D becomes a huge spike. Fix: differentiate the **measurement**: \`D[k] = −Kp·Td·(PV[k] − PV[k−1]) / Ts\` (between steps SP is constant, so the trend looks the same).
- Store e[k−1] (or PV[k−1]) at the **end** of every OB30 call.`,
      },
      {
        title: '3. Fast loop with a VFD',
        body: `Vessel V-201 (HV-202 closed): τ ≈ 2 s; the VFD ramps 0 → 100 % in 1 s (like a rate limiter). Choose \`Ts = 20 … 100 ms\`; the PLC scans OB1 every 10 ms, so the shortest OB30 period is 10 ms.

Output: \`SC201 := REAL_TO_INT(OUT·276.48)\` with OUT **limited to 0..100 %** — otherwise a negative OUT becomes a negative number and OUT > 118 % overflows Int.

Tuning hint: start with P only (very large Ti, Td = 0), raise Kp until it oscillates slightly and then halve it; add I with Ti ≈ τ; try a small D (Td ≈ 0.05–0.1 s).`,
      },
    ],
    quiz: [
      { q: 'P controller (Kp = 10 %/bar, U0 = 50 %) needs 70 % speed to hold the pressure. Steady-state error ≈ ?', options: ['0 bar', '2 bar', '0.2 bar'], explain: 'e = (70 − 50)/10 = 2 bar.' },
      { q: 'Why differentiate PV instead of the error e?', options: ['To avoid a large spike when SP steps', 'To get integral action', 'To run faster'], explain: 'A setpoint step makes de/dt huge for one sample (derivative kick).' },
      { q: 'Reducing Ts from 50 ms to 10 ms (same Td), the noise on the D term will…', options: ['Drop 5 times', 'Grow about 5 times', 'Stay the same'], explain: 'D ≈ Kp·Td·δ/Ts.' },
    ],
  },

  L25: {
    outcomes: [
      'Discretize a first-order low-pass filter and compute α from Tf and Ts.',
      'Choose Tf to balance noise reduction against the lag added to the control loop.',
      'Explain aliasing and how to prevent it: sample fast enough, filter before reducing the sample rate.',
      'Apply digital filtering in PID (D term), HMI displays, weighing, level measurement.',
    ],
    sections: [
      {
        title: '1. First-order low-pass filter',
        body: `\`G(s) = 1 / (Tf·s + 1)\` — cut-off frequency \`fc = 1/(2π·Tf)\`. A component at frequency f is attenuated by \`1/√(1 + (f/fc)²)\`.

Discretization (backward Euler): \`y[k] = y[k−1] + α·(x[k] − y[k−1])\`, with **\`α = Ts / (Tf + Ts)\`**

| Discretization | α |
|---|---|
| Backward Euler | \`Ts / (Tf + Ts)\` |
| Exact (ZOH) | \`1 − e^(−Ts/Tf)\` |
| Tustin | \`y[k] = a·y[k−1] + b·(x[k] + x[k−1])\`, \`a = (2Tf − Ts)/(2Tf + Ts)\`, \`b = Ts/(2Tf + Ts)\` |

Example Ts = 20 ms, Tf = 0.15 s → α ≈ 0.118; fc ≈ 1.06 Hz; 20 Hz noise is reduced about 19 times.

It needs **one memory variable** y[k−1] — very light for a PLC. It is also called an "exponential moving average" (EMA).`,
      },
      {
        title: '2. Choosing Tf',
        body: `- \`fc\` several times below the noise frequency (compressor pulsation 10–25 Hz → fc ≈ 1 Hz).
- \`Tf\` smaller than about **τ/10** of the process: the filter is an extra lag inside the loop; a large Tf makes the loop slow and oscillatory.
- \`Tf ≥ Ts\`; with Tf ≈ 0, α ≈ 1 and nothing is filtered.

Filter the **measurement** used by both P and D; or filter only the D term with the standard form \`Td·s / (Td/N·s + 1)\`, N = 5..20.`,
      },
      {
        title: '3. Aliasing',
        body: `Shannon's sampling theorem: to see a signal of frequency f correctly, sample at \`fs > 2f\`. A noise component with f > fs/2 does not disappear — it **masquerades** as a low frequency \`|f − n·fs|\`.

Example: 19 Hz noise, Ts = 100 ms (fs = 10 Hz) → a **1 Hz** "fake" oscillation shows on PV. A digital filter running AFTER sampling **cannot** tell this fake oscillation from a real one → the PID reacts wrongly.

Prevention:
- Analog filtering **before** sampling (the AI module filter: choose 50 Hz / 20 ms integration).
- **Fast** sampling (OB30 at 10–20 ms) + digital filter, and only then, if needed, run the PID slower (decimation).`,
      },
      {
        title: '4. Other uses of digital filters',
        body: `| Application | Hint |
|---|---|
| HMI display (numbers keep jumping) | Tf = 0.5–2 s for display only, not for control |
| Electronic scale, load cell | Strong filter + moving average, bypass the filter on large changes |
| Sloshing liquid level | Tf of a few seconds, combined with hysteresis for an ON/OFF pump |
| PID D term | Always filtered (N = 5..20) |
| Threshold alarms | Filter + hysteresis + time delay to avoid false alarms |

An N-sample moving average (FIR) also filters well but needs N memory cells; a first-order EMA (IIR) needs only 1.`,
      },
    ],
    quiz: [
      { q: 'Ts = 50 ms, Tf = 0.45 s. α = ?', options: ['0.1', '0.9', '0.05'], explain: 'α = 0.05/(0.45 + 0.05) = 0.1.' },
      { q: '23 Hz noise sampled with Ts = 50 ms (20 Hz). On PV you see an oscillation of about…', options: ['23 Hz', '3 Hz', 'Nothing'], explain: '|23 − 20| = 3 Hz — aliasing.' },
      { q: 'A Tf that is too large (Tf ≈ τ) causes…', options: ['A slow, oscillatory control loop', 'More noise', 'No effect'], explain: 'The filter is an extra lag inside the loop.' },
    ],
  },

  L26: {
    outcomes: [
      'Perform a step test in manual mode and identify K, τ, θ (28 % – 63 % method).',
      'Compute PID parameters with Ziegler–Nichols, Cohen–Coon, IMC/lambda and compare the responses.',
      'Discretize a full PID with a derivative filter, integral anti-windup and bumpless mode transfer.',
    ],
    sections: [
      {
        title: '1. Step test — FOPDT identification',
        body: `1. **Manual** mode, wait until PV is steady, record PV₀ and OUT₀.
2. Step OUT by ΔU (e.g. 0 → 30 %), record the PV trend until it settles at PV∞.
3. \`K = (PV∞ − PV₀) / ΔU\`
4. Read t₂₈ (PV reaches 28.3 % of the change) and t₆₃ (63.2 %):
   - \`τ = 1.5·(t₆₃ − t₂₈)\`
   - \`θ = t₆₃ − τ\`

Furnace F-101 (ΔU = 30 %): PV rises ≈ 270 °C → K ≈ 9 °C/%. Your measurement may differ slightly because of noise and the starting temperature.`,
      },
      {
        title: '2. Tuning formulas',
        body: `| Method | Kp | Ti | Td |
|---|---|---|---|
| Ziegler–Nichols (reaction curve) | \`1.2·τ/(K·θ)\` | \`2θ\` | \`0.5θ\` |
| Cohen–Coon (PI) | \`(τ/(K·θ))·(0.9 + θ/(12τ))\` | \`θ·(30 + 3θ/τ)/(9 + 20θ/τ)\` | — |
| IMC / lambda (PID) | \`(τ + θ/2)/(K·(λ + θ/2))\` | \`τ + θ/2\` | \`τθ/(2τ + θ)\` |

- **Ziegler–Nichols**: fast but strongly oscillatory (quarter-amplitude decay) — Kp usually has to be reduced.
- **IMC/lambda**: choose λ = the desired closed-loop time constant; λ ≈ θ…3θ — a large λ is smooth, with little overshoot, and robust.

Furnace example (K = 9, τ = 70, θ = 10), IMC with λ = 15 s: Kp ≈ 0.4 %/°C, Ti = 75 s, Td ≈ 4.7 s.`,
      },
      {
        title: '3. Full discrete PID',
        body: `\`C(s) = Kp·[1 + 1/(Ti·s) + Td·s/(Tf·s + 1)]\` — backward Euler, D on the filtered PV:

1. \`PVf[k] = PVf[k−1] + Ts/(Tf + Ts)·(PV[k] − PVf[k−1])\`
2. \`e[k] = SP − PV[k]\`
3. \`D[k] = −Kp·Td·(PVf[k] − PVf[k−1]) / Ts\`
4. \`u = Kp·e + I + D\`; if u is not saturated (or e drives u out of saturation): \`I += Kp·Ts/Ti·e\`
5. \`OUT = LIMIT(0, Kp·e + I + D, 100)\`; store \`PVf[k−1] := PVf[k]\`

Choose \`Tf ≈ Td/N\` (N = 5..10) but not smaller than Ts.`,
      },
      {
        title: '4. Bumpless manual ↔ automatic transfer',
        body: `In manual: \`OUT = ManOut\`. If I = 0 when switching to automatic, then \`OUT = Kp·e\` → a sudden jump (maybe from 30 % to 80 %).

**Integral tracking**: in manual mode keep assigning \`I := ManOut − Kp·e\`. When switching to automatic, \`Kp·e + I = ManOut\` → the output is continuous, then the PID gradually brings PV to SP.

Conversely, when switching automatic → manual, set \`ManOut := OUT\` so that the operator starts from the current value.

The TIA Portal **PID_Compact** block does all of this for you (auto-tuning, anti-windup, bumpless) — writing it yourself once helps you understand and configure the standard block correctly.`,
      },
    ],
    quiz: [
      { q: 'ΔU = 20 %, PV rises 180 °C, t₂₈ = 30 s, t₆₃ = 70 s. τ and θ ≈ ?', options: ['τ = 60 s, θ = 10 s', 'τ = 70 s, θ = 30 s', 'τ = 40 s, θ = 30 s'], explain: 'τ = 1.5·(70 − 30) = 60 s; θ = 70 − 60 = 10 s.' },
      { q: 'Increasing λ in IMC makes…', options: ['Kp smaller, a smoother and more robust response', 'Kp larger, faster', 'Ti smaller'], explain: 'Kp = (τ + θ/2)/(K(λ + θ/2)).' },
      { q: 'Integral tracking in manual mode means assigning…', options: ['I := 0', 'I := ManOut − Kp·e', 'I := ManOut'], explain: 'So that Kp·e + I = ManOut at the moment of switching.' },
    ],
  },
};
