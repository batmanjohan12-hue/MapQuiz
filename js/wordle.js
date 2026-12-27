// ============================================================
//  MAP QUIZ — GeoWordle del Día
// ============================================================

const WORDLE_MAX_INTENTOS = 4;
const WORDLE_STORAGE_KEY = 'mq_wordle_estado';
const WORDLE_STATS_KEY = 'mq_wordle_stats';

// Una sola definición de "día" para el país, el estado guardado y la cuenta atrás.
// Antes se mezclaban fecha local y UTC y el Wordle cambiaba a destiempo.
function getDiaActual(fecha = new Date()) {
  const y = fecha.getFullYear();
  const m = String(fecha.getMonth() + 1).padStart(2, '0');
  const d = String(fecha.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getPaisDelDia() {
  const paises = PAISES.filter(p => p.region !== 'Global');
  const hoy = new Date();
  // Aritmética en UTC sobre la fecha local: evita saltos de un día con el cambio de hora.
  const dayOfYear = Math.floor(
    (Date.UTC(hoy.getFullYear(), hoy.getMonth(), hoy.getDate()) - Date.UTC(hoy.getFullYear(), 0, 0)) / 86400000
  );
  return paises[dayOfYear % paises.length];
}

// El panel "País del Día" muestra un país distinto al de GeoWordle para no
// revelar la respuesta del reto diario. El desplazamiento de medio listado
// también evita que sea el país del día siguiente.
function getPaisDelDiaPanel() {
  const paises = PAISES.filter(p => p.region !== 'Global');
  if (!paises.length) return null;
  if (paises.length === 1) return paises[0];
  const paisWordle = getPaisDelDia();
  const idx = paises.findIndex(p => p.id === paisWordle.id);
  if (idx === -1) return paises[0];
  const offset = Math.max(1, Math.floor(paises.length / 2));
  return paises[(idx + offset) % paises.length];
}

let wordleEstado = { dia: '', intentosFallados: 0, intentosNombres: [], terminado: false, gano: false };

function cargarEstadoDia() {
  const hoy = getDiaActual();
  const raw = localStorage.getItem(WORDLE_STORAGE_KEY);
  if (raw) {
    try {
      const estado = JSON.parse(raw);
      if (estado && estado.dia === hoy) {
        wordleEstado = {
          dia: hoy,
          intentosFallados: Math.max(0, Math.min(WORDLE_MAX_INTENTOS, Math.trunc(Number(estado.intentosFallados) || 0))),
          intentosNombres: Array.isArray(estado.intentosNombres)
            ? estado.intentosNombres.filter(n => typeof n === 'string').slice(0, WORDLE_MAX_INTENTOS)
            : [],
          terminado: Boolean(estado.terminado),
          gano: Boolean(estado.gano),
        };
        return;
      }
    } catch(e) {}
  }
  wordleEstado = { dia: hoy, intentosFallados: 0, intentosNombres: [], terminado: false, gano: false };
}

function guardarEstadoDia() { localStorage.setItem(WORDLE_STORAGE_KEY, JSON.stringify(wordleEstado)); }

function getWordleStats() {
  const defaults = { jugados: 0, ganados: 0, rachaActual: 0, rachaMaxima: 0 };
  const raw = localStorage.getItem(WORDLE_STATS_KEY);
  if (!raw) return defaults;
  try {
    const guardado = JSON.parse(raw);
    if (!guardado || typeof guardado !== 'object') return defaults;
    const stats = { ...defaults };
    ['jugados', 'ganados', 'rachaActual', 'rachaMaxima'].forEach(k => {
      const n = Math.trunc(Number(guardado[k]));
      stats[k] = Number.isFinite(n) && n >= 0 ? n : 0;
    });
    return stats;
  } catch(e) {
    return defaults;
  }
}

function actualizarWordleStats(gano) {
  const stats = getWordleStats();
  stats.jugados++;
  if (gano) { stats.ganados++; stats.rachaActual++; if (stats.rachaActual > stats.rachaMaxima) stats.rachaMaxima = stats.rachaActual; }
  else { stats.rachaActual = 0; }
  localStorage.setItem(WORDLE_STATS_KEY, JSON.stringify(stats));
  return stats;
}

// ── HAVERSINE ──
function calcularDistanciaKm(pais1, pais2) {
  const c1 = COORDENADAS[pais1]; const c2 = COORDENADAS[pais2];
  if (!c1 || !c2) return null;
  const R = 6371;
  const dLat = (c2[0] - c1[0]) * Math.PI / 180;
  const dLon = (c2[1] - c1[1]) * Math.PI / 180;
  const a = Math.sin(dLat/2)**2 + Math.cos(c1[0]*Math.PI/180)*Math.cos(c2[0]*Math.PI/180)*Math.sin(dLon/2)**2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a)));
}

