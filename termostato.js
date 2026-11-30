/*
 * Dibujo del termostato digital de pared (pantalla azul con dígitos de 7 segmentos).
 * Se genera en SVG para que la pantalla del dibujo muestre la temperatura real
 * de la aplicación: la actual en grande y la elegida a la derecha.
 */
'use strict';

(function (global) {
  // Segmentos a-g de cada cifra
  const SEGMENTOS = {
    0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc',
    5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg', '-': 'g'
  };

  /** Polígonos de una cifra de 7 segmentos, ligeramente inclinada como en un LCD. */
  function cifra(x, y, an, al, g, valor, colorOn, colorOff) {
    const m = al / 2, s = g / 2, i = 0.08; // i: inclinación
    const p = (px, py) => `${(x + px + (al - py) * i).toFixed(1)},${(y + py).toFixed(1)}`;
    const hor = (py) => [p(s, py), p(s + s, py - s), p(an - g, py - s), p(an - s, py), p(an - g, py + s), p(s + s, py + s)];
    const ver = (px, y0, y1) => [p(px, y0 + s), p(px + s, y0 + g), p(px + s, y1 - g), p(px, y1 - s), p(px - s, y1 - g), p(px - s, y0 + g)];
    const forma = {
      a: hor(s), g: hor(m), d: hor(al - s),
      f: ver(s, 0, m), b: ver(an - s, 0, m),
      e: ver(s, m, al), c: ver(an - s, m, al)
    };
    const on = SEGMENTOS[valor] || '';
    return Object.keys(forma).map((k) =>
      `<polygon points="${forma[k].join(' ')}" fill="${on.includes(k) ? colorOn : colorOff}"/>`).join('');
  }

  function numero(texto, x, y, an, al, g, sep, colorOn, colorOff) {
    return String(texto).split('').map((c, k) => cifra(x + k * (an + sep), y, an, al, g, c, colorOn, colorOff)).join('');
  }

  const DIAS = ['DOM', 'LUN', 'MAR', 'MIÉ', 'JUE', 'VIE', 'SÁB'];

  /**
   * @param {number} actual   temperatura de la sala (p. ej. 25)
   * @param {number|null} objetivo temperatura elegida, o null
   * @param {Date} [fecha]    para el día y la hora de la pantalla
   */
  function dibujarTermostato(actual, objetivo, fecha) {
    const on = '#0a1d5c', off = 'rgba(10,29,92,.07)';
    const t = Math.max(0, Math.min(99.9, Number(actual) || 0));
    const ent = String(Math.floor(t)).padStart(2, '0');
    const dec = String(Math.round((t - Math.floor(t)) * 10) % 10);
    const obj = objetivo == null ? '--' : String(Math.round(objetivo)).padStart(2, '0');
    const calentando = objetivo != null && objetivo > t + 0.05;
    const hh = fecha ? String(fecha.getHours()).padStart(2, '0') : '12';
    const mm = fecha ? String(fecha.getMinutes()).padStart(2, '0') : '01';
    const dia = fecha ? DIAS[fecha.getDay()] : 'LUN';
    const tecla = (x, icono) => `
      <g transform="translate(${x} 0)">
        <g stroke="#6b7180" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round">${icono}</g>
        <rect x="-21" y="238" width="42" height="17" rx="3" fill="url(#tecla)" stroke="#c3c8d1"/>
        <rect x="-21" y="252" width="42" height="4" rx="2" fill="#b8bec8" opacity=".6"/>
      </g>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300" role="img" aria-label="Termostato digital">
  <defs>
    <linearGradient id="caja" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".78" stop-color="#f1f2f5"/><stop offset="1" stop-color="#dfe2e8"/></linearGradient>
    <linearGradient id="marco" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d9dde4"/><stop offset="1" stop-color="#f7f8fa"/></linearGradient>
    <radialGradient id="lcd" cx=".42" cy=".38" r=".85"><stop offset="0" stop-color="#5aa0ff"/><stop offset=".55" stop-color="#2f78f5"/><stop offset="1" stop-color="#1b56d6"/></radialGradient>
    <linearGradient id="brillo" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".28"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/></linearGradient>
    <linearGradient id="tecla" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#e6e9ee"/></linearGradient>
    <filter id="sombra" x="-10%" y="-10%" width="120%" height="125%"><feDropShadow dx="0" dy="5" stdDeviation="6" flood-color="#1c2740" flood-opacity=".25"/></filter>
  </defs>
  <rect x="8" y="6" width="284" height="286" rx="10" fill="url(#caja)" stroke="#cfd4dc" filter="url(#sombra)"/>
  <rect x="8" y="262" width="284" height="30" rx="8" fill="#e9ebef"/>
  <path d="M8 262h284" stroke="#cfd4dc"/>
  <rect x="24" y="20" width="252" height="192" rx="4" fill="url(#marco)"/>
  <rect x="32" y="28" width="236" height="176" rx="2" fill="url(#lcd)"/>
  <g font-family="Arial, Helvetica, sans-serif" font-weight="700" fill="${on}">
    <text x="42" y="56" font-size="13">${dia}</text>
    ${numero(hh, 176, 40, 15, 26, 3.6, 4, on, off)}
    <circle cx="214" cy="48" r="1.8"/><circle cx="214" cy="59" r="1.8"/>
    ${numero(mm, 220, 40, 15, 26, 3.6, 4, on, off)}
    <g fill="none" stroke="${on}" stroke-width="2.2" stroke-linejoin="round"><path d="M41 104l12-10 12 10M44 102v12h18v-12"/><path d="M53 104v6"/></g>
    <text x="40" y="150" font-size="11">TEMP.</text><text x="40" y="163" font-size="11">SALA</text>
    ${numero(ent, 74, 80, 37, 88, 9, 7, on, off)}
    <rect x="159" y="161" width="7" height="7"/>
    ${numero(dec, 168, 116, 23, 52, 6, 0, on, off)}
    <text x="166" y="100" font-size="19" font-weight="400">°C</text>
    <text x="207" y="134" font-size="11">AJUSTE</text>
    ${numero(obj, 208, 80, 16, 34, 4.2, 4, on, off)}
    <text x="248" y="92" font-size="12" font-weight="400">°C</text>
    ${calentando ? `<path d="M226 152c6 7 10 11 10 18a10 10 0 0 1-20 0c0-4 2-7 4-9 0 3 2 5 3 6-1-5 0-10 3-15z" fill="${on}"/>` : `<path d="M226 152c6 7 10 11 10 18a10 10 0 0 1-20 0c0-4 2-7 4-9 0 3 2 5 3 6-1-5 0-10 3-15z" fill="${off}"/>`}
  </g>
  <rect x="32" y="28" width="236" height="176" rx="2" fill="url(#brillo)"/>
  ${tecla(62, '<path d="M-5 222a7 7 0 1 0 10 0M0 216v8"/>')}
  ${tecla(106, '<path d="M-6 230v-13l6 8 6-8v13"/>')}
  ${tecla(150, '<circle cx="0" cy="223" r="7"/><path d="M0 219v4h3"/>')}
  ${tecla(194, '<path d="M-7 229l7-12 7 12z"/>')}
  ${tecla(238, '<path d="M-7 217l7 12 7-12z"/>')}
</svg>`;
  }

  global.dibujarTermostato = dibujarTermostato;
  if (typeof module !== 'undefined') module.exports = { dibujarTermostato };
})(typeof window !== 'undefined' ? window : globalThis);
