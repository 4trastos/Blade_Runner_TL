'use strict';
// ═══════════════════════════════════════════════════════════════
// INTRO — ciudad nocturna procedural, lluvia, música de sintetizador,
// aparición del logo y créditos. Cualquier tecla o clic la salta.
// ═══════════════════════════════════════════════════════════════
const INTRO = {
  t0: 0, done: false, phase: 0, raf: 0,
  layers: [], rain: [], lights: [], signs: [], beams: [],
  music: null, W: 0, H: 0
};

// ─── Escena ───
function introBuild() {
  const cv = $('intro-city');
  const W = (cv.width = innerWidth), H = (cv.height = innerHeight);
  INTRO.W = W; INTRO.H = H;
  let seed = 42;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

  // Tres capas de edificios con ventanas encendidas (pre-renderizadas)
  INTRO.layers = [0, 1, 2].map((depth) => {
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d');
    const base = H * (0.55 + depth * 0.12);
    const shade = [18, 11, 5][depth];
    let x = -20;
    while (x < W + 20) {
      const w = (40 + rnd() * 110) * (1 + depth * 0.4);
      const h = H * (0.18 + rnd() * (0.55 - depth * 0.12));
      const top = base - h;
      g.fillStyle = `rgb(${shade},${shade + 4},${shade + 10})`;
      g.fillRect(x, top, w, H - top);
      if (rnd() < 0.35) { g.fillRect(x + w * 0.4, top - h * 0.12, w * 0.2, h * 0.12); } // antena / remate
      // Ventanas
      const cols = Math.floor(w / 9), rows = Math.floor(h / 12);
      for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) {
        if (rnd() < 0.2 - depth * 0.04) {
          const warm = rnd() < 0.7;
          g.fillStyle = warm ? `rgba(255,${170 + rnd() * 60 | 0},90,${0.35 + rnd() * 0.4 - depth * 0.08})` : `rgba(120,220,255,${0.3 + rnd() * 0.3})`;
          g.fillRect(x + 4 + k * 9, top + 6 + r * 12, 4, 6);
        }
      }
      // Luz roja de balizamiento
      if (rnd() < 0.3) INTRO.lights.push({ x: x + w / 2, y: top - 4, depth, phase: rnd() * 6 });
      // Rótulos de neón (formas abstractas)
      if (depth > 0 && rnd() < 0.22) {
        INTRO.signs.push({
          x: x + w * 0.15, y: top + h * (0.15 + rnd() * 0.4), w: w * 0.7 * (depth === 2 ? 1 : 0.7), h: 14 + rnd() * 26,
          hue: [330, 190, 20, 280][(rnd() * 4) | 0], vertical: rnd() < 0.4, phase: rnd() * 10, depth
        });
      }
      x += w + rnd() * 10;
    }
    return c;
  });

  // Haces de reflectores
  INTRO.beams = [0, 1, 2].map((i) => ({ x: W * (0.2 + i * 0.3), speed: 0.0003 + i * 0.0001, phase: i * 2 }));
  // Lluvia
  INTRO.rain = Array.from({ length: Math.round(W / 4) }, () => ({ x: Math.random() * W, y: Math.random() * H, v: 12 + Math.random() * 16, l: 12 + Math.random() * 26 }));
  // Vehículos voladores
  INTRO.cars = Array.from({ length: 7 }, () => ({ x: Math.random() * W, y: H * (0.15 + Math.random() * 0.4), v: (Math.random() < 0.5 ? -1 : 1) * (0.6 + Math.random() * 1.6), s: 0.5 + Math.random() }));
}

