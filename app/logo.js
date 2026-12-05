'use strict';
// ═══════════════════════════════════════════════════════════════
// LOGO BLADERUNNER 42 — diseño propio (Orbitron, cortes tipo stencil,
// aberración cromática y placa "42"). Se inserta en cada [data-logo].
// ═══════════════════════════════════════════════════════════════
function buildLogoSVG(variant) {
  const id = 'lg' + Math.random().toString(36).slice(2, 7);
  const big = variant === 'big';
  return `
<svg class="br42-logo ${big ? 'is-big' : ''}" viewBox="0 0 1400 330" role="img" aria-label="BladeRunner 42, creado por davgalle">
  <defs>
    <linearGradient id="${id}-chrome" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#ffffff"/>
      <stop offset="0.45" stop-color="var(--ph-hi)"/>
      <stop offset="0.52" stop-color="var(--ph)"/>
      <stop offset="1" stop-color="var(--ph-dim)"/>
    </linearGradient>
    <linearGradient id="${id}-badge" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#ffcf5a"/>
      <stop offset="1" stop-color="#ff4a1c"/>
    </linearGradient>
    <mask id="${id}-cut" maskUnits="userSpaceOnUse">
      <rect x="0" y="0" width="1400" height="330" fill="#fff"/>
      <rect x="0" y="118" width="1400" height="7" fill="#000"/>
      <rect x="0" y="151" width="1400" height="3" fill="#000"/>
      <rect class="logo-glitch-bar" x="0" y="90" width="1400" height="2" fill="#000"/>
    </mask>
    <filter id="${id}-glow" x="-10%" y="-40%" width="120%" height="180%">
      <feGaussianBlur stdDeviation="9" result="b"/>
      <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
  </defs>

  <g mask="url(#${id}-cut)" font-family="Orbitron, 'Share Tech Mono', sans-serif" font-weight="900" font-size="150" text-anchor="middle">
    <text class="logo-ghost logo-ghost-r" x="700" y="185" textLength="1320" lengthAdjust="spacingAndGlyphs">BLADERUNNER</text>
    <text class="logo-ghost logo-ghost-c" x="700" y="185" textLength="1320" lengthAdjust="spacingAndGlyphs">BLADERUNNER</text>
    <text x="700" y="185" textLength="1320" lengthAdjust="spacingAndGlyphs" fill="url(#${id}-chrome)" filter="url(#${id}-glow)">BLADERUNNER</text>
  </g>

  <g class="logo-sub">
    <line x1="40" y1="250" x2="560" y2="250" stroke="var(--ph)" stroke-width="2"/>
    <line x1="840" y1="250" x2="1360" y2="250" stroke="var(--ph)" stroke-width="2"/>
    <line x1="40" y1="258" x2="420" y2="258" stroke="var(--ph)" stroke-width="1" opacity=".5"/>
    <line x1="980" y1="258" x2="1360" y2="258" stroke="var(--ph)" stroke-width="1" opacity=".5"/>
    <g transform="translate(700 252)">
      <polygon points="-130,-46 116,-46 130,-32 130,46 -116,46 -130,32" fill="url(#${id}-badge)"/>
      <polygon points="-122,-38 112,-38 122,-28 122,38 -112,38 -122,28" fill="none" stroke="#2a0a00" stroke-width="3" opacity=".55"/>
      <text x="0" y="34" text-anchor="middle" font-family="Orbitron, sans-serif" font-weight="900" font-size="92" fill="#1a0600" letter-spacing="12">42</text>
    </g>
  </g>
  ${big ? '' : `<text x="700" y="324" text-anchor="middle" font-family="'Share Tech Mono', monospace" font-size="26" letter-spacing="14" fill="var(--text-dim)">CREADO POR DAVGALLE</text>`}
</svg>`;
}

function mountLogos() {
  document.querySelectorAll('[data-logo]').forEach((el) => { el.innerHTML = buildLogoSVG(el.dataset.logo); });
}
document.addEventListener('DOMContentLoaded', mountLogos);
