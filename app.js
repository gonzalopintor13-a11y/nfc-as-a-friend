/*
 * NFC as a friend · prototipo funcional
 * Pantallas de Carmen (microondas, lavadora, calefacción) y ajustes del facilitador,
 * con formularios validados. Sigue los mockups y el prototipo navegable de Figma.
 */
'use strict';

/* =====================================================================
 * 1. Datos
 * ===================================================================== */

const POTENCIAS = [
  { id: 'A-1', nombre: 'baja', vatios: 300 },
  { id: 'A-2', nombre: 'media', vatios: 600 },
  { id: 'A-3', nombre: 'alta', vatios: 800 }
];
const TIEMPOS_MANUALES = [30, 60, 90, 120, 180, 300, 420, 600, 900, 1200, 1800]; // segundos
const PROGRAMAS = [
  { id: 'frio40', nombre: 'Frío 40 °C', minutos: 46, descripcion: 'Ropa de color y sábanas' },
  { id: 'algodon', nombre: 'Algodón 60 °C', minutos: 95, descripcion: 'Ropa muy sucia y toallas' },
  { id: 'rapido', nombre: 'Rápido 30 min', minutos: 30, descripcion: 'Poca ropa y poco sucia' },
  { id: 'delicado', nombre: 'Delicado 30 °C', minutos: 40, descripcion: 'Lana y prendas delicadas' },
  { id: 'intenso', nombre: 'Intenso 90 °C', minutos: 130, descripcion: 'Manchas muy difíciles' }
];
const TEMP_MIN = 16;
const TEMP_MAX = 28;
const MAX_ACCIONES = 3;
const FOTOS = {
  microondas: 'img/microondas.png',
  microondasCalentando: 'img/microondas-calentando.png',
  microondasAbierto: 'img/microondas-abierto.png',
  lavadora: 'img/lavadora.png',
  lavadoraAbierta: 'img/lavadora-abierta.png'
};

/* Fotos que el facilitador puede elegir para cada aparato (o subir una propia).
 * La primera de cada lista es la de por defecto. "variantes" son las fotos de otros estados
 * (calentando, puerta abierta); una foto propia se usa en todos los estados. */
const GALERIA = {
  microondas: [
    { id: 'acero', nombre: 'Microondas de acero', src: FOTOS.microondas, variantes: { calentando: FOTOS.microondasCalentando, abierto: FOTOS.microondasAbierto } }
  ],
  lavadora: [
    { id: 'blanca', nombre: 'Lavadora blanca', src: FOTOS.lavadora, variantes: { abierta: FOTOS.lavadoraAbierta } }
  ],
  calefaccion: [
    { id: 'digital', nombre: 'Termostato digital', src: 'img/termostato-digital.svg', vivo: true },
    { id: 'redondo', nombre: 'Termostato redondo', src: 'img/termostato.svg' },
    { id: 'pared', nombre: 'Termostato digital de pared', src: 'img/termostato-pared.svg' },
    { id: 'caldera', nombre: 'Caldera', src: 'img/caldera.png' }
  ]
};

/** Foto que se muestra del aparato, según lo que haya configurado el facilitador. */
function fotoDe(id, variante) {
  const f = datos.aparatos[id].foto;
  if (f && f.tipo === 'propia' && f.src) return f.src;
  const g = GALERIA[id].find((x) => f && x.id === f.id) || GALERIA[id][0];
  if (g.vivo && variante !== 'miniatura') return termostatoVivo();
  return (variante && g.variantes && g.variantes[variante]) || g.src;
}

/** El termostato digital enseña en su pantalla la temperatura real y la elegida. */
function termostatoVivo() {
  const c = motor.calefaccion;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(dibujarTermostato(Math.round(c.actual * 10) / 10, c.objetivo, new Date()));
}

function datosDeEjemplo() {
  return {
    version: 2,
    usuario: { nombre: 'Carmen' },
    tamanoTexto: 'maximo',
    aparatos: {
      microondas: {
        nombre: 'Microondas Bosch', registrado: true, soloAcciones: false,
        limites: { tiempoMax: 15, potenciaMax: 'A-2' },
        acciones: [
          { nombre: 'Descongelar', segundos: 420, potencia: 'A-1' },
          { nombre: 'Calentar sopa', segundos: 120, potencia: 'A-2' }
        ]
      },
      lavadora: {
        nombre: 'Lavadora Balay', registrado: true, soloAcciones: false,
        limites: { programaDeshabilitado: 'intenso' },
        acciones: [
          { nombre: 'Sábanas', programa: 'frio40' },
          { nombre: 'Ropa muy sucia', programa: 'algodon' }
        ]
      },
      calefaccion: { nombre: 'Calefacción', registrado: true }
    }
  };
}

const CLAVE = 'nfc-friend-es-v2';
let datos;

function cargar() {
  try { datos = JSON.parse(localStorage.getItem(CLAVE)); } catch (e) { datos = null; }
  if (!datos || datos.version !== 2) datos = datosDeEjemplo();
}
function guardar() {
  try { localStorage.setItem(CLAVE, JSON.stringify(datos)); return true; } catch (e) { return false; /* sigue funcionando en memoria */ }
}

/* =====================================================================
 * 2. Validaciones (funciones puras: reciben valores y devuelven errores)
 * ===================================================================== */

const Validar = {
  limpiar: (v) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim(),
  entero(v) { const t = String(v == null ? '' : v).trim(); return /^\d+$/.test(t) ? Number(t) : NaN; },
  indicePotencia: (id) => POTENCIAS.findIndex((p) => p.id === id),

  nombre(valor, { min = 2, max = 20, que = 'el nombre' } = {}) {
    const v = Validar.limpiar(valor);
    if (!v) return `Escriba ${que}.`;
    if (v.length < min || v.length > max) return `Use entre ${min} y ${max} caracteres.`;
    if (!/^[\p{L}\p{N} ]+$/u.test(v)) return 'Use solo letras, números y espacios.';
    return null;
  },

  persona(valores) {
    const errores = {};
    const e = Validar.nombre(valores.nombre, { que: 'el nombre de la persona' });
    if (e) errores.nombre = e;
    else if (/\d/.test(valores.nombre)) errores.nombre = 'El nombre no puede llevar números.';
    return errores;
  },

  /** Acción guardada del microondas: nombre, tiempo y potencia dentro de los límites. */
  accionMicroondas(valores, aparato, indice) {
    const errores = {};
    const e = Validar.nombre(valores.nombre, { max: 24, que: 'un nombre para la acción' });
    if (e) errores.nombre = e;
    else if (aparato.acciones.some((a, i) => i !== indice && a.nombre.toLowerCase() === Validar.limpiar(valores.nombre).toLowerCase())) {
      errores.nombre = 'Ya hay una acción con ese nombre.';
    }
    const m = valores.minutos === '' ? 0 : Validar.entero(valores.minutos);
    const s = valores.segundos === '' ? 0 : Validar.entero(valores.segundos);
    const maxMin = aparato.limites.tiempoMax || 30;
    if (valores.minutos === '' && valores.segundos === '') errores.tiempo = 'Escriba el tiempo.';
    else if (Number.isNaN(m) || Number.isNaN(s)) errores.tiempo = 'Escriba el tiempo con números enteros.';
    else if (s > 59) errores.tiempo = 'Los segundos van de 0 a 59.';
    else if (m * 60 + s < 15 || m * 60 + s > maxMin * 60) {
      errores.tiempo = `El tiempo debe estar entre 15 segundos y ${maxMin} minutos${aparato.limites.tiempoMax ? ' (máximo configurado)' : ''}.`;
    }
    const ip = Validar.indicePotencia(valores.potencia);
    if (ip < 0) errores.potencia = 'Elija la potencia.';
    else if (aparato.limites.potenciaMax && ip > Validar.indicePotencia(aparato.limites.potenciaMax)) {
      errores.potencia = `La potencia máxima configurada es ${aparato.limites.potenciaMax}.`;
    }
    return errores;
  },

  /** Acción guardada de la lavadora: nombre y un programa permitido. */
  accionLavadora(valores, aparato, indice) {
    const errores = {};
    const e = Validar.nombre(valores.nombre, { max: 24, que: 'un nombre para la acción' });
    if (e) errores.nombre = e;
    else if (aparato.acciones.some((a, i) => i !== indice && a.nombre.toLowerCase() === Validar.limpiar(valores.nombre).toLowerCase())) {
      errores.nombre = 'Ya hay una acción con ese nombre.';
    }
    if (!PROGRAMAS.some((p) => p.id === valores.programa)) errores.programa = 'Elija un programa.';
    else if (valores.programa === aparato.limites.programaDeshabilitado) errores.programa = 'Ese programa está deshabilitado en las limitaciones de uso.';
    return errores;
  },

  /** Archivo de foto subido por el facilitador. */
  archivoFoto(archivo) {
    if (!archivo) return 'Elija una foto.';
    if (!/^image\/(jpeg|png|webp)$/.test(archivo.type)) return 'La foto debe ser JPG, PNG o WEBP.';
    if (archivo.size > 10 * 1024 * 1024) return 'La foto pesa más de 10 MB. Elija otra más pequeña.';
    return null;
  },

  /** Foto elegida: una de la galería o una propia ya cargada. */
  foto(valores, galeria) {
    const errores = {};
    if (!valores.opcion) errores.foto = 'Elija una foto.';
    else if (valores.opcion === 'propia' && !valores.propia) errores.foto = 'Pulse «Hacer o elegir una foto» para subir la foto propia, o elija una de las de arriba.';
    else if (valores.opcion !== 'propia' && !galeria.some((g) => 'g:' + g.id === valores.opcion)) errores.foto = 'Elija una foto de la lista.';
    return errores;
  },

  /** Limitaciones de uso. Un límite no puede dejar fuera una acción guardada. */
  limite(tipo, valores, aparato) {
    const errores = {};
    if (tipo === 'tiempoMax') {
      const n = Validar.entero(valores.valor);
      if (Number.isNaN(n)) errores.valor = 'Escriba un número entero de minutos.';
      else if (n < 1 || n > 30) errores.valor = 'Elija entre 1 y 30 minutos.';
      else {
        const larga = aparato.acciones.find((a) => a.segundos > n * 60);
        if (larga) errores.valor = `La acción «${larga.nombre}» dura ${Math.ceil(larga.segundos / 60)} min. Elija al menos ${Math.ceil(larga.segundos / 60)} min o cambie la acción.`;
      }
    } else if (tipo === 'potenciaMax') {
      const i = Validar.indicePotencia(valores.valor);
      if (i < 0) errores.valor = 'Elija la potencia máxima.';
      else {
        const fuerte = aparato.acciones.find((a) => Validar.indicePotencia(a.potencia) > i);
        if (fuerte) errores.valor = `La acción «${fuerte.nombre}» usa ${fuerte.potencia}. Elija una potencia mayor o cambie la acción.`;
      }
    } else if (tipo === 'programaDeshabilitado') {
      if (!PROGRAMAS.some((p) => p.id === valores.valor)) errores.valor = 'Elija el programa que quiere deshabilitar.';
      else {
        const usa = aparato.acciones.find((a) => a.programa === valores.valor);
        if (usa) errores.valor = `La acción «${usa.nombre}» usa ese programa. Cámbiela antes.`;
      }
    } else {
      errores.valor = 'Elija el tipo de limitación.';
    }
    return errores;
  }
};