function introRender(now) {
  const cv = $('intro-city'), g = cv.getContext('2d');
  const { W, H } = INTRO;
  const t = (now - INTRO.t0) / 1000;

  // Cielo con bruma anaranjada
  const sky = g.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#02040a'); sky.addColorStop(0.55, '#0c1626'); sky.addColorStop(0.8, '#3a1d12'); sky.addColorStop(1, '#120805');
  g.fillStyle = sky; g.fillRect(0, 0, W, H);

  // Reflectores barriendo la niebla
  g.save(); g.globalCompositeOperation = 'lighter';
  INTRO.beams.forEach((b) => {
    const a = Math.sin(now * b.speed + b.phase) * 0.5 - Math.PI / 2;
    const gr = g.createLinearGradient(b.x, H, b.x + Math.cos(a) * H, H + Math.sin(a) * H * 1.2);
    gr.addColorStop(0, 'rgba(140,200,255,0.10)'); gr.addColorStop(1, 'rgba(140,200,255,0)');
    g.fillStyle = gr;
    g.beginPath(); g.moveTo(b.x - 6, H); g.lineTo(b.x + Math.cos(a - 0.05) * H * 1.4, H + Math.sin(a - 0.05) * H * 1.4);
    g.lineTo(b.x + Math.cos(a + 0.05) * H * 1.4, H + Math.sin(a + 0.05) * H * 1.4); g.lineTo(b.x + 6, H); g.fill();
  });
  g.restore();

  // Capas de edificios con leve paralaje
  INTRO.layers.forEach((layer, i) => {
    const off = Math.sin(t * 0.05) * (i + 1) * 6;
    g.drawImage(layer, off, 0);
    // Rótulos de esta capa
    INTRO.signs.filter((s) => s.depth === i).forEach((s) => {
      const flick = Math.sin(t * 7 + s.phase) > -0.92 ? 1 : 0.2;
      g.save();
      g.shadowColor = `hsl(${s.hue},100%,60%)`; g.shadowBlur = 18;
      g.fillStyle = `hsla(${s.hue},100%,62%,${0.55 * flick})`;
      if (s.vertical) g.fillRect(s.x + off, s.y, s.h * 0.6, s.w * 0.6);
      else g.fillRect(s.x + off, s.y, s.w, s.h * 0.45);
      g.restore();
    });
  });

  // Balizas
  INTRO.lights.forEach((l) => {
    if (Math.sin(t * 2 + l.phase) > 0.6) {
      g.fillStyle = '#ff2a1f'; g.shadowColor = '#ff2a1f'; g.shadowBlur = 10;
      g.fillRect(l.x - 1.5, l.y - 1.5, 3, 3); g.shadowBlur = 0;
    }
  });

  // Vehículos voladores (luces de posición)
  INTRO.cars.forEach((c) => {
    c.x += c.v * c.s;
    if (c.x < -60) c.x = W + 60; if (c.x > W + 60) c.x = -60;
    g.fillStyle = 'rgba(255,240,220,.9)'; g.fillRect(c.x, c.y, 3 * c.s, 2 * c.s);
    g.fillStyle = 'rgba(255,40,30,.9)'; g.fillRect(c.x - c.v * 8, c.y + 1, 2 * c.s, 2 * c.s);
    if (Math.sin(t * 9 + c.y) > 0.7) { g.fillStyle = 'rgba(80,160,255,.9)'; g.fillRect(c.x - c.v * 4, c.y - 3, 2, 2); }
  });

  // Niebla baja
  const fog = g.createLinearGradient(0, H * 0.6, 0, H);
  fog.addColorStop(0, 'rgba(60,40,30,0)'); fog.addColorStop(1, 'rgba(70,45,30,0.55)');
  g.fillStyle = fog; g.fillRect(0, H * 0.6, W, H * 0.4);

  // Lluvia
  g.strokeStyle = 'rgba(170,210,255,0.22)'; g.lineWidth = 1;
  g.beginPath();
  INTRO.rain.forEach((d) => {
    d.y += d.v; d.x -= d.v * 0.15;
    if (d.y > H) { d.y = -d.l; d.x = Math.random() * W * 1.15; }
    g.moveTo(d.x, d.y); g.lineTo(d.x + d.l * 0.15, d.y - d.l);
  });
  g.stroke();

  // Fundido inicial desde negro
  const fade = clamp(1 - t / 2.5, 0, 1);
  if (fade > 0) { g.fillStyle = `rgba(0,0,0,${fade})`; g.fillRect(0, 0, W, H); }
}

