'use strict';
// ═══════════════════════════════════════════════════════════════
// UTILIDADES
// ═══════════════════════════════════════════════════════════════
const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const pad = (n, l = 4) => String(Math.max(0, Math.round(n))).padStart(l, '0');
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

// Solo toca el DOM si el texto cambia (se llama cada frame)
const _txt = new Map();
function setText(id, text) {
  if (_txt.get(id) === text) return;
  _txt.set(id, text);
  const el = $(id);
  if (el) el.textContent = text;
}

// Efecto máquina de escribir
const _typers = new WeakMap();
function typeText(el, text, speed = 18, done) {
  if (!el) return;
  clearInterval(_typers.get(el));
  el.textContent = '';
  let i = 0;
  const id = setInterval(() => {
    el.textContent = text.slice(0, ++i);
    if (i % 3 === 0) playBeep(2200, 0.006, 'square', 0.006);
    if (i >= text.length) { clearInterval(id); _typers.delete(el); if (done) done(); }
  }, speed);
  _typers.set(el, id);
}

// ═══════════════════════════════════════════════════════════════
// COLORES DEL TEMA (los canvas leen las variables CSS)
// ═══════════════════════════════════════════════════════════════
let COL = {};
function refreshColors() {
  const s = getComputedStyle(document.body);
  const g = (n) => s.getPropertyValue(n).trim();
  COL = {
    ph: g('--ph'), phRgb: g('--ph-rgb'), hi: g('--ph-hi'),
    accent: g('--accent'), accentRgb: g('--accent-rgb'),
    red: g('--red'), redRgb: g('--red-rgb'),
    screen: g('--screen'), screen2: g('--screen-2'),
    printBg: g('--print-bg'), printInk: g('--print-ink')
  };
}
const phA = (a) => `rgba(${COL.phRgb},${a})`;
const acA = (a) => `rgba(${COL.accentRgb},${a})`;

// ═══════════════════════════════════════════════════════════════
// AUDIO (contexto perezoso: se crea en el primer gesto del usuario)
// ═══════════════════════════════════════════════════════════════
let audioEnabled = true;
let AC = null, master = null, analyser = null;

function audio() {
  if (!AC) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    AC = new Ctx();
    master = AC.createGain();
    master.gain.value = 0.9;
    analyser = AC.createAnalyser();
    analyser.fftSize = 2048;
    master.connect(analyser);
    analyser.connect(AC.destination);
  }
  if (AC.state === 'suspended') AC.resume();
  return AC;
}

function playBeep(freq = 880, duration = 0.06, type = 'square', vol = 0.04) {
  if (!audioEnabled) return;
  const a = audio(); if (!a) return;
  const t = a.currentTime;
  const osc = a.createOscillator();
  const gain = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  osc.connect(gain); gain.connect(master);
  osc.start(t); osc.stop(t + duration + 0.02);
}

function playNoise(duration = 0.1, vol = 0.05, hp = 800) {
  if (!audioEnabled) return;
  const a = audio(); if (!a) return;
  const len = Math.floor(a.sampleRate * duration);
  const buf = a.createBuffer(1, len, a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const src = a.createBufferSource(); src.buffer = buf;
  const f = a.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp;
  const g = a.createGain();
  g.gain.setValueAtTime(vol, a.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + duration);
  src.connect(f); f.connect(g); g.connect(master);
  src.start();
}

// Dos tonos simultáneos (DTMF, tono de llamada, etc.)
function playDual(f1, f2, duration = 0.12, vol = 0.03) {
  playBeep(f1, duration, 'sine', vol);
  playBeep(f2, duration, 'sine', vol);
}

function toggleAudio() {
  audioEnabled = !audioEnabled;
  const btn = $('btn-audio');
  btn.textContent = audioEnabled ? 'AUDIO: ON' : 'AUDIO: OFF';
  btn.classList.toggle('active', audioEnabled);
  if (!audioEnabled) stopArp();
  if (typeof vpVideo !== 'undefined' && vpVideo && !vpVideo.srcObject) vpVideo.muted = !audioEnabled;
  try { localStorage.setItem('br-audio', audioEnabled ? '1' : '0'); } catch (e) { /* sin almacenamiento */ }
}

// ═══════════════════════════════════════════════════════════════
// TEMA DE FÓSFORO: CIAN → ÁMBAR → VERDE
// ═══════════════════════════════════════════════════════════════
const PHOSPHORS = ['cyan', 'amber', 'green'];
function setPhosphor(name) {
  document.body.dataset.phosphor = name;
  $('btn-phosphor').textContent = 'PHOSPHOR: ' + name.toUpperCase();
  refreshColors();
  drawNexusPhoto();
  try { localStorage.setItem('br-phosphor', name); } catch (e) { /* sin almacenamiento */ }
}
function togglePhosphor() {
  const i = (PHOSPHORS.indexOf(document.body.dataset.phosphor) + 1) % PHOSPHORS.length;
  setPhosphor(PHOSPHORS[i]);
  playBeep(660, 0.08);
}

// ═══════════════════════════════════════════════════════════════
// SISTEMA DE MÓDULOS
// ═══════════════════════════════════════════════════════════════
let currentModule = 'launcher';

function switchModule(name) {
  if (currentModule === name) return;
  if (currentModule === 'vidphon') hangupCall(true);
  if (currentModule === 'spinner') stopSpinner();
  document.querySelectorAll('.module').forEach((m) => m.classList.toggle('active', m.id === 'module-' + name));
  $('btn-system-menu').hidden = name === 'launcher';
  currentModule = name;
  playBeep(name === 'launcher' ? 520 : 780, 0.1);
  playNoise(0.18, 0.025, 2000); // chasquido de tubo
  if (name === 'spinner') initSpinner();
  if (name === 'vidphon') vpUpdate();
  if (name === 'archive') archiveRender();
  if (name === 'skin') skinRefresh();
  window.scrollTo(0, 0);
}
function showLauncher() { switchModule('launcher'); }
function launchModule(name) { switchModule(name); }

// ═══════════════════════════════════════════════════════════════
// RELOJ Y ARRANQUE
// ═══════════════════════════════════════════════════════════════
function tickClocks() {
  const t = new Date().toTimeString().slice(0, 8);
  document.querySelectorAll('[data-clock]').forEach((el) => { el.textContent = `2049.11.04 // ${t}`; });
}
setInterval(tickClocks, 1000);

const BOOT_LINES = [
  'TYRELL BIOS v4.20 ................. OK',
  'MEMORY CHECK 65536K ............... OK',
  'ESPER OPTICS ...................... ONLINE',
  'VOIGHT-KAMPFF INTERFACE ........... ONLINE',
  'VID-PHON CARRIER .................. LINKED',
  'SPINNER TELEMETRY ................. SYNC',
  'WALLACE GENOME ARCHIVE ............ MOUNTED',
  '> READY_'
];
function runBoot() {
  const el = $('boot-log');
  let i = 0;
  const step = () => {
    if (i >= BOOT_LINES.length) return;
    el.textContent += (i ? '\n' : '') + BOOT_LINES[i++];
    setTimeout(step, 90 + Math.random() * 140);
  };
  step();
}

// ═══════════════════════════════════════════════════════════════
// MÓDULO 01: LAPD-OS
// ═══════════════════════════════════════════════════════════════
let currentApp = 'ESPER';

// Cada app define sus botones y sus deslizadores: [etiqueta, min, max, valor inicial]
const appConfigs = {
  ESPER:  { btns: ['ENHANCE', 'AUTO-TRACK', 'HARDCOPY', 'CENTER', 'PULL BACK'], sliders: [['PAN_X', 0, 100, 50], ['TILT_Y', 0, 100, 50], ['MAGNIFY', 10, 160, 10]] },
  VKTEST: { btns: ['NEXT Q', 'STRESS PULSE', 'RECORD', 'CALIBRATE', 'ABORT TEST'], sliders: [['SENSITIV', 0, 100, 50], ['GAIN', 0, 100, 50], ['THRESH', 0, 100, 50]] },
  RADAR:  { btns: ['PING SONAR', 'SIREN', 'LOCK TARGET', 'AUTOPILOT', 'EJECT'], sliders: [['HEADING', 0, 359, 180], ['ALTITUDE', 0, 100, 43], ['THRUST', 0, 100, 53]] },
  NEXUS:  { btns: ['DECRYPT', 'CROSS-REF', 'EXPORT FILE', 'SYNC WALLACE', 'WIPE RECORD'], sliders: [['SEQ_OFF', 0, 15, 0], ['FILTER', 0, 100, 50], ['ZOOM_DNA', 80, 150, 100]] },
  SYNTH:  { btns: ['SAW WAVE', 'SQUARE WAVE', 'CHORD PAD', 'ARP TOGGLE', 'PANIC OFF'], sliders: [['CUTOFF', 200, 5000, 1200], ['RESON', 0, 20, 4], ['RELEASE', 2, 40, 14]] },
  MEMORY: { btns: ['FORGE MEM', 'SCAN REAL', 'IMPLANT', 'STABILIZE', 'ERASE MEM'], sliders: [['EMOTION', 0, 100, 60], ['CLARITY', 0, 100, 80], ['TRAUMA', 0, 100, 20]] }
};
const sliderState = {};
Object.keys(appConfigs).forEach((k) => { sliderState[k] = appConfigs[k].sliders.map((s) => s[3]); });

function launchApp(appName) {
  currentApp = appName;
  document.querySelectorAll('.app-tab').forEach((t) => t.classList.toggle('active', t.dataset.app === appName));
  document.querySelectorAll('.app-view').forEach((v) => v.classList.toggle('active', v.id === 'app-' + appName));
  const cfg = appConfigs[appName];
  for (let i = 0; i < 5; i++) $(`hw-btn-${i + 1}`).textContent = cfg.btns[i];
  cfg.sliders.forEach(([label, min, max], i) => {
    const el = $(`slider-${i + 1}`);
    el.min = min; el.max = max; el.value = sliderState[appName][i];
    $(`lbl-s${i + 1}`).textContent = label;
  });
  $('crt-screen').classList.toggle('siren', appName === 'RADAR' && sirenOn);
  playBeep(780, 0.07);
}

let _lastSliderBeep = 0;
function hardwareSlider(num, val) {
  val = Number(val);
  sliderState[currentApp][num - 1] = val;
  const now = performance.now();
  if (now - _lastSliderBeep > 45) { playBeep(380 + num * 60 + val, 0.015, 'triangle', 0.02); _lastSliderBeep = now; }

  if (currentApp === 'ESPER') esperSlider(num, val);
  else if (currentApp === 'RADAR') radarSlider(num, val);
  else if (currentApp === 'NEXUS') renderDnaCode();
  else if (currentApp === 'MEMORY') updateMemoryOrb();
  // SYNTH y VKTEST leen sliderState directamente
}

function hardwareBtn(num) {
  playBeep(650 + num * 90, 0.08);
  const actions = {
    ESPER:  [esperEnhance, esperAutoTrack, esperHardcopy, esperCenter, esperPullBack],
    VKTEST: [vkNext, vkStress, vkRecord, vkCalibrate, vkAbort],
    RADAR:  [radarPing, radarSiren, radarLock, radarAutopilot, radarEject],
    NEXUS:  [nexusDecrypt, nexusCrossRef, nexusExport, nexusSync, nexusWipe],
    SYNTH:  [() => setWave('sawtooth'), () => setWave('square'), synthChord, toggleArp, synthPanic],
    MEMORY: [generateMemory, memoryScanReal, memoryImplant, memoryStabilize, memoryErase]
  };
  const fn = actions[currentApp] && actions[currentApp][num - 1];
  if (fn) fn();
}

// Descarga un archivo generado en el navegador
function downloadBlob(filename, data, type) {
  const a = document.createElement('a');
  a.download = filename;
  a.href = typeof data === 'string' && data.startsWith('data:') ? data : URL.createObjectURL(new Blob([data], { type }));
  document.body.appendChild(a); a.click(); a.remove();
}

// ───────────────────────────────────────────────────────────────
// APP 01: ESPER — fotografía procedural con zoom, rastreo y "enhance"
// ───────────────────────────────────────────────────────────────
const ESPER = {
  PW: 1600, PH: 1000,                 // tamaño de la "foto" original
  zoom: 1, vx: 800, vy: 500,          // centro de la vista
  tx: 800, ty: 500, gx: 800, gy: 500, // retícula actual / objetivo
  sx: 0, sy: 0, sw: 1600, sh: 1000,   // rectángulo visible
  pix: 1, lastPix: 0, lastTick: 0,
  anim: null, tracking: false, pending: null,
  photo: null, tmp: null, found: false, mirrorSeen: false,
  custom: null // nombre de la foto del usuario, o null para la escena original
};
const ESPER_MIRROR = { x: 1060, y: 330, r: 120 };
const ESPER_SECRET = { x: 1112, y: 388 };

function roundRectPath(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function buildEsperPhoto() {
  const W = ESPER.PW, H = ESPER.PH;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  let seed = 11;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const circle = (x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); };

  // Pared y suelo
  let gr = g.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, '#2a1f17'); gr.addColorStop(0.6, '#3e2d20'); gr.addColorStop(1, '#170f0a');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  g.fillStyle = '#1f150e';
  g.beginPath(); g.moveTo(0, H); g.lineTo(0, 760); g.lineTo(W, 700); g.lineTo(W, H); g.fill();
  g.strokeStyle = '#4a3826'; g.lineWidth = 6;
  g.beginPath(); g.moveTo(0, 760); g.lineTo(W, 700); g.stroke();

  // Luz de ventana y lamas de persiana
  let rg = g.createRadialGradient(240, 360, 20, 240, 360, 720);
  rg.addColorStop(0, 'rgba(232,182,112,.55)'); rg.addColorStop(1, 'rgba(232,182,112,0)');
  g.fillStyle = rg; g.fillRect(0, 0, W, H);
  g.save(); g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 15; i++) {
    const y = 90 + i * 40;
    g.fillStyle = `rgba(255,214,160,${0.045 + rnd() * 0.04})`;
    g.beginPath(); g.moveTo(0, y); g.lineTo(940, y + 270); g.lineTo(940, y + 288); g.lineTo(0, y + 18); g.fill();
  }
  g.restore();

  // Cuadro en la pared
  g.fillStyle = '#5a4228'; g.fillRect(250, 150, 210, 150);
  g.fillStyle = '#20303a'; g.fillRect(264, 164, 182, 122);
  g.fillStyle = '#4b6470'; g.beginPath(); g.moveTo(264, 286); g.lineTo(330, 210); g.lineTo(380, 250); g.lineTo(446, 190); g.lineTo(446, 286); g.fill();

  // Puerta a la derecha
  g.fillStyle = '#0d0907'; g.fillRect(1280, 180, 220, 560);
  let dg = g.createLinearGradient(1300, 0, 1480, 0);
  dg.addColorStop(0, '#5f4c36'); dg.addColorStop(1, '#271d15');
  g.fillStyle = dg; g.fillRect(1300, 200, 180, 520);
  g.strokeStyle = '#6d5638'; g.lineWidth = 10; g.strokeRect(1280, 180, 220, 560);

  // Cama
  g.fillStyle = '#4e3324'; roundRectPath(g, 60, 640, 620, 230, 30); g.fill();
  g.fillStyle = '#6b4a35'; roundRectPath(g, 90, 600, 250, 90, 40); g.fill();
  g.fillStyle = '#7a5a42'; roundRectPath(g, 360, 610, 230, 80, 40); g.fill();
  g.strokeStyle = 'rgba(20,10,5,.35)'; g.lineWidth = 3;
  for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(120 + i * 90, 720); g.quadraticCurveTo(160 + i * 90, 790, 110 + i * 90, 860); g.stroke(); }

  // Mesa con botellas
  g.fillStyle = '#2f2217'; g.fillRect(820, 620, 330, 24); g.fillRect(840, 644, 16, 180); g.fillRect(1120, 644, 16, 180);
  const bottleCols = ['#3b5a4a', '#5a3a2a', '#6b6150', '#2f4256', '#4a3e2b'];
  for (let i = 0; i < 5; i++) {
    const x = 850 + i * 55, h = 60 + rnd() * 70;
    g.fillStyle = bottleCols[i];
    g.fillRect(x, 620 - h, 28, h); g.fillRect(x + 9, 620 - h - 26, 10, 26);
    g.fillStyle = 'rgba(255,230,190,.35)'; g.fillRect(x + 4, 620 - h + 6, 4, h - 12);
  }

  // Lámpara
  g.fillStyle = '#3a2c20'; g.fillRect(700, 420, 10, 220);
  g.fillStyle = '#d9a860'; g.beginPath(); g.moveTo(650, 420); g.lineTo(760, 420); g.lineTo(730, 350); g.lineTo(680, 350); g.fill();
  rg = g.createRadialGradient(705, 410, 10, 705, 410, 260);
  rg.addColorStop(0, 'rgba(255,200,120,.55)'); rg.addColorStop(1, 'rgba(255,200,120,0)');
  g.fillStyle = rg; g.fillRect(400, 150, 620, 560);

  // Espejo convexo con un reflejo de la otra mitad de la habitación
  const { x: mx, y: my, r: mr } = ESPER_MIRROR;
  g.fillStyle = '#7d6646'; circle(mx, my, mr + 16);
  g.fillStyle = '#2f2418'; circle(mx, my, mr + 6);
  g.save();
  g.beginPath(); g.arc(mx, my, mr, 0, Math.PI * 2); g.clip();
  rg = g.createRadialGradient(mx - 30, my - 30, 10, mx, my, mr);
  rg.addColorStop(0, '#6e5d4a'); rg.addColorStop(1, '#1b140f');
  g.fillStyle = rg; g.fillRect(mx - mr, my - mr, mr * 2, mr * 2);
  g.fillStyle = '#c09a62'; g.beginPath(); g.ellipse(mx - 58, my + 2, 20, 62, -0.15, 0, Math.PI * 2); g.fill();   // ventana curvada
  g.strokeStyle = 'rgba(60,40,20,.8)'; g.lineWidth = 2;
  for (let i = -3; i <= 3; i++) { g.beginPath(); g.ellipse(mx - 58, my + 2 + i * 14, 20, 3, -0.15, 0, Math.PI); g.stroke(); }
  g.fillStyle = '#4a3020'; g.beginPath(); g.ellipse(mx + 6, my + 88, 96, 26, 0, 0, Math.PI * 2); g.fill();          // cama reflejada
  g.fillStyle = '#120c09';                                                                                             // figura sentada
  g.beginPath(); g.ellipse(mx + 12, my - 14, 12, 15, 0, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.ellipse(mx + 15, my + 36, 28, 40, 0.1, 0, Math.PI * 2); g.fill();
  // La pista: una escama iridiscente en la mesita reflejada
  const sx0 = ESPER_SECRET.x, sy0 = ESPER_SECRET.y;
  g.fillStyle = '#3a2a1a'; g.fillRect(sx0 - 18, sy0 + 6, 36, 5);
  g.save(); g.translate(sx0, sy0); g.rotate(-0.4);
  const sg = g.createLinearGradient(-8, -5, 8, 5);
  sg.addColorStop(0, '#2d6b55'); sg.addColorStop(0.5, '#d6e8a0'); sg.addColorStop(1, '#6a4a8a');
  g.fillStyle = sg; g.beginPath(); g.moveTo(-9, 0); g.lineTo(0, -6); g.lineTo(9, 0); g.lineTo(0, 6); g.closePath(); g.fill();
  g.strokeStyle = 'rgba(20,40,30,.8)'; g.lineWidth = 0.6;
  for (let i = -6; i <= 6; i += 3) { g.beginPath(); g.arc(i, 1, 3, Math.PI, 0); g.stroke(); }
  g.fillStyle = 'rgba(255,255,240,.9)'; g.fillRect(-1, -3, 2, 2);
  g.restore();
  rg = g.createRadialGradient(mx - 50, my - 60, 4, mx - 50, my - 60, 95);
  rg.addColorStop(0, 'rgba(255,255,255,.32)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = rg; g.fillRect(mx - mr, my - mr, mr * 2, mr * 2);
  g.restore();

  // Grano de película
  const id = g.getImageData(0, 0, W, H), d = id.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (Math.random() - 0.5) * 26;
    d[i] += n; d[i + 1] += n; d[i + 2] += n;
  }
  g.putImageData(id, 0, 0);
  return c;
}