function formatearDistancia(km) {
  if (km === null) return '';
  if (km === 0) return currentLang === 'en' ? '📍 Here!' : '📍 ¡Aquí!';
  if (currentLang === 'en') return `📍 ${Math.round(km).toLocaleString('en-US')} km`;
  if (km < 1000) return `📍 ${km.toLocaleString('es-ES')} km`;
  return `📍 ${(km/1000).toFixed(1).replace('.',',')} mil km`;
}

function getDireccion(pais1, pais2) {
  const c1 = COORDENADAS[pais1]; const c2 = COORDENADAS[pais2];
  if (!c1 || !c2) return '';
  const dLat = c2[0] - c1[0]; const dLon = c2[1] - c1[1];
  if (Math.abs(dLat) < 1 && Math.abs(dLon) < 1) return '';
  const arrows = ['⬆️','↗️','➡️','↘️','⬇️','↙️','⬅️','↖️'];
  let angle = Math.atan2(dLon, dLat) * 180 / Math.PI;
  if (angle < 0) angle += 360;
  return arrows[Math.round(angle / 45) % 8];
}

// ── RENDER ──
function renderDots() {
  const dots = document.querySelectorAll('.wordle-dot');
  dots.forEach((d, i) => {
    d.className = 'wordle-dot';
    if (i < wordleEstado.intentosFallados) d.classList.add('usado');
    else if (i >= WORDLE_MAX_INTENTOS - (wordleEstado.intentosFallados)) d.classList.add('vacio');
  });
  const remaining = WORDLE_MAX_INTENTOS - wordleEstado.intentosFallados;
  const lbl = $('wordle-intentos-label');
  if (lbl) {
    if (currentLang === 'en') lbl.textContent = remaining === 1 ? '1 attempt remaining' : `${remaining} attempts remaining`;
    else lbl.textContent = remaining === 1 ? '1 intento restante' : `${remaining} intentos restantes`;
  }
}

function renderPistas() {
  const pais = getPaisDelDia();
  const f = wordleEstado.intentosFallados;
  const pista = (valorId, hintId, visible, texto) => {
    const valor = document.getElementById(valorId);
    const hint = document.getElementById(hintId);
    if (valor && texto !== undefined) valor.textContent = texto;
    if (hint) hint.classList.toggle('visible', visible);
  };

  pista('pista-val-continente', 'pista-continente', true, getRegionLabel(pais.region));
  pista('pista-val-poblacion', 'pista-poblacion', f >= 1, f >= 1 ? getPoblacionRango(pais.poblacion) : '');
  pista('pista-val-capital', 'pista-capital', f >= 2, f >= 2 ? getNombreCapital(pais) : '');
  if (f >= 3) {
    const vec = (VECINOS[pais.nombre] || []).map(n => { const p = PAISES.find(x => x.nombre === n); return p ? getNombrePais(p) : n; });
    pista('pista-val-vecinos', 'pista-vecinos', true, vec.length > 0 ? vec.slice(0,4).join(', ') : (typeof t === 'function' ? t('wordle_no_vecinos') : 'Ninguno'));
  } else {
    pista('pista-val-vecinos', 'pista-vecinos', false, '');
  }
}

function renderHistorial() {
  const cont = $('wordle-historial');
  cont.innerHTML = '';
  const paisDelDia = getPaisDelDia();
  const incorrectLabel = currentLang === 'en' ? '✗ Incorrect' : '✗ Incorrecto';
  wordleEstado.intentosNombres.forEach(nombre => {
    const pais = PAISES.find(p => p.nombre === nombre);
    if (!pais) return;
    const dist = calcularDistanciaKm(nombre, paisDelDia.nombre);
    const dir = getDireccion(nombre, paisDelDia.nombre);
    const row = document.createElement('div');
    row.className = 'wordle-intento-row';
    row.innerHTML = `
      <img src="https://flagcdn.com/w40/${pais.code}.png" class="wordle-intento-flag" alt="">
      <span class="wordle-intento-name">${getNombrePais(pais)}</span>
      <span class="wordle-intento-arrow">${dir}</span>
      <span class="wordle-intento-dist">${formatearDistancia(dist)}</span>
      <span class="wordle-intento-badge">${incorrectLabel}</span>
    `;
    cont.appendChild(row);
  });
}