// ─── Música: pad de sintetizador con reverberación ───
function introMusic() {
  if (!audioEnabled) return;
  const a = audio(); if (!a) return;
  const t = a.currentTime;
  const out = a.createGain();
  out.gain.setValueAtTime(0.0001, t);
  out.gain.exponentialRampToValueAtTime(0.5, t + 4);

  // Reverb con impulso de ruido generado
  const len = a.sampleRate * 4, imp = a.createBuffer(2, len, a.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = imp.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
  const verb = a.createConvolver(); verb.buffer = imp;
  const wet = a.createGain(); wet.gain.value = 0.8;
  const dry = a.createGain(); dry.gain.value = 0.35;
  out.connect(dry); out.connect(verb); verb.connect(wet);
  dry.connect(master); wet.connect(master);

  const filter = a.createBiquadFilter();
  filter.type = 'lowpass'; filter.Q.value = 3;
  filter.frequency.setValueAtTime(300, t);
  filter.frequency.linearRampToValueAtTime(1600, t + 7);
  filter.connect(out);
  const lfo = a.createOscillator(); lfo.frequency.value = 0.12;
  const lfoG = a.createGain(); lfoG.gain.value = 260;
  lfo.connect(lfoG); lfoG.connect(filter.frequency); lfo.start(t);

  const oscs = [lfo];
  // Acorde suspendido sobre Re (notas largas, ligeramente desafinadas)
  const chord = [73.42, 110.0, 146.83, 220.0, 293.66, 329.63];
  chord.forEach((f, i) => {
    [-8, 8].forEach((cents) => {
      const o = a.createOscillator(); o.type = 'sawtooth';
      o.frequency.value = f; o.detune.value = cents + (i % 2 ? 3 : -3);
      const gn = a.createGain(); gn.gain.value = i < 2 ? 0.05 : 0.03;
      o.connect(gn); gn.connect(filter); o.start(t + i * 0.25);
      oscs.push(o);
    });
  });
  // Golpe grave de metales al aparecer el logo
  const hitAt = t + 2.2;
  [36.71, 55.0, 73.42].forEach((f) => {
    const o = a.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f;
    const f2 = a.createBiquadFilter(); f2.type = 'lowpass'; f2.frequency.setValueAtTime(200, hitAt); f2.frequency.exponentialRampToValueAtTime(1800, hitAt + 0.4); f2.frequency.exponentialRampToValueAtTime(300, hitAt + 5);
    const gn = a.createGain(); gn.gain.setValueAtTime(0.0001, hitAt); gn.gain.exponentialRampToValueAtTime(0.16, hitAt + 0.25); gn.gain.exponentialRampToValueAtTime(0.0001, hitAt + 6);
    o.connect(f2); f2.connect(gn); gn.connect(out);
    o.start(hitAt); o.stop(hitAt + 6.2);
  });
  // Lluvia (ruido filtrado)
  const nb = a.createBuffer(1, a.sampleRate * 2, a.sampleRate), nd = nb.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  const ns = a.createBufferSource(); ns.buffer = nb; ns.loop = true;
  const nf = a.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = 2500; nf.Q.value = 0.4;
  const ng = a.createGain(); ng.gain.value = 0.05;
  ns.connect(nf); nf.connect(ng); ng.connect(master); ns.start(t);
  oscs.push(ns);

  INTRO.music = { out, ng, oscs };
}

function introStopMusic() {
  const m = INTRO.music; if (!m || !AC) return;
  const t = AC.currentTime;
  m.out.gain.cancelScheduledValues(t); m.out.gain.setValueAtTime(m.out.gain.value, t); m.out.gain.exponentialRampToValueAtTime(0.0001, t + 2.5);
  m.ng.gain.setValueAtTime(m.ng.gain.value, t); m.ng.gain.exponentialRampToValueAtTime(0.0001, t + 2);
  m.oscs.forEach((o) => { try { o.stop(t + 2.6); } catch (e) { /* */ } });
  INTRO.music = null;
}

// ─── Secuencia ───
function introLoop(now) {
  if (INTRO.done) return;
  introRender(now);
  const t = (now - INTRO.t0) / 1000;
  if (INTRO.phase === 0 && t > 2.2) { INTRO.phase = 1; document.getElementById('intro').classList.add('show-logo'); }
  if (INTRO.phase === 1 && t > 4.2) {
    INTRO.phase = 2;
    typeText($('intro-credit'), 'CREADO POR DAVGALLE', 70);
  }
  if (INTRO.phase === 2 && t > 6.4) {
    INTRO.phase = 3;
    document.getElementById('intro').classList.add('show-press');
    if (!SCREENSAVER) typeText($('intro-caption'), 'LOS ÁNGELES // NOVIEMBRE 2049 // SECTOR 4G', 35);
  }
  INTRO.raf = requestAnimationFrame(introLoop);
}

function introStart() {
  introBuild();
  INTRO.t0 = performance.now();
  introMusic();
  INTRO.raf = requestAnimationFrame(introLoop);
}

function introFinish(fast) {
  if (INTRO.done) return;
  if (SCREENSAVER) { if (window.br42) window.br42.quit(); else location.hash = ''; return; }
  INTRO.done = true;
  cancelAnimationFrame(INTRO.raf);
  introStopMusic();
  const intro = document.getElementById('intro');
  intro.classList.add('leaving');
  playBeep(780, 0.1);
  setTimeout(() => {
    intro.remove();
    document.body.classList.remove('intro-running');
    runBoot();
  }, fast === true ? 0 : 700);
}

// ─── Modo salvapantallas: ciudad + logo + reloj, sin música; sale con cualquier entrada ───
const SCREENSAVER = location.hash === '#screensaver';
function screensaverStart() {
  document.body.classList.add('screensaver');
  introBuild();
  INTRO.t0 = performance.now() - 2000;
  INTRO.raf = requestAnimationFrame(introLoop);
  const clock = () => {
    const d = new Date();
    $('intro-caption').textContent = `${d.toTimeString().slice(0, 8)} // ${d.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }).toUpperCase()}`;
  };
  clock(); setInterval(clock, 1000);
  // Pequeño margen para no salir por el propio arranque de la ventana
  setTimeout(() => {
    let moved = 0;
    const exit = () => introFinish();
    window.addEventListener('keydown', exit);
    window.addEventListener('mousedown', exit);
    window.addEventListener('wheel', exit);
    window.addEventListener('mousemove', (e) => { moved += Math.abs(e.movementX) + Math.abs(e.movementY); if (moved > 12) exit(); });
  }, 1500);
}

// En el navegador la música necesita un primer clic; en la app arranca sola
function introGate() {
  if (SCREENSAVER) { screensaverStart(); return; }
  if (location.hash === '#esper') { introFinish(true); return; }
  const intro = document.getElementById('intro');
  if (!intro) return;
  const a = audio();
  const needsGesture = a && a.state === 'suspended' && !Media.isApp;
  const advance = (e) => {
    if (e.type === 'keydown' && ['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) return;
    if (INTRO.phase >= 1 || INTRO.done) { introFinish(); cleanup(); }
  };
  const cleanup = () => { window.removeEventListener('keydown', advance); intro.removeEventListener('click', advance); };
  window.addEventListener('keydown', advance);
  intro.addEventListener('click', advance);

  if (needsGesture) {
    intro.classList.add('needs-gesture');
    const begin = () => { intro.classList.remove('needs-gesture'); audio(); introMusic(); };
    intro.addEventListener('click', begin, { once: true });
    window.addEventListener('keydown', begin, { once: true });
    introBuild(); INTRO.t0 = performance.now(); INTRO.raf = requestAnimationFrame(introLoop);
  } else {
    introStart();
  }
}

window.addEventListener('resize', () => { if (!INTRO.done) { INTRO.lights = []; INTRO.signs = []; introBuild(); } });
document.addEventListener('DOMContentLoaded', () => setTimeout(introGate, 50));