function esperLog(msg, isCmd = false) {
  const log = $('esper-log');
  const line = document.createElement('div');
  line.textContent = msg;
  if (isCmd) line.className = 'cmd';
  log.appendChild(line);
  while (log.children.length > 60) log.removeChild(log.firstChild);
  log.scrollTop = log.scrollHeight;
}

function esperSetGoal(x, y) {
  ESPER.gx = clamp(x, 0, ESPER.PW);
  ESPER.gy = clamp(y, 0, ESPER.PH);
  ESPER.tracking = true;
}

function esperEnhance() {
  const E = ESPER;
  if (E.anim) return;
  if (E.zoom >= 16) { esperLog('  MAX MAGNIFICATION'); playBeep(200, 0.2, 'sawtooth'); return; }
  E.anim = { t0: performance.now(), dur: 900, z0: E.zoom, z1: Math.min(16, E.zoom * 2), x0: E.vx, y0: E.vy, x1: E.tx, y1: E.ty };
  esperLog(`  ENHANCE ${pad(E.tx)} / ${pad(E.ty)} ...`);
  setText('esper-status', 'FRAME: ENHANCING');
  playBeep(520, 0.25, 'sawtooth', 0.025);
}

function esperPullBack() {
  const E = ESPER;
  if (E.anim || E.zoom <= 1) return;
  E.anim = { t0: performance.now(), dur: 600, z0: E.zoom, z1: Math.max(1, E.zoom / 2), x0: E.vx, y0: E.vy, x1: E.vx, y1: E.vy };
  esperLog('  PULL BACK');
}

function esperCenter() {
  esperSetGoal(ESPER.sx + ESPER.sw / 2, ESPER.sy + ESPER.sh / 2);
  esperLog('  CENTER');
}

function esperStop() {
  ESPER.gx = ESPER.tx; ESPER.gy = ESPER.ty;
  ESPER.tracking = false; ESPER.pending = null;
  esperLog('  STOP');
}

function esperTrack(n, dir) {
  const k = 640 / ESPER.sw;        // píxeles de pantalla por píxel de foto
  const d = (n || 20) / k;
  const map = { left: [-d, 0], right: [d, 0], up: [0, -d], down: [0, d] };
  const [dx, dy] = map[dir];
  esperSetGoal(ESPER.gx + dx, ESPER.gy + dy);
  esperLog(`  TRACK ${n || 20} ${dir.toUpperCase()}`);
}

function esperAutoTrack() {
  if (ESPER.custom) { esperSetGoal(ESPER.PW * rand(0.3, 0.7), ESPER.PH * rand(0.3, 0.7)); esperLog('  AUTO-TRACK: PUNTO DE INTERÉS'); return; }
  const target = ESPER.zoom < 3 ? ESPER_MIRROR : ESPER_SECRET;
  esperSetGoal(target.x, target.y);
  esperLog('  AUTO-TRACK: ANOMALÍA REFLECTANTE');
}

function esperHardcopy() {
  esperLog('  PRINTING HARDCOPY ...');
  for (let i = 0; i < 8; i++) setTimeout(() => playNoise(0.07, 0.04, 2500), i * 110);
  setTimeout(() => {
    downloadBlob(`esper-hardcopy-zm${pad(ESPER.zoom * 100)}.png`, $('esper-canvas').toDataURL('image/png'));
    esperLog('  HARDCOPY READY.');
  }, 900);
}

function esperReset() {
  const cx = ESPER.PW / 2, cy = ESPER.PH / 2;
  Object.assign(ESPER, { zoom: 1, vx: cx, vy: cy, tx: cx, ty: cy, gx: cx, gy: cy, pix: 1, anim: null, tracking: false, pending: null });
  esperAfterZoom();
  setText('esper-status', 'FRAME: UNPROCESSED');
  esperLog('  RESET');
}

function esperAfterZoom() {
  const z = ESPER.zoom;
  $('bar-res').style.width = clamp(20 + Math.log2(z) * 20, 0, 100) + '%';
  setText('val-res', `${Math.round(1080 * z)} DPI`);
  const noise = clamp(78 - Math.log2(z) * 12, 10, 100);
  $('bar-noise').style.width = noise + '%';
  setText('val-noise', Math.round(noise) + '%');
  sliderState.ESPER[2] = clamp(Math.round(z * 10), 10, 160);
  if (currentApp === 'ESPER') $('slider-3').value = sliderState.ESPER[2];
}

function esperInView(p) {
  const E = ESPER;
  return p.x > E.sx && p.x < E.sx + E.sw && p.y > E.sy && p.y < E.sy + E.sh;
}

function esperResolved() {
  esperLog('  RESOLVED.');
  setText('esper-status', 'FRAME: RESOLVED');
  const E = ESPER;
  if (E.custom) { esperAnalyzeCustom(); return; }
  if (!E.found && E.zoom >= 4 && esperInView(ESPER_SECRET)) {
    E.found = true;
    $('esper-analysis').innerHTML =
      'OBJECT: <span class="hl">SNAKE SCALE</span><br>' +
      'SERIAL: <span class="hl">#9906947-XB71</span><br>' +
      'ORIGIN: ABDUL BEN HASSAN<br>' +
      '<span class="alert">MATCH: SYNTHETIC REPTILE</span>';
    $('esper-status').className = 'alert-box danger';
    setText('esper-status', 'EVIDENCE ACQUIRED');
    esperLog('  >>> OBJETO IDENTIFICADO EN EL REFLEJO');
    [880, 1100, 1320].forEach((f, i) => setTimeout(() => playBeep(f, 0.12), i * 120));
  } else if (!E.found && !E.mirrorSeen && E.zoom >= 2 && esperInView(ESPER_MIRROR)) {
    E.mirrorSeen = true;
    $('esper-analysis').innerHTML = 'OBJECT: CONVEX MIRROR<br>SERIAL: —<br>ORIGIN: <span class="hl">REFLECTION_7B</span><br>SUGERENCIA: ENHANCE EN EL REFLEJO';
  }
}

function esperSlider(num, val) {
  const E = ESPER;
  if (num === 1) esperSetGoal(E.sx + (val / 100) * E.sw, E.gy);
  if (num === 2) esperSetGoal(E.gx, E.sy + (val / 100) * E.sh);
  if (num === 3) {
    E.anim = null;
    E.zoom = val / 10;
    E.vx = E.tx; E.vy = E.ty;
    E.pix = 1;
    esperAfterZoom();
  }
}

function esperCommand(raw) {
  const s = raw.trim().toLowerCase();
  if (!s) return;
  esperLog('> ' + raw.trim().toUpperCase(), true);
  let m;
  if ((m = s.match(/^(?:enhance|mejora|amplia|amplía)\s+(\d+)\s*(?:to|a|,|\s)\s*(\d+)/))) {
    // "ENHANCE 1100 TO 390": rastrea a EW/NS y luego amplía
    esperSetGoal(Number(m[1]), Number(m[2]));
    ESPER.pending = esperEnhance;
  } else if (/^(enhance|mejora|amplia|amplía|zoom)/.test(s)) esperEnhance();
  else if ((m = s.match(/(?:track|mueve|move|go)\s*(\d+)?\s*(left|right|up|down|izquierda|derecha|arriba|abajo|izq|der)/))) {
    const dirs = { izquierda: 'left', izq: 'left', derecha: 'right', der: 'right', arriba: 'up', abajo: 'down' };
    esperTrack(Number(m[1]) || 20, dirs[m[2]] || m[2]);
  } else if (/^(stop|para|alto|wait)/.test(s)) esperStop();
  else if (/(pull back|back|aleja|atras|atrás|zoom out)/.test(s)) esperPullBack();
  else if (/(cent(er|re)|centra)/.test(s)) esperCenter();
  else if (/(hard ?copy|print|imprime|copia)/.test(s)) esperHardcopy();
  else if (/(reset|reinicia)/.test(s)) esperReset();
  else if (/(auto|busca|search)/.test(s)) esperAutoTrack();
  else if (/^(load|carga|abre|open)/.test(s)) esperLoadPhoto();
  else if (/^(original|default)/.test(s)) esperDefaultPhoto();
  else { esperLog('  ?? COMANDO NO RECONOCIDO'); playBeep(200, 0.15, 'sawtooth'); }
}

function esperSubmit(e) {
  e.preventDefault();
  const input = $('esper-input');
  esperCommand(input.value);
  input.value = '';
}

function renderEsper(now) {
  const E = ESPER, cv = $('esper-canvas');
  const g = cv.getContext('2d');
  const W = cv.width, H = cv.height;
  if (!E.photo) E.photo = buildEsperPhoto();

  // Animación de zoom a saltos (como una máquina antigua)
  if (E.anim) {
    const a = E.anim;
    const p = clamp((now - a.t0) / a.dur, 0, 1);
    const q = p < 1 ? Math.floor(p * 6) / 6 : 1;
    E.zoom = a.z0 * Math.pow(a.z1 / a.z0, q);
    E.vx = lerp(a.x0, a.x1, q); E.vy = lerp(a.y0, a.y1, q);
    if (p >= 1) {
      const enhanced = a.z1 > a.z0;
      E.anim = null;
      if (enhanced) E.pix = 10;
      esperAfterZoom();
      if (!enhanced) esperResolved();
    }
  }

  E.sw = E.PW / E.zoom; E.sh = E.PH / E.zoom;
  E.sx = clamp(E.vx - E.sw / 2, 0, E.PW - E.sw);
  E.sy = clamp(E.vy - E.sh / 2, 0, E.PH - E.sh);
  E.vx = E.sx + E.sw / 2; E.vy = E.sy + E.sh / 2;
  E.gx = clamp(E.gx, E.sx, E.sx + E.sw); E.gy = clamp(E.gy, E.sy, E.sy + E.sh);
  const k = W / E.sw;

  // Rastreo paso a paso con "tic" audible
  if (E.tracking && !E.anim) {
    const step = 3 / k;
    const dx = E.gx - E.tx, dy = E.gy - E.ty, dist = Math.hypot(dx, dy);
    if (dist <= step) {
      E.tx = E.gx; E.ty = E.gy; E.tracking = false;
      if (E.pending) { const f = E.pending; E.pending = null; f(); }
    } else {
      E.tx += (dx / dist) * step; E.ty += (dy / dist) * step;
      if (now - E.lastTick > 70) { playBeep(1400, 0.012, 'square', 0.012); E.lastTick = now; }
    }
  }
  E.tx = clamp(E.tx, E.sx, E.sx + E.sw); E.ty = clamp(E.ty, E.sy, E.sy + E.sh);

  // Resolución progresiva tras ENHANCE
  if (E.pix > 1 && now - E.lastPix > 85) {
    E.pix--; E.lastPix = now;
    playBeep(1900 - E.pix * 100, 0.02, 'square', 0.015);
    if (E.pix === 1) esperResolved();
  }

  // Imagen
  if (E.pix > 1) {
    const tw = Math.ceil(W / E.pix), th = Math.ceil(H / E.pix);
    if (!E.tmp) E.tmp = document.createElement('canvas');
    if (E.tmp.width !== tw) { E.tmp.width = tw; E.tmp.height = th; }
    E.tmp.getContext('2d').drawImage(E.photo, E.sx, E.sy, E.sw, E.sh, 0, 0, tw, th);
    g.imageSmoothingEnabled = false;
    g.drawImage(E.tmp, 0, 0, tw, th, 0, 0, W, H);
  } else {
    g.imageSmoothingEnabled = true;
    g.drawImage(E.photo, E.sx, E.sy, E.sw, E.sh, 0, 0, W, H);
  }

  // Superposición: líneas de mira + marco de la siguiente ampliación
  const X = (E.tx - E.sx) * k, Y = (E.ty - E.sy) * k;
  g.save();
  g.lineWidth = 1;
  g.strokeStyle = 'rgba(255,255,255,.75)';
  g.shadowColor = COL.ph; g.shadowBlur = 6;
  g.beginPath();
  g.moveTo(0, Math.round(Y) + 0.5); g.lineTo(W, Math.round(Y) + 0.5);
  g.moveTo(Math.round(X) + 0.5, 0); g.lineTo(Math.round(X) + 0.5, H);
  g.stroke();
  if (E.anim) {
    const p = (now - E.anim.t0) / E.anim.dur;
    g.strokeStyle = phA(0.9);
    for (let i = 0; i < 3; i++) {
      const s = 1 - ((p * 2 + i / 3) % 1) * 0.8;
      g.strokeRect(X - (W * s) / 2, Y - (H * s) / 2, W * s, H * s);
    }
  } else if (E.zoom < 16) {
    const bw = W / 2, bh = H / 2;
    const bx = clamp(X - bw / 2, 0, W - bw), by = clamp(Y - bh / 2, 0, H - bh);
    g.strokeRect(Math.round(bx) + 0.5, Math.round(by) + 0.5, bw, bh);
    g.strokeStyle = phA(0.55);
    g.strokeRect(Math.round(bx + bw / 4) + 0.5, Math.round(by + bh / 4) + 0.5, bw / 2, bh / 2);
  }
  // Marcas de esquina del fotograma
  g.strokeStyle = phA(0.8);
  const L = 18;
  [[4, 4, 1, 1], [W - 4, 4, -1, 1], [4, H - 4, 1, -1], [W - 4, H - 4, -1, -1]].forEach(([x, y, sx, sy]) => {
    g.beginPath(); g.moveTo(x, y + sy * L); g.lineTo(x, y); g.lineTo(x + sx * L, y); g.stroke();
  });
  g.restore();

  setText('esper-zm', 'ZM ' + pad(E.zoom * 100));
  setText('esper-ns', 'NS ' + pad(E.ty));
  setText('esper-ew', 'EW ' + pad(E.tx));
  setText('zoom-label', `ZOOM: ${E.zoom.toFixed(1)}X`);
}