/* =====================================================================
 * 3. Aparatos simulados
 *    Cada orden tarda un poco en responder. Si el aparato no contesta en
 *    6 segundos, la orden falla y la app lo dice (no da nada por hecho).
 * ===================================================================== */

const Simulacion = { sinRespuesta: false, puertaAbierta: false, rapido: false, voz: true };
const ESPERA_MAXIMA = 6000;

function enviarOrden(aplicar) {
  return new Promise((resolver, rechazar) => {
    if (Simulacion.sinRespuesta) { setTimeout(() => rechazar(new Error('sin-respuesta')), ESPERA_MAXIMA); return; }
    setTimeout(() => resolver(aplicar()), 500 + Math.random() * 500);
  });
}

const motor = {
  microondas: { estado: 'parado', restante: 0, total: 0 },
  lavadora: { estado: 'parado', restante: 0, total: 0, programa: null },
  calefaccion: { actual: 25, objetivo: null }
};

/* El reloj avanza cada 250 ms. En tiempo real, el microondas baja 1 segundo cada 4 pasos;
 * con "Acelerar el tiempo" (desactivado por defecto) baja 1 segundo en cada paso. Así siempre cuenta de 1 en 1
 * (5:00, 4:59, 4:58...) y nunca da saltos raros en pantalla. */
let pasoReloj = 0;
setInterval(() => {
  pasoReloj++;
  const avanza = Simulacion.rapido || pasoReloj % 4 === 0;
  if (!avanza) return;
  const mw = motor.microondas;
  if (mw.estado === 'calentando') {
    mw.restante -= 1;
    if (mw.restante <= 0) { mw.restante = 0; mw.estado = 'parado'; terminado('microondas'); }
  }
  const lv = motor.lavadora;
  if (lv.estado === 'lavando') {
    lv.restante -= Simulacion.rapido ? 20 : 1; // acelerado: un lavado de 46 min dura ~35 s
    if (lv.restante <= 0) { lv.restante = 0; lv.estado = 'parado'; terminado('lavadora'); }
  }
  const cf = motor.calefaccion;
  if (cf.objetivo != null && cf.actual !== cf.objetivo) {
    const paso = Simulacion.rapido ? 0.05 : 0.02;
    cf.actual = Math.abs(cf.objetivo - cf.actual) <= paso ? cf.objetivo : Math.round((cf.actual + Math.sign(cf.objetivo - cf.actual) * paso) * 100) / 100;
    if (cf.actual === cf.objetivo) decir(`La temperatura ha llegado a ${cf.objetivo} grados.`, true);
  }
  refrescarReloj();
}, 250);

/* =====================================================================
 * 4. Utilidades de interfaz
 * ===================================================================== */

const $ = (sel) => document.querySelector(sel);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const mmss = (seg) => {
  const s = Math.max(0, Math.ceil(seg));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${r}` : `${m}:${r}`;
};
const minutosTexto = (seg) => (seg % 60 === 0 ? `${seg / 60} min` : `${Math.floor(seg / 60)}:${String(seg % 60).padStart(2, '0')} min`);
const programa = (id) => PROGRAMAS.find((p) => p.id === id);

let manejadores = {};
let pantallaActual = null; // { nombre, aparato }

/** Dibuja una pantalla. Los botones llevan data-accion y se resuelven con "manejadores". */
function pintar(nombre, html, h, clase) {
  pantallaActual = nombre;
  manejadores = h || {};
  const p = $('#pantalla');
  p.className = 'pantalla entrando ' + (clase || '');
  $('#dialogo').innerHTML = '';
  p.innerHTML = html;
  p.scrollTop = 0;
  $('#aviso').hidden = true; // un aviso pertenece a la pantalla en la que apareció
  const titulo = p.querySelector('h1');
  if (titulo) { titulo.tabIndex = -1; titulo.focus({ preventScroll: true }); }
}

$('#pantalla').addEventListener('click', (e) => {
  const el = e.target.closest('[data-accion]');
  if (!el) return;
  e.preventDefault();
  if (el.getAttribute('aria-disabled') === 'true') { aviso(el.dataset.motivo || 'Ahora no está disponible.'); return; }
  const fn = manejadores[el.dataset.accion];
  if (fn) fn(el.dataset.valor, el);
});
// Una pulsación larga también cuenta como pulsación (requisito 3): no se abre el menú contextual.
$('#pantalla').addEventListener('contextmenu', (e) => { if (e.target.closest('button')) e.preventDefault(); });

function boton(texto, accion, { clase = '', valor = null, pulsado = null, desactivado = false, motivo = '', extra = '' } = {}) {
  return `<button type="button" class="boton ${clase}" data-accion="${accion}"${valor != null ? ` data-valor="${esc(valor)}"` : ''}${pulsado != null ? ` aria-pressed="${pulsado}"` : ''}${desactivado ? ` aria-disabled="true" data-motivo="${esc(motivo)}"` : ''}><span>${esc(texto)}${extra ? ` <span class="min">${esc(extra)}</span>` : ''}</span></button>`;
}
const salir = (accion = 'salir') => boton('Salir', accion, { clase: 'boton-rojo boton-salir' });
const foto = (src, clase, alt) => `<img class="foto ${clase}" src="${src}" alt="${esc(alt)}">`;

/** Confirmación en pantalla, por voz y con vibración (requisito 4). */
function decir(texto, mostrar) {
  if (mostrar) aviso(texto, true);
  $('#lector').textContent = texto;
  try {
    if (Simulacion.voz && 'speechSynthesis' in window) {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(texto);
      u.lang = 'es-ES'; u.rate = 0.9;
      speechSynthesis.speak(u);
    }
    if (navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) navigator.vibrate(60);
  } catch (e) { /* sin voz o sin vibración: la pantalla sigue confirmando */ }
}

let temporizadorAviso = null;
function aviso(texto, ok) {
  const a = $('#aviso');
  a.textContent = texto;
  a.className = 'aviso' + (ok ? ' ok' : '');
  a.hidden = false;
  clearTimeout(temporizadorAviso);
  temporizadorAviso = setTimeout(() => { a.hidden = true; }, 3500);
}

function dialogo({ titulo, texto, si, no }, alAceptar) {
  const d = $('#dialogo');
  d.innerHTML = `<div class="fondo-dialogo"><div class="caja-dialogo" role="alertdialog" aria-modal="true" aria-labelledby="dlg-t">
      <h2 id="dlg-t">${esc(titulo)}</h2><p>${esc(texto)}</p>
      <button type="button" class="boton" data-d="no">${esc(no)}</button>
      <button type="button" class="boton boton-rojo" data-d="si">${esc(si)}</button></div></div>`;
  d.querySelector('[data-d="no"]').focus();
  d.querySelectorAll('[data-d]').forEach((b) => b.addEventListener('click', () => {
    d.innerHTML = '';
    if (b.dataset.d === 'si') alAceptar();
  }));
}

function aplicarTamanoTexto() {
  const escala = { normal: 1, grande: 1.08, maximo: 1.15 }[datos.tamanoTexto] || 1.15;
  document.documentElement.style.setProperty('--escala', escala);
}


/* ---------- Desplegable propio (como en los mockups) ----------
 * Botón en forma de píldora que abre una lista grande desde abajo.
 * La opción actual lleva ✓. Las no permitidas se ven, pero bloqueadas y con el motivo.
 */
const listas = {};
function duracionTexto(seg) {
  const m = Math.floor(seg / 60), r = seg % 60;
  const min = m ? `${m} ${m === 1 ? 'minuto' : 'minutos'}` : '';
  const sg = r ? `${r} segundos` : '';
  return [min, sg].filter(Boolean).join(' y ');
}
const UIminutos = (min) => (min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')}`);

