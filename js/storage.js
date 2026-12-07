// ============================================================
//  MAP QUIZ — Almacenamiento local (estadísticas)
// ============================================================
const STORAGE_KEYS = {
  STATS: 'mq_stats',
};

// Restos de versiones anteriores que incluían clasificaciones.
// Los borramos para no dejar datos huérfanos en el navegador.
(function limpiarRankingsAntiguos() {
  [
    'mq_ranking',
    'mq_ranking_local',
    'mq_ranking_cloud_cache',
    'mq_ranking_cloud_ts',
    'mq_ranking_version',
    'mq_ultimo_envio',
  ].forEach(key => localStorage.removeItem(key));
})();

// ── ESTADÍSTICAS ─────────────────────────────────────────────
function obtenerEstadisticas() {
  const defaults = {
    totalPartidas:  0,
    totalAciertos:  0,
    totalPreguntas: 0,
    rachaMaxima:    0,
    mejorPuntaje:   0,
    mejorPorModo:   {},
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
    stats.mejorPorModo = (guardado.mejorPorModo && typeof guardado.mejorPorModo === 'object')
      ? guardado.mejorPorModo : {};
    ['totalPartidas', 'totalAciertos', 'totalPreguntas', 'rachaMaxima', 'mejorPuntaje'].forEach(k => {
      const n = Math.trunc(Number(stats[k]));
      stats[k] = Number.isFinite(n) && n >= 0 ? n : 0;
    });
    Object.keys(stats.mejorPorModo).forEach(modo => {
      const n = Math.trunc(Number(stats.mejorPorModo[modo]));
      if (!Number.isFinite(n) || n < 0) delete stats.mejorPorModo[modo];
      else stats.mejorPorModo[modo] = n;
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
  if (!stats.mejorPorModo || typeof stats.mejorPorModo !== 'object') stats.mejorPorModo = {};
  const mejorPrevio = Math.trunc(Number(stats.mejorPorModo[modo])) || 0;
  if (puntaje > mejorPrevio) stats.mejorPorModo[modo] = puntaje;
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
  localStorage.removeItem(STORAGE_KEYS.STATS);
}