// ─── Fotos propias en ESPER ───
function esperUsePhoto(img, name) {
  // Lienzo de trabajo grande para que el zoom tenga detalle real
  const maxW = 3200, ratio = 1.6;
  const PW = Math.min(maxW, Math.max(1600, img.naturalWidth));
  const PH = Math.round(PW / ratio);
  const c = document.createElement('canvas');
  c.width = PW; c.height = PH;
  const g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, PW, PH);
  const s = Math.min(PW / img.naturalWidth, PH / img.naturalHeight);
  const w = img.naturalWidth * s, h = img.naturalHeight * s;
  g.drawImage(img, (PW - w) / 2, (PH - h) / 2, w, h);
  Object.assign(ESPER, { photo: c, PW, PH, custom: name, found: false, mirrorSeen: false });
  esperReset();
  $('esper-analysis').innerHTML = `OBJECT: —<br>SOURCE: <span class="hl">${escapeHTML(name).slice(0, 26)}</span><br>SIZE: ${img.naturalWidth}×${img.naturalHeight}`;
  $('esper-status').className = 'alert-box';
  setText('esper-status', 'FRAME: UNPROCESSED');
  esperLog(`  FOTO CARGADA: ${name.toUpperCase().slice(0, 30)}`);
  try { localStorage.setItem('br42-esper-last', JSON.stringify({ url: img.src, name })); } catch (e) { /* */ }
}

async function esperLoadUrl(url, name) {
  try { esperUsePhoto(await Media.loadImage(url), name); }
  catch (e) { toast('NO SE PUDO ABRIR LA FOTO'); }
}

async function esperLoadPhoto() {
  const item = await Media.pick('esper', 'image');
  if (item) esperLoadUrl(item.url, item.name);
}

function esperDefaultPhoto() {
  Object.assign(ESPER, { photo: null, PW: 1600, PH: 1000, custom: null, found: false, mirrorSeen: false });
  esperReset();
  $('esper-analysis').innerHTML = 'OBJECT: —<br>SERIAL: —<br>ORIGIN: —';
  try { localStorage.removeItem('br42-esper-last'); } catch (e) { /* */ }
  esperLog('  ESCENA ORIGINAL');
}

// Análisis real de la zona apuntada en una foto propia
function esperAnalyzeCustom() {
  const E = ESPER;
  const r = Math.max(4, Math.round(E.sw / 16));
  const x = clamp(Math.round(E.tx - r), 0, E.PW - 2 * r), y = clamp(Math.round(E.ty - r), 0, E.PH - 2 * r);
  const d = E.photo.getContext('2d').getImageData(x, y, 2 * r, 2 * r).data;
  let R = 0, G = 0, B = 0, n = 0, edge = 0;
  for (let i = 0; i < d.length; i += 4) { R += d[i]; G += d[i + 1]; B += d[i + 2]; n++; if (i > 4) edge += Math.abs(d[i] - d[i - 4]); }
  R /= n; G /= n; B /= n;
  const luma = Math.round(0.2126 * R + 0.7152 * G + 0.0722 * B);
  const detail = Math.round(clamp(edge / n, 0, 100));
  const hex = '#' + [R, G, B].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase();
  const guess = detail > 22 ? 'TEXTURA COMPLEJA' : luma > 190 ? 'SUPERFICIE REFLECTANTE' : luma < 40 ? 'ZONA DE SOMBRA' : 'SUPERFICIE UNIFORME';
  $('esper-analysis').innerHTML =
    `OBJECT: <span class="hl">${guess}</span><br>` +
    `COLOR: <span class="hl">${hex}</span> // LUMA ${luma}<br>` +
    `DETAIL INDEX: ${detail}<br>` +
    `COORD: EW ${pad(E.tx)} // NS ${pad(E.ty)}`;
}

function escapeHTML(t) { return String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

// ───────────────────────────────────────────────────────────────
// APP 02: VOIGHT-KAMPFF — ojo procedural con pupila reactiva
// ───────────────────────────────────────────────────────────────
const vkData = [
  { q: '"Estás en un desierto y ves una tortuga boca arriba. No la ayudas. ¿Por qué?"', r: '> SUJETO: "¿Qué es una tortuga? ¿Por qué no la ayudo?" [DILATACIÓN +22%]', pupil: 44, prob: 76 },
  { q: '"Te regalan una cartera de piel de becerro por tu cumpleaños."', r: '> SUJETO: "No la aceptaría. Denunciaría a esa persona." [EMPATÍA BAJA]', pupil: 24, prob: 42 },
  { q: '"Una avispa te camina por el brazo. ¿Qué haces?"', r: '> SUJETO: "La mato." [RESPUESTA INSTANTÁNEA SIN RUBOR CAPILAR]', pupil: 48, prob: 88 },
  { q: '"Háblame de las cosas buenas que recuerdas de tu madre."', r: '> SUJETO: "¿Mi madre? Déjame hablarte de mi madre..." [ALERTA CRÍTICA]', pupil: 56, prob: 99 }
];
let currentVkIdx = -1;
let vkProb = 50;

const VK = {
  pupil: 0.4, goal: 0.4, stress: 0,
  open: 1, blinkT: -1e9, nextBlink: 2500,
  sx: 0, sy: 0, gsx: 0, gsy: 0,
  fibers: null, veins: null, recording: false
};

function vkInitArt() {
  VK.fibers = Array.from({ length: 240 }, () => ({
    a: Math.random() * Math.PI * 2,
    l: 0.55 + Math.random() * 0.45,
    w: 0.6 + Math.random() * 1.6,
    c: `hsla(${24 + Math.random() * 22},${45 + Math.random() * 35}%,${22 + Math.random() * 40}%,0.85)`
  }));
  VK.veins = Array.from({ length: 9 }, () => {
    const side = Math.random() < 0.5 ? -1 : 1;
    return { x: side * (150 + Math.random() * 40), y: (Math.random() - 0.5) * 50, cx: side * (100 + Math.random() * 30), cy: (Math.random() - 0.5) * 70, ex: side * (90 + Math.random() * 20), ey: (Math.random() - 0.5) * 40 };
  });
}

function askVK(idx) {
  currentVkIdx = idx;
  const item = vkData[idx];
  typeText($('vk-question'), item.q, 14);
  const resp = $('vk-response');
  resp.textContent = '> REGISTRANDO RESPUESTA...';
  setTimeout(() => {
    if (currentVkIdx === idx) {
      typeText(resp, item.r, 22);
      VK.goal = item.pupil / 80;
      vkProb = item.prob;
      setText('vk-prob', vkProb + '%');
      $('vk-prob-bar').style.width = vkProb + '%';
    }
  }, 900);
  playBeep(920, 0.12);
}

function verdictVK(type) {
  const resp = $('vk-response');
  if (type === 'REPLICANT') {
    resp.innerHTML = `<span style="color:${COL.red}">&gt; ORDEN DE RETIRO EMITIDA. UNIDAD BLADE RUNNER DESPACHADA.</span>`;
    playBeep(220, 0.35, 'sawtooth');
  } else {
    resp.innerHTML = `<span style="color:${COL.ph}">&gt; SUJETO CLASIFICADO COMO HUMANO. CASO CERRADO.</span>`;
    playBeep(660, 0.2);
  }
}

function vkNext() { askVK((currentVkIdx + 1) % vkData.length); }
function vkStress() { VK.stress = 1; VK.goal = Math.min(0.9, VK.goal + 0.25); playBeep(140, 0.3, 'sawtooth'); }
function vkRecord() {
  VK.recording = !VK.recording;
  $('hw-btn-3').classList.toggle('selected', VK.recording);
  setText('vk-fluct', VK.recording ? '● REC' : 'IRIS FLUCT 0.12');
}
function vkCalibrate() { VK.goal = 0.4; VK.stress = 0; vkProb = 50; setText('vk-prob', '50%'); $('vk-prob-bar').style.width = '50%'; }
function vkAbort() { vkCalibrate(); $('vk-response').textContent = '> TEST ABORTADO POR EL AGENTE.'; $('vk-question').textContent = 'SELECCIONE UNA PREGUNTA PARA INICIAR EL TEST.'; }

function bezierPt(p0, p1, p2, p3, t) {
  const u = 1 - t;
  return u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3;
}

function renderVK(now) {
  const cv = $('vk-eye'), g = cv.getContext('2d');
  const W = cv.width, H = cv.height;
  if (!VK.fibers) vkInitArt();

  // Dinámica: pupila, parpadeo y movimientos sacádicos
  const sens = sliderState.VKTEST[0] / 50;
  VK.stress = Math.max(0, VK.stress - 0.004);
  if (VK.stress <= 0 && currentVkIdx >= 0) VK.goal = vkData[currentVkIdx].pupil / 80;
  VK.pupil += (VK.goal - VK.pupil) * 0.05 + (Math.random() - 0.5) * 0.006 * (1 + VK.stress * 3) * sens;
  if (now > VK.nextBlink) { VK.blinkT = now; VK.nextBlink = now + 2500 + Math.random() * 4500; }
  const bp = (now - VK.blinkT) / 240;
  VK.open = bp < 1 ? Math.max(0.04, Math.abs(bp * 2 - 1)) : 1;
  if (Math.random() < 0.012) { VK.gsx = (Math.random() - 0.5) * 34; VK.gsy = (Math.random() - 0.5) * 12; }
  VK.sx += (VK.gsx - VK.sx) * 0.35; VK.sy += (VK.gsy - VK.sy) * 0.35;

  // Piel
  let gr = g.createRadialGradient(W / 2, H / 2, 20, W / 2, H / 2, W * 0.6);
  gr.addColorStop(0, '#80503a'); gr.addColorStop(1, '#1a0b05');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);

  const cx = W / 2, cy = H / 2 + 8, ew = 205, eh0 = 92, eh = eh0 * VK.open;

  // Pliegue del párpado
  g.strokeStyle = 'rgba(35,14,6,.65)'; g.lineWidth = 4;
  g.beginPath(); g.moveTo(cx - ew * 0.95, cy - 14);
  g.bezierCurveTo(cx - ew * 0.4, cy - eh0 * 1.25 - 38, cx + ew * 0.4, cy - eh0 * 1.25 - 38, cx + ew * 0.95, cy - 14);
  g.stroke();

  const almond = () => {
    g.beginPath(); g.moveTo(cx - ew, cy);
    g.bezierCurveTo(cx - ew * 0.45, cy - eh * 1.25, cx + ew * 0.45, cy - eh * 1.25, cx + ew, cy);
    g.bezierCurveTo(cx + ew * 0.45, cy + eh * 1.05, cx - ew * 0.45, cy + eh * 1.05, cx - ew, cy);
    g.closePath();
  };

  g.save(); almond(); g.clip();
  // Esclerótica y venitas
  gr = g.createRadialGradient(cx, cy, 30, cx, cy, ew);
  gr.addColorStop(0, '#f1e3d0'); gr.addColorStop(1, '#94705a');
  g.fillStyle = gr; g.fillRect(cx - ew, cy - eh0 * 1.3, ew * 2, eh0 * 2.6);
  g.strokeStyle = 'rgba(170,40,30,.35)'; g.lineWidth = 1;
  VK.veins.forEach((v) => { g.beginPath(); g.moveTo(cx + v.x, cy + v.y); g.quadraticCurveTo(cx + v.cx, cy + v.cy, cx + v.ex, cy + v.ey); g.stroke(); });

  // Iris con fibras radiales
  const ix = cx + VK.sx, iy = cy + VK.sy, ir = 78;
  const pr = ir * (0.2 + 0.55 * clamp(VK.pupil, 0.1, 0.95));
  gr = g.createRadialGradient(ix, iy, pr, ix, iy, ir);
  gr.addColorStop(0, '#6a4416'); gr.addColorStop(0.55, '#a8702c'); gr.addColorStop(1, '#2a160a');
  g.fillStyle = gr; g.beginPath(); g.arc(ix, iy, ir, 0, Math.PI * 2); g.fill();
  VK.fibers.forEach((f) => {
    g.strokeStyle = f.c; g.lineWidth = f.w;
    const r0 = pr + 1, r1 = pr + (ir - pr) * f.l;
    g.beginPath(); g.moveTo(ix + Math.cos(f.a) * r0, iy + Math.sin(f.a) * r0); g.lineTo(ix + Math.cos(f.a) * r1, iy + Math.sin(f.a) * r1); g.stroke();
  });
  g.strokeStyle = 'rgba(20,10,4,.9)'; g.lineWidth = 6;
  g.beginPath(); g.arc(ix, iy, ir - 2, 0, Math.PI * 2); g.stroke();
  // Pupila
  g.fillStyle = '#040201'; g.beginPath(); g.arc(ix, iy, pr, 0, Math.PI * 2); g.fill();
  // Reflejos
  g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.ellipse(ix - ir * 0.33, iy - ir * 0.38, 13, 9, -0.5, 0, Math.PI * 2); g.fill();
  g.fillStyle = 'rgba(255,255,255,.45)'; g.beginPath(); g.arc(ix + ir * 0.28, iy + ir * 0.3, 4, 0, Math.PI * 2); g.fill();
  // Sombra del párpado superior
  gr = g.createLinearGradient(0, cy - eh * 1.1, 0, cy - eh * 0.2);
  gr.addColorStop(0, 'rgba(40,15,5,.75)'); gr.addColorStop(1, 'rgba(40,15,5,0)');
  g.fillStyle = gr; g.fillRect(cx - ew, cy - eh0 * 1.3, ew * 2, eh0 * 1.3);
  g.restore();

  // Contorno y pestañas
  g.strokeStyle = '#1e0c05'; g.lineWidth = 4; almond(); g.stroke();
  g.strokeStyle = 'rgba(20,8,3,.9)'; g.lineWidth = 2;
  for (let i = 1; i < 26; i++) {
    const t = i / 26;
    const x = bezierPt(cx - ew, cx - ew * 0.45, cx + ew * 0.45, cx + ew, t);
    const y = bezierPt(cy, cy - eh * 1.25, cy - eh * 1.25, cy, t);
    const ang = -Math.PI / 2 + (t - 0.5) * 1.6;
    const len = 12 + Math.sin(t * Math.PI) * 14;
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(ang) * len * 0.5 + 4, y + Math.sin(ang) * len * 0.6, x + Math.cos(ang) * len + 6, y + Math.sin(ang) * len); g.stroke();
  }

  // HUD de medición
  g.save();
  g.strokeStyle = phA(0.85); g.fillStyle = phA(0.85); g.lineWidth = 1;
  g.shadowColor = COL.ph; g.shadowBlur = 6;
  g.setLineDash([4, 4]);
  g.beginPath(); g.arc(ix, iy, pr + 7, 0, Math.PI * 2); g.stroke();
  g.setLineDash([]);
  g.beginPath(); g.arc(ix, iy, ir + 10, -0.6, 0.6); g.stroke();
  g.beginPath(); g.arc(ix, iy, ir + 10, Math.PI - 0.6, Math.PI + 0.6); g.stroke();
  g.beginPath(); g.moveTo(ix - ir - 30, iy); g.lineTo(ix - pr - 12, iy); g.moveTo(ix + pr + 12, iy); g.lineTo(ix + ir + 30, iy); g.stroke();
  g.font = '18px VT323, monospace';
  g.fillText(`${(now / 1000).toFixed(2).padStart(8, '0')}`, 12, 22);
  if (VK.recording && Math.floor(now / 500) % 2) { g.fillStyle = COL.red; g.beginPath(); g.arc(W - 20, 16, 6, 0, Math.PI * 2); g.fill(); }
  g.restore();

  setText('vk-pupil-mm', `PUPIL Ø ${(2 + VK.pupil * 6).toFixed(1)} MM`);
  if (!VK.recording) setText('vk-fluct', `IRIS FLUCT ${(0.08 + VK.stress * 0.5 + Math.abs(VK.goal - VK.pupil)).toFixed(2)}`);
}