function desplegable(id, etiqueta, opciones, valor, alElegir) {
  listas[id] = { etiqueta, opciones, valor, alElegir };
  const actual = opciones.find((o) => o.valor === valor) || opciones[0];
  return `<button type="button" class="desplegable" id="lista-${id}" data-lista="${id}" aria-haspopup="listbox" aria-label="Elegir ${esc(etiqueta)}. Ahora: ${esc(actual.texto)}">
      <span class="desplegable-valor">${esc(actual.texto)}</span><span class="desplegable-flecha" aria-hidden="true"></span></button>`;
}

function abrirLista(id) {
  const l = listas[id];
  const d = $('#dialogo');
  d.innerHTML = `<div class="fondo-dialogo" data-cerrar="1"><div class="caja-dialogo hoja" role="dialog" aria-modal="true" aria-labelledby="hoja-t">
      <div class="asa" aria-hidden="true"></div>
      <h2 id="hoja-t">Elija ${esc(l.etiqueta)}</h2>
      <div class="opciones" role="listbox" aria-labelledby="hoja-t">
        ${l.opciones.map((o) => `<button type="button" class="opcion" role="option" data-v="${esc(o.valor)}" aria-selected="${o.valor === l.valor}"${o.desactivado ? ` aria-disabled="true"` : ''}>
          <span class="opcion-texto">${esc(o.texto)}</span>
          <span class="opcion-detalle">${esc(o.desactivado ? o.motivo : (o.detalle || ''))}</span></button>`).join('')}
      </div>
      <button type="button" class="boton" data-cerrar="1" style="width:100%;margin-top:12px">Cancelar</button></div></div>`;
  const botones = Array.from(d.querySelectorAll('.opcion'));
  const marcado = botones.find((b) => b.getAttribute('aria-selected') === 'true') || botones[0];
  marcado.scrollIntoView({ block: 'nearest' });
  marcado.focus();
  const cerrar = () => { d.innerHTML = ''; const b = document.getElementById('lista-' + id); if (b) b.focus(); };
  d.querySelector('.fondo-dialogo').addEventListener('click', (e) => {
    if (e.target.dataset.cerrar) return cerrar();
    const b = e.target.closest('.opcion');
    if (!b) return;
    const o = l.opciones.find((x) => String(x.valor) === b.dataset.v);
    if (o.desactivado) { aviso(o.explicacion || o.motivo); decir(o.explicacion || o.motivo); return; }
    l.valor = o.valor;
    l.alElegir(o.valor);
    const boton = document.getElementById('lista-' + id);
    if (boton) {
      boton.querySelector('.desplegable-valor').textContent = o.texto;
      boton.setAttribute('aria-label', `Elegir ${l.etiqueta}. Ahora: ${o.texto}`);
    }
    cerrar();
    decir(`${o.texto}${o.detalle ? ', ' + o.detalle : ''}.`);
  });
  d.querySelector('.fondo-dialogo').addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); cerrar(); }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const i = botones.indexOf(document.activeElement);
      const sig = botones[Math.max(0, Math.min(botones.length - 1, (i < 0 ? 0 : i) + (e.key === 'ArrowDown' ? 1 : -1)))];
      sig.focus();
    }
  });
}

$('#pantalla').addEventListener('click', (e) => {
  const b = e.target.closest('[data-lista]');
  if (b) abrirLista(b.dataset.lista);
});

/* =====================================================================
 * 5. Pantallas de Carmen
 * ===================================================================== */

const INFINITO = '<svg class="infinito" viewBox="0 0 74 40" aria-hidden="true"><path d="M37 20c-6-8-12-14-20-14a14 14 0 0 0 0 28c8 0 14-6 20-14s12-14 20-14a14 14 0 0 1 0 28c-8 0-14-6-20-14z" fill="none" stroke="#2f6ad8" stroke-width="6"/></svg>';

function inicio() {
  pintar('inicio', `
    <button type="button" class="enlace" data-accion="ajustes">‹ Ajustes</button>
    <h1 style="text-align:left;align-self:flex-start;margin-top:40px;font-size:calc(38px * var(--escala))">Acerque el móvil a una pegatina</h1>
    <div class="hueco"></div>
    ${foto('img/movil.png', 'foto-movil', 'Mano acercando un móvil a una pegatina NFC')}`,
  { ajustes: ajustesGenerales });
}

const NOMBRES_CONEXION = { microondas: 'al microondas', lavadora: 'a la lavadora', calefaccion: 'a la calefacción' };

/** Tarea 1: se lee la pegatina y la app se conecta al aparato. */
function leerPegatina(id) {
  $('#dialogo').innerHTML = '';
  pintar('conectando', `
    <div class="hueco"></div>
    <h1>Conectando ${NOMBRES_CONEXION[id]}</h1>
    ${INFINITO}
    <p class="espere">Por favor, espere</p>
    <div class="hueco"></div>`, {});
  decir('Conectando. Por favor, espere.');
  const espera = Simulacion.sinRespuesta ? 3000 : 1500;
  setTimeout(() => {
    if (pantallaActual !== 'conectando') return;
    if (Simulacion.sinRespuesta || !datos.aparatos[id].registrado) return errorConexion();
    decir(`${datos.aparatos[id].nombre} conectado.`);
    if (id === 'microondas') return motor.microondas.estado !== 'parado' ? microondasEnMarcha() : microondasModalidad();
    if (id === 'lavadora') return motor.lavadora.estado !== 'parado' ? lavadoraEnMarcha() : lavadoraModalidad();
    return calefaccionEstado();
  }, espera);
}

/** Tarea 8: mensaje de error de conexión. */
function errorConexion() {
  pintar('error', `
    <h1>Error de conexión</h1>
    <div class="exclamacion" aria-hidden="true">!</div>
    <p class="etiqueta">Asegúrese de que el dispositivo está encendido y pruebe otra vez</p>
    <div class="hueco"></div>
    ${boton('Volver', 'volver')}
    <div class="hueco"></div>`, { volver: inicio }, 'error');
  decir('Error de conexión. Asegúrese de que el dispositivo está encendido y pruebe otra vez.');
}

/* ------------------------- Microondas (Tareas 2, 6 y 7) ------------------------- */

const seleccion = { microondas: { tiempo: 60, potencia: 'A-1', accion: null }, lavadora: { programa: null, accion: null }, calefaccion: null };

function cabeceraMicroondas(img = fotoDe('microondas'), extra = '') {
  const a = datos.aparatos.microondas;
  return `${salir()}<h1>${esc(a.nombre)}</h1>${foto(img, 'foto-microondas ' + extra, a.nombre)}`;
}

function microondasRecuerde(segundos) {
  listaDePasos('mw-recuerde', cabeceraMicroondas(fotoDe('microondas'), 'compacta'), PASOS.microondas, 'Iniciar', () => arrancarMicroondas(segundos));
}
const alSalir = { salir: inicio };

function microondasModalidad() {
  const a = datos.aparatos.microondas;
  pintar('mw-modalidad', `
    ${cabeceraMicroondas()}
    <p class="etiqueta">Elija modalidad</p>
    ${a.soloAcciones ? '' : boton('Manual', 'manual')}
    ${boton('Automática', 'auto')}
    <div class="hueco"></div>`,
  { ...alSalir, manual: microondasTiempo, auto: microondasAcciones });
}

function microondasTiempo() {
  const a = datos.aparatos.microondas;
  const max = (a.limites.tiempoMax || 30) * 60;
  const explicacion = `Máximo ${a.limites.tiempoMax} minutos, configurado por el facilitador.`;
  const opciones = TIEMPOS_MANUALES.map((t) => ({ valor: t, texto: mmss(t), detalle: duracionTexto(t), desactivado: t > max, motivo: 'Bloqueado por el facilitador', explicacion }));
  if (!opciones.some((o) => o.valor === seleccion.microondas.tiempo && !o.desactivado)) seleccion.microondas.tiempo = 60;
  pintar('mw-tiempo', `
    ${cabeceraMicroondas()}
    <p class="etiqueta">Presione este botón para seleccionar el tiempo</p>
    <div class="flecha" aria-hidden="true">↓</div>
    ${desplegable('tiempo', 'el tiempo', opciones, seleccion.microondas.tiempo, (v) => { seleccion.microondas.tiempo = v; })}
    ${a.limites.tiempoMax ? `<p class="nota-limite">Máximo ${a.limites.tiempoMax} min, configurado por el facilitador</p>` : ''}
    <div class="hueco"></div>
    ${boton('Seguir', 'seguir', { clase: 'boton-verde' })}`,
  { ...alSalir, seguir: microondasPotencia });
}

function microondasPotencia() {
  const a = datos.aparatos.microondas;
  const maxI = a.limites.potenciaMax ? Validar.indicePotencia(a.limites.potenciaMax) : POTENCIAS.length - 1;
  const explicacion = `Potencia máxima ${a.limites.potenciaMax}, configurada por el facilitador.`;
  const opciones = POTENCIAS.map((p, i) => ({ valor: p.id, texto: p.id, detalle: `${p.nombre[0].toUpperCase() + p.nombre.slice(1)} · ${p.vatios} W`, desactivado: i > maxI, motivo: 'Bloqueado por el facilitador', explicacion }));
  if (Validar.indicePotencia(seleccion.microondas.potencia) > maxI) seleccion.microondas.potencia = 'A-1';
  pintar('mw-potencia', `
    ${cabeceraMicroondas()}
    <p class="etiqueta">Presione este botón para seleccionar la potencia</p>
    <div class="flecha" aria-hidden="true">↓</div>
    ${desplegable('potencia', 'la potencia', opciones, seleccion.microondas.potencia, (v) => { seleccion.microondas.potencia = v; })}
    ${a.limites.potenciaMax ? `<p class="nota-limite">Potencia máxima ${a.limites.potenciaMax}, configurada por el facilitador</p>` : ''}
    <div class="hueco"></div>
    ${boton('Iniciar', 'iniciar', { clase: 'boton-verde' })}`,
  { ...alSalir, iniciar: () => microondasRecuerde(seleccion.microondas.tiempo) });
}

function microondasAcciones() {
  const a = datos.aparatos.microondas;
  const elegida = seleccion.microondas.accion;
  pintar('mw-acciones', `
    ${cabeceraMicroondas()}
    <p class="etiqueta">Seleccione qué quiere hacer:</p>
    ${a.acciones.map((ac, i) => boton(ac.nombre, 'elegir', { valor: i, pulsado: elegida === i, extra: minutosTexto(ac.segundos) })).join('')}
    ${a.soloAcciones ? '' : boton('Otra acción', 'otra', { clase: 'boton-marino' })}
    <div class="hueco"></div>
    ${boton('Iniciar', 'iniciar', { clase: 'boton-verde', desactivado: elegida == null, motivo: 'Elija primero qué quiere hacer.' })}`,
  {
    ...alSalir,
    elegir: (i) => { i = Number(i); seleccion.microondas.accion = elegida === i ? null : i; microondasAcciones(); if (seleccion.microondas.accion != null) decir(`${a.acciones[i].nombre}, ${minutosTexto(a.acciones[i].segundos)}.`); },
    otra: microondasTiempo,
    iniciar: () => microondasRecuerde(a.acciones[elegida].segundos)
  });
}

/** Envía la orden de inicio. Solo muestra "Calentando" cuando el microondas confirma. */
function arrancarMicroondas(segundos) {
  enviarOrden(() => {
    if (Simulacion.puertaAbierta) return { ok: false, motivo: 'puerta' };
    Object.assign(motor.microondas, { estado: 'calentando', restante: segundos, total: segundos });
    return { ok: true };
  }).then((r) => {
    if (!r.ok) return microondasPuerta(segundos);
    decir('Calentando.');
    microondasEnMarcha();
  }).catch(errorConexion);
}

function microondasPuerta(segundos) {
  pintar('mw-puerta', `
    ${cabeceraMicroondas(fotoDe('microondas', 'abierto'))}
    <p class="etiqueta">La puerta está abierta, ciérrela y pulse «Iniciar»</p>
    <div class="flecha" aria-hidden="true">↓</div>
    <div class="hueco"></div>
    ${boton('Iniciar', 'iniciar', { clase: 'boton-verde' })}`,
  { ...alSalir, iniciar: () => arrancarMicroondas(segundos) });
  decir('La puerta está abierta. Ciérrela y pulse Iniciar.');
}

function microondasEnMarcha() {
  const mw = motor.microondas;
  if (mw.estado === 'pausa') return microondasPausa();
  pintar('mw-calentando', `
    ${cabeceraMicroondas(fotoDe('microondas', 'calentando'))}
    <p class="etiqueta">Calentando...</p>
    <p class="grande" id="reloj" aria-live="off">${mmss(mw.restante)}</p>
    <div class="hueco"></div>
    ${boton('Parar', 'parar', { clase: 'boton-rojo principal' })}`,
  {
    ...alSalir,
    parar: () => enviarOrden(() => { mw.estado = 'pausa'; }).then(() => { decir('Microondas en pausa.'); microondasPausa(); }).catch(errorConexion)
  });
}

function microondasPausa() {
  const mw = motor.microondas;
  pintar('mw-pausa', `
    <h1 style="margin-top:62px">${esc(datos.aparatos.microondas.nombre)}</h1>
    ${foto(fotoDe('microondas', 'calentando'), 'foto-microondas', datos.aparatos.microondas.nombre)}
    <p class="etiqueta">En pausa</p>
    <p class="grande">${mmss(mw.restante)}</p>
    <div class="hueco"></div>
    ${boton('Seguir usando', 'seguir')}
    ${boton('Salir', 'salir', { clase: 'boton-rojo' })}`,
  {
    seguir: () => enviarOrden(() => { mw.estado = 'calentando'; }).then(() => { decir('Calentando de nuevo.'); microondasEnMarcha(); }).catch(errorConexion),
    salir: () => enviarOrden(() => { mw.estado = 'parado'; }).then(() => { decir('Microondas parado.'); inicio(); }).catch(errorConexion)
  });
}

function microondasHecho() {
  pintar('mw-hecho', `
    <h1 style="margin-top:62px">${esc(datos.aparatos.microondas.nombre)}</h1>
    ${foto(fotoDe('microondas', 'abierto'), 'foto-microondas', 'Microondas con la puerta abierta')}
    <p class="etiqueta">¡Hecho!</p>
    <div class="hueco"></div>
    ${boton('Usar otra vez', 'otra')}
    ${boton('Salir', 'salir', { clase: 'boton-rojo' })}`,
  { otra: microondasModalidad, salir: inicio });
}

/* ------------------------- Lavadora (Tareas 3, 6 y 7) ------------------------- */

function cabeceraLavadora(img = fotoDe('lavadora'), conSalir = true, extra = '') {
  const a = datos.aparatos.lavadora;
  return `${conSalir ? salir() : '<div style="height:52px"></div>'}<h1>${esc(a.nombre)}</h1>${foto(img, 'foto-lavadora ' + extra, a.nombre)}`;
}

function lavadoraModalidad() {
  const a = datos.aparatos.lavadora;
  pintar('lv-modalidad', `
    ${cabeceraLavadora()}
    <p class="etiqueta">Elija modalidad</p>
    ${a.soloAcciones ? '' : boton('Manual', 'manual')}
    ${boton('Automática', 'auto')}
    <div class="hueco"></div>`,
  { ...alSalir, manual: lavadoraPrograma, auto: lavadoraAcciones });
}

function lavadoraPrograma() {
  const a = datos.aparatos.lavadora;
  const off = programa(a.limites.programaDeshabilitado);
  const opciones = PROGRAMAS.map((p) => ({ valor: p.id, texto: p.nombre, detalle: `${p.descripcion} · ${UIminutos(p.minutos)}`, desactivado: p.id === a.limites.programaDeshabilitado, motivo: 'Bloqueado por el facilitador', explicacion: `${p.nombre}: deshabilitado por el facilitador.` }));
  if (!opciones.some((o) => o.valor === seleccion.lavadora.programa && !o.desactivado)) seleccion.lavadora.programa = opciones.find((o) => !o.desactivado).valor;
  pintar('lv-programa', `
    ${cabeceraLavadora()}
    <p class="etiqueta">Presione este botón para seleccionar el programa</p>
    <div class="flecha" aria-hidden="true">↓</div>
    ${desplegable('programa', 'el programa', opciones, seleccion.lavadora.programa, (v) => { seleccion.lavadora.programa = v; })}
    ${off ? `<p class="nota-limite">${esc(off.nombre)}: deshabilitado por el facilitador</p>` : ''}
    <div class="hueco"></div>
    ${boton('Seguir', 'seguir', { clase: 'boton-verde' })}`,
  { ...alSalir, seguir: () => lavadoraRecuerde(seleccion.lavadora.programa) });
}

function lavadoraAcciones() {
  const a = datos.aparatos.lavadora;
  const elegida = seleccion.lavadora.accion;
  pintar('lv-acciones', `
    ${cabeceraLavadora()}
    <p class="etiqueta">Seleccione qué quiere hacer:</p>
    ${a.acciones.map((ac, i) => boton(ac.nombre, 'elegir', { valor: i, pulsado: elegida === i })).join('')}
    ${a.soloAcciones ? '' : boton('Otra acción', 'otra', { clase: 'boton-marino' })}
    <div class="hueco"></div>
    ${boton('Iniciar', 'iniciar', { clase: 'boton-verde', desactivado: elegida == null, motivo: 'Elija primero qué quiere hacer.' })}`,
  {
    ...alSalir,
    elegir: (i) => { i = Number(i); seleccion.lavadora.accion = elegida === i ? null : i; lavadoraAcciones(); if (seleccion.lavadora.accion != null) decir(`${a.acciones[i].nombre}: ${programa(a.acciones[i].programa).nombre}.`); },
    otra: lavadoraPrograma,
    iniciar: () => lavadoraRecuerde(a.acciones[elegida].programa)
  });
}

/** Lista de comprobación (una acción por línea, con casilla) antes de poner en marcha
 *  cualquier aparato. La persona puede ir marcando cada paso; el último («Pulse …»)
 *  se marca solo al pulsar el botón verde. */
const PASOS = {
  microondas: ['Ponga la comida en un plato', 'Quite el papel de aluminio', 'Cierre la puerta', 'Pulse «Iniciar»'],
  lavadora: ['Ponga detergente', 'Ponga aromatizante', 'Ponga suavizante', 'Cierre la puerta', 'Pulse «Iniciar»'],
  calefaccion: ['Cierre las ventanas', 'No tape los radiadores', 'Pulse «Confirmar»']
};
const PASOS_LAVADORA = PASOS.lavadora;

function listaDePasos(nombrePantalla, cabecera, pasos, textoBoton, alPulsar) {
  const hechos = pasos.map(() => false);
  const leer = (t) => t.replace(/[«»]/g, '');
  const marcar = (i, valor) => {
    hechos[i] = valor;
    const el = document.querySelector(`.paso[data-valor="${i}"]`);
    if (el) el.setAttribute('aria-checked', String(valor));
  };
  pintar(nombrePantalla, `
    ${cabecera}
    <p class="etiqueta">¡Recuerde!</p>
    <ul class="lista-check">
      ${pasos.map((t, i) => `<li><button type="button" class="paso" role="checkbox" aria-checked="false" data-accion="marcar" data-valor="${i}"><span class="casilla" aria-hidden="true"></span><span>${esc(t)}</span></button></li>`).join('')}
    </ul>
    <div class="hueco"></div>
    ${boton(textoBoton, 'iniciar', { clase: 'boton-verde' })}`,
  {
    ...alSalir,
    marcar: (i) => {
      i = Number(i);
      marcar(i, !hechos[i]);
      decir(`${leer(pasos[i])}: ${hechos[i] ? 'hecho' : 'sin marcar'}.`);
    },
    iniciar: () => { marcar(pasos.length - 1, true); alPulsar(); }
  });
  const lista = pasos.map(leer);
  decir(`Recuerde: ${lista.slice(0, -1).join('. ')}. Y ${lista[lista.length - 1].toLowerCase()}.`);
}

function lavadoraRecuerde(idPrograma) {
  listaDePasos('lv-recuerde', cabeceraLavadora(fotoDe('lavadora'), true, 'compacta'), PASOS.lavadora, 'Iniciar', () => {
    enviarOrden(() => {
      const p = programa(idPrograma);
      Object.assign(motor.lavadora, { estado: 'lavando', restante: p.minutos * 60, total: p.minutos * 60, programa: idPrograma });
    }).then(() => { decir(`Lavando: ${programa(idPrograma).nombre}.`); lavadoraEnMarcha(); }).catch(errorConexion);
  });
}

function lavadoraEnMarcha() {
  const lv = motor.lavadora;
  if (lv.estado === 'pausa') return lavadoraPausa();
  pintar('lv-lavando', `
    ${cabeceraLavadora(fotoDe('lavadora'), false)}
    <p class="etiqueta">Lavando...</p>
    <p class="grande" id="reloj" aria-live="off">${mmss(lv.restante)}</p>
    <div class="hueco"></div>
    ${boton('Parar', 'parar', { clase: 'boton-rojo principal' })}`,
  { parar: () => enviarOrden(() => { lv.estado = 'pausa'; }).then(() => { decir('Lavadora en pausa.'); lavadoraPausa(); }).catch(errorConexion) });
}

function lavadoraPausa() {
  const lv = motor.lavadora;
  pintar('lv-pausa', `
    ${cabeceraLavadora(fotoDe('lavadora'), false)}
    <p class="etiqueta">En pausa</p>
    <p class="grande">${mmss(lv.restante)}</p>
    <div class="hueco"></div>
    ${boton('Seguir usando', 'seguir')}
    ${boton('Salir', 'salir', { clase: 'boton-rojo' })}`,
  {
    seguir: () => enviarOrden(() => { lv.estado = 'lavando'; }).then(() => { decir('Lavando de nuevo.'); lavadoraEnMarcha(); }).catch(errorConexion),
    salir: () => enviarOrden(() => { lv.estado = 'parado'; }).then(() => { decir('Lavado detenido.'); inicio(); }).catch(errorConexion)
  });
}

function lavadoraHecho() {
  pintar('lv-hecho', `
    ${cabeceraLavadora(fotoDe('lavadora', 'abierta'), false)}
    <p class="etiqueta">¡Hecho!</p>
    <div class="hueco"></div>
    ${boton('Usar otra vez', 'otra')}
    ${boton('Salir', 'salir', { clase: 'boton-rojo' })}`,
  { otra: lavadoraModalidad, salir: inicio });
}

function terminado(id) {
  if (id === 'microondas') {
    decir('¡Hecho! El microondas ha terminado.', true);
    if (pantallaActual && pantallaActual.startsWith('mw-')) microondasHecho();
  } else {
    decir('¡Hecho! La lavadora ha terminado.', true);
    if (pantallaActual && pantallaActual.startsWith('lv-')) lavadoraHecho();
  }
}

function refrescarReloj() {
  const r = $('#reloj');
  if (r && pantallaActual === 'mw-calentando') r.textContent = mmss(motor.microondas.restante);
  if (r && pantallaActual === 'lv-lavando') r.textContent = mmss(motor.lavadora.restante);
  if (pantallaActual === 'cf-estado' || pantallaActual === 'cf-elegir') {
    const img = document.querySelector('#pantalla img.foto-termostato');
    const nueva = img && img.src.startsWith('data:image/svg') ? termostatoVivo() : null;
    if (nueva && nueva !== img.getAttribute('src')) img.setAttribute('src', nueva);
  }
  if (pantallaActual === 'cf-estado') {
    const t = $('#temp-actual'); if (t) t.textContent = `${Math.round(motor.calefaccion.actual)} °C`;
    const s = $('#temp-estado'); if (s) s.textContent = textoObjetivo();
  }
}

/* ------------------------- Calefacción (Tarea 5) ------------------------- */

function textoObjetivo() {
  const c = motor.calefaccion;
  if (c.objetivo == null) return '';
  if (Math.round(c.actual) === c.objetivo) return `Temperatura alcanzada: ${c.objetivo} °C`;
  return `${c.objetivo > c.actual ? 'Subiendo' : 'Bajando'} a ${c.objetivo} °C`;
}

function calefaccionEstado() {
  pintar('cf-estado', `
    ${salir()}
    <h1>${esc(datos.aparatos.calefaccion.nombre)}</h1>
    ${foto(fotoDe('calefaccion'), 'foto-termostato', 'Termostato')}
    <p class="etiqueta">Temperatura actual</p>
    <p class="grande" id="temp-actual">${Math.round(motor.calefaccion.actual)} °C</p>
    <p class="etiqueta" id="temp-estado">${textoObjetivo()}</p>
    <div class="hueco"></div>
    ${boton('Cambiar', 'cambiar')}`,
  { ...alSalir, cambiar: calefaccionElegir });
}

function calefaccionElegir() {
  const c = motor.calefaccion;
  const actual = c.objetivo != null ? c.objetivo : Math.min(TEMP_MAX, Math.max(TEMP_MIN, Math.round(c.actual) + 2));
  const opciones = [];
  for (let t = TEMP_MIN; t <= TEMP_MAX; t++) {
    const ahora = Math.round(c.actual);
    opciones.push({ valor: t, texto: `${t} °C`, detalle: t === ahora ? 'Temperatura actual' : (t > ahora ? 'Más calor' : 'Más fresco') });
  }
  seleccion.calefaccion = actual;
  pintar('cf-elegir', `
    ${salir()}
    <h1>${esc(datos.aparatos.calefaccion.nombre)}</h1>
    ${foto(fotoDe('calefaccion'), 'foto-termostato', 'Termostato')}
    <p class="etiqueta">Presione este botón para seleccionar la temperatura</p>
    <div class="flecha" aria-hidden="true">↓</div>
    ${desplegable('temperatura', 'la temperatura', opciones, actual, (v) => { seleccion.calefaccion = v; })}
    <div class="hueco"></div>
    ${boton('Confirmar', 'confirmar', { clase: 'boton-verde' })}`,
  {
    ...alSalir,
    confirmar: () => {
      const t = seleccion.calefaccion;
      const cab = `${salir()}<h1>${esc(datos.aparatos.calefaccion.nombre)}</h1><p class="etiqueta">Ha elegido ${t} °C</p>`;
      listaDePasos('cf-recuerde', cab, PASOS.calefaccion, 'Confirmar', () => {
        enviarOrden(() => { c.objetivo = t; })
          .then(() => { decir(`${t} grados. ${textoObjetivo()}.`); calefaccionEstado(); })
          .catch(errorConexion);
      });
    }
  });
}

/* =====================================================================
 * 6. Ajustes del facilitador (Tareas 9 y 10): formularios con validación
 * ===================================================================== */

const ENGRANAJE = '<img class="icono-ajustes" src="img/ajustes.png" alt="">';

function cabeceraAjustes(volverTexto, subtitulo) {
  return `<button type="button" class="enlace" data-accion="volver">‹ ${esc(volverTexto)}</button>
    <div class="cabecera">${ENGRANAJE}<h1>Ajustes</h1><p class="subtitulo">${esc(subtitulo)}</p></div>`;
}