function getRegionLabel(region) {
  const map = { america_norte: currentLang==='en'?'North America':'América del Norte', america_sur: currentLang==='en'?'South America':'América del Sur', europa: currentLang==='en'?'Europe':'Europa', asia: 'Asia', africa: currentLang==='en'?'Africa':'África', oceania: currentLang==='en'?'Oceania':'Oceanía' };
  return map[region] || region;
}

function getPoblacionRango(n) {
  if (currentLang === 'en') { if(n<500000)return'<500K';if(n<1e6)return'500K-1M';if(n<5e6)return'1-5M';if(n<10e6)return'5-10M';if(n<50e6)return'10-50M';if(n<100e6)return'50-100M';if(n<500e6)return'100-500M';return'>500M'; }
  else { if(n<500000)return'<500 mil';if(n<1e6)return'500K-1M';if(n<5e6)return'1-5M';if(n<10e6)return'5-10M';if(n<50e6)return'10-50M';if(n<100e6)return'50-100M';if(n<500e6)return'100-500M';return'>500M'; }
}

// ── PROCESAR INTENTO ──
function procesarIntento() {
  if (wordleEstado.terminado) return;
  const input = $('wordle-input');
  const guess = input.value.trim();
  const paisDelDia = getPaisDelDia();
  const paisGuess = typeof buscarPaisPorInput === 'function' ? buscarPaisPorInput(guess) : PAISES.find(p => normalizarTexto(p.nombre) === normalizarTexto(guess));

  if (!guess || !paisGuess) { input.classList.add('shake'); setTimeout(() => input.classList.remove('shake'), 450); mostrarToast(typeof t==='function'?t('toast_pais_invalido'):'País no válido','wrong',1800); return; }
  if (wordleEstado.intentosNombres.includes(paisGuess.nombre)) { mostrarToast(typeof t==='function'?t('toast_ya_intentado'):'Ya intentado','wrong',1500); input.value=''; return; }

  if (paisGuess.id === paisDelDia.id) {
    wordleEstado.terminado = true; wordleEstado.gano = true; guardarEstadoDia();
    const stats = actualizarWordleStats(true);
    if (typeof playVictorySound === 'function') playVictorySound();
    setTimeout(() => mostrarResultadoWordle(true, stats), 400); return;
  }

  wordleEstado.intentosFallados++;
  wordleEstado.intentosNombres.push(paisGuess.nombre);
  input.value = '';
  const ac = $('wordle-autocomplete'); if(ac) ac.classList.remove('open');
  renderDots(); renderHistorial();
  const dh = $('wordle-dist-hint'); if(dh && wordleEstado.intentosFallados===1) dh.classList.add('visible');
  setTimeout(() => renderPistas(), 300);
  guardarEstadoDia();

  if (wordleEstado.intentosFallados >= WORDLE_MAX_INTENTOS) {
    wordleEstado.terminado = true; wordleEstado.gano = false; guardarEstadoDia();
    const stats = actualizarWordleStats(false);
    if (typeof playDefeatSound === 'function') playDefeatSound();
    setTimeout(() => mostrarResultadoWordle(false, stats), 600);
  }
}

function mostrarResultadoWordle(gano, stats) {
  const pais = getPaisDelDia();
  const res = $('wordle-resultado'); res.style.display = 'block';
  $('wordle-input-section').style.display = 'none';
  $('wordle-res-emoji').textContent = gano ? '🎉' : '😔';
  $('wordle-res-titulo').textContent = gano ? (typeof t==='function'?t('wordle_result_win'):'¡Lo adivinaste!') : (typeof t==='function'?t('wordle_result_lose_pre'):'Era ') + getNombrePais(pais);
  const intentos = wordleEstado.intentosFallados + (gano?1:0);
  $('wordle-res-sub').textContent = gano ? (typeof t==='function'?t('wordle_result_win_sub').replace('{n}',intentos).replace('{intento}',intentos===1?(typeof t==='function'?t('wordle_intento_sg'):'intento'):(typeof t==='function'?t('wordle_intento_pl'):'intentos')):`En ${intentos} intentos`) : (typeof t==='function'?t('wordle_result_lose_sub'):'Mañana habrá un nuevo país.');
  $('wordle-res-bandera').src = `https://flagcdn.com/w160/${pais.code}.png`;
  $('wstat-jugados').textContent = stats.jugados;
  $('wstat-ganados').textContent = stats.jugados>0?Math.round(stats.ganados/stats.jugados*100)+'%':'0%';
  $('wstat-racha').textContent = stats.rachaActual;
  $('wstat-max').textContent = stats.rachaMaxima;
  iniciarCountdown();
}