// Trazo de respiración/pulso bajo el ojo
let wavePhase = 0;
function renderVKWave() {
  const c = $('vk-wave'), g = c.getContext('2d');
  const W = c.width, H = c.height;
  g.clearRect(0, 0, W, H);
  g.strokeStyle = phA(0.15); g.lineWidth = 1;
  for (let x = 0; x < W; x += 26) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
  const gain = sliderState.VKTEST[1] / 50;
  const amp = (6 + vkProb / 8) * gain;
  g.strokeStyle = COL.ph; g.lineWidth = 1.5; g.shadowColor = COL.ph; g.shadowBlur = 6;
  g.beginPath();
  for (let x = 0; x < W; x++) {
    const t = x * 0.045 + wavePhase;
    const beat = Math.pow(Math.max(0, Math.sin(t * 0.5)), 24) * 1.6;
    const y = H / 2 + Math.sin(t) * amp * 0.4 - beat * amp + (Math.random() - 0.5) * VK.stress * 6;
    if (x === 0) g.moveTo(x, y); else g.lineTo(x, y);
  }
  g.stroke(); g.shadowBlur = 0;
  wavePhase += 0.12 + VK.stress * 0.2;
}

// ───────────────────────────────────────────────────────────────
// APP 03: SPINNER HUD (radar CSS)
// ───────────────────────────────────────────────────────────────
let sirenOn = false, autopilot = false;

function radarSlider(num, val) {
  if (num === 1) {
    const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    setText('radar-coords', `HDG: ${pad(val, 3)}° ${dirs[Math.round(val / 45) % 8]} // SECTOR 4G`);
    $('radar-blips').style.transform = `rotate(${180 - val}deg)`;
  }
  if (num === 2) {
    setText('hud-alt', `${(val * 35).toLocaleString('en-US')} FT`);
    $('bar-alt').style.width = val + '%';
  }
  if (num === 3) {
    setText('hud-spd', `${Math.round(val * 6)} KTS`);
    $('bar-spd').style.width = val + '%';
  }
}
function radarPing() {
  const p = $('radar-ping');
  p.classList.remove('go'); void p.offsetWidth; p.classList.add('go');
  playBeep(1250, 0.5, 'sine', 0.05);
}
function radarSiren() {
  sirenOn = !sirenOn;
  setText('siren-box', sirenOn ? 'SIREN: ACTIVE' : 'SIREN: OFF');
  $('siren-box').className = sirenOn ? 'alert-box danger' : 'alert-box';
  $('crt-screen').classList.toggle('siren', sirenOn);
  if (sirenOn) [0, 250, 500, 750].forEach((d, i) => setTimeout(() => playBeep(i % 2 ? 660 : 880, 0.22, 'sawtooth', 0.025), d));
}
function radarLock() {
  const b = $('blip-target');
  const locked = b.classList.toggle('locked');
  $('pursuit-text').innerHTML = `TARGET: ROGUE SPINNER<br>DISTANCE: 0.8 KM<br>WEAPONS: ${locked ? '<span class="alert">LOCKED</span>' : 'STANDBY'}`;
  playBeep(locked ? 1500 : 500, 0.15);
}
function radarAutopilot() {
  autopilot = !autopilot;
  $('autopilot-state').textContent = autopilot ? 'ENGAGED' : 'OFF';
}
function radarEject() {
  $('pursuit-text').innerHTML = '<span class="alert">EJECT ARMED — CONFIRMACIÓN DE DOS LLAVES REQUERIDA</span>';
  playBeep(180, 0.5, 'sawtooth');
}

// ───────────────────────────────────────────────────────────────
// APP 04: NEXUS DB — ficha impresa con foto de archivo
// ───────────────────────────────────────────────────────────────
const dossiers = [
  { sex: 'M', des: 'BATTY (Roy)',    model: 'NEXUS 6', serial: 'N6MAA10816', func: 'Combat / Colonization Defense', phys: 'A', mental: 'A', status: 'RETIREMENT ORDERED', tone: 'red',   dna: ['ATCG-9940-TYRELL', 'CHROMOSOME 4: MODIFIED', 'LONGEVITY: 4-YR FAILSAFE', 'IMPLANT: NONE'], hair: 0.9, seed: 3 },
  { sex: 'F', des: 'STRATTON (Pris)', model: 'NEXUS 6', serial: 'N6FAB21416', func: 'Basic Pleasure Model',        phys: 'A', mental: 'B', status: 'FUGITIVE',           tone: 'red',   dna: ['ATCG-4412-TYRELL', 'AGILITY INDEX: +340%', 'LONGEVITY: 4-YR FAILSAFE', 'IMPLANT: NONE'], hair: 1.3, seed: 8 },
  { sex: 'F', des: 'RACHAEL',         model: 'NEXUS 7', serial: 'N7FAA52318', func: 'Experimental Prototype',      phys: 'A', mental: 'A', status: 'CLASSIFIED',         tone: 'amber', dna: ['ATCG-0001-PROTOTYPE', 'FAILSAFE: DISABLED', 'IMPLANT: TYRELL NIECE', 'REPRODUCTION: ???'], hair: 1.5, seed: 5 },
  { sex: 'M', des: 'K (KD6-3.7)',     model: 'NEXUS 9', serial: 'N9K642049',  func: 'LAPD Blade Runner',           phys: 'A', mental: 'A', status: 'ACTIVE DUTY',        tone: 'ok',    dna: ['ATCG-8821-WALLACE', 'BASELINE: REQUIRED', 'OBEDIENCE: COMPLIANT', 'IMPLANT: WOODEN HORSE'], hair: 0.7, seed: 12 },
  { sex: 'F', des: 'LUV',             model: 'NEXUS 9', serial: 'N9W0012049', func: 'Wallace Enforcer',            phys: 'A', mental: 'A', status: 'HIGH CLEARANCE',     tone: 'amber', dna: ['ATCG-9000-WALLACE', 'COMBAT MOD: ENABLED', 'OBEDIENCE: ABSOLUTE', 'IMPLANT: NONE'], hair: 1.0, seed: 21 }
];
let nexusIdx = 0;
const BUILTIN_DOSSIERS = dossiers.length;
const nexusPhotos = {}; // url -> Image

function nexusLoadCustom() {
  let saved = [];
  try { saved = JSON.parse(localStorage.getItem('br42-dossiers')) || []; } catch (e) { /* */ }
  dossiers.splice(BUILTIN_DOSSIERS, dossiers.length, ...saved);
}
function nexusSaveCustom() {
  try { localStorage.setItem('br42-dossiers', JSON.stringify(dossiers.slice(BUILTIN_DOSSIERS).filter((d) => !d.temp))); } catch (e) { /* */ }
}

function renderDossierList() {
  const list = $('dossier-list');
  list.innerHTML = '';
  dossiers.forEach((d, i) => {
    const el = document.createElement('div');
    el.className = 'dossier-item' + (i === nexusIdx ? ' active' : '');
    const short = d.des.split(/[ (]/)[0].toUpperCase();
    el.textContent = `> ${d.serial} [${short}]`;
    el.onclick = () => loadDossier(i, el);
    if (i >= BUILTIN_DOSSIERS) {
      const del = document.createElement('span');
      del.className = 'dossier-del'; del.textContent = '✕'; del.title = 'Borrar ficha';
      del.onclick = (ev) => { ev.stopPropagation(); nexusDelete(i); };
      el.appendChild(del);
    }
    list.appendChild(el);
  });
}

function loadDossier(idx, el) {
  nexusIdx = idx;
  nexusCloseForm();
  document.querySelectorAll('.dossier-item').forEach((i) => i.classList.toggle('active', i === el));
  renderDossier();
  playBeep(820, 0.06);
  playNoise(0.12, 0.02, 3000);
}

function renderDossier() {
  const d = dossiers[nexusIdx];
  const kind = d.model === 'HUMANO' ? 'Human' : 'Replicant';
  $('dossier-display').innerHTML =
    `<div class="line-big">${kind} (${escapeHTML(d.sex)}) &nbsp;Des: ${escapeHTML(d.des)}</div>` +
    `<div>${escapeHTML(d.model)} &nbsp;&nbsp; ${d.serial}</div>` +
    `<div>Func: ${escapeHTML(d.func)}</div>` +
    `<div>Phys: ${d.phys} &nbsp;&nbsp; Mental: ${d.mental}</div>` +
    `<div class="status ${d.tone}">STATUS: ${d.status}</div>`;
  drawNexusPhoto();
  renderDnaCode();
  $('db-status').className = 'alert-box ok';
  $('db-status').textContent = 'ARCHIVE: VERIFIED';
}

function renderDnaCode() {
  const d = dossiers[nexusIdx];
  const off = sliderState.NEXUS[0];
  const zoom = sliderState.NEXUS[2] / 100;
  const el = $('dna-code');
  el.style.fontSize = (0.76 * zoom) + 'rem';
  el.innerHTML = d.dna.map((l, i) => (i === 0 ? l.slice(off) + l.slice(0, off) : l)).join('<br>');
}

// Silueta genérica en tonos de impresión (sin rasgos reconocibles)
function drawNexusPhoto() {
  const cv = $('nexus-photo');
  if (!cv || !COL.printBg) return;
  const g = cv.getContext('2d');
  const W = cv.width, H = cv.height;
  const d = dossiers[nexusIdx];
  if (!d) return;
  if (d.photo) { drawNexusUserPhoto(g, W, H, d); return; }
  g.save(); g.scale(W / 150, H / 190);
  drawNexusSilhouette(g, 150, 190, d);
  g.restore();
}

function drawNexusSilhouette(g, W, H, d) {
  g.fillStyle = COL.printBg; g.fillRect(0, 0, W, H);
  let gr = g.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, 'rgba(0,0,0,.08)'); gr.addColorStop(1, 'rgba(0,0,0,.3)');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  g.fillStyle = COL.printInk;
  g.globalAlpha = 0.85;
  g.beginPath(); g.ellipse(W / 2, H + 20, 70, 60, 0, 0, Math.PI * 2); g.fill();            // hombros
  g.fillRect(W / 2 - 16, 112, 32, 40);                                                    // cuello
  g.globalAlpha = 1;
  gr = g.createRadialGradient(W / 2 - 14, 72, 6, W / 2, 82, 50);
  gr.addColorStop(0, 'rgba(255,255,255,.55)'); gr.addColorStop(0.5, 'rgba(0,0,0,.25)'); gr.addColorStop(1, COL.printInk);
  g.fillStyle = gr; g.beginPath(); g.ellipse(W / 2, 80, 36, 46, 0, 0, Math.PI * 2); g.fill(); // cabeza
  g.fillStyle = COL.printInk; g.globalAlpha = 0.8;                                         // pelo
  g.beginPath(); g.ellipse(W / 2, 52 - d.hair * 2, 38 + d.hair * 4, 22 + d.hair * 8, 0, Math.PI, 0); g.fill();
  if (d.hair > 1.2) { g.fillRect(W / 2 - 40, 50, 12, 60 * (d.hair - 0.6)); g.fillRect(W / 2 + 28, 50, 12, 60 * (d.hair - 0.6)); }
  g.globalAlpha = 0.45;                                                                    // sombras de ojos
  g.beginPath(); g.ellipse(W / 2 - 13, 80, 7, 3.5, 0, 0, Math.PI * 2); g.ellipse(W / 2 + 13, 80, 7, 3.5, 0, 0, Math.PI * 2); g.fill();
  g.globalAlpha = 1;
  // Ruido de escaneo
  for (let i = 0; i < 260; i++) { g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,.15)' : 'rgba(0,0,0,.15)'; g.fillRect(Math.random() * W, Math.random() * H, 2, 1); }
  g.strokeStyle = COL.printInk; g.globalAlpha = 0.5; g.lineWidth = 1;
  g.strokeRect(W / 2 - 46, 26, 92, 112);
  g.globalAlpha = 1;
  g.font = '10px monospace'; g.fillStyle = COL.printInk;
  g.fillText(d.serial, 6, H - 6);
}

// Foto del usuario en duotono "impresión de archivo"
function hexToRgb(hex) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function drawNexusUserPhoto(g, W, H, d) {
  const img = nexusPhotos[d.photo];
  if (!img) {
    g.fillStyle = COL.printBg; g.fillRect(0, 0, W, H);
    Media.loadImage(d.photo).then((im) => { nexusPhotos[d.photo] = im; drawNexusPhoto(); }).catch(() => {});
    return;
  }
  const s = Math.max(W / img.naturalWidth, H / img.naturalHeight);
  const w = img.naturalWidth * s, h = img.naturalHeight * s;
  g.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
  const ink = hexToRgb(COL.printInk), bg = hexToRgb(COL.printBg);
  const id = g.getImageData(0, 0, W, H), px = id.data;
  for (let i = 0; i < px.length; i += 4) {
    let l = (0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2]) / 255;
    l = clamp((l - 0.5) * 1.25 + 0.5 + (Math.random() - 0.5) * 0.06, 0, 1);
    for (let k = 0; k < 3; k++) px[i + k] = ink[k] + (bg[k] - ink[k]) * l;
    if (((i / 4 / W) | 0) % 3 === 0) { px[i] *= 0.9; px[i + 1] *= 0.9; px[i + 2] *= 0.9; }
  }
  g.putImageData(id, 0, 0);
  g.font = '11px monospace'; g.fillStyle = COL.printInk;
  g.fillText(d.serial, 6, H - 6);
}

// ─── Formulario de nueva ficha ───
let nexusFormPhoto = null;
function nexusOpenForm(photoItem) {
  nexusFormPhoto = photoItem || null;
  $('nf-photo-name').textContent = photoItem ? photoItem.name.toUpperCase().slice(0, 24) : 'SIN FOTO';
  $('nexus-form').hidden = false;
  if (currentApp !== 'NEXUS') launchApp('NEXUS');
  setTimeout(() => $('nf-name').focus(), 50);
}
function nexusCloseForm() { const f = $('nexus-form'); if (f) f.hidden = true; }
async function nexusPickPhoto() {
  const item = await Media.pick('nexus', 'image');
  if (item) { nexusFormPhoto = item; $('nf-photo-name').textContent = item.name.toUpperCase().slice(0, 24); }
}
function nexusSaveForm(e) {
  e.preventDefault();
  const model = $('nf-model').value;
  const sex = $('nf-sex').value;
  const statusSel = $('nf-status');
  const digit = model === 'HUMANO' ? 'H' : model.slice(-1);
  const d = {
    sex, des: $('nf-name').value.trim() || 'UNKNOWN',
    model, serial: `N${digit}${sex}${String(Math.floor(rand(10000, 99999)))}`,
    func: $('nf-func').value.trim() || 'Unassigned',
    phys: pick(['A', 'B']), mental: pick(['A', 'B', 'C']),
    status: statusSel.options[statusSel.selectedIndex].text, tone: statusSel.value,
    dna: [`ATCG-${Math.floor(rand(1000, 9999))}-${model === 'HUMANO' ? 'HUMAN' : 'WALLACE'}`, 'CHROMOSOME 4: ' + (model === 'HUMANO' ? 'NATURAL' : 'MODIFIED'), 'SOURCE: USER ARCHIVE', 'IMPLANT: UNKNOWN'],
    hair: 1, photo: nexusFormPhoto ? nexusFormPhoto.url : null, temp: nexusFormPhoto ? !!nexusFormPhoto.temp : false
  };
  dossiers.push(d);
  nexusSaveCustom();
  nexusIdx = dossiers.length - 1;
  e.target.reset();
  nexusCloseForm();
  renderDossierList();
  renderDossier();
  playBeep(1200, 0.1);
  toast('FICHA ARCHIVADA');
}
function nexusDelete(i) {
  dossiers.splice(i, 1);
  nexusSaveCustom();
  nexusIdx = Math.min(nexusIdx, dossiers.length - 1);
  renderDossierList();
  renderDossier();
}