function ajustesGenerales() {
  pintar('aj-generales', `
    ${cabeceraAjustes('Inicio', 'Ajustes generales')}
    <section class="tarjeta"><h2>Perfil</h2>
      <div class="fila"><span>Nombre: <strong>${esc(datos.usuario.nombre)}</strong></span><button type="button" class="editar" data-accion="nombre">Editar</button></div>
    </section>
    <section class="tarjeta"><h2>Accesibilidad</h2>
      <div class="campo" style="margin:0"><label for="tamano">Tamaño del texto</label>
        <select id="tamano">${[['normal', 'Normal'], ['grande', 'Grande'], ['maximo', 'Máximo']].map(([v, t]) => `<option value="${v}" ${datos.tamanoTexto === v ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
    </section>
    <section class="tarjeta"><h2>Dispositivos</h2>
      <button type="button" class="boton-ajustes" data-accion="dispositivos">Dispositivos conocidos</button>
    </section>`, { volver: inicio, nombre: formularioNombre, dispositivos: dispositivosConocidos }, 'ajustes');
  $('#tamano').addEventListener('change', (e) => { datos.tamanoTexto = e.target.value; guardar(); aplicarTamanoTexto(); aviso('Tamaño del texto guardado.', true); });
}

function textoLimites(id) {
  const a = datos.aparatos[id];
  const l = [];
  if (a.limites.tiempoMax) l.push(`Tiempo máximo: ${a.limites.tiempoMax} min`);
  if (a.limites.potenciaMax) l.push(`Potencia máxima: ${a.limites.potenciaMax}`);
  if (a.limites.programaDeshabilitado) l.push(`Deshabilitar programa: ${programa(a.limites.programaDeshabilitado).nombre}`);
  return l;
}
function textoAccion(id, ac) {
  return id === 'microondas' ? `${ac.nombre} · ${minutosTexto(ac.segundos)} · ${ac.potencia}` : `${ac.nombre} · ${programa(ac.programa).nombre}`;
}

const APARATOS = ['microondas', 'lavadora', 'calefaccion'];
const tieneOpciones = (id) => id !== 'calefaccion'; // la calefacción no tiene limitaciones ni acciones

function dispositivosConocidos() {
  const tarjetas = APARATOS.filter((id) => datos.aparatos[id].registrado).map((id) => {
    const a = datos.aparatos[id];
    const lim = tieneOpciones(id) ? textoLimites(id) : [];
    return `<section class="tarjeta">
      <div class="cabecera-tarjeta"><img class="miniatura" src="${esc(fotoDe(id, 'miniatura'))}" alt=""><button type="button" class="tarjeta-abrir" data-accion="abrir" data-valor="${id}">${esc(a.nombre)}</button>
        <button type="button" class="papelera" data-accion="borrar" data-valor="${id}" aria-label="Quitar ${esc(a.nombre)}"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button></div>
      <div class="fila"><strong>Foto del aparato</strong><button type="button" class="editar" data-accion="foto" data-valor="${id}">Cambiar</button></div>
      ${tieneOpciones(id) ? `
      <div class="fila"><strong>Limitaciones de uso</strong><button type="button" class="editar" data-accion="abrir" data-valor="${id}">Editar</button></div>
      <p style="margin:0 0 6px;color:#4a4f5c">${lim.length ? lim.map(esc).join('<br>') : 'Ninguna'}</p>
      <div class="fila"><strong>Acciones personalizadas</strong><button type="button" class="editar" data-accion="abrir" data-valor="${id}">Editar</button></div>
      <p style="margin:0;color:#4a4f5c">${a.acciones.length ? a.acciones.map((ac) => esc(textoAccion(id, ac))).join('<br>') : 'Ninguna'}</p>` : ''}
    </section>`;
  }).join('');
  pintar('aj-dispositivos', `${cabeceraAjustes('Ajustes', 'Dispositivos conocidos')}${tarjetas || '<p>No hay dispositivos registrados.</p>'}`, {
    volver: ajustesGenerales,
    abrir: ajustesDispositivo,
    foto: (id) => formularioFoto(id, { volver: dispositivosConocidos }),
    borrar: (id) => dialogo({ titulo: `¿Quitar «${datos.aparatos[id].nombre}»?`, texto: 'Dejará de responder a su pegatina hasta que lo vuelva a registrar.', si: 'Quitar', no: 'Cancelar' }, () => {
      datos.aparatos[id].registrado = false; guardar(); dispositivosConocidos(); aviso('Dispositivo quitado.', true);
    })
  }, 'ajustes');
}

const TIPOS_LIMITE = {
  microondas: [{ id: 'tiempoMax', nombre: 'Tiempo máximo' }, { id: 'potenciaMax', nombre: 'Potencia máxima' }],
  lavadora: [{ id: 'programaDeshabilitado', nombre: 'Deshabilitar programa' }]
};

function ajustesDispositivo(id) {
  const a = datos.aparatos[id];
  const persona = esc(datos.usuario.nombre);
  const seccionFoto = `
    <section class="tarjeta"><h2>Foto del aparato</h2>
      <div class="foto-actual"><img src="${esc(fotoDe(id))}" alt="Foto actual de ${esc(a.nombre)}">
        <p>Es la foto que verá ${persona} para reconocer el aparato. Puede usar una foto de su propio aparato.</p></div>
      <button type="button" class="anadir" data-accion="foto">Cambiar foto</button>
    </section>`;
  if (!tieneOpciones(id)) {
    pintar('aj-dispositivo', `
      ${cabeceraAjustes('Dispositivos', 'Ajustes del dispositivo')}
      <section class="tarjeta"><div class="cabecera-tarjeta"><strong style="flex:1;font-size:calc(18px * var(--escala))">${esc(a.nombre)}</strong></div></section>
      ${seccionFoto}`, { volver: dispositivosConocidos, foto: () => formularioFoto(id) }, 'ajustes');
    return;
  }
  const activos = TIPOS_LIMITE[id].filter((t) => a.limites[t.id] != null);
  const libres = TIPOS_LIMITE[id].filter((t) => a.limites[t.id] == null);
  const lleno = a.acciones.length >= MAX_ACCIONES;
  pintar('aj-dispositivo', `
    ${cabeceraAjustes('Dispositivos', 'Ajustes del dispositivo')}
    <section class="tarjeta">
      <div class="cabecera-tarjeta"><strong style="flex:1;font-size:calc(18px * var(--escala))">${esc(a.nombre)}</strong></div>
      <label class="interruptor"><span>Permitir solo acciones personalizadas</span><input type="checkbox" id="solo" ${a.soloAcciones ? 'checked' : ''}></label>
    </section>
    ${seccionFoto}
    <section class="tarjeta"><h2>Limitaciones de uso</h2>
      ${activos.map((t) => `<div class="fila"><span>${esc(textoLimites(id).find((x) => x.startsWith(t.nombre)) || t.nombre)}</span><button type="button" class="editar" data-accion="limite" data-valor="${t.id}">Editar</button></div>`).join('') || '<p>Ninguna.</p>'}
      ${libres.length ? '<button type="button" class="anadir" data-accion="limite" data-valor="">+ Añadir limitación</button>' : ''}
    </section>
    <section class="tarjeta"><h2>Acciones personalizadas</h2>
      ${a.acciones.map((ac, i) => `<div class="fila"><span>${esc(textoAccion(id, ac))}</span><button type="button" class="editar" data-accion="accion" data-valor="${i}">Editar</button></div>`).join('') || '<p>Ninguna.</p>'}
      <button type="button" class="anadir" data-accion="accion" data-valor=""${lleno ? ` aria-disabled="true" data-motivo="Máximo ${MAX_ACCIONES} acciones, para que la pantalla siga siendo sencilla."` : ''}>+ Añadir acción</button>
    </section>`, {
    volver: dispositivosConocidos,
    foto: () => formularioFoto(id),
    limite: (tipo) => formularioLimite(id, tipo || null),
    accion: (i) => formularioAccion(id, i === '' ? null : Number(i))
  }, 'ajustes');
  $('#solo').addEventListener('change', (e) => { a.soloAcciones = e.target.checked; guardar(); aviso(e.target.checked ? `${datos.usuario.nombre} solo verá las acciones personalizadas.` : `${datos.usuario.nombre} verá también el modo manual.`, true); });
}

/* ---------- utilidades de formulario ---------- */

function campo(id, etiqueta, control, error, ayuda) {
  return `<div class="campo ${error ? 'mal' : ''}">
    <label for="${id}">${esc(etiqueta)}</label>
    ${ayuda ? `<p class="ayuda" id="${id}-ayuda">${esc(ayuda)}</p>` : ''}
    ${control}
    ${error ? `<p class="error-campo" id="${id}-error">${esc(error)}</p>` : ''}
  </div>`;
}
const describe = (id, error, ayuda) => `${ayuda || error ? `aria-describedby="${[ayuda ? id + '-ayuda' : '', error ? id + '-error' : ''].filter(Boolean).join(' ')}"` : ''} ${error ? 'aria-invalid="true"' : ''}`;
const entrada = (id, valor, error, ayuda, extra = '') => `<input id="${id}" name="${id}" type="text" value="${esc(valor)}" autocomplete="off" ${extra} ${describe(id, error, ayuda)}>`;
const selector = (id, valor, opciones, error, vacio) => `<select id="${id}" name="${id}" ${describe(id, error)}>${vacio ? `<option value="">${esc(vacio)}</option>` : ''}${opciones.map(([v, t]) => `<option value="${esc(v)}" ${String(v) === String(valor) ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>`;

function resumenErrores(errores) {
  const lista = Object.values(errores);
  if (!lista.length) return '';
  return `<div class="resumen-errores" id="resumen" role="alert" tabindex="-1"><strong>Revise ${lista.length === 1 ? '1 dato' : lista.length + ' datos'} antes de guardar</strong><ul>${lista.map((e) => `<li>${esc(e)}</li>`).join('')}</ul></div>`;
}
function mostrarResumen() { const r = $('#resumen'); if (r) r.focus(); }
const valor = (id) => { const el = document.getElementById(id); return el ? el.value : ''; };

/* ---------- Formulario 1: nombre de la persona (Perfil) ---------- */

function formularioNombre(_, __, previo, errores = {}) {
  const v = previo || { nombre: datos.usuario.nombre };
  pintar('aj-nombre', `
    ${cabeceraAjustes('Ajustes', 'Perfil')}
    <form id="form" novalidate>
      ${resumenErrores(errores)}
      ${campo('f-nombre', 'Nombre', entrada('f-nombre', v.nombre, errores.nombre, 'Así se llamará a la persona en la aplicación.', 'maxlength="30"'), errores.nombre, 'Así se llamará a la persona en la aplicación.')}
      <div class="acciones-form">
        <button type="submit" class="boton boton-verde" style="width:100%">Guardar</button>
        <button type="button" class="boton" style="width:100%" data-accion="volver">Cancelar</button>
      </div>
    </form>`, { volver: ajustesGenerales }, 'ajustes');
  $('#form').addEventListener('submit', (e) => {
    e.preventDefault();
    const valores = { nombre: valor('f-nombre') };
    const err = Validar.persona(valores);
    if (Object.keys(err).length) { formularioNombre(null, null, valores, err); mostrarResumen(); return; }
    datos.usuario.nombre = Validar.limpiar(valores.nombre); guardar();
    ajustesGenerales(); aviso('Nombre guardado.', true);
  });
  if (!Object.keys(errores).length) $('#f-nombre').focus();
}

/* ---------- Formulario 2: acción personalizada (añadir o editar) ---------- */

function formularioAccion(id, indice, previo, errores = {}) {
  const a = datos.aparatos[id];
  const ac = indice != null ? a.acciones[indice] : null;
  let v = previo;
  if (!v) {
    v = id === 'microondas'
      ? { nombre: ac ? ac.nombre : '', minutos: ac ? String(Math.floor(ac.segundos / 60)) : '', segundos: ac ? String(ac.segundos % 60) : '', potencia: ac ? ac.potencia : '' }
      : { nombre: ac ? ac.nombre : '', programa: ac ? ac.programa : '' };
  }
  let especificos;
  if (id === 'microondas') {
    const maxMin = a.limites.tiempoMax || 30;
    const ayudaT = `Entre 15 segundos y ${maxMin} minutos.`;
    especificos = `
      <div class="campo ${errores.tiempo ? 'mal' : ''}" role="group" aria-labelledby="t-rotulo">
        <span class="rotulo" id="t-rotulo">Tiempo</span>
        <p class="ayuda" id="f-min-ayuda">${esc(ayudaT)}</p>
        <div class="dos">
          <label>Minutos ${entrada('f-min', v.minutos, errores.tiempo, ayudaT, 'inputmode="numeric" maxlength="2"')}</label>
          <label>Segundos ${entrada('f-seg', v.segundos, errores.tiempo, ayudaT, 'inputmode="numeric" maxlength="2"')}</label>
        </div>
        ${errores.tiempo ? `<p class="error-campo" id="f-min-error">${esc(errores.tiempo)}</p>` : ''}
      </div>
      ${campo('f-potencia', 'Potencia', selector('f-potencia', v.potencia, POTENCIAS.map((p) => [p.id, `${p.id} · ${p.nombre}`]), errores.potencia, 'Elija la potencia'), errores.potencia, a.limites.potenciaMax ? `Potencia máxima configurada: ${a.limites.potenciaMax}.` : '')}`;
  } else {
    especificos = campo('f-programa', 'Programa', selector('f-programa', v.programa, PROGRAMAS.map((p) => [p.id, p.nombre + (p.id === a.limites.programaDeshabilitado ? ' (deshabilitado)' : '')]), errores.programa, 'Elija el programa'), errores.programa);
  }
  pintar('aj-accion', `
    ${cabeceraAjustes(a.nombre, ac ? 'Editar acción' : 'Añadir acción')}
    <form id="form" novalidate>
      ${resumenErrores(errores)}
      ${campo('f-nombre', 'Nombre de la acción', entrada('f-nombre', v.nombre, errores.nombre, `Es el texto que verá ${datos.usuario.nombre} en el botón. Por ejemplo: Calentar sopa.`, 'maxlength="30"'), errores.nombre, `Es el texto que verá ${datos.usuario.nombre} en el botón. Por ejemplo: Calentar sopa.`)}
      ${especificos}
      <div class="acciones-form">
        <button type="submit" class="boton boton-verde" style="width:100%">Guardar</button>
        <button type="button" class="boton" style="width:100%" data-accion="volver">Cancelar</button>
        ${ac ? '<button type="button" class="boton-texto" data-accion="eliminar">Eliminar esta acción</button>' : ''}
      </div>
    </form>`, {
    volver: () => ajustesDispositivo(id),
    eliminar: () => dialogo({ titulo: `¿Eliminar «${ac.nombre}»?`, texto: `${datos.usuario.nombre} dejará de ver este botón.`, si: 'Eliminar', no: 'Cancelar' }, () => {
      a.acciones.splice(indice, 1); seleccion[id].accion = null; guardar(); ajustesDispositivo(id); aviso('Acción eliminada.', true);
    })
  }, 'ajustes');

  $('#form').addEventListener('submit', (e) => {
    e.preventDefault();
    const valores = id === 'microondas'
      ? { nombre: valor('f-nombre'), minutos: valor('f-min').trim(), segundos: valor('f-seg').trim(), potencia: valor('f-potencia') }
      : { nombre: valor('f-nombre'), programa: valor('f-programa') };
    const err = id === 'microondas' ? Validar.accionMicroondas(valores, a, indice) : Validar.accionLavadora(valores, a, indice);
    if (Object.keys(err).length) { formularioAccion(id, indice, valores, err); mostrarResumen(); return; }
    const nueva = id === 'microondas'
      ? { nombre: Validar.limpiar(valores.nombre), segundos: (Number(valores.minutos) || 0) * 60 + (Number(valores.segundos) || 0), potencia: valores.potencia }
      : { nombre: Validar.limpiar(valores.nombre), programa: valores.programa };
    if (indice != null) a.acciones[indice] = nueva; else a.acciones.push(nueva);
    guardar(); ajustesDispositivo(id); aviso(`Acción «${nueva.nombre}» guardada.`, true);
  });
  // Al corregir un campo, su mensaje desaparece.
  $('#form').addEventListener('input', (e) => {
    const c = e.target.closest('.campo.mal');
    if (!c) return;
    c.classList.remove('mal');
    c.querySelectorAll('.error-campo').forEach((x) => x.remove());
    c.querySelectorAll('[aria-invalid]').forEach((x) => x.removeAttribute('aria-invalid'));
  });
}

/* ---------- Formulario 3: limitación de uso (añadir, editar o quitar) ---------- */

function formularioLimite(id, tipo, previo, errores = {}) {
  const a = datos.aparatos[id];
  const libres = TIPOS_LIMITE[id].filter((t) => a.limites[t.id] == null);
  const editando = tipo != null && a.limites[tipo] != null;
  const v = previo || { tipo: tipo || (libres.length === 1 ? libres[0].id : ''), valor: editando ? a.limites[tipo] : '' };
  let control = '';
  if (v.tipo === 'tiempoMax') control = campo('f-valor', 'Minutos como máximo', entrada('f-valor', v.valor, errores.valor, 'Entre 1 y 30 minutos.', 'inputmode="numeric" maxlength="2"'), errores.valor, 'Entre 1 y 30 minutos.');
  if (v.tipo === 'potenciaMax') control = campo('f-valor', 'Potencia máxima', selector('f-valor', v.valor, POTENCIAS.map((p) => [p.id, `${p.id} · ${p.nombre}`]), errores.valor, 'Elija la potencia'), errores.valor);
  if (v.tipo === 'programaDeshabilitado') control = campo('f-valor', 'Programa que no se podrá usar', selector('f-valor', v.valor, PROGRAMAS.map((p) => [p.id, p.nombre]), errores.valor, 'Elija el programa'), errores.valor);
  const tipos = editando ? TIPOS_LIMITE[id].filter((t) => t.id === tipo) : libres;
  pintar('aj-limite', `
    ${cabeceraAjustes(a.nombre, editando ? 'Editar limitación' : 'Añadir limitación')}
    <form id="form" novalidate>
      ${resumenErrores(errores)}
      ${campo('f-tipo', 'Tipo de limitación', selector('f-tipo', v.tipo, tipos.map((t) => [t.id, t.nombre]), errores.tipo, tipos.length > 1 ? 'Elija el tipo' : null) + '', errores.tipo)}
      ${control}
      <p class="ayuda" style="margin-top:12px">Cuando la limitación actúe, ${esc(datos.usuario.nombre)} verá que la ha configurado el facilitador.</p>
      <div class="acciones-form">
        <button type="submit" class="boton boton-verde" style="width:100%">Guardar</button>
        <button type="button" class="boton" style="width:100%" data-accion="volver">Cancelar</button>
        ${editando ? '<button type="button" class="boton-texto" data-accion="quitar">Quitar esta limitación</button>' : ''}
      </div>
    </form>`, {
    volver: () => ajustesDispositivo(id),
    quitar: () => dialogo({ titulo: '¿Quitar la limitación?', texto: `${a.nombre} funcionará sin ella.`, si: 'Quitar', no: 'Cancelar' }, () => {
      delete a.limites[tipo]; guardar(); ajustesDispositivo(id); aviso('Limitación quitada.', true);
    })
  }, 'ajustes');
  $('#f-tipo').disabled = editando;
  $('#f-tipo').addEventListener('change', (e) => formularioLimite(id, null, { tipo: e.target.value, valor: '' }));
  $('#form').addEventListener('submit', (e) => {
    e.preventDefault();
    const valores = { tipo: valor('f-tipo') || v.tipo, valor: valor('f-valor') };
    const err = valores.tipo ? Validar.limite(valores.tipo, valores, a) : { tipo: 'Elija el tipo de limitación.' };
    if (Object.keys(err).length) { formularioLimite(id, editando ? tipo : null, valores, err); mostrarResumen(); return; }
    a.limites[valores.tipo] = valores.tipo === 'tiempoMax' ? Number(valores.valor) : valores.valor;
    guardar(); ajustesDispositivo(id); aviso('Limitación guardada.', true);
  });
}

/* ---------- Formulario 4: foto del aparato (elegir de la galería o subir una propia) ---------- */

/** Reduce la foto a 480 px como mucho para que quepa en el almacenamiento del navegador. */
function reducirFoto(archivo, max = 480) {
  return new Promise((ok, mal) => {
    const url = URL.createObjectURL(archivo);
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.naturalWidth * k));
      c.height = Math.max(1, Math.round(img.naturalHeight * k));
      const g = c.getContext('2d');
      g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
      g.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      ok(c.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => { URL.revokeObjectURL(url); mal(new Error('ilegible')); };
    img.src = url;
  });
}

function formularioFoto(id, est = {}) {
  const a = datos.aparatos[id];
  const volver = est.volver || (() => ajustesDispositivo(id));
  const actual = a.foto || { tipo: 'galeria', id: GALERIA[id][0].id };
  const opcion = est.opcion || (actual.tipo === 'propia' ? 'propia' : 'g:' + (GALERIA[id].some((g) => g.id === actual.id) ? actual.id : GALERIA[id][0].id));
  const propia = est.pendiente || (actual.tipo === 'propia' ? actual.src : null);
  const errores = est.errores || {};
  const tarjeta = (valor, src, nombre) => `<label class="opcion-foto">
      <input type="radio" name="foto" value="${esc(valor)}" ${opcion === valor ? 'checked' : ''}>
      ${src ? `<img src="${esc(src)}" alt="">` : '<span class="sin-foto" aria-hidden="true">📷</span>'}
      <span>${esc(nombre)}</span></label>`;
  pintar('aj-foto', `
    ${cabeceraAjustes(a.nombre, 'Foto del aparato')}
    <form id="form" novalidate>
      ${resumenErrores(errores)}
      <p class="ayuda">Elija la foto con la que ${esc(datos.usuario.nombre)} reconocerá «${esc(a.nombre)}». Lo mejor es una foto de su propio aparato.</p>
      <div class="campo ${errores.foto ? 'mal' : ''}" role="radiogroup" aria-label="Foto del aparato">
        <div class="galeria">
          ${GALERIA[id].map((g) => tarjeta('g:' + g.id, g.src, g.nombre)).join('')}
          ${tarjeta('propia', propia, propia ? 'Foto propia' : 'Foto propia (sin elegir)')}
        </div>
        <div class="dos-botones">
          <label class="subir-foto">📷 Hacer una foto
            <input type="file" id="f-camara" class="oculto" accept="image/*" capture="environment"></label>
          <label class="subir-foto">🖼️ Elegir de la galería
            <input type="file" id="f-archivo" class="oculto" accept="image/*"></label>
        </div>
        <p class="ayuda">Desde el móvil, «Hacer una foto» abre la cámara: fotografíe el aparato de la casa de ${esc(datos.usuario.nombre)}. JPG, PNG o WEBP, de 10 MB como máximo.</p>
        ${errores.foto ? `<p class="error-campo" id="f-foto-error">${esc(errores.foto)}</p>` : ''}
      </div>
      <div class="acciones-form">
        <button type="submit" class="boton boton-verde" style="width:100%">Guardar</button>
        <button type="button" class="boton" style="width:100%" data-accion="volver">Cancelar</button>
      </div>
    </form>`, { volver }, 'ajustes');

  const elegida = () => { const r = document.querySelector('input[name="foto"]:checked'); return r ? r.value : ''; };
  // Si elige «Foto propia» y aún no hay ninguna, se abre directamente la cámara o la galería.
  document.querySelectorAll('input[name="foto"]').forEach((r) => r.addEventListener('change', () => {
    if (r.checked && r.value === 'propia' && !propia) $('#f-archivo').click();
  }));
  const alElegirArchivo = (e) => {
    const archivo = e.target.files && e.target.files[0];
    if (!archivo) return;
    const error = Validar.archivoFoto(archivo);
    if (error) { formularioFoto(id, { volver, opcion: elegida(), pendiente: est.pendiente, errores: { foto: error } }); mostrarResumen(); return; }
    reducirFoto(archivo)
      .then((src) => { formularioFoto(id, { volver, opcion: 'propia', pendiente: src }); aviso('Foto cargada. Pulse «Guardar» para usarla.', true); })
      .catch(() => { formularioFoto(id, { volver, opcion: elegida(), pendiente: est.pendiente, errores: { foto: 'No se ha podido abrir la foto. Pruebe con otra.' } }); mostrarResumen(); });
  };
  $('#f-archivo').addEventListener('change', alElegirArchivo);
  $('#f-camara').addEventListener('change', alElegirArchivo);
  $('#form').addEventListener('submit', (e) => {
    e.preventDefault();
    const valores = { opcion: elegida(), propia };
    const err = Validar.foto(valores, GALERIA[id]);
    if (Object.keys(err).length) { formularioFoto(id, { volver, opcion: valores.opcion, pendiente: est.pendiente, errores: err }); mostrarResumen(); return; }
    const anterior = a.foto;
    a.foto = valores.opcion === 'propia' ? { tipo: 'propia', src: propia } : { tipo: 'galeria', id: valores.opcion.slice(2) };
    if (!guardar()) {
      a.foto = anterior;
      formularioFoto(id, { volver, opcion: valores.opcion, pendiente: est.pendiente, errores: { foto: 'No hay espacio para guardar esta foto. Pruebe con otra más sencilla.' } });
      mostrarResumen();
      return;
    }
    volver(); aviso('Foto guardada.', true);
  });
}

/* =====================================================================
 * 7. Panel de pruebas y arranque
 * ===================================================================== */

document.querySelectorAll('[data-pegatina]').forEach((b) => b.addEventListener('click', () => leerPegatina(b.dataset.pegatina)));
$('#sin-respuesta').addEventListener('change', (e) => { Simulacion.sinRespuesta = e.target.checked; });
$('#puerta-abierta').addEventListener('change', (e) => { Simulacion.puertaAbierta = e.target.checked; });
$('#rapido').addEventListener('change', (e) => { Simulacion.rapido = e.target.checked; });
$('#voz').addEventListener('change', (e) => { Simulacion.voz = e.target.checked; if (!e.target.checked && 'speechSynthesis' in window) speechSynthesis.cancel(); });
$('#restablecer').addEventListener('click', () => {
  datos = datosDeEjemplo(); guardar(); aplicarTamanoTexto();
  seleccion.microondas.accion = null; seleccion.lavadora.accion = null;
  inicio(); aviso('Datos de ejemplo restablecidos.', true);
});

cargar();
aplicarTamanoTexto();

/* Pegatinas NFC reales: cada pegatina guarda la dirección de la app con el aparato,
 * por ejemplo …/nfc-as-a-friend/?aparato=microondas. Al acercar el móvil se abre
 * directamente ese aparato, sin pasar por el panel de pruebas. */
const parametros = new URLSearchParams(location.search);
const aparatoDeLaPegatina = parametros.get('aparato');
if (['microondas', 'lavadora', 'calefaccion'].includes(aparatoDeLaPegatina)) {
  document.body.classList.add('desde-pegatina');
  leerPegatina(aparatoDeLaPegatina);
} else {
  // …/?inicio abre el menú inicial como en el móvil, también sin el panel de pruebas
  if (parametros.has('inicio')) document.body.classList.add('desde-pegatina');
  inicio();
}
