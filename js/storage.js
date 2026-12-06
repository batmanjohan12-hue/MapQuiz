// ============================================================
//  MAP QUIZ — Almacenamiento (local + ranking compartido en la nube)
// ============================================================
const STORAGE_KEYS = {
  RANKING_LOCAL:    'mq_ranking_local',
  RANKING_CLOUD:    'mq_ranking_cloud_cache',
  RANKING_CLOUD_TS: 'mq_ranking_cloud_ts',
  STATS:            'mq_stats',
  ULTIMO_ENVIO:     'mq_ultimo_envio',
};

// ── CONFIGURACIÓN DE LA NUBE ─────────────────────────────────
// ⚠️ Esta clave viaja al navegador, así que es pública por diseño.
// Recomendado: crear una Access Key de JSONBin con permisos SOLO de
// "bins.read" y "bins.update" (sin create ni delete), y usarla aquí.
// Si algún día se filtra: bórrala en https://jsonbin.io/app/api-keys
// y genera otra.
const CLOUD_CONFIG = {
  BIN_ID:  '6a593334da38895dfe67bacb',
  API_KEY: '$2a$10$s3VSeizWonolyP.4JvAIl.0X0vqX6g4TA64ILwl.xP4t1oAl.Cne2',
  CACHE_TTL: 30 * 1000,
  MAX_ENTRADAS: 20,
  MAX_PUNTAJE: 1000000,
  MIN_MS_ENTRE_ENVIOS: 10000,
};
// Cambia a 'X-Access-Key' cuando crees la Access Key limitada.
const CLOUD_AUTH_HEADER = 'X-Master-Key';
const CLOUD_ENABLED = true;

// ── VALIDACIÓN ───────────────────────────────────────────────
// El ranking llega de una fuente pública: nunca nos fiamos de su forma.
const MODOS_VALIDOS = [
  'banderas', 'capitales', 'poblacion', 'banderas_inverso',
  'idiomas', 'idiomas_escritura', 'idiomas_audio',
];
const REGIONES_VALIDAS = ['mundo', 'america_norte', 'america_sur', 'europa', 'asia', 'africa', 'oceania'];

function limpiarTexto(valor, max) {
  return String(valor ?? '')
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .trim()
    .slice(0, max);
}

function normalizarEntrada(entry) {
  if (!entry || typeof entry !== 'object') return null;
  const nombre = limpiarTexto(entry.nombre, 20);
  if (!nombre) return null;
  const puntaje = Math.trunc(Number(entry.puntaje));
  if (!Number.isFinite(puntaje) || puntaje < 0 || puntaje > CLOUD_CONFIG.MAX_PUNTAJE) return null;
  const aciertos = Math.max(0, Math.min(999, Math.trunc(Number(entry.aciertos) || 0)));
  const total = Math.max(0, Math.min(999, Math.trunc(Number(entry.total) || 0)));
  return {
    nombre,
    puntaje,
    modo: MODOS_VALIDOS.includes(entry.modo) ? entry.modo : 'banderas',
    region: REGIONES_VALIDAS.includes(entry.region) ? entry.region : 'mundo',
    aciertos,
    total,
    fecha: limpiarTexto(entry.fecha, 24),
  };
}

function normalizarRanking(lista) {
  if (!Array.isArray(lista)) return [];
  return lista
    .map(normalizarEntrada)
    .filter(Boolean)
    .sort((a, b) => b.puntaje - a.puntaje)
    .slice(0, CLOUD_CONFIG.MAX_ENTRADAS);
}

// ── MIGRACIÓN ─────────────────────────────────────────────────
const RANKING_VERSION = '2';
(function limpiarDatosViejos() {
  const versionKey = 'mq_ranking_version';
  if (localStorage.getItem(versionKey) !== RANKING_VERSION) {
    localStorage.removeItem('mq_ranking');
    localStorage.removeItem(STORAGE_KEYS.RANKING_LOCAL);
    localStorage.removeItem(STORAGE_KEYS.RANKING_CLOUD);
    localStorage.removeItem(STORAGE_KEYS.RANKING_CLOUD_TS);
    localStorage.setItem(versionKey, RANKING_VERSION);
  }
})();