function nexusDecrypt() {
  const el = $('dna-code');
  const target = dossiers[nexusIdx].dna.join('\n');
  let n = 0;
  const chars = 'ATCG01#%&@';
  const id = setInterval(() => {
    n++;
    el.innerHTML = target.split('').map((ch, i) => (ch === '\n' ? '<br>' : i < n * 3 ? ch : chars[Math.floor(Math.random() * chars.length)])).join('');
    if (n * 3 >= target.length) { clearInterval(id); renderDnaCode(); }
  }, 30);
}
function nexusCrossRef() {
  const others = dossiers.filter((_, i) => i !== nexusIdx).map((d) => d.serial);
  $('db-status').textContent = `CROSS-REF: ${pick(others)} // ${Math.floor(rand(12, 64))}% MATCH`;
}
function nexusExport() {
  const d = dossiers[nexusIdx];
  const txt = `TYRELL ARCHIVE // LAPD-OS\n\nReplicant (${d.sex})  Des: ${d.des}\n${d.model}  ${d.serial}\nFunc: ${d.func}\nPhys: ${d.phys}  Mental: ${d.mental}\nSTATUS: ${d.status}\n\n${d.dna.join('\n')}\n`;
  downloadBlob(`dossier-${d.serial}.txt`, txt, 'text/plain');
}
function nexusSync() {
  $('db-status').className = 'alert-box';
  $('db-status').textContent = 'SYNCING WALLACE ARCHIVE...';
  setTimeout(() => { $('db-status').className = 'alert-box ok'; $('db-status').textContent = 'SYNC COMPLETE // 0 CONFLICTS'; }, 1400);
}
function nexusWipe() {
  $('dossier-display').innerHTML = '<div class="line-big">RECORD EXPUNGED</div><div>Authorization: LAPD // Lt. ———</div>';
  $('db-status').className = 'alert-box danger';
  $('db-status').textContent = 'RECORD WIPED';
  playBeep(160, 0.4, 'sawtooth');
  setTimeout(renderDossier, 2500);
}

// ───────────────────────────────────────────────────────────────
// APP 05: CS-80 SYNTH — dos osciladores desafinados + vibrato
// ───────────────────────────────────────────────────────────────
let synthWaveType = 'sawtooth';
let arpInterval = null;
const SYNTH_KEYS = [
  [220.00, 'A3', 'a'], [246.94, 'B3', 's'], [261.63, 'C4', 'd'], [293.66, 'D4', 'f'], [329.63, 'E4', 'g'],
  [349.23, 'F4', 'h'], [392.00, 'G4', 'j'], [440.00, 'A4', 'k'], [493.88, 'B4', 'l'], [523.25, 'C5', 'ñ']
];

function buildKeyboard() {
  const rack = $('keyboard-rack');
  rack.innerHTML = SYNTH_KEYS.map(([f, n, k], i) =>
    `<button class="key-btn" type="button" data-idx="${i}" onpointerdown="playKey(${i})">${n}<small>${k.toUpperCase()}</small></button>`).join('');
}

function playKey(i) {
  const [f, n] = SYNTH_KEYS[i];
  playNote(f, n);
  const btn = document.querySelector(`.key-btn[data-idx="${i}"]`);
  if (btn) { btn.classList.add('pressed'); setTimeout(() => btn.classList.remove('pressed'), 160); }
}

function playNote(freq) {
  if (!audioEnabled) return;
  const a = audio(); if (!a) return;
  const t = a.currentTime;
  const [cutoff, reso, rel] = sliderState.SYNTH;
  const release = rel / 10;
  const filter = a.createBiquadFilter();
  filter.type = 'lowpass';
  filter.Q.value = reso;
  filter.frequency.setValueAtTime(cutoff * 0.4, t);
  filter.frequency.linearRampToValueAtTime(cutoff, t + 0.15);
  const gain = a.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.linearRampToValueAtTime(0.09, t + 0.09);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + release);
  const lfo = a.createOscillator(); lfo.frequency.value = 5.2;
  const lfoGain = a.createGain(); lfoGain.gain.value = freq * 0.004;
  lfo.connect(lfoGain);
  [-7, 7].forEach((cents) => {
    const o = a.createOscillator();
    o.type = synthWaveType;
    o.frequency.setValueAtTime(freq, t);
    o.detune.value = cents;
    lfoGain.connect(o.frequency);
    o.connect(filter);
    o.start(t); o.stop(t + release + 0.05);
  });
  filter.connect(gain); gain.connect(master);
  lfo.start(t); lfo.stop(t + release + 0.05);
}

function setWave(type) {
  synthWaveType = type;
  $('synth-wave-label').textContent = type === 'sawtooth' ? 'SAWTOOTH (BLADE LEAD)' : 'SQUARE (HOLLOW BASS)';
}
function synthChord() { [0, 2, 4].forEach((k, i) => setTimeout(() => playKey(k), i * 60)); }
function stopArp() {
  if (arpInterval) { clearInterval(arpInterval); arpInterval = null; }
  const btn = $('btn-arp');
  btn.textContent = 'ARPEGGIATOR: OFF'; btn.classList.remove('on');
}
function toggleArp() {
  if (arpInterval) { stopArp(); return; }
  const seq = [0, 2, 4, 6, 7, 6, 4, 2];
  let step = 0;
  arpInterval = setInterval(() => { playKey(seq[step % seq.length]); step++; }, 240);
  const btn = $('btn-arp');
  btn.textContent = 'ARPEGGIATOR: ON'; btn.classList.add('on');
}
function synthPanic() { stopArp(); }

let scopeData = null;
function renderSynthScope() {
  const c = $('synth-scope'), g = c.getContext('2d');
  const W = c.width, H = c.height;
  g.clearRect(0, 0, W, H);
  g.strokeStyle = phA(0.12); g.lineWidth = 1;
  for (let x = 0; x < W; x += 40) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
  g.beginPath(); g.moveTo(0, H / 2); g.lineTo(W, H / 2); g.stroke();
  g.strokeStyle = COL.ph; g.lineWidth = 1.6; g.shadowColor = COL.ph; g.shadowBlur = 8;
  g.beginPath();
  if (analyser) {
    if (!scopeData) scopeData = new Uint8Array(analyser.fftSize);
    analyser.getByteTimeDomainData(scopeData);
    const n = scopeData.length;
    for (let x = 0; x < W; x++) {
      const v = scopeData[Math.floor((x / W) * n)] / 128 - 1;
      const y = H / 2 + v * H * 1.6;
      if (x === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
  } else {
    g.moveTo(0, H / 2); g.lineTo(W, H / 2);
  }
  g.stroke(); g.shadowBlur = 0;
}

// ───────────────────────────────────────────────────────────────
// APP 06: MEMORY LAB
// ───────────────────────────────────────────────────────────────
const memories = [
  'MEMORY: WOODEN HORSE // 2021.06.10',
  'MEMORY: RAIN ON TANNHAUSER GATE // 2019.03.14',
  'MEMORY: SPIDER OUTSIDE WINDOW // 2018.09.02',
  'MEMORY: ORIGAMI UNICORN // 2049.11.06'
];

function updateMemoryOrb() {
  const [emotion, clarity, trauma] = sliderState.MEMORY;
  const orb = $('memory-orb');
  orb.style.filter = `hue-rotate(${emotion * 2.4}deg) blur(${((100 - clarity) / 22).toFixed(1)}px)`;
  orb.style.animationDuration = (3.2 - trauma / 40) + 's';
  const media = $('memory-media');
  if (media) {
    media.style.filter = `sepia(${0.2 + emotion / 200}) hue-rotate(${emotion * 1.6 - 40}deg) saturate(${0.6 + emotion / 120}) blur(${((100 - clarity) / 30).toFixed(1)}px) contrast(1.1)`;
    media.style.setProperty('--jitter', (trauma / 25).toFixed(1) + 'px');
    media.classList.toggle('glitchy', trauma > 55);
  }
}

function showMemoryMedia(item) {
  const box = $('memory-media');
  box.innerHTML = '';
  if (!item) { box.classList.remove('show'); $('memory-orb').hidden = false; return; }
  const el = document.createElement(item.type === 'video' ? 'video' : 'img');
  el.src = item.url;
  if (item.type === 'video') { el.autoplay = true; el.loop = true; el.muted = true; el.playsInline = true; }
  box.appendChild(el);
  box.classList.add('show');
  $('memory-orb').hidden = true;
  setText('memory-desc', `MEMORY: ${item.name.toUpperCase().replace(/\.[A-Z0-9]+$/, '').slice(0, 30)} // ${new Date(item.added || Date.now()).toISOString().slice(0, 10).replace(/-/g, '.')}`);
  updateMemoryOrb();
}

async function memoryLoad() {
  const item = await Media.pick('memory', 'any');
  if (item) { showMemoryMedia(item); generateMemory(true); }
}

function generateMemory(keepCurrent) {
  $('memory-orb').classList.remove('erased');
  $('memory-media').classList.remove('erased');
  if (keepCurrent !== true) {
    const own = Media.list('memory');
    const pool = memories.map((m) => ({ text: m })).concat(own);
    const choice = pick(pool);
    if (choice.text) { showMemoryMedia(null); setText('memory-desc', choice.text); }
    else showMemoryMedia(choice);
  }
  const [emotion, clarity, trauma] = sliderState.MEMORY;
  const resonance = Math.round(clamp(emotion * 0.6 + clarity * 0.3 + trauma * 0.2 + rand(-6, 6), 5, 99));
  const isReal = Math.random() > 0.5;
  $('memory-analysis').innerHTML =
    `ORIGIN: ${isReal ? '<span class="alert">HUMAN (REAL)</span>' : 'SYNTHETIC IMPLANT'}<br>` +
    `EMOTIONAL RESONANCE: ${resonance}%<br>` +
    '<span class="alert">WARNING: IMPLANTING REAL MEMORIES IS ILLEGAL.</span>';
  $('memory-status').className = isReal ? 'alert-box danger' : 'alert-box';
  $('memory-status').textContent = isReal ? 'STATUS: REAL MEMORY [ILLEGAL]' : 'STATUS: SYNTHETIC IMPLANT';
  playBeep(1040, 0.14);
}
function memoryScanReal() {
  $('memory-status').className = 'alert-box';
  $('memory-status').textContent = 'SCANNING AUTHENTICITY...';
  setTimeout(generateMemory, 1100);
}
function memoryImplant() { $('memory-status').className = 'alert-box ok'; $('memory-status').textContent = 'IMPLANT QUEUED // SUBJECT KD6-3.7'; }
function memoryStabilize() {
  sliderState.MEMORY = appConfigs.MEMORY.sliders.map((s) => s[3]);
  sliderState.MEMORY.forEach((v, i) => { $(`slider-${i + 1}`).value = v; });
  updateMemoryOrb();
}
function memoryErase() {
  $('memory-orb').classList.add('erased');
  $('memory-media').classList.add('erased');
  setText('memory-desc', 'MEMORY: — // ERASED');
  $('memory-status').className = 'alert-box danger';
  $('memory-status').textContent = 'MEMORY ERASED';
  playNoise(0.6, 0.05, 400);
}

// ═══════════════════════════════════════════════════════════════
// MÓDULO 02: VID-PHON
// ═══════════════════════════════════════════════════════════════
const CALL_COST = 1.25;
const COIN = 0.25;
const CHARGE_EVERY_MS = 20000;
const DTMF_FREQS = {
  '1': [697, 1209], '2': [697, 1336], '3': [697, 1477],
  '4': [770, 1209], '5': [770, 1336], '6': [770, 1477],
  '7': [852, 1209], '8': [852, 1336], '9': [852, 1477],
  '*': [941, 1209], '0': [941, 1336], '#': [941, 1477]
};
const CONTACTS = {
  RACHAEL: { number: '5550199', name: 'RACHAEL // TYRELL CORP', hue: 28, lines: ['"¿Eres tú? ¿Has venido a verme?"', '"Hay algo que necesito preguntarte."', '"No me llames desde el trabajo."'] },
  GAFF:    { number: '5550147', name: 'GAFF // LAPD BLADE RUNNER', hue: 195, lines: ['"No hago amigos. Solo trabajo."', '"El capitán quiere verte. Ahora."', '"Deja de mirar la cámara."'] },
  LAPD:    { number: '911', name: 'LAPD CENTRAL DISPATCH', hue: 210, lines: ['"Unidad 04-B, informe su estado."', '"Código 6 activo en el sector 4G."', '"Mantenga la frecuencia abierta."'] },
  MIRROR:  { number: '5550000', name: 'LÍNEA DE PRUEBA // ESPEJO', hue: 190, source: 'webcam', lines: ['[CÁMARA DE CABINA ACTIVA]', '[ESTA ES SU IMAGEN TRANSMITIDA]'] },
  CUSTOM:  { number: '5550042', name: 'TRANSMISIÓN PRIVADA', hue: 30, source: 'video', lines: ['[TRANSMISIÓN DE VÍDEO ENTRANTE]'] }
};
let vpVideo = null, vpStream = null;

function vpSetCustomVideo(item) {
  CONTACTS.CUSTOM.url = item.url;
  CONTACTS.CUSTOM.name = item.name.toUpperCase().replace(/\.[A-Z0-9]+$/, '').slice(0, 22);
  try { localStorage.setItem('br42-vp-video', JSON.stringify({ url: item.url, name: item.name })); } catch (e) { /* */ }
  const b = $('vp-custom-btn'); if (b) b.textContent = 'VÍDEO: ' + CONTACTS.CUSTOM.name.slice(0, 12);
  toast('VÍDEO ASIGNADO AL 555-0042');
}
async function vpLoadVideo() {
  const item = await Media.pick('vidphon', 'video');
  if (item) vpSetCustomVideo(item);
}

async function vpStartSource(contact) {
  vpStopSource();
  if (contact.source === 'webcam') {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('SIN CÁMARA');
    vpStream = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480 }, audio: false });
    vpVideo = document.createElement('video');
    vpVideo.srcObject = vpStream; vpVideo.muted = true; vpVideo.playsInline = true;
    await vpVideo.play();
  } else if (contact.source === 'video') {
    if (!contact.url) throw new Error('NO HAY VÍDEO CARGADO');
    vpVideo = document.createElement('video');
    vpVideo.src = contact.url; vpVideo.loop = true; vpVideo.playsInline = true;
    vpVideo.muted = !audioEnabled; vpVideo.volume = 0.8;
    await vpVideo.play();
  }
}
function vpStopSource() {
  if (vpVideo) { vpVideo.pause(); vpVideo.removeAttribute('src'); vpVideo.srcObject = null; vpVideo = null; }
  if (vpStream) { vpStream.getTracks().forEach((t) => t.stop()); vpStream = null; }
}
const VP = { credit: 0, number: '', phase: 'idle', contact: null, t0: 0, timers: [], charge: null };

function vpLater(fn, ms) { VP.timers.push(setTimeout(fn, ms)); }
function vpClearTimers() { VP.timers.forEach(clearTimeout); VP.timers = []; clearInterval(VP.charge); VP.charge = null; }

function vpUpdate() {
  const n = VP.number.padEnd(7, '_');
  $('vp-number').textContent = VP.number.length <= 3 && VP.number === '911' ? '911' : `${n.slice(0, 3)}-${n.slice(3)}`;
  $('vp-credit').textContent = '$' + VP.credit.toFixed(2);
  const msg = $('vp-msg');
  let text, blink = false;
  if (VP.phase === 'connected') text = 'CONNECTED';
  else if (VP.phase === 'ringing') text = 'CALLING...';
  else if (VP.phase === 'error') { text = 'NOT IN SERVICE'; blink = true; }
  else if (VP.credit < CALL_COST) { text = `PLEASE DEPOSIT $${(CALL_COST - VP.credit).toFixed(2)}`; blink = true; }
  else text = VP.number ? 'PRESS CALL' : 'DIAL NUMBER';
  msg.textContent = text;
  msg.classList.toggle('blink', blink);
}

function vpStatus(text) { $('vp-status').textContent = text; }

function dialDTMF(digit) {
  const f = DTMF_FREQS[digit];
  if (f) playDual(f[0], f[1], 0.12);
  const key = document.querySelector(`.vp-key[data-dtmf="${digit}"]`);
  if (key) { key.classList.add('pressed'); setTimeout(() => key.classList.remove('pressed'), 120); }
  if (VP.phase !== 'idle') return;
  if (VP.number.length < 7) { VP.number += digit; vpUpdate(); }
}

function dialClear() {
  if (VP.phase !== 'idle') return;
  VP.number = '';
  vpUpdate();
  playBeep(400, 0.08);
}

function insertCoin() {
  VP.credit = Math.min(10, VP.credit + COIN);
  vpUpdate();
  playBeep(1046, 0.08, 'triangle', 0.05);
  setTimeout(() => playBeep(1318, 0.12, 'triangle', 0.05), 90);
}