let wordleCountdownInterval = null;
function iniciarCountdown() {
  if (wordleCountdownInterval) clearInterval(wordleCountdownInterval);
  const update = () => {
    const now = new Date();
    const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    const diff = tomorrow - now;
    const h = Math.floor(diff/3600000); const m = Math.floor((diff%3600000)/60000); const s = Math.floor((diff%60000)/1000);
    const el = $('wordle-countdown'); if(el) el.textContent = `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
  };
  update();
  wordleCountdownInterval = setInterval(update, 1000);
}

// ── AUTOCOMPLETE ─
let acIndex = -1;
function renderAutocomplete(query) {
  const lista = $('wordle-autocomplete'); acIndex = -1;
  if (!lista) return;
  if (!query || query.length < 1) { lista.innerHTML=''; lista.classList.remove('open'); return; }
  const q = typeof normalizarTexto === 'function' ? normalizarTexto(query) : query.toLowerCase();
  if (!q) { lista.innerHTML=''; lista.classList.remove('open'); return; }
  const matches = PAISES.filter(p => {
    const nombres = typeof nombresBuscablesPais === 'function'
      ? nombresBuscablesPais(p)
      : [typeof normalizarTexto === 'function' ? normalizarTexto(p.nombre) : p.nombre.toLowerCase()];
    return nombres.some(n => n.startsWith(q));
  }).slice(0, 8);
  if (!matches.length) { lista.innerHTML=''; lista.classList.remove('open'); return; }
  lista.innerHTML = '';
  matches.forEach(p => {
    const li = document.createElement('li'); li.dataset.nombre = p.nombre;
    li.innerHTML = `<img src="https://flagcdn.com/w40/${p.code}.png" alt=""> ${typeof getNombrePais==='function'?getNombrePais(p):p.nombre}`;
    li.addEventListener('mousedown', e => { e.preventDefault(); $('wordle-input').value = typeof getNombrePais==='function'?getNombrePais(p):p.nombre; procesarIntento(); });
    lista.appendChild(li);
  });
  lista.classList.add('open');
}

function abrirWordle() {
  cargarEstadoDia();
  mostrarScreen('wordle');
  renderDots(); renderPistas(); renderHistorial();
  $('wordle-resultado').style.display = wordleEstado.terminado ? 'block' : 'none';
  $('wordle-input-section').style.display = wordleEstado.terminado ? 'none' : 'block';
  if (wordleEstado.terminado) { const stats = getWordleStats(); mostrarResultadoWordle(wordleEstado.gano, stats); }
  const dh = $('wordle-dist-hint'); if(dh) dh.classList.toggle('visible', wordleEstado.intentosFallados >= 1);
}

// ── INIT WORDLE LISTENERS ─
document.addEventListener('DOMContentLoaded', () => {
  const input = $('wordle-input');
  const btnAdiv = $('btn-wordle-adivinar');
  if (input) { input.addEventListener('input', () => renderAutocomplete(input.value)); input.addEventListener('keydown', e => { if(e.key==='Enter') procesarIntento(); }); }
  if (btnAdiv) btnAdiv.addEventListener('click', procesarIntento);
  const btnSalir = $('btn-salir-wordle'); if(btnSalir) btnSalir.addEventListener('click', abrirMenu);
  const btnMenu = $('btn-wordle-menu'); if(btnMenu) btnMenu.addEventListener('click', abrirWordle);
  const btnStats = $('btn-wordle-stats'); if(btnStats) btnStats.addEventListener('click', () => { const s=getWordleStats(); mostrarToast(typeof t==='function'?t('toast_stats').replace('{j}',s.jugados).replace('{pct}',s.jugados>0?Math.round(s.ganados/s.jugados*100):0).replace('{r}',s.rachaActual):`🎮 ${s.jugados} jugados`,'correct',3000); });
});