// ── NUBE ─────────────────────────────────────────────────────
async function subirRankingNube(ranking) {
  if (!CLOUD_ENABLED) return false;
  const datos = normalizarRanking(ranking);
  if (!datos.length) return false;
  try {
    const res = await fetch('https://api.jsonbin.io/v3/b/' + CLOUD_CONFIG.BIN_ID, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        [CLOUD_AUTH_HEADER]: CLOUD_CONFIG.API_KEY,
        'X-Bin-Versioning': 'false',
      },
      body: JSON.stringify({ ranking: datos }),
    });
    return res.ok;
  } catch(e) { return false; }
}

async function descargarRankingNube() {
  if (!CLOUD_ENABLED) return null;
  const ts  = parseInt(localStorage.getItem(STORAGE_KEYS.RANKING_CLOUD_TS) || '0', 10);
  if (Date.now() - ts < CLOUD_CONFIG.CACHE_TTL) {
    const cached = localStorage.getItem(STORAGE_KEYS.RANKING_CLOUD);
    if (cached) {
      try { return normalizarRanking(JSON.parse(cached)); } catch(e) { /* caché corrupta */ }
    }
  }
  try {
    const res = await fetch('https://api.jsonbin.io/v3/b/' + CLOUD_CONFIG.BIN_ID + '/latest', {
      headers: { [CLOUD_AUTH_HEADER]: CLOUD_CONFIG.API_KEY },
    });
    if (!res.ok) return null;
    const data = await res.json();
    const ranking = normalizarRanking(data?.record?.ranking);
    if (!ranking.length) {
      // El bin está vacío o corrupto: usamos el último ranking bueno conocido.
      const respaldo = localStorage.getItem(STORAGE_KEYS.RANKING_CLOUD);
      if (respaldo) {
        try { return normalizarRanking(JSON.parse(respaldo)); } catch(e) { /* respaldo corrupto */ }
      }
      return null;
    }
    localStorage.setItem(STORAGE_KEYS.RANKING_CLOUD, JSON.stringify(ranking));
    localStorage.setItem(STORAGE_KEYS.RANKING_CLOUD_TS, String(Date.now()));
    return ranking;
  } catch(e) { return null; }
}

// ── LOCAL ─────────────────────────────────────────────────────
function obtenerRankingLocal() {
  try {
    return normalizarRanking(JSON.parse(localStorage.getItem(STORAGE_KEYS.RANKING_LOCAL) || '[]'));
  } catch(e) { return []; }
}

function guardarRankingLocal(ranking) {
  localStorage.setItem(STORAGE_KEYS.RANKING_LOCAL, JSON.stringify(normalizarRanking(ranking)));
}

// ── API PÚBLICA ───────────────────────────────────────────────
async function guardarPuntaje({ nombre, puntaje, modo, region, aciertos, total }) {
  const locale = (typeof currentLang !== 'undefined' && currentLang === 'en') ? 'en-US' : 'es-ES';
  const entrada = normalizarEntrada({
    nombre, puntaje, modo, region, aciertos, total,
    fecha: new Date().toLocaleDateString(locale),
  });
  if (!entrada) return 0;

  let ranking = obtenerRankingLocal();
  if (CLOUD_ENABLED) {
    const nube = await descargarRankingNube();
    if (nube && nube.length > 0) ranking = nube;
  }
  ranking = normalizarRanking([...ranking, entrada]);
  guardarRankingLocal(ranking);

  // Límite anti-spam: no más de un envío a la nube cada X segundos.
  const ahora = Date.now();
  const ultimo = parseInt(localStorage.getItem(STORAGE_KEYS.ULTIMO_ENVIO) || '0', 10);
  if (CLOUD_ENABLED && ahora - ultimo >= CLOUD_CONFIG.MIN_MS_ENTRE_ENVIOS) {
    localStorage.setItem(STORAGE_KEYS.ULTIMO_ENVIO, String(ahora));
    const ok = await subirRankingNube(ranking);
    if (ok) {
      localStorage.setItem(STORAGE_KEYS.RANKING_CLOUD, JSON.stringify(ranking));
      localStorage.setItem(STORAGE_KEYS.RANKING_CLOUD_TS, String(Date.now()));
    }
  }
  return ranking.findIndex(e => e.nombre === entrada.nombre && e.puntaje === entrada.puntaje) + 1;
}