function speedDial(name) {
  if (VP.phase !== 'idle') hangupCall(true);
  const need = Math.ceil((CALL_COST - VP.credit) / COIN);
  for (let i = 0; i < need; i++) setTimeout(insertCoin, i * 180);
  const number = CONTACTS[name].number;
  setTimeout(() => {
    VP.number = '';
    number.split('').forEach((d, i) => setTimeout(() => dialDTMF(d), i * 130));
    setTimeout(placeCall, number.length * 130 + 250);
  }, Math.max(0, need) * 180 + 150);
}

function placeCall() {
  if (VP.phase !== 'idle') return;
  if (VP.credit < CALL_COST) { playBeep(220, 0.25, 'sawtooth'); vpStatus('INSERT COINS'); return; }
  if (VP.number.length < 3) { playBeep(300, 0.15); vpStatus('NUMBER TOO SHORT'); return; }
  VP.credit -= CALL_COST;
  VP.contact = Object.values(CONTACTS).find((c) => c.number === VP.number) || null;
  VP.phase = 'ringing';
  vpUpdate();
  vpStatus('DIALING...');
  $('vp-transcript').textContent = '';
  [0, 2000].forEach((d) => vpLater(() => { playDual(440, 480, 1.0, 0.025); }, d));
  vpLater(() => (VP.contact ? vpConnect() : vpNotInService()), 3300);
}

async function vpConnect() {
  if (VP.contact.source) {
    try { await vpStartSource(VP.contact); }
    catch (err) {
      vpStatus(String(err.message || 'ERROR DE SEÑAL').toUpperCase().slice(0, 28));
      playBeep(220, 0.4, 'sawtooth');
      VP.credit += CALL_COST; vpUpdate();
      vpLater(() => hangupCall(true), 2200);
      return;
    }
  }
  VP.phase = 'connected';
  VP.t0 = performance.now();
  vpUpdate();
  vpStatus(VP.contact.name);
  playBeep(880, 0.2);
  const tr = $('vp-transcript');
  const lines = VP.contact.lines;
  lines.forEach((line, i) => vpLater(() => {
    const prev = tr.textContent ? tr.textContent + '\n' : '';
    typeText(tr, prev + '> ' + line, 28);
  }, 800 + i * 3800));
  VP.charge = setInterval(() => {
    if (VP.credit >= COIN) { VP.credit -= COIN; vpUpdate(); playBeep(1200, 0.05); }
    else { vpStatus('CREDIT EXPIRED'); playBeep(220, 0.4, 'sawtooth'); vpLater(() => hangupCall(), 1500); clearInterval(VP.charge); }
  }, CHARGE_EVERY_MS);
}

function vpNotInService() {
  VP.phase = 'error';
  VP.credit += CALL_COST; // devuelve el importe
  vpUpdate();
  vpStatus('NÚMERO FUERA DE SERVICIO');
  [913.8, 1370.6, 1776.7].forEach((f, i) => vpLater(() => playBeep(f, 0.3, 'sine', 0.04), i * 330));
  vpLater(() => hangupCall(true), 2800);
}

function hangupCall(silent) {
  vpClearTimers();
  vpStopSource();
  VP.phase = 'idle';
  VP.contact = null;
  VP.number = '';
  $('vp-transcript').textContent = '';
  $('vp-timer').textContent = '';
  vpStatus('VID-PHON // READY');
  vpUpdate();
  if (!silent) playBeep(330, 0.15);
}

// Pantalla de la cabina: nieve, retrato con interferencias, etc.
function renderVidphon(now) {
  const cv = $('vp-canvas'), g = cv.getContext('2d');
  const W = cv.width, H = cv.height;
  const snow = (alpha) => {
    for (let i = 0; i < 700; i++) {
      const v = Math.random() * 255 | 0;
      g.fillStyle = `rgba(${v},${v},${v},${alpha})`;
      g.fillRect(Math.random() * W | 0, Math.random() * H | 0, 1, 1);
    }
  };

  if (VP.phase === 'connected' && vpVideo && vpVideo.readyState >= 2) {
    // Vídeo real (webcam o archivo) a baja resolución con interferencias
    const vw = vpVideo.videoWidth || 4, vh = vpVideo.videoHeight || 3;
    const s = Math.max(W / vw, H / vh);
    g.save();
    if (VP.contact.source === 'webcam') { g.translate(W, 0); g.scale(-1, 1); }
    g.drawImage(vpVideo, (W - vw * s) / 2, (H - vh * s) / 2, vw * s, vh * s);
    g.restore();
    g.fillStyle = `hsla(${VP.contact.hue},60%,45%,0.18)`; g.fillRect(0, 0, W, H);
    const by = (now / 14) % (H + 40) - 20;
    g.fillStyle = 'rgba(255,255,255,.07)'; g.fillRect(0, by, W, 12);
    if (Math.random() < 0.12) {
      const y = Math.random() * H | 0, h = 2 + Math.random() * 5 | 0;
      g.drawImage(cv, 0, y, W, h, (Math.random() - 0.5) * 14, y, W, h);
    }
    snow(0.12);
    const secs = Math.floor((now - VP.t0) / 1000);
    setText('vp-timer', `${pad(Math.floor(secs / 60), 2)}:${pad(secs % 60, 2)}`);
  } else if (VP.phase === 'connected' && VP.contact) {
    const hue = VP.contact.hue;
    let gr = g.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, `hsl(${hue},35%,26%)`); gr.addColorStop(1, `hsl(${hue},40%,8%)`);
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    const bob = Math.sin(now / 900) * 2, sway = Math.sin(now / 1400) * 3;
    // Silueta genérica con luz de contorno
    g.fillStyle = `hsl(${hue},25%,7%)`;
    g.beginPath(); g.ellipse(W / 2 + sway, H + 18, 70, 48, 0, 0, Math.PI * 2); g.fill();
    g.fillRect(W / 2 - 11 + sway, 88 + bob, 22, 30);
    gr = g.createRadialGradient(W / 2 - 14 + sway, 58 + bob, 4, W / 2 + sway, 66 + bob, 38);
    gr.addColorStop(0, `hsl(${hue},55%,62%)`); gr.addColorStop(0.45, `hsl(${hue},30%,22%)`); gr.addColorStop(1, `hsl(${hue},25%,7%)`);
    g.fillStyle = gr; g.beginPath(); g.ellipse(W / 2 + sway, 66 + bob, 27, 34, 0, 0, Math.PI * 2); g.fill();
    // Barra rodante y desplazamientos horizontales
    const by = (now / 14) % (H + 40) - 20;
    g.fillStyle = 'rgba(255,255,255,.07)'; g.fillRect(0, by, W, 14);
    if (Math.random() < 0.15) {
      const y = Math.random() * H | 0, h = 2 + Math.random() * 6 | 0;
      g.drawImage(cv, 0, y, W, h, (Math.random() - 0.5) * 16, y, W, h);
    }
    snow(0.18);
    const secs = Math.floor((now - VP.t0) / 1000);
    setText('vp-timer', `${pad(Math.floor(secs / 60), 2)}:${pad(secs % 60, 2)}`);
  } else if (VP.phase === 'ringing' || VP.phase === 'error') {
    g.fillStyle = VP.phase === 'error' ? '#1a0505' : '#0b0b0b';
    g.fillRect(0, 0, W, H);
    snow(0.6);
  } else {
    g.fillStyle = 'rgba(4,10,14,.35)'; g.fillRect(0, 0, W, H);
    snow(0.06);
    g.strokeStyle = phA(0.25 + 0.15 * Math.sin(now / 600)); g.lineWidth = 1;
    g.strokeRect(W / 2 - 34, H / 2 - 22, 68, 44);
    g.fillStyle = phA(0.5); g.font = '14px VT323, monospace'; g.textAlign = 'center';
    g.fillText('☎', W / 2, H / 2 + 5);
    g.textAlign = 'left';
  }
}

// ═══════════════════════════════════════════════════════════════
// MÓDULO 03: SPINNER COCKPIT
// ═══════════════════════════════════════════════════════════════
const SP = {
  pitch: 0, roll: 0, mode: 'DRIVE',
  alt: 0, spd: 0, fuel: 84, rpm1: 2200, rpm2: 2100,
  blips: [], radarAngle: 0, gridOff: 0,
  timers: []
};
const MODE_TARGETS = { DRIVE: { alt: 0, spd: 60, rpm: 2200 }, HOVER: { alt: 420, spd: 4, rpm: 6200 }, FLY: { alt: 1650, spd: 340, rpm: 7400 } };

const RADIO_CHATTER = [
  'DISPATCH: ALL UNITS, CODE 6 SUSPECT IN SECTOR 4G',
  'UNIT 12: TRAFFIC CONTROL, AIRSPACE CLOSED OVER TYRELL',
  'DISPATCH: ACID RAIN ADVISORY, VISIBILITY 0.6 KM',
  'UNIT 07: ROGUE SPINNER HEADING NORTH-EAST, FL 180',
  'DISPATCH: 04-B, CHECK IN WITH STATION ON ARRIVAL',
  'UNIT 21: BEACON LOST NEAR OFF-WORLD PLATFORM',
  'DISPATCH: SKIN-JOB SIGHTING REPORTED, ANIMOID ROW',
  'UNIT 15: REQUESTING SEARCHLIGHT SUPPORT, LEVEL 88'
];

function initSpinner() {
  if (!SP.blips.length) {
    for (let i = 0; i < 12; i++) {
      SP.blips.push({ angle: Math.random() * Math.PI * 2, dist: 0.25 + Math.random() * 0.7, speed: 0.002 + Math.random() * 0.007, hostile: Math.random() > 0.7 });
    }
  }
  if (!$('radio-display').children.length) radioLine(RADIO_CHATTER[0]);
  setSpinnerMode(SP.mode, true);
  updateAtmos();
  updateTelemetry();
  SP.timers.push(setInterval(updateTelemetry, 350));
  SP.timers.push(setInterval(updateAtmos, 1600));
  const chatter = () => { radioLine(pick(RADIO_CHATTER)); playNoise(0.25, 0.02, 1500); SP.timers.push(setTimeout(chatter, rand(6000, 12000))); };
  SP.timers.push(setTimeout(chatter, rand(4000, 7000)));
}
function stopSpinner() { SP.timers.forEach((t) => { clearInterval(t); clearTimeout(t); }); SP.timers = []; }

function setSpinnerMode(mode, silent) {
  SP.mode = mode;
  setText('spinner-mode-indicator', `MODE: ${mode}`);
  ['DRIVE', 'HOVER', 'FLY'].forEach((m) => $('btn-mode-' + m.toLowerCase()).classList.toggle('selected', m === mode));
  if (!silent) {
    playBeep(mode === 'HOVER' ? 660 : mode === 'FLY' ? 880 : 440, 0.12);
    radioLine(`UNIT 04-B: SWITCHING TO ${mode} MODE`, true);
  }
}
function spinnerPitch(d) { SP.pitch = clamp(SP.pitch + d, -30, 30); playBeep(d > 0 ? 600 : 500, 0.05); }
function spinnerRoll(d) { SP.roll = clamp(SP.roll + d, -45, 45); playBeep(550, 0.05); }

function updateTelemetry() {
  const tgt = MODE_TARGETS[SP.mode];
  const altGoal = SP.mode === 'FLY' ? tgt.alt + SP.pitch * 40 : tgt.alt;
  SP.alt += (altGoal - SP.alt) * 0.18 + (SP.mode === 'DRIVE' ? 0 : rand(-8, 8));
  SP.spd += (tgt.spd - SP.spd) * 0.2 + rand(-3, 3);
  SP.rpm1 += (tgt.rpm - SP.rpm1) * 0.25 + rand(-80, 80);
  SP.rpm2 += (tgt.rpm * 0.95 - SP.rpm2) * 0.25 + rand(-80, 80);
  SP.fuel = Math.max(0, SP.fuel - (SP.mode === 'DRIVE' ? 0.005 : 0.02));
  const alt = Math.max(0, SP.alt), spd = Math.max(0, SP.spd);
  $('turbine-1').style.width = clamp(SP.rpm1 / 90, 0, 100) + '%';
  $('turbine-2').style.width = clamp(SP.rpm2 / 90, 0, 100) + '%';
  $('fuel-bar').style.width = SP.fuel + '%';
  $('alt-bar').style.width = clamp((alt / 3000) * 100, 0, 100) + '%';
  $('spd-bar').style.width = clamp((spd / 600) * 100, 0, 100) + '%';
  setText('turbine-1-val', Math.round(SP.rpm1).toLocaleString('en-US'));
  setText('turbine-2-val', Math.round(SP.rpm2).toLocaleString('en-US'));
  setText('fuel-val', SP.fuel.toFixed(1) + '%');
  setText('alt-val', Math.round(alt).toLocaleString('en-US') + ' FT');
  setText('spd-val', Math.round(spd) + ' KTS');
}

function updateAtmos() {
  const rows = [
    ['TEMP', `+${rand(9, 13).toFixed(1)}C`], ['HUM', `${Math.round(rand(88, 97))}%`],
    ['ACID', `PH ${rand(3.9, 4.6).toFixed(1)}`], ['WIND', `${Math.round(rand(8, 22))} KT`],
    ['VIS', `${rand(0.4, 1.1).toFixed(1)} KM`], ['RAIN', '+++'],
    ['CO2', `${Math.round(rand(780, 860))}`], ['RAD', `${rand(0.1, 0.4).toFixed(2)}`]
  ];
  $('atmos-rows').innerHTML = rows.map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join('');
  if (Math.random() < 0.4) setText('atmos-code', String(Math.floor(rand(10000, 99999))));
}

function renderSpinner(now, dt) {
  renderApproach(now, dt);
  renderSpinnerRadar();
}

// Retícula de aproximación: cuadrícula + diana amarilla que responde a cabeceo/alabeo
function renderApproach(now, dt) {
  const cv = $('approach-canvas'), g = cv.getContext('2d');
  const W = cv.width, H = cv.height;
  g.fillStyle = COL.screen; g.fillRect(0, 0, W, H);
  SP.gridOff = (SP.gridOff + (Math.max(SP.spd, 0) / 340) * dt * 0.06) % 24;

  const cx = W / 2 - 24, cy = H / 2;
  g.save();
  g.translate(cx, cy + SP.pitch * 2.6);
  g.rotate((SP.roll * Math.PI) / 180);
  g.strokeStyle = phA(0.32); g.lineWidth = 1;
  g.beginPath();
  for (let x = -480; x <= 480; x += 24) { g.moveTo(x, -480); g.lineTo(x, 480); }
  for (let y = -480; y <= 480; y += 24) { g.moveTo(-480, y + SP.gridOff); g.lineTo(480, y + SP.gridOff); }
  g.stroke();
  g.strokeStyle = phA(0.8); g.lineWidth = 2;
  g.beginPath(); g.moveTo(-480, 0); g.lineTo(480, 0); g.stroke(); // horizonte

  // Diana: cuadrados concéntricos con muescas en cruz
  g.strokeStyle = COL.accent; g.shadowColor = COL.accent; g.shadowBlur = 8;
  const pulse = Math.sin(now / 400) * 2;
  for (let i = 0; i < 4; i++) {
    const s = 26 + i * 22 + pulse;
    g.lineWidth = i === 3 ? 3 : 2;
    g.strokeRect(-s, -s, s * 2, s * 2);
    const n = 7 + i * 2;
    g.fillStyle = COL.screen;
    [[-n, -s - 2, n * 2, 4], [-n, s - 2, n * 2, 4], [-s - 2, -n, 4, n * 2], [s - 2, -n, 4, n * 2]].forEach((r) => g.fillRect(...r));
  }
  g.lineWidth = 2;
  g.strokeRect(-10, -36, 20, 72); g.strokeRect(-36, -10, 72, 20);
  g.restore();

  // Referencia fija del aparato
  g.strokeStyle = COL.hi; g.lineWidth = 2;
  g.beginPath(); g.moveTo(cx - 40, cy); g.lineTo(cx - 12, cy); g.lineTo(cx, cy + 8); g.lineTo(cx + 12, cy); g.lineTo(cx + 40, cy); g.stroke();

  // Escala de altitud a la derecha
  const gx = W - 44, top = 34, bot = H - 30;
  g.strokeStyle = phA(0.9); g.lineWidth = 1;
  g.strokeRect(gx, top, 18, bot - top);
  for (let y = top; y <= bot; y += 10) { g.beginPath(); g.moveTo(gx, y + 0.5); g.lineTo(gx + ((y - top) % 50 === 0 ? 18 : 8), y + 0.5); g.stroke(); }
  const my = bot - clamp(SP.alt / 3000, 0, 1) * (bot - top);
  g.fillStyle = COL.accent; g.beginPath(); g.moveTo(gx - 2, my); g.lineTo(gx - 12, my - 6); g.lineTo(gx - 12, my + 6); g.fill();

  // Código de tiempo y lecturas
  const d = new Date();
  const frames = Math.floor((d.getMilliseconds() / 1000) * 24);
  g.font = '22px VT323, monospace'; g.fillStyle = COL.hi; g.shadowColor = COL.ph; g.shadowBlur = 6;
  g.fillText(`${pad(d.getHours(), 2)}:${pad(d.getMinutes(), 2)}:${pad(d.getSeconds(), 2)}:${pad(frames, 2)}`, W - 150, 24);
  g.font = '18px VT323, monospace'; g.fillStyle = COL.ph;
  g.fillText(`PITCH ${SP.pitch >= 0 ? '+' : ''}${SP.pitch}°`, 10, 22);
  g.fillText(`ROLL ${SP.roll >= 0 ? '+' : ''}${SP.roll}°`, 10, 42);
  g.fillText(`${SP.mode}`, 10, H - 12);
  g.shadowBlur = 0;
}

