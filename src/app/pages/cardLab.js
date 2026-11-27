// Trang lab L33 (Bài 2 — card STM32 + RS232): không có PLC. Bồn R-101 nối với card STM32 ẢO (src/sim/stm32card.js);
// "máy tính" gồm terminal COM (Câu 2.3) và phần mềm giám sát vòng 100 + 102 (Câu 2.4, PD chạy trên máy tính, Ts = 100 ms).
import { h } from '../dom.js';
import { t } from '../i18n.js';
import { icon } from '../components/icons.js';
import { split, toast } from '../components/ui.js';
import { createSession } from '../labSession.js';
import { createMachineView } from '../machine/machineView.js';
import { createGuidePanel } from '../machine/guidePanel.js';
import { lectureFor, hasSeenLab, markSeenLab } from '../lectures.js';
import { storage } from '../store.js';
import { SerialWire, VirtualCard, CardLink, SerialBridge, showFrame, AI_TAGS, AO_TAGS } from '../../sim/stm32card.js';

const AI_NAMES = ['LIT-100', 'PT-101', 'TT-102', 'FT-101A', 'FT-101B'];
const AO_NAMES = ['FCV-101A', 'FCV-101B', 'V-1', 'V-2'];
const COLORS = { T: '#e0662f', TSP: '#b0761c', PWM: '#3aa35b', L: '#2a86c9' };

export async function cardLabPage({ id, lab, eng, user, LECTURES }) {
  const sess = createSession(eng, lab.machineId, { setup: lab.raw?.setup });
  const { m, plc } = sess;
  const def = m.def;
  const wire = new SerialWire();
  const disposers = [];
  const now = () => (m.time / 1000).toFixed(1).padStart(7, ' ');

  /* ---------- Nhật ký khung ---------- */
  const logBox = h('div.card-log', { role: 'log', 'aria-live': 'off' });
  let showAuto = storage.get('bk.card.auto', false);
  let source = 'manual';
  function log(dir, f, src = source) {
    if (src === 'auto' && !showAuto) return;
    const cls = dir === 'tx' ? 'tx' : f.startsWith('@ERR') ? 'err' : 'rx';
    logBox.append(h('div.card-log-row.' + cls, h('span.muted', now()), h('span.card-dir', dir === 'tx' ? 'PC → card' : 'card → PC'), h('code', showFrame(f))));
    while (logBox.childElementCount > 300) logBox.firstChild.remove();
    logBox.scrollTop = logBox.scrollHeight;
  }

  /* ---------- Card + đường truyền + phía máy tính ---------- */
  const leds = { pwr: h('span.card-led.on.pwr'), tx: h('span.card-led.tx'), rx: h('span.card-led.rx'), safe: h('span.card-led.safe') };
  const blink = (k) => { leds[k].classList.add('on'); clearTimeout(leds[k]._t); leds[k]._t = setTimeout(() => leds[k].classList.remove('on'), 60); };
  const card = new VirtualCard(m, wire, {
    onEvent: (e) => {
      taskEvent(e);
      if (e.type === 'rx' || e.type === 'rxbyte') blink('rx');
      else if (e.type === 'tx') blink('tx');
      else if (e.type === 'watchdog') { logBox.append(h('div.card-log-row.err', h('span.muted', now()), h('span.card-dir', 'card'), h('span', t('card.watchdog')))); setStatus(); }
    },
  });
  const link = new CardLink(wire, { onFrame: (dir, f) => log(dir, f) });
  disposers.push(() => { stopScan(); card.dispose(); wire.dispose(); });

  /* ---------- Kết nối ---------- */
  const portSel = h('select.select.sm', { 'aria-label': t('card.port') },
    h('option', { value: 'COM3' }, t('card.portCard')), h('option', { value: 'COM1' }, t('card.portNone')));
  const status = h('span.pill');
  const btnConn = h('button.btn.sm.primary', { type: 'button', onclick: () => (link.open ? disconnect() : connect()) });
  function setStatus(msg) {
    status.textContent = msg || (link.open ? t('card.online') : t('card.offline'));
    status.className = 'pill ' + (link.open ? 'ok' : '');
    btnConn.textContent = link.open ? t('card.disconnect') : t('card.connect');
    btnConn.disabled = !!bridge; portSel.disabled = !!bridge;
    btnScan.disabled = !link.open; sendBtn.disabled = !link.open || scanning; termIn.disabled = !link.open || scanning;
    quick.querySelectorAll('button').forEach((b) => { b.disabled = !link.open || scanning; });
    btnBridge.textContent = bridge ? t('card.bridgeStop') : t('card.bridgeBtn');
    btnBridge.disabled = !bridge && link.open;
    bridgeSt.textContent = bridge ? t('card.bridgeOn') : '';
  }

  /* ---------- C# thật: card ảo nghe trên cổng COM của máy (Web Serial + cặp COM ảo com0com) ---------- */
  let bridge = null;
  const hasSerial = typeof navigator !== 'undefined' && !!navigator.serial;
  const btnBridge = h('button.btn.sm', { type: 'button', onclick: () => (bridge ? stopBridge() : startBridge()) });
  const bridgeSt = h('span.small.ok-text');
  async function startBridge() {
    if (!hasSerial) { toast(t('card.bridgeNo'), 'err', 4000); return; }
    let port;
    try { port = await navigator.serial.requestPort(); } catch { return; }      // người dùng hủy hộp chọn cổng
    const b = new SerialBridge(card, port, { onFrame: (dir, f) => log(dir, f, 'manual'), onClose: () => { if (bridge === b) { bridge = null; setStatus(); } } });
    try { await b.start(); } catch (e) { toast(t('card.bridgeErr', { msg: e?.message || e }), 'err', 5000); return; }
    bridge = b; source = 'manual';
    setTab('term'); setStatus();
  }
  async function stopBridge() { const b = bridge; bridge = null; await b?.stop(); setStatus(); }
  disposers.push(() => { bridge?.stop(); });
  const bridgeBox = h('details.card-bridge',
    h('summary', h('b', t('card.bridge')), ' ', h('span.small.muted', t('card.bridgeSub'))),
    h('div.card-bridge-row', btnBridge, bridgeSt),
    hasSerial ? null : h('p.small.err-text', t('card.bridgeNo')),
    h('ol.small', [1, 2, 3, 4, 5].map((i) => h('li', t('card.bh' + i)))));
  async function connect() {
    if (portSel.value !== 'COM3') {
      link.open = true; link.sendRaw('@CON0000000000\r\n'); link.open = false;
      setStatus(t('card.noReply')); toast(t('card.noReply'), 'err', 2500); return;
    }
    try { source = 'manual'; const idStr = await link.connect(); setStatus(t('card.connected', { id: idStr })); }
    catch { link.open = false; setStatus(t('card.noReply')); }
  }
  function disconnect() { stopScan(); source = 'manual'; link.disconnect(); setStatus(); }

  /* ---------- Bảng card ---------- */
  const aiRows = AI_NAMES.map((n, i) => ({ n, ch: i + 1, mA: h('td.mono'), code: h('td.mono') }));
  const aoRows = AO_NAMES.map((n, i) => ({ n, ch: i + 1, mA: h('td.mono'), code: h('td.mono') }));
  const pwmCell = h('td.mono');
  const cardBox = h('section.card-board',
    h('div.card-board-head', h('b', 'STM32F103C8T6'), h('span.muted.small', ' · USART1 57600-N-8-1'), h('span.spacer'),
      h('span.card-ledbox', leds.pwr, 'PWR'), h('span.card-ledbox', leds.tx, 'TX'), h('span.card-ledbox', leds.rx, 'RX'), h('span.card-ledbox', leds.safe, t('card.safe'))),
    h('div.card-tables',
      h('table.io-table', h('thead', h('tr', h('th', 'AI'), h('th', t('card.device')), h('th', 'mA'), h('th', 'ADC'))),
        h('tbody', aiRows.map((r) => h('tr', { title: AI_TAGS[r.ch - 1] }, h('td.mono', '0' + r.ch), h('td', r.n), r.mA, r.code)))),
      h('table.io-table', h('thead', h('tr', h('th', 'AO'), h('th', t('card.device')), h('th', 'DAC'), h('th', 'mA'))),
        h('tbody', aoRows.map((r) => h('tr', { title: AO_TAGS[r.ch - 1] }, h('td.mono', '0' + r.ch), h('td', r.n), r.code, r.mA)),
          h('tr', h('td.mono', 'PWM'), h('td', 'TCV-102'), pwmCell, h('td.mono', '‰'))))));
  function refreshCard() {
    aiRows.forEach((r) => { const ma = card.mA(r.ch); r.mA.textContent = ma.toFixed(2); r.code.textContent = String(Math.round((ma * 0.15 / 3.3) * 4095)); });
    aoRows.forEach((r, i) => { r.code.textContent = String(card.ao[i]); r.mA.textContent = card.aoMA(i).toFixed(2); });
    pwmCell.textContent = String(card.pwm);
    leds.safe.classList.toggle('on', card.safe);
  }

  /* ---------- Terminal (Câu 2.3) ---------- */
  const termIn = h('input.input.mono', { maxlength: 16, placeholder: '@RAI0300000000', 'aria-label': t('card.frameIn'), spellcheck: 'false',
    onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); sendTerm(); } } });
  const sendBtn = h('button.btn.sm', { type: 'button', onclick: () => sendTerm() }, icon('send', { size: 13 }), t('card.send'));
  function sendTerm(text) {
    let s = (text ?? termIn.value).trim().toUpperCase();
    if (!s) return;
    if (!s.startsWith('@')) s = '@' + s;
    if (s.length !== 14) { toast(t('card.badLen', { n: s.length }), 'err', 2500); return; }
    source = 'manual'; link.queue = [];
    link.sendRaw(s + '\r\n');
    if (text === undefined) termIn.value = '';
  }
  const EX = [['@CON0000000000', 'CON'], ['@RAA0000000000', 'RAA'], ['@RAI0300000000', 'RAI 03'], ['@WAO0300002400', 'V-1 50 %'], ['@WAO0400001600', 'V-2 25 %'], ['@PWM0100000500', 'PWM 50 %'], ['@WAO0100004000', 'FCV-101A 100 %'], ['@RST0000000000', 'RST'], ['@XYZ0000000000', 'ERR']];
  const quick = h('div.card-quick', EX.map(([f, l]) => h('button.btn.ghost.sm.mono', { type: 'button', title: f, onclick: () => sendTerm(f) }, l)));
  const autoChk = h('label.small', h('input', { type: 'checkbox', checked: showAuto, onchange: (e) => { showAuto = e.target.checked; storage.set('bk.card.auto', showAuto); } }), ' ', t('card.showAuto'));
  const termPane = h('div.card-term',
    h('p.small.muted', t('card.termHint')),
    h('div.card-term-in', termIn, h('span.mono.muted', '␍␊'), sendBtn),
    quick,
    h('div.card-log-head', h('b.small', t('card.log')), h('span.spacer'), autoChk, h('button.btn.ghost.sm', { type: 'button', onclick: () => logBox.replaceChildren() }, t('card.clear'))),
    logBox);

  /* ---------- Phần mềm giám sát (Câu 2.4) ---------- */
  const P = { LH: 80, LHyst: 5, LL: 15, V1: 0, V2: 0, TSP: 60, Kp: 8, Kd: 40, Tf: 1, Ts: 0.1, auto: true, man: 0 };
  let pvf = 30, pvf1 = 30, levelHi = false, u = 0, L = 0, T = 0, scanning = false, busy = false, lastTick = 0, tsReal = 0, errs = 0, timer = null;
  const num = (k, step = 'any', w = 70) => h('input.input.sm.mono', { type: 'number', step, value: P[k], style: `width:${w}px`, onchange: (e) => { const v = parseFloat(e.target.value); if (Number.isFinite(v)) P[k] = v; } });
  const slider = (k, out) => h('input', { type: 'range', min: 0, max: 100, step: 1, value: P[k], oninput: (e) => { P[k] = +e.target.value; out.textContent = P[k] + ' %'; } });
  const v1Out = h('span.mono', '0 %'), v2Out = h('span.mono', '0 %'), manOut = h('span.mono', '0 %');
  const lvlBar = h('div.card-level-fill'), lvlTxt = h('b.mono'), lah = h('span.card-lamp');
  const tTxt = h('b.mono'), uTxt = h('b.mono'), tsTxt = h('span.mono.small'), lockTxt = h('span.small.err-text');
  const btnScan = h('button.btn.sm', { type: 'button', onclick: () => (scanning ? stopScan() : startScan()) });
  const modeSel = h('select.select.sm', { onchange: (e) => { P.auto = e.target.value === 'auto'; } }, h('option', { value: 'auto' }, 'AUTO (PD)'), h('option', { value: 'man' }, 'MAN'));
  const canvas = h('canvas.card-trend', { width: 640, height: 170, 'aria-label': t('card.trend') });
  const series = { T: [], TSP: [], PWM: [], L: [] };

  const mon = h('div.card-mon',
    h('div.card-mon-bar', btnScan, h('span.small.muted', t('card.ts')), tsTxt, h('span.spacer'), h('span.small.muted', t('card.monHint'))),
    h('div.card-loops',
      h('section.card-loop',
        h('h4', t('card.loop100')),
        h('div.card-level', lvlBar, h('div.card-level-lh', { style: 'bottom:80%' })),
        h('div.card-row', h('span', 'L'), lvlTxt, h('span', lah, ' LAH-100'), lockTxt),
        h('div.card-row', h('label', 'LH ', num('LH', 1, 56), ' %'), h('label', t('card.hyst') + ' ', num('LHyst', 1, 48), ' %')),
        h('div.card-row', h('label.card-sl', 'V-1 ', slider('V1', v1Out), v1Out)),
        h('div.card-row', h('label.card-sl', 'V-2 ', slider('V2', v2Out), v2Out))),
      h('section.card-loop',
        h('h4', t('card.loop102')),
        h('div.card-row', h('span', 'T'), tTxt, h('span', 'PWM'), uTxt),
        h('div.card-row', h('label', 'TSP ', num('TSP', 1, 60), ' °C'), modeSel),
        h('div.card-row', h('label', 'Kp ', num('Kp', 0.5, 56)), h('label', 'Kd ', num('Kd', 1, 56)), h('label', 'Tf ', num('Tf', 0.1, 50), ' s')),
        h('div.card-row', h('label', 'LL ', num('LL', 1, 50), ' %'), h('label.card-sl', 'MAN ', slider('man', manOut), manOut)))),
    h('div.card-legend', Object.entries({ T: 'T (°C)', TSP: 'TSP', PWM: 'PWM (%)', L: 'L (%)' }).map(([k, l]) => h('span', h('i', { style: `background:${COLORS[k]}` }), l))),
    canvas);

  async function cycle() {
    if (busy || !link.open) return;
    busy = true; source = 'auto';
    const t0 = m.time;
    try {
      link.queue = [];
      const ai = await link.readAll();
      L = CardLink.scale(ai[1], 0, 100);
      T = CardLink.scale(ai[3], 0, 150);
      // vòng 100
      if (L >= P.LH) levelHi = true; else if (L <= P.LH - P.LHyst) levelHi = false;
      // vòng 102: PD rời rạc + lọc, đo Ts thật theo thời gian mô phỏng
      const ts = lastTick ? (m.time - lastTick) / 1000 : P.Ts; lastTick = m.time; tsReal = ts;
      pvf += (ts / (P.Tf + ts)) * (T - pvf);
      const e = P.TSP - pvf, d = (-P.Kd * (pvf - pvf1)) / Math.max(0.02, ts);
      pvf1 = pvf;
      u = P.auto ? (P.TSP - 30) / 1 + P.Kp * e + d : P.man;
      u = L < P.LL ? 0 : Math.max(0, Math.min(100, u));
      m.extSP = { T: P.TSP };
      await link.writeAO(3, levelHi ? 0 : P.V1);
      await link.writeAO(4, P.V2);
      await link.writePWM(u);
      push(); errs = 0;
    } catch {
      errs++; if (errs >= 3) { toast(t('card.timeout'), 'err', 3000); stopScan(); }
    } finally { busy = false; void t0; }
  }
  function push() {
    for (const [k, v] of [['T', T], ['TSP', P.TSP], ['PWM', u], ['L', L]]) { series[k].push(v); if (series[k].length > 600) series[k].shift(); }
  }
  function startScan() {
    if (!link.open) return;
    scanning = true; lastTick = 0; pvf = pvf1 = T || 30;
    timer = setInterval(cycle, Math.max(20, 100 / (plc.opts.speed || 1)));
    setStatus(); btnScan.textContent = t('card.stopScan'); btnScan.classList.add('stopb');
  }
  function stopScan() {
    scanning = false; if (timer) clearInterval(timer); timer = null; source = 'manual'; m.extSP = null;
    btnScan.textContent = t('card.startScan'); btnScan.classList.remove('stopb'); setStatus();
  }
  btnScan.textContent = t('card.startScan');

  function draw() {
    const ctx = canvas.getContext('2d'); if (!ctx) return;
    const W = canvas.width, H = canvas.height, cs = getComputedStyle(canvas);
    ctx.clearRect(0, 0, W, H);
    ctx.strokeStyle = cs.getPropertyValue('--border') || '#888'; ctx.lineWidth = 1;
    ctx.fillStyle = cs.color; ctx.font = '10px sans-serif';
    for (const g of [0, 50, 100, 150]) { const y = H - 14 - (g / 150) * (H - 24); ctx.beginPath(); ctx.moveTo(26, y); ctx.lineTo(W, y); ctx.stroke(); ctx.fillText(String(g), 2, y + 3); }
    for (const [k, s] of Object.entries(series)) {
      if (s.length < 2) continue;
      ctx.strokeStyle = COLORS[k]; ctx.lineWidth = k === 'TSP' ? 1.2 : 1.8; ctx.beginPath();
      s.forEach((v, i) => { const x = 26 + (i / 599) * (W - 30), y = H - 14 - (Math.max(0, Math.min(150, v)) / 150) * (H - 24); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
      ctx.stroke();
    }
  }
  function refreshMon() {
    lvlBar.style.height = Math.max(0, Math.min(100, L)) + '%';
    lvlTxt.textContent = L.toFixed(1) + ' %';
    lah.classList.toggle('on', levelHi);
    lockTxt.textContent = levelHi ? t('card.v1Locked') : '';
    tTxt.textContent = T.toFixed(1) + ' °C'; uTxt.textContent = u.toFixed(1) + ' %';
    tsTxt.textContent = scanning ? (tsReal * 1000).toFixed(0) + ' ms' : '—';
    draw();
  }
  /* ---------- Bài tập có kiểm tra tự động ----------
     Kiểm tra trên KHUNG card nhận được và trạng thái bồn — không phụ thuộc khung đến từ terminal hay phần mềm giám sát. */
  const TASKS = [
    { id: 'con', sec: 0 }, { id: 'rai3', sec: 0 }, { id: 'raa', sec: 0 }, { id: 'v1q', sec: 0 }, { id: 'err', sec: 0 },
    { id: 'man70', sec: 60 }, { id: 'wd', sec: 0 }, { id: 'lock', sec: 0 }, { id: 'auto', sec: 60 },
  ];
  const doneKey = 'bk.card.done.' + user.id;
  const done = new Set(storage.get(doneKey, []));
  const hold = { man70: 0, auto: 0 };
  const bx = { v1Open: false, tRef: null, pwm0: 0 };   // theo dõi khi điều khiển bằng C# thật
  let lastSim = m.time;
  const taskRows = new Map();
  const scoreTxt = h('b.mono');
  const tasksPane = h('div.card-tasks',
    h('div.card-mon-bar', h('span.small.muted', t('card.tasksHint')), h('span.spacer'), scoreTxt,
      h('button.btn.ghost.sm', { type: 'button', onclick: () => { done.clear(); storage.set(doneKey, []); renderTasks(); } }, t('card.tasksReset'))),
    h('ol.card-task-list', TASKS.map((k) => {
      const st = h('span.card-task-st'), prog = h('span.small.mono.muted');
      taskRows.set(k.id, { st, prog });
      return h('li.card-task', st, h('div', h('div', t('card.t.' + k.id)), h('div.small.muted', t('card.t.' + k.id + '.h'), ' ', prog)));
    })));
  function renderTasks() {
    for (const k of TASKS) {
      const r = taskRows.get(k.id); const ok = done.has(k.id);
      r.st.textContent = ok ? '✓' : '○'; r.st.classList.toggle('ok', ok);
      r.prog.textContent = !ok && k.sec && hold[k.id] > 0 ? `${Math.floor(hold[k.id] / 1000)}/${k.sec} s` : '';
    }
    scoreTxt.textContent = t('card.tasksScore', { n: done.size, m: TASKS.length });
  }
  function mark(id) {
    if (done.has(id)) return;
    done.add(id); storage.set(doneKey, [...done]); renderTasks();
    toast(t('card.taskDone', { name: t('card.t.' + id) }), 'ok', 2500);
  }
  function taskEvent(e) {
    if (e.type === 'rx' && e.frame) {
      const f = e.frame.slice(0, 14);
      if (f.startsWith('@CON')) mark('con');
      else if (f === '@RAI0300000000') mark('rai3');
      else if (f.startsWith('@RAA')) mark('raa');
      else if (f === '@WAO0300001600') mark('v1q');
    } else if (e.type === 'tx' && e.frame?.startsWith('@ERR')) mark('err');
    else if (e.type === 'watchdog') mark('wd');
  }
  function tickTasks() {
    const dt = Math.max(0, m.time - lastSim); lastSim = m.time;
    // tự làm "bộ điều khiển": chỉ gõ lệnh PWM bằng tay, giữ 70 ± 2 °C trong 60 s
    hold.man70 = !scanning && card.pwm > 0 && Math.abs(m.Tm - 70) <= 2 ? hold.man70 + dt : 0;
    if (hold.man70 >= 60000) mark('man70');
    // phần mềm giám sát: vòng 100 khóa V-1 khi mức ≥ 80 % (đang đặt V-1 > 0)
    if (scanning && m.level >= 80 && P.V1 > 0 && card.ao[2] === 800) mark('lock');
    // vòng 102 AUTO bám TSP ≥ 60 °C trong ±1,5 °C suốt 60 s
    hold.auto = scanning && P.auto && P.TSP >= 60 && Math.abs(m.Tm - P.TSP) <= 1.5 ? hold.auto + dt : 0;
    if (hold.auto >= 60000) mark('auto');
    if (bridge) {
      // C# thật (không biết TSP/V1 đặt bên C#): suy từ khung card nhận được
      if (card.ao[2] > 800) bx.v1Open = true;
      if (bx.v1Open && m.level >= 80 && card.ao[2] === 800 && card.lastFrame) mark('lock');
      const pwmN = card.pwmFrames || 0;
      if (m.Tm >= 58 && bx.tRef !== null && Math.abs(m.Tm - bx.tRef) <= 1.5) {
        hold.auto += dt;
        if (hold.auto >= 60000 && pwmN - bx.pwm0 >= 100) mark('auto');           // ≥ 100 lệnh PWM trong 60 s: vòng kín thật sự
      } else { hold.auto = 0; bx.tRef = m.Tm >= 58 ? m.Tm : null; bx.pwm0 = pwmN; }
    }
    renderTasks();
  }
  renderTasks();

  const ui = setInterval(() => { refreshCard(); refreshMon(); tickTasks(); }, 200);
  disposers.push(() => clearInterval(ui));

  /* ---------- Bố cục ---------- */
  const tabsDef = [['tasks', t('card.tabTasks')], ['mon', t('card.tabMon')], ['term', t('card.tabTerm')]];
  let tab = storage.get('bk.card.tab', 'tasks');
  const tabBtns = h('div.seg.sm', { role: 'tablist' }, tabsDef.map(([tid, l]) => h('button.seg-btn', { type: 'button', role: 'tab', dataset: { id: tid }, onclick: () => setTab(tid) }, l)));
  const monHost = h('div.card-pane', mon), termHost = h('div.card-pane', termPane), tasksHost = h('div.card-pane', tasksPane);
  function setTab(tid) {
    tab = tid; storage.set('bk.card.tab', tid);
    monHost.hidden = tid !== 'mon'; termHost.hidden = tid !== 'term'; tasksHost.hidden = tid !== 'tasks';
    tabBtns.querySelectorAll('.seg-btn').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.id === tid)));
  }
  setTab(tab);
  const pc = h('div.card-pc',
    h('section.card-conn', h('b', t('card.pc')), portSel, h('span.mono.small.muted', '57600-N-8-1'), btnConn, status),
    bridgeBox,
    cardBox, tabBtns, tasksHost, monHost, termHost);
  setStatus();

  const mv = createMachineView({ m, getPlc: () => plc, allowOverride: false, splitKey: 'card-machine-v' });
  disposers.push(() => mv.dispose());
  const work = split({ dir: 'h', a: pc, b: mv.el, ratio: 0.5, min: 320, key: 'card-main' });

  const speedSel = h('label.sim-speed', { title: t('lab.speedTip') }, icon('watch', { size: 14 }), h('span.hide-mid.small', t('lab.speed')),
    h('select.select.sm', { onchange: (e) => { plc.opts.speed = +e.target.value; wire.speed = plc.opts.speed; if (scanning) { stopScan(); startScan(); } } }, [1, 2].map((x) => h('option', { value: x }, '×' + x))));
  const toolbar = h('div.lab-toolbar', { role: 'toolbar', 'aria-label': t('lab.toolbar') },
    h('a.btn.ghost.sm', { href: '#/home', title: t('nav.home') }, icon('chevronL', { size: 14 }), h('span.lab-tb-id', lab.id)),
    h('span.tb-sep'), h('span.small', t('card.toolbar')), h('span.tb-sep'), speedSel, h('span.spacer'),
    h('button.btn.ghost', { type: 'button', title: t('lab.resetMachineTip'), onclick: () => { stopScan(); m.reset(); card.safeState(); toast(t('lab.machineReset'), 'info', 1500); } }, icon('reset', { size: 15 }), h('span.hide-mid', t('lab.resetMachine'))));

  const lecture = lectureFor(LECTURES, lab);
  const firstVisit = !!lecture && !hasSeenLab(user.id, lab.id);
  markSeenLab(user.id, lab.id);
  let body = null;
  const guide = createGuidePanel({
    lab, def, lecture, userId: user.id, initialTab: firstVisit ? 'lecture' : 'task',
    onCollapse: () => toggleGuide(false),
    onLocate: (tag, mode) => mv.locateTag(tag, mode),
    onTab: (tb) => { body?.classList.toggle('lecture-tab', tb === 'lecture'); if (tb !== 'lecture') setReading(false); },
    onWide: (on) => setReading(on ?? !body.classList.contains('reading')),
  });
  const guideRail = h('button.guide-rail', { type: 'button', title: t('guide.expand'), 'aria-label': t('guide.expand'), onclick: () => toggleGuide(true) }, icon('book', { size: 16 }), h('span', t('guide.title')));
  body = h('div.lab-body', guide.el, guideRail, h('div.lab-main', h('div.tab-pane.work-pane', work)));
  body.classList.toggle('lecture-tab', guide.tab === 'lecture');
  function toggleGuide(open) { body.classList.toggle('guide-closed', !open); storage.set('bk.lab.guide', open); if (!open) setReading(false); }
  function setReading(on) { if (!body) return; body.classList.toggle('reading', !!on); guide.el.querySelector('.wide-btn')?.setAttribute('aria-pressed', String(!!on)); }
  toggleGuide(firstVisit || storage.get('bk.lab.guide', window.innerWidth >= 1600));
  const onKey = (e) => { if (e.key === 'Escape' && body.classList.contains('reading')) setReading(false); };
  window.addEventListener('keydown', onKey);
  disposers.push(() => window.removeEventListener('keydown', onKey));
  window.__bk = { m, card, link, lab };
  void id;

  return {
    el: h('div.lab-page.card-lab', toolbar, body),
    dispose() {
      disposers.forEach((f) => { try { f(); } catch (e) { console.warn(e); } });
      if (window.__bk?.m === m) delete window.__bk;
      sess.dispose();
      return undefined;
    },
  };
}