async function obtenerRankingAsync() {
  if (CLOUD_ENABLED) {
    const nube = await descargarRankingNube();
    if (nube && nube.length > 0) { guardarRankingLocal(nube); return nube; }
  }
  return obtenerRankingLocal();
}

function obtenerRanking() {
  if (CLOUD_ENABLED) {
    const cached = localStorage.getItem(STORAGE_KEYS.RANKING_CLOUD);
    if (cached) {
      try { return normalizarRanking(JSON.parse(cached)); } catch(e) { /* caché corrupta */ }
    }
  }
  return obtenerRankingLocal();
}

function obtenerRankingPorModo(modo) {
  return obtenerRanking().filter(e => e.modo === modo || modo === 'todos');
}

async function obtenerRankingPorModoAsync(modo) {
  const ranking = await obtenerRankingAsync();
  return ranking.filter(e => e.modo === modo || modo === 'todos');
}

// ── ESTADÍSTICAS ─────────────────────────────────────────────
function obtenerEstadisticas() {
  const defaults = {
    totalPartidas:  0,
    totalAciertos:  0,
    totalPreguntas: 0,
    rachaMaxima:    0,
    mejorPuntaje:   0,
    porModo: {
      banderas:  { aciertos: 0, preguntas: 0 },
      capitales: { aciertos: 0, preguntas: 0 },
      poblacion: { aciertos: 0, preguntas: 0 },
    },
    porRegion: {},
  };
  const raw = localStorage.getItem(STORAGE_KEYS.STATS);
  if (!raw) return defaults;
  try {
    const guardado = JSON.parse(raw);
    if (!guardado || typeof guardado !== 'object') return defaults;
    const stats = { ...defaults, ...guardado };
    // Una caché corrupta o de una versión antigua no debe romper la app.
    stats.porModo = (guardado.porModo && typeof guardado.porModo === 'object')
      ? guardado.porModo : { ...defaults.porModo };
    stats.porRegion = (guardado.porRegion && typeof guardado.porRegion === 'object')
      ? guardado.porRegion : {};
    ['totalPartidas', 'totalAciertos', 'totalPreguntas', 'rachaMaxima', 'mejorPuntaje'].forEach(k => {
      const n = Math.trunc(Number(stats[k]));
      stats[k] = Number.isFinite(n) && n >= 0 ? n : 0;
    });
    return stats;
  } catch (e) {
    return defaults;
  }
}

function actualizarEstadisticas({ modo, region, aciertos, total, racha, puntaje }) {
  const stats = obtenerEstadisticas();
  stats.totalPartidas++;
  stats.totalAciertos  += aciertos;
  stats.totalPreguntas += total;
  if (racha   > stats.rachaMaxima)  stats.rachaMaxima  = racha;
  if (puntaje > stats.mejorPuntaje) stats.mejorPuntaje = puntaje;
  if (!stats.porModo || typeof stats.porModo !== 'object') stats.porModo = {};
  if (!stats.porModo[modo]) stats.porModo[modo] = { aciertos: 0, preguntas: 0 };
  stats.porModo[modo].aciertos  += aciertos;
  stats.porModo[modo].preguntas += total;
  if (region && region !== 'mundo') {
    if (!stats.porRegion) stats.porRegion = {};
    if (!stats.porRegion[region]) stats.porRegion[region] = { aciertos: 0, total: 0 };
    stats.porRegion[region].aciertos += aciertos;
    stats.porRegion[region].total    += total;
  } else if (region === 'mundo') {
    if (!stats.porRegion) stats.porRegion = {};
  }
  localStorage.setItem(STORAGE_KEYS.STATS, JSON.stringify(stats));
}

function limpiarDatos() {
  localStorage.removeItem(STORAGE_KEYS.RANKING_LOCAL);
  localStorage.removeItem(STORAGE_KEYS.RANKING_CLOUD);
  localStorage.removeItem(STORAGE_KEYS.RANKING_CLOUD_TS);
  localStorage.removeItem(STORAGE_KEYS.ULTIMO_ENVIO);
  localStorage.removeItem(STORAGE_KEYS.STATS);
}