function renderSpinnerRadar() {
  const canvas = $('spinner-radar-canvas'), ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height, cx = W / 2, cy = H / 2;
  const maxR = Math.min(W, H) / 2 - 10;
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(0, 0, W, H); // persistencia de fósforo
  ctx.strokeStyle = phA(0.25); ctx.lineWidth = 1;
  for (let r = maxR / 4; r <= maxR; r += maxR / 4) { ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke(); }
  ctx.beginPath(); ctx.moveTo(cx, cy - maxR); ctx.lineTo(cx, cy + maxR); ctx.moveTo(cx - maxR, cy); ctx.lineTo(cx + maxR, cy); ctx.stroke();

  SP.radarAngle += 0.03;
  ctx.fillStyle = phA(0.18);
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, maxR, SP.radarAngle - 0.5, SP.radarAngle); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = COL.ph; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(SP.radarAngle) * maxR, cy + Math.sin(SP.radarAngle) * maxR); ctx.stroke();

  let hostiles = 0;
  SP.blips.forEach((b) => {
    b.angle += b.speed;
    if (b.hostile) hostiles++;
    const x = cx + Math.cos(b.angle) * b.dist * maxR;
    const y = cy + Math.sin(b.angle) * b.dist * maxR;
    const diff = ((SP.radarAngle - b.angle) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
    const bright = diff < 0.4 ? 1 : 0.35;
    ctx.fillStyle = b.hostile ? `rgba(${COL.redRgb},${bright})` : phA(bright);
    ctx.shadowColor = b.hostile ? COL.red : COL.ph; ctx.shadowBlur = 8;
    ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
  });
  setText('spinner-targets', `TARGETS: ${SP.blips.length} // HOSTILE: ${hostiles}`);
}

function radioLine(msg, mine) {
  const display = $('radio-display');
  const line = document.createElement('div');
  line.className = 'radio-line' + (mine ? ' me' : '');
  const t = new Date().toTimeString().slice(0, 8);
  line.innerHTML = `<span class="t">[${t}]</span> &gt; `;
  line.appendChild(document.createTextNode(msg));
  display.appendChild(line);
  while (display.children.length > 30) display.removeChild(display.firstChild);
  display.scrollTop = display.scrollHeight;
}

function radioTransmit(msg) {
  radioLine(`UNIT 04-B: ${msg}`, true);
  setText('radio-status', 'RADIO: TRANSMITTING...');
  playBeep(880, 0.1);
  playNoise(0.3, 0.025, 1500);
  setTimeout(() => {
    setText('radio-status', 'RADIO: STANDBY');
    radioLine(`DISPATCH: 04-B, COPY ${msg}.`);
  }, 1400);
}

// ═══════════════════════════════════════════════════════════════
// MÓDULO 04: WALLACE DNA
// ═══════════════════════════════════════════════════════════════
let dnaAngle = 0, dnaSpeed = 0.03;
const HUMAN_SEQ = 'ATCG-ATCG-ATCG-ATCG';
const SAMPLE_DATA = {
  SNAKE_SCALE:      { seq: 'ATCG-ATCG-TTGC-ATCG', match: '87%', type: 'REPTILIAN' },
  HUMAN_BLOOD:      { seq: 'ATCG-ATCG-ATCG-ATCG', match: '100%', type: 'HUMAN' },
  REPLICANT_TISSUE: { seq: 'ATCG-GCTA-CATG-TAGC', match: '34%', type: 'REPLICANT' },
  UNKNOWN:          { seq: '????-????-????-????', match: '??%', type: 'UNKNOWN' }
};

function renderDNA() {
  const canvas = $('dna-helix-canvas'), ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  ctx.fillStyle = COL.screen; ctx.fillRect(0, 0, W, H);
  const cx = W / 2, numPairs = 30, spacing = H / (numPairs + 2);
  for (let i = 0; i < numPairs; i++) {
    const y = spacing + i * spacing;
    const phase = (i / numPairs) * Math.PI * 4 + dnaAngle;
    const x1 = cx + Math.sin(phase) * 70;
    const x2 = cx + Math.sin(phase + Math.PI) * 70;
    const depth = (Math.cos(phase) + 1) / 2;
    ctx.strokeStyle = acA(0.15 + 0.35 * depth); ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(x1, y); ctx.lineTo(x2, y); ctx.stroke();
    ctx.shadowBlur = 6;
    ctx.fillStyle = COL.accent; ctx.shadowColor = COL.accent;
    ctx.beginPath(); ctx.arc(x1, y, 2 + depth * 2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = COL.ph; ctx.shadowColor = COL.ph;
    ctx.beginPath(); ctx.arc(x2, y, 2 + (1 - depth) * 2, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
  }
  dnaAngle += dnaSpeed;
}

function highlightDiff(seq) {
  return seq.split('').map((ch, i) => (ch !== HUMAN_SEQ[i] && ch !== '?' ? `<span class="diff">${ch}</span>` : ch)).join('');
}

function loadSample(sample) {
  const data = SAMPLE_DATA[sample];
  if (!data) return;
  const name = sample.replace(/_/g, ' ');
  $('scanner-sweep').classList.add('fast');
  dnaSpeed = 0.12;
  setText('wallace-status', 'STATUS: SCANNING...');
  setText('scanner-result', `SAMPLE: ${name} // SCANNING`);
  $('sample-seq').textContent = '····-····-····-····';
  $('sample-match').textContent = '…';
  playNoise(1.2, 0.02, 3000);

  setTimeout(() => {
    $('scanner-sweep').classList.remove('fast');
    dnaSpeed = 0.03;
    setText('scanner-result', `SAMPLE: ${name} // SCAN COMPLETE`);
    setText('helix-info', `SAMPLE: ${name} // ${data.type}`);
    $('sample-seq').innerHTML = highlightDiff(data.seq);
    const m = $('sample-match');
    m.textContent = data.match;
    m.style.color = data.match === '100%' ? COL.ph : data.match === '??%' ? '#888' : COL.red;
    const res = $('comparison-result');
    if (data.match === '100%') {
      res.textContent = 'RESULT: SEQUENCE MATCHES HUMAN BASELINE. SUBJECT IS HUMAN.';
      res.style.color = COL.ph;
    } else if (data.match === '??%') {
      res.textContent = 'RESULT: UNKNOWN SAMPLE. FURTHER ANALYSIS REQUIRED.';
      res.style.color = COL.accent;
    } else {
      res.textContent = `RESULT: SEQUENCE DEVIATES FROM HUMAN BASELINE (${data.match} MATCH). ${data.type} MATERIAL.`;
      res.style.color = COL.red;
      playBeep(220, 0.3, 'sawtooth');
    }
    setText('wallace-status', 'STATUS: SCAN COMPLETE');
    playBeep(1040, 0.12);
  }, 1400);
}

// ═══════════════════════════════════════════════════════════════
// MÓDULO 05: ARCHIVO MULTIMEDIA
// ═══════════════════════════════════════════════════════════════
const ARCHIVE_SECTIONS = { esper: 'ESPER', nexus: 'NEXUS DB', memory: 'MEMORY LAB', vidphon: 'VID-PHON', archive: 'SIN ASIGNAR' };

function archiveRender() {
  const grid = $('archive-grid');
  if (!grid) return;
  const items = Media.all().sort((a, b) => (b.added || 0) - (a.added || 0));
  setText('archive-count', `${items.length} ARCHIVO${items.length === 1 ? '' : 'S'}`);
  if (!items.length) {
    grid.innerHTML = '<div class="archive-empty">ARCHIVO VACÍO.<br>CARGA FOTOS EN ESPER, NEXUS O MEMORY LAB, VÍDEOS EN EL VID-PHON,<br>O ARRASTRA ARCHIVOS A ESTA PANTALLA.</div>';
    return;
  }
  grid.innerHTML = '';
  items.forEach((m) => {
    const card = document.createElement('div');
    card.className = 'archive-card';
    const thumb = document.createElement(m.type === 'video' ? 'video' : 'img');
    thumb.src = m.url;
    if (m.type === 'video') { thumb.muted = true; thumb.preload = 'metadata'; thumb.onmouseenter = () => thumb.play(); thumb.onmouseleave = () => thumb.pause(); }
    card.appendChild(thumb);
    const info = document.createElement('div');
    info.className = 'archive-info';
    info.innerHTML = `<b>${escapeHTML(m.name).slice(0, 34)}</b><span>${m.type === 'video' ? 'VÍDEO' : 'FOTO'} // ${ARCHIVE_SECTIONS[m.module] || m.module}${m.temp ? ' // TEMPORAL' : ''}</span>`;
    card.appendChild(info);
    const actions = document.createElement('div');
    actions.className = 'archive-card-actions';
    const use = (label, fn) => { const b = document.createElement('button'); b.className = 'mini-btn'; b.type = 'button'; b.textContent = label; b.onclick = fn; actions.appendChild(b); };
    if (m.type === 'image') {
      use('ESPER', () => { launchModule('lapdos'); launchApp('ESPER'); esperLoadUrl(m.url, m.name); });
      use('FICHA', () => { launchModule('lapdos'); nexusOpenForm(m); });
    }
    use('RECUERDO', () => { launchModule('lapdos'); launchApp('MEMORY'); showMemoryMedia(m); });
    if (m.type === 'video') use('VID-PHON', () => { vpSetCustomVideo(m); launchModule('vidphon'); });
    use('✕', async () => { await Media.remove(m.url); });
    card.appendChild(actions);
    grid.appendChild(card);
  });
}
async function archiveAdd() { await Media.pick('archive', 'any'); }

// ═══════════════════════════════════════════════════════════════
// MÓDULO 06: SYSTEM SKIN — ejecuta br42-skin.sh desde la app
// ═══════════════════════════════════════════════════════════════
let skinBusy = false;
const LAPD = { on: false, status: null, seq: null, speed: 0.4, angle: 0, relogin: false };

// Consola: líneas reales del instalador resaltadas entre el "ruido" de pantalla
function skinLog(text, reset, cls) {
  const box = $('skin-log');
  if (reset) box.innerHTML = '';
  String(text).replace(/\x1b\[[0-9;]*m/g, '').split('\n').forEach((line) => {
    if (!line.trim()) return;
    const d = document.createElement('div');
    d.className = cls || 'real';
    d.textContent = line;
    box.appendChild(d);
    if (cls !== 'noise' && /Cierra sesión/.test(line)) LAPD.relogin = true;
  });
  while (box.childElementCount > 260) box.removeChild(box.firstChild);
  box.scrollTop = box.scrollHeight;
}

// ─── Generadores de "código" de ambientación ───
const hex = (n) => Math.floor(Math.random() * 16 ** n).toString(16).toUpperCase().padStart(n, '0');
const NOISE = [
  () => `0x${hex(8)}  ${Array.from({ length: 8 }, () => hex(2)).join(' ')}  |${Array.from({ length: 8 }, () => pick('LAPD-OS.#@:=+*'.split(''))).join('')}|`,
  () => `[${(performance.now() / 1000).toFixed(4).padStart(10)}] br42: ${pick(['fósforo P31 calibrado', 'retícula óptica alineada', 'interferencia filtrada', 'buffer de escaneo listo', 'sincronía vertical fijada', 'ganancia de crominancia ajustada'])} (${rand(0.1, 0.99).toFixed(2)})`,
  () => `MOUNT /dev/tyrell${Math.floor(rand(0, 9))} → /archive/${pick(['nexus', 'esper', 'memory', 'wallace'])} ... ${pick(['OK', 'OK', 'OK', 'RETRY', 'OK'])}`,
  () => `GLSL> ${pick(['vec3 col = mix(col, tint, k);', 'float sl = cos(y * 2.0943);', 'col *= mask * 1.12;', 'uv += c * r2 * curve;', 'out = vec4(col, a);'])}`,
  () => `SECTOR 4G // NODO ${hex(4)} // LATENCIA ${Math.floor(rand(3, 40))} ms // ${pick(['ESTABLE', 'ESTABLE', 'DEGRADADO', 'ESTABLE'])}`,
  () => `CHK ${hex(6)} ${'█'.repeat(Math.floor(rand(1, 18)))}${'░'.repeat(Math.floor(rand(0, 8)))} ${Math.floor(rand(10, 100))}%`,
  () => `AUTH  KD6-${Math.floor(rand(1, 9))}.${Math.floor(rand(1, 9))}  TOKEN ${hex(12)}  ${pick(['ACEPTADO', 'ACEPTADO', 'VERIFICANDO'])}`
];

const SS_ON = ['optic', 'crt', 'shader', 'desktop', 'shell', 'link'];
function ssSet(id, state, pct) {
  const row = document.querySelector(`.ss[data-ss="${id}"]`);
  if (!row) return;
  row.classList.remove('run', 'ok', 'warn', 'off');
  if (state) row.classList.add(state);
  const labels = { run: 'CARGANDO', ok: 'EN LÍNEA', warn: 'REINICIA SESIÓN', off: 'STANDBY', down: 'APAGANDO' };
  row.querySelector('b').textContent = state === 'run' ? `${Math.floor(pct || 0)}%` : (labels[state] || 'STANDBY');
  row.querySelector('.ss-bar div').style.width = (state === 'ok' || state === 'warn' ? 100 : state === 'run' ? pct || 0 : 0) + '%';
}

function lapdPaint() {
  const on = LAPD.on;
  document.body.classList.toggle('lapd-on', on);
  $('lapd-switch').classList.toggle('on', on);
  setText('lapd-switch-state', on ? 'ON' : 'OFF');
  setText('lapd-switch-hint', on ? 'PULSA PARA DESACTIVAR' : 'PULSA PARA ACTIVAR');
  setText('lapd-badge', on ? 'ACTIVO' : 'OFF');
  const st = LAPD.status || {};
  SS_ON.forEach((id) => {
    if (!on) { ssSet(id, 'off'); return; }
    if (id === 'crt' && st.crt && !st.crt_confirmed) ssSet(id, LAPD.relogin ? 'warn' : 'ok');
    else ssSet(id, 'ok');
  });
  $('lapd-note').textContent = LAPD.relogin && on ? 'FILTRO CRT: CIERRA SESIÓN Y VUELVE A ENTRAR' : '';
}

async function skinRefresh() {
  if (!Media.isApp) {
    skinLog('> MODO LAPD-OS DISPONIBLE EN LA APP INSTALADA.', true);
    skinLog('> EN UNA TERMINAL: bash system-skin/br42-skin.sh mode-on');
    lapdPaint();
    return;
  }
  const st = await window.br42.skinStatus();
  LAPD.status = st;
  if (st) {
    LAPD.on = !!(st.desktop && st.crt && st.crt_enabled);
    const n = ['desktop', 'shell', 'crt'].filter((k) => st[k]).length;
    setText('skin-state', `ESTADO: ${LAPD.on ? 'LAPD-OS ACTIVO' : 'SISTEMA CIVIL'} // ${n}/3 SUBSISTEMAS`);
  } else setText('skin-state', 'ESTADO: DESCONOCIDO');
  if (!$('skin-log').childElementCount) {
    skinLog('> SYSTEM SKIN v1.3.1 // NÚCLEO LAPD-OS EN ESPERA', false, 'sys');
    skinLog('> PULSA EL NÚCLEO PARA CAMBIAR DE MODO.', false, 'sys');
  }
  lapdPaint();
  crtLoad();
}

// ─── Núcleo animado ───
function renderLapdCore(now) {
  const cv = $('lapd-core-canvas'); if (!cv) return;
  const g = cv.getContext('2d'), W = cv.width, H = cv.height, cx = W / 2, cy = H / 2;
  const target = LAPD.seq ? 3.2 : LAPD.on ? 0.9 : 0.25;
  LAPD.speed += (target - LAPD.speed) * 0.04;
  LAPD.angle += LAPD.speed * 0.02;
  const a = LAPD.angle, on = LAPD.on || !!LAPD.seq;
  const main = on ? COL.ph : COL.ph;
  g.clearRect(0, 0, W, H);
  g.save(); g.translate(cx, cy);
  g.shadowColor = main; g.shadowBlur = on ? 14 : 4;
  // Anillos segmentados que giran en sentidos opuestos
  [[160, 48, 1, 6], [134, 32, -1.6, 4], [108, 20, 2.3, 3]].forEach(([r, segs, dir, w], k) => {
    for (let i = 0; i < segs; i++) {
      const s0 = (i / segs) * Math.PI * 2 + a * dir;
      const lit = on ? (Math.sin(i * 1.7 + now / (300 + k * 100)) > -0.3) : (i % 4 === 0);
      g.strokeStyle = lit ? phA(on ? 0.95 : 0.4) : phA(0.12);
      g.lineWidth = w;
      g.beginPath(); g.arc(0, 0, r, s0, s0 + (Math.PI * 2 / segs) * 0.62); g.stroke();
    }
  });
  // Marcas de escala
  g.strokeStyle = acA(on ? 0.8 : 0.3); g.lineWidth = 2;
  for (let i = 0; i < 72; i++) {
    const t = (i / 72) * Math.PI * 2 - a * 0.3, L = i % 6 === 0 ? 12 : 5;
    g.beginPath(); g.moveTo(Math.cos(t) * 172, Math.sin(t) * 172); g.lineTo(Math.cos(t) * (172 + L), Math.sin(t) * (172 + L)); g.stroke();
  }
  // Barrido de radar
  if (on) {
    const grd = g.createLinearGradient(0, 0, 100, 0);
    g.rotate(a * 2.5);
    g.fillStyle = phA(0.18);
    g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 100, -0.5, 0); g.closePath(); g.fill();
    g.rotate(-a * 2.5);
  }
  g.restore();
}

// ─── Secuencia de encendido / apagado ───
function lapdToggle() {
  if (skinBusy || LAPD.seq) return;
  lapdSequence(LAPD.on ? 'mode-off' : 'mode-on');
}
function lapdUninstall() {
  if (skinBusy || LAPD.seq) return;
  lapdSequence('uninstall');
}

async function lapdSequence(action) {
  const turningOn = action === 'mode-on';
  const dryRun = $('skin-dry').checked;
  const label = { 'mode-on': 'ACTIVANDO MODO LAPD-OS', 'mode-off': 'DESACTIVANDO MODO LAPD-OS', uninstall: 'DESINSTALANDO LAPD-OS' }[action];
  LAPD.relogin = false;
  LAPD.seq = { t0: performance.now(), done: false, code: null, minMs: turningOn ? 7000 : 4500 };
  document.body.classList.add('lapd-seq');
  $('lapd-switch').classList.add('busy');
  setText('lapd-switch-state', '···');
  setText('lapd-switch-hint', label);
  skinLog(`>>> ${label}${dryRun ? ' [SIMULACIÓN]' : ''}`, true, 'sys');

  // Sonido: barrido de sintetizador
  if (audioEnabled) {
    const ac = audio();
    if (ac) {
      const t = ac.currentTime, o = ac.createOscillator(), gn = ac.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(turningOn ? 60 : 420, t);
      o.frequency.exponentialRampToValueAtTime(turningOn ? 420 : 50, t + 2.5);
      gn.gain.setValueAtTime(0.0001, t); gn.gain.exponentialRampToValueAtTime(0.05, t + 0.3); gn.gain.exponentialRampToValueAtTime(0.0001, t + 2.8);
      const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900;
      o.connect(f); f.connect(gn); gn.connect(master); o.start(t); o.stop(t + 3);
    }
  }

  // Subsistemas que van cargando en cadena
  const order = turningOn ? SS_ON : [...SS_ON].reverse();
  order.forEach((id, i) => {
    const start = 400 + i * (LAPD.seq.minMs / 8);
    let pct = 0;
    setTimeout(() => {
      const iv = setInterval(() => {
        if (!LAPD.seq) { clearInterval(iv); return; }
        pct = Math.min(turningOn ? 97 : 100, pct + rand(4, 18));
        if (turningOn) ssSet(id, 'run', pct);
        else { ssSet(id, 'run', 100 - pct); if (pct >= 100) { clearInterval(iv); ssSet(id, 'off'); } }
        if (pct % 3 < 1) playBeep(900 + i * 120, 0.02, 'square', 0.012);
        if (turningOn && pct >= 97 && !document.querySelector(`.ss[data-ss="${id}"]`).classList.contains('real')) { clearInterval(iv); ssSet(id, 'ok'); }
      }, 90);
    }, start);
  });

  // Ruido de consola continuo
  const noise = setInterval(() => skinLog(pick(NOISE)(), false, 'noise'), 45);
  LAPD.seq.noise = noise;

  if (!Media.isApp) {
    setTimeout(() => lapdFinish(0, action), LAPD.seq.minMs);
    return;
  }
  skinBusy = true;
  const res = await window.br42.skinRun({ action, dryRun });
  if (res && res.error) { skinLog('> ERROR: ' + res.error, false, 'err'); lapdFinish(1, action); }
}

function lapdOnScriptDone(code) {
  if (!LAPD.seq) return;
  LAPD.seq.done = true; LAPD.seq.code = code;
  const wait = Math.max(0, LAPD.seq.minMs - (performance.now() - LAPD.seq.t0));
  setTimeout(() => lapdFinish(code, LAPD.seq && LAPD.seq.action), wait);
}

async function lapdFinish(code, action) {
  if (!LAPD.seq) return;
  clearInterval(LAPD.seq.noise);
  LAPD.seq = null;
  skinBusy = false;
  document.body.classList.remove('lapd-seq');
  $('lapd-switch').classList.remove('busy');
  const flash = document.createElement('div');
  flash.className = 'lapd-flash';
  flash.textContent = code === 0 ? (document.body.classList.contains('lapd-on') ? 'LAPD-OS // SISTEMA CIVIL' : 'LAPD-OS // EN LÍNEA') : 'ERROR // REVISA LA CONSOLA';
  document.body.appendChild(flash);
  setTimeout(() => flash.remove(), 1600);
  skinLog(code === 0 ? '>>> OPERACIÓN COMPLETADA' : `>>> TERMINADO CON AVISOS (CÓDIGO ${code})`, false, code === 0 ? 'sys' : 'err');
  [523, 784, 1046].forEach((f, i) => setTimeout(() => playBeep(code === 0 ? f : 200, 0.12, code === 0 ? 'square' : 'sawtooth'), i * 110));
  await skinRefresh();
}

// ─── Filtro CRT: los cambios se escriben en crt.json y la extensión los aplica al momento ───
const CRT_PRESETS = {
  suave:   { scanlines: 0.35, mask: 0.25, vignette: 0.45, noise: 0.25, flicker: 0.2, glow: 0.3, aberration: 1.0, curvature: 0, tint: 0, color: 'cyan' },
  tubo:    { scanlines: 0.6, mask: 0.45, vignette: 0.65, noise: 0.4, flicker: 0.4, glow: 0.5, aberration: 1.8, curvature: 0.04, tint: 0, color: 'cyan' },
  fosforo: { scanlines: 0.6, mask: 0.35, vignette: 0.6, noise: 0.35, flicker: 0.3, glow: 0.5, aberration: 1.5, curvature: 0, tint: 0.75, color: 'cyan' },
  ambar:   { scanlines: 0.55, mask: 0.3, vignette: 0.6, noise: 0.3, flicker: 0.3, glow: 0.5, aberration: 1.2, curvature: 0, tint: 0.85, color: 'amber' }
};
let crtTimer = null;
function crtFill(cfg) {
  document.querySelectorAll('[data-crt]').forEach((el) => {
    const k = el.dataset.crt;
    if (!(k in cfg)) return;
    if (el.type === 'checkbox') el.checked = !!cfg[k]; else el.value = cfg[k];
  });
  $('crt-controls').classList.toggle('off', !cfg.enabled);
  setText('crt-state', cfg.enabled ? (cfg.confirmed ? 'ACTIVO' : 'PENDIENTE DE CONFIRMAR') : 'DESACTIVADO');
}
async function crtLoad() {
  if (!Media.isApp) { setText('crt-state', 'SOLO EN LA APP'); return; }
  const cfg = await window.br42.crtGet();
  if (!cfg) { setText('crt-state', 'NO INSTALADO'); $('crt-controls').classList.add('off'); return; }
  crtFill(cfg);
}
function crtSend(patch) {
  if (!Media.isApp) return;
  clearTimeout(crtTimer);
  crtTimer = setTimeout(async () => { const cfg = await window.br42.crtSet(patch); crtFill(cfg); }, 120);
}
function crtPreset(name) {
  const p = { ...CRT_PRESETS[name], enabled: true };
  crtFill({ ...p, confirmed: true });
  crtSend(p);
  playBeep(880, 0.06);
}
document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('[data-crt]').forEach((el) => {
    el.addEventListener(el.type === 'range' ? 'input' : 'change', () => {
      const k = el.dataset.crt;
      const v = el.type === 'checkbox' ? el.checked : el.type === 'range' ? Number(el.value) : el.value;
      crtSend({ [k]: v });
    });
  });
});

if (window.br42 && window.br42.onSkinLog) {
  window.br42.onSkinLog((t) => skinLog(t));
  window.br42.onSkinDone((code) => lapdOnScriptDone(code));
}

// «esper foto.jpg» desde la terminal
if (window.br42 && window.br42.onEsper) {
  window.br42.onEsper((item) => {
    Media.add(item);
    if (typeof introFinish === 'function' && document.body.classList.contains('intro-running')) introFinish(true);
    launchModule('lapdos'); launchApp('ESPER');
    esperLoadUrl(item.url, item.name);
  });
}

// Lluvia de fondo del menú
const RAIN = { drops: [] };
function renderLauncherRain() {
  const cv = $('launcher-rain');
  if (!cv) return;
  const W = cv.clientWidth, H = cv.clientHeight;
  if (!W || !H) return;
  if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; RAIN.drops = []; }
  if (!RAIN.drops.length) for (let i = 0; i < 160; i++) RAIN.drops.push({ x: Math.random() * W, y: Math.random() * H, v: 6 + Math.random() * 10, l: 8 + Math.random() * 18 });
  const g = cv.getContext('2d');
  g.clearRect(0, 0, W, H);
  g.strokeStyle = phA(0.16); g.lineWidth = 1;
  g.beginPath();
  RAIN.drops.forEach((d) => {
    d.y += d.v; d.x -= d.v * 0.12;
    if (d.y > H) { d.y = -d.l; d.x = Math.random() * W * 1.1; }
    g.moveTo(d.x, d.y); g.lineTo(d.x + d.l * 0.12, d.y - d.l);
  });
  g.stroke();
}

// Arrastrar y soltar por módulo
DropHandlers.esper = (item) => { if (item.type === 'image') esperLoadUrl(item.url, item.name); else toast('ESPER SOLO ADMITE FOTOS'); };
DropHandlers.nexus = (item) => { if (item.type === 'image') nexusOpenForm(item); else toast('LAS FICHAS NECESITAN UNA FOTO'); };
DropHandlers.memory = (item) => { showMemoryMedia(item); generateMemory(true); };
DropHandlers.vidphon = (item) => { if (item.type === 'video') vpSetCustomVideo(item); else toast('EL VID-PHON NECESITA UN VÍDEO'); };
DropHandlers.archive = () => toast('AÑADIDO AL ARCHIVO');

// ═══════════════════════════════════════════════════════════════
// BUCLE DE ANIMACIÓN ÚNICO (solo dibuja lo que está en pantalla)
// ═══════════════════════════════════════════════════════════════
let lastFrame = performance.now();
function frame(now) {
  const dt = Math.min(64, now - lastFrame);
  lastFrame = now;
  try {
    if (currentModule === 'lapdos') {
      if (currentApp === 'ESPER') renderEsper(now);
      else if (currentApp === 'VKTEST') { renderVK(now); renderVKWave(); }
      else if (currentApp === 'SYNTH') renderSynthScope();
    } else if (currentModule === 'spinner') renderSpinner(now, dt);
    else if (currentModule === 'wallace') renderDNA();
    else if (currentModule === 'vidphon') renderVidphon(now);
    else if (currentModule === 'skin') renderLapdCore(now);
    else if (currentModule === 'launcher' && !document.body.classList.contains('intro-running')) renderLauncherRain();
  } catch (err) {
    console.error(err);
  }
  requestAnimationFrame(frame);
}

// ═══════════════════════════════════════════════════════════════
// TECLADO
// ═══════════════════════════════════════════════════════════════
document.addEventListener('keydown', (e) => {
  const typing = e.target.tagName === 'INPUT' && e.target.type !== 'range';
  if (document.body.classList.contains('intro-running')) return;
  if (e.key === 'Escape') {
    if (typing) e.target.blur();
    if (currentModule !== 'launcher') showLauncher();
    return;
  }
  if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
  const key = e.key.toLowerCase();

  if (currentModule === 'launcher') {
    const map = { '1': 'lapdos', '2': 'vidphon', '3': 'spinner', '4': 'wallace', '5': 'archive', '6': 'skin' };
    if (map[key]) { launchModule(map[key]); return; }
  }
  if (currentModule === 'lapdos') {
    if (currentApp === 'SYNTH') {
      const i = SYNTH_KEYS.findIndex((k) => k[2] === key || (key === ';' && k[2] === 'ñ'));
      if (i >= 0) { if (!e.repeat) playKey(i); return; }
    }
    if (currentApp === 'ESPER' && e.key === 'Enter') { e.preventDefault(); $('esper-input').focus(); return; }
  }
  if (currentModule === 'vidphon') {
    if (/^[0-9*#]$/.test(e.key)) { dialDTMF(e.key); return; }
    if (e.key === 'Enter') { placeCall(); return; }
    if (e.key === 'Backspace') { dialClear(); return; }
    if (key === 'c') { insertCoin(); return; }
  }
  if (currentModule === 'spinner') {
    const arrows = { ArrowUp: () => spinnerPitch(+5), ArrowDown: () => spinnerPitch(-5), ArrowLeft: () => spinnerRoll(-5), ArrowRight: () => spinnerRoll(+5) };
    if (arrows[e.key]) { e.preventDefault(); arrows[e.key](); return; }
  }
  if (key === 'p') togglePhosphor();
  if (key === 'm') toggleAudio();
});

// ═══════════════════════════════════════════════════════════════
// INICIALIZACIÓN
// ═══════════════════════════════════════════════════════════════
document.addEventListener('DOMContentLoaded', () => {
  let savedPhosphor = 'cyan';
  try {
    savedPhosphor = localStorage.getItem('br-phosphor') || 'cyan';
    if (localStorage.getItem('br-audio') === '0') toggleAudio();
  } catch (e) { /* sin almacenamiento */ }
  setPhosphor(PHOSPHORS.includes(savedPhosphor) ? savedPhosphor : 'cyan');

  buildKeyboard();
  nexusLoadCustom();
  renderDossierList();
  launchApp('ESPER');
  document.body.classList.toggle('is-app', Media.isApp);
  if (Media.isApp) window.br42.info().then((i) => setText('app-version', 'v' + i.version));
  try {
    const last = JSON.parse(localStorage.getItem('br42-esper-last'));
    if (last && Media.all().some((m) => m.url === last.url)) esperLoadUrl(last.url, last.name);
    const vid = JSON.parse(localStorage.getItem('br42-vp-video'));
    if (vid && Media.all().some((m) => m.url === vid.url)) vpSetCustomVideo(vid);
  } catch (e) { /* */ }
  esperLog('ESPER PHOTO-ANALYZER READY');
  esperLog('ESCRIBA "ENHANCE" O USE LOS DESLIZADORES');
  renderDossier();
  updateMemoryOrb();
  radarSlider(1, 180);
  vpUpdate();
  tickClocks();
  requestAnimationFrame(frame);
});
