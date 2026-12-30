// ============================================================
//  MAP QUIZ — Controlador principal de la aplicación
// ============================================================

// ── Estado global ─────────────────────────────────────────
let juegoActual = null;
let modoSeleccionado = 'banderas';
let regionSeleccionada = 'mundo';
let formatoSeleccionado = 'clasico';
// ── Versión de la aplicación ──
const APP_VERSION = '2.2.1';

// ── Referencia a elementos DOM ─────────────────────────────
const $ = id => document.getElementById(id);
let screens = {};

function abrirMenu() {
  refrescarMenu();
  mostrarScreen('menu');
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
//  NORMALIZACIÓN I18N
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

function normalizarTexto(texto) {
  if (!texto) return "";
  return texto.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
}

function nombresBuscablesPais(pais) {
  if (!pais) return [];
  const nombres = [pais.nombre, pais.nombreEn];
  if (typeof TRADUCCIONES_PAISES !== 'undefined') nombres.push(TRADUCCIONES_PAISES[pais.nombre]);
  if (Array.isArray(pais.alias)) nombres.push(...pais.alias);
  return [...new Set(nombres.filter(Boolean).map(normalizarTexto))];
}

function buscarPaisPorInput(input) {
  if (!input) return null;
  const inputNorm = normalizarTexto(input);
  if (!inputNorm) return null;

  // 1) Coincidencia exacta (español, inglés o alias).
  const exacto = PAISES.find(p => nombresBuscablesPais(p).includes(inputNorm));
  if (exacto) return exacto;

  // 2) Prefijo, pero solo con 2+ letras: "a" no debería valer como país.
  if (inputNorm.length < 2) return null;
  return PAISES.find(p => nombresBuscablesPais(p).some(n => n.startsWith(inputNorm)));
}

function getNombrePais(pais) {
  if (!pais) return '';
  if (currentLang === 'en') {
    return TRADUCCIONES_PAISES[pais.nombre] || pais.nombre;
  }
  return pais.nombre;
}

function getNombreCapital(pais) {
  if (!pais) return '';
  if (currentLang === 'en') {
    return TRADUCCIONES_CAPITALES[pais.capital] || pais.capital;
  }
  return pais.capital;
}

// ── SONIDOS ──────────────────────────────────────────────
let soundMuted = localStorage.getItem('mq_muted') === 'true';
const sounds = {
  correct: new Audio('audio/sonido_de_acierto.mp3'),
  wrong: new Audio('audio/sonido_de_fallo.mp3'),
  tick: new Audio('audio/tick.mp3'),
  timeout: new Audio('audio/timeout.mp3'),
  victory: new Audio('audio/victory.mp3'),
  defeat: new Audio('audio/defeat.mp3')
};
sounds.tick.volume = 1.0;
sounds.correct.volume = 0.5;
sounds.wrong.volume = 0.5;
sounds.timeout.volume = 0.4;
sounds.victory.volume = 0.4;
sounds.defeat.volume = 0.25;

function playSound(type) {
  if (soundMuted) return;
  try {
    const audio = sounds[type];
    if (audio) { audio.currentTime = 0; audio.play().catch(e => console.log('Audio autoplay blocked', e)); }
  } catch(e) {}
}
function playCorrectSound() { playSound('correct'); }
function playWrongSound() { playSound('wrong'); }
function playWarningSound() { playSound('tick'); }
function playVictorySound() { playSound('victory'); }
function playDefeatSound() { playSound('defeat'); }

function toggleMute() {
  soundMuted = !soundMuted;
  localStorage.setItem('mq_muted', soundMuted);
  actualizarMuteUI();
}

function actualizarMuteUI() {
  const btns = [$('btn-mute'), $('btn-mute-game')];
  btns.forEach(btn => {
    if (btn) {
      btn.textContent = soundMuted ? '🔇' : '🔊';
      btn.classList.toggle('muted', soundMuted);
    }
  });
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
//  NAVEGACIÓN
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

function mostrarScreen(nombre) {
  // Al salir del Wordle no hace falta seguir actualizando su cuenta atrás.
  if (nombre !== 'wordle' && typeof wordleCountdownInterval !== 'undefined' && wordleCountdownInterval) {
    clearInterval(wordleCountdownInterval);
    wordleCountdownInterval = null;
  }
  Object.values(screens).forEach(s => s.classList.remove('active'));
  screens[nombre].classList.add('active');
  window.scrollTo(0, 0);
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
//  MENÚ PRINCIPAL
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

let curiosidadInterval;

function inicializarPanelesLaterales() {
  // 1. Curiosidades
  try {
    const lista = (currentLang === 'en' && typeof CURIOSIDADES_EN !== 'undefined') ? CURIOSIDADES_EN : CURIOSIDADES;
    const rotarCuriosidad = () => {
      const el = $('curiosidad-texto');
      if (!el || !lista || !lista.length) return;
      el.textContent = '"' + lista[Math.floor(Math.random() * lista.length)] + '"';
    };
    rotarCuriosidad();
    if (curiosidadInterval) clearInterval(curiosidadInterval);
    curiosidadInterval = setInterval(rotarCuriosidad, 8000);
  } catch (e) { console.warn('[paneles] curiosidades:', e); }

  // 2. País del Día (distinto al país de GeoWordle)
  try {
    const pd = typeof getPaisDelDiaPanel === 'function' ? getPaisDelDiaPanel() : null;
    if (pd) {
      const nombre  = (currentLang === 'en' && typeof TRADUCCIONES_PAISES !== 'undefined' && TRADUCCIONES_PAISES[pd.nombre]) ? TRADUCCIONES_PAISES[pd.nombre] : pd.nombre;
      const capital = (currentLang === 'en' && typeof TRADUCCIONES_CAPITALES !== 'undefined' && TRADUCCIONES_CAPITALES[pd.capital]) ? TRADUCCIONES_CAPITALES[pd.capital] : pd.capital;
      if ($('pd-bandera'))  $('pd-bandera').src = 'flags/w160/' + pd.code + '.png';
      if ($('pd-nombre'))   $('pd-nombre').textContent = nombre;
      if ($('pd-capital'))  $('pd-capital').textContent = '🏙️ ' + capital;
      if ($('pd-poblacion')) $('pd-poblacion').textContent = '👥 ' + (pd.poblacion / 1000000).toFixed(1) + (currentLang === 'en' ? ' M inh.' : ' M hab.');
    }
  } catch (e) { console.warn('[paneles] pais del dia:', e); }

  // 3. Mejor puntaje por modo
  actualizarMejorPorModo();
}

function actualizarQuickStats() {
  const stats = obtenerEstadisticas();
  const locale = currentLang === 'en' ? 'en-US' : 'es-ES';
  $('qs-partidas').textContent = stats.totalPartidas;
  $('qs-aciertos').textContent = stats.totalAciertos;
  $('qs-best').textContent = stats.mejorPuntaje.toLocaleString(locale);
  $('qs-racha').textContent = stats.rachaMaxima;
}

function actualizarMejorPorModo() {
  const container = $('mejor-por-modo');
  if (!container) return;
  const stats = obtenerEstadisticas();
  const locale = currentLang === 'en' ? 'en-US' : 'es-ES';
  const modos = [
    { id: 'banderas', emoji: '🚩' },
    { id: 'capitales', emoji: '🏛️' },
    { id: 'poblacion', emoji: '👥' },
    { id: 'banderas_inverso', emoji: '🔄' },
    { id: 'idiomas_escritura', emoji: '✍️' },
    { id: 'idiomas_audio', emoji: '🔊' },
  ];
  container.innerHTML = '';
  const conMarca = modos.filter(m => (stats.mejorPorModo?.[m.id] || 0) > 0);
  if (!conMarca.length) {
    const vacio = document.createElement('div');
    vacio.className = 'best-modes-empty';
    vacio.textContent = t('no_best_yet');
    container.appendChild(vacio);
    return;
  }
  conMarca.forEach(m => {
    const fila = document.createElement('div');
    fila.className = 'best-mode-row';
    const nombre = document.createElement('span');
    nombre.className = 'best-mode-name';
    nombre.textContent = `${m.emoji} ${tModo(m.id)}`;
    const puntos = document.createElement('span');
    puntos.className = 'best-mode-score';
    puntos.textContent = stats.mejorPorModo[m.id].toLocaleString(locale);
    fila.append(nombre, puntos);
    container.appendChild(fila);
  });
}

function actualizarProgresoRegiones() {
  const stats = obtenerEstadisticas();
  const container = $('region-progress-list');
  if (!container) return;
  const regiones = [
    { id: 'america_norte', emoji: '🌎', label: tRegion('america_norte') },
    { id: 'america_sur', emoji: '🌎', label: tRegion('america_sur') },
    { id: 'europa', emoji: '🌍', label: tRegion('europa') },
    { id: 'asia', emoji: '🌏', label: tRegion('asia') },
    { id: 'africa', emoji: '🌍', label: tRegion('africa') },
    { id: 'oceania', emoji: '🌏', label: tRegion('oceania') },
  ];
  container.innerHTML = '';
  regiones.forEach(r => {
    const regionStats = stats.porRegion?.[r.id];
    const aciertos = regionStats?.aciertos || 0;
    const total = regionStats?.total || 0;
    const pct = total > 0 ? Math.round((aciertos / total) * 100) : 0;
    const item = document.createElement('div');
    item.className = 'region-progress-item';
    item.innerHTML = `<div class="region-progress-header"><span class="region-progress-name">${r.emoji} ${r.label}</span><span class="region-progress-pct">${pct > 0 ? pct + '%' : '—'}</span></div><div class="region-progress-bar-track"><div class="region-progress-bar-fill" style="width:${pct}%"></div></div>`;
    container.appendChild(item);
  });
}

function actualizarWordleWidget() {
  const stats = typeof getWordleStats === 'function' ? getWordleStats() : null;
  if (!stats) return;
  const elRacha = $('ww-racha');
  const elMax = $('ww-max');
  const elJugados = $('ww-jugados');
  const elGanados = $('ww-ganados');
  const elHoy = $('ww-estado-hoy');
  if (elRacha) elRacha.textContent = stats.rachaActual;
  if (elMax) elMax.textContent = stats.rachaMaxima;
  if (elJugados) elJugados.textContent = stats.jugados;
  if (elGanados) elGanados.textContent = stats.jugados > 0 ? Math.round((stats.ganados / stats.jugados) * 100) + '%' : '0%';
  if (elHoy) {
    const WORDLE_STORAGE_KEY = 'mq_wordle_estado';
    const raw = localStorage.getItem(WORDLE_STORAGE_KEY);
    const hoy = typeof getDiaActual === 'function'
      ? getDiaActual()
      : new Date().toISOString().slice(0, 10);
    let jugadoHoy = false;
    let ganoHoy = false;
    if (raw) {
      try {
        const estado = JSON.parse(raw);
        if (estado.dia === hoy && estado.terminado) { jugadoHoy = true; ganoHoy = estado.gano; }
      } catch(e) {}
    }
    if (jugadoHoy) {
      elHoy.className = 'wordle-jugado-hoy jugado';
      elHoy.textContent = ganoHoy ? t('played_won') : t('played_lost');
      elHoy.style.cursor = 'default';
    } else {
      elHoy.className = 'wordle-jugado-hoy pendiente';
      elHoy.textContent = t('play_today');
      elHoy.onclick = () => { if (typeof abrirWordle === 'function') abrirWordle(); };
    }
  }
}

function refrescarMenu() {
  actualizarQuickStats();
  actualizarMejorPorModo();
  actualizarProgresoRegiones();
  actualizarWordleWidget();
  document.querySelectorAll('.region-pill').forEach(p => { p.classList.toggle('selected', p.dataset.region === regionSeleccionada); });
  document.querySelectorAll('.modo-card').forEach(c => {
    c.classList.remove('selected');
    c.querySelectorAll('.formato-pill').forEach(p => p.classList.remove('active'));
    const wrap = c.querySelector('.formato-inline-wrap');
    if (wrap) wrap.style.height = '0';
    const fila = c.querySelector('.modo-card-main');
    if (fila) fila.setAttribute('aria-expanded', 'false');
    const innerFmt = c.querySelector('.formato-inline');
    if (innerFmt) innerFmt.inert = true;
  });
}

function inicializarMenu() { refrescarMenu(); }

function inicializarAcordeonesMovil() {
  [{ btn: 'acc-left-btn', body: 'acc-left-body' }, { btn: 'acc-right-btn', body: 'acc-right-body' }].forEach(({ btn, body }) => {
    const btnEl = $(btn); const bodyEl = $(body);
    if (!btnEl || !bodyEl) return;
    btnEl.addEventListener('click', () => {
      const isOpen = bodyEl.classList.contains('open');
      bodyEl.classList.toggle('open', !isOpen);
      btnEl.classList.toggle('open', !isOpen);
      btnEl.setAttribute('aria-expanded', String(!isOpen));
    });
  });
}

function setAlturaFormato(card, abrir) {
  const wrap = card.querySelector('.formato-inline-wrap');
  const inner = card.querySelector('.formato-inline');
  if (!wrap || !inner) return;
  inner.inert = !abrir;
  if (abrir) {
    wrap.style.height = 'auto';
    const h = inner.scrollHeight + 'px';
    wrap.style.height = '0';
    wrap.offsetHeight;
    wrap.style.height = h;
    wrap.addEventListener('transitionend', () => { wrap.style.height = 'auto'; }, { once: true });
  } else {
    wrap.style.height = wrap.scrollHeight + 'px';
    wrap.offsetHeight;
    wrap.style.height = '0';
  }
}

function iniciarDesdeTarjeta(card) {
  const pill = card.querySelector('.formato-pill.active') || card.querySelector('.formato-pill');
  if (!pill) return;
  const paises = getPaisesPorRegion(regionSeleccionada);
  if (paises.length < 4) { mostrarToast(t('toast_no_paises'), 'wrong', 2500); return; }
  modoSeleccionado = card.dataset.modo;
  formatoSeleccionado = pill.dataset.formato;
  iniciarJuego(modoSeleccionado, regionSeleccionada);
}

function inicializarMenuListeners() {
  document.querySelectorAll('.modo-card').forEach(card => {
    if (card.id === 'modo-idiomas') return;
    const mainRow = card.querySelector('.modo-card-main');
    if (!mainRow) return;

    const nombre = card.querySelector('.modo-nombre');
    mainRow.setAttribute('role', 'button');
    mainRow.setAttribute('tabindex', '0');
    mainRow.setAttribute('aria-expanded', 'false');
    if (nombre) mainRow.setAttribute('aria-label', nombre.textContent.trim());

    const formatoInner = card.querySelector('.formato-inline');
    if (formatoInner && !card.classList.contains('selected')) formatoInner.inert = true;

    const alternar = () => {
      const yaSeleccionada = card.classList.contains('selected');
      document.querySelectorAll('.modo-card').forEach(c => {
        if (c.classList.contains('selected')) {
          c.classList.remove('selected');
          const fila = c.querySelector('.modo-card-main');
          if (fila) fila.setAttribute('aria-expanded', 'false');
          setAlturaFormato(c, false);
        }
      });
      if (!yaSeleccionada) {
        card.classList.add('selected');
        mainRow.setAttribute('aria-expanded', 'true');
        modoSeleccionado = card.dataset.modo;
        setAlturaFormato(card, true);
      }
    };

    mainRow.addEventListener('click', alternar);
    mainRow.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); alternar(); }
    });

    const arrow = card.querySelector('.modo-arrow');
    if (arrow) {
      arrow.title = t('play_now');
      arrow.setAttribute('aria-hidden', 'true');
      arrow.addEventListener('click', e => {
        e.stopPropagation();
        iniciarDesdeTarjeta(card);
      });
    }

    card.querySelectorAll('.formato-pill').forEach(pill => {
      pill.addEventListener('click', e => {
        e.stopPropagation();
        formatoSeleccionado = pill.dataset.formato;
        const paises = getPaisesPorRegion(regionSeleccionada);
        if (paises.length < 4) { mostrarToast(t('toast_no_paises'), 'wrong', 2500); return; }
        card.querySelectorAll('.formato-pill').forEach(p => p.classList.remove('active'));
        pill.classList.add('active');
        setTimeout(() => iniciarJuego(modoSeleccionado, regionSeleccionada), 180);
      });
    });
  });
  document.querySelectorAll('.region-pill').forEach(pill => {
    pill.addEventListener('click', () => {
      const region = pill.dataset.region;
      const count = getPaisesPorRegion(region).length;
      if (count < 4) { mostrarToast(t('toast_pocos').replace('{n}', count), 'wrong', 2000); return; }
      document.querySelectorAll('.region-pill').forEach(p => p.classList.remove('selected'));
      pill.classList.add('selected');
      regionSeleccionada = region;
    });
  });
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
//  LÓGICA DE JUEGO
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

function detenerJuegoActual() {
  if (juegoActual) { juegoActual.detenerTimer(); juegoActual = null; }
  if (typeof idiomasJuego !== 'undefined' && idiomasJuego) { idiomasJuego.detenerTimer(); idiomasJuego = null; }
  if (typeof detenerAudio === 'function') detenerAudio();
  if (sounds.tick) { sounds.tick.pause(); sounds.tick.currentTime = 0; }
  const fill = $('timer-fill'); const numEl = $('timer-num');
  if (fill) { fill.style.width = '100%'; fill.classList.remove('medium', 'low'); }
  if (numEl) { numEl.textContent = CONFIG.TIEMPO_POR_PREGUNTA; numEl.classList.remove('low'); }
  const progFill = $('progress-fill'); const progLabel = $('progress-label');
  if (progFill) progFill.style.width = '0%';
  if (progLabel) progLabel.textContent = '0 / 10';
}

function iniciarJuego(modo, region) {
  detenerJuegoActual();
  _ultimoSubModoIdiomas = null;
  juegoActual = new MapQuizGame(modo, region, formatoSeleccionado);
  mostrarScreen('game');
  actualizarHUD();
  siguientePregunta();
}

function siguientePregunta() {
  if (!juegoActual) return;
  const juego = juegoActual;
  if (juego.terminado) {
    // Si el jugador sale o empieza otra partida en estos 600 ms, no mostramos
    // los resultados de la partida anterior sobre la nueva.
    setTimeout(() => { if (juegoActual === juego) mostrarResultados(); }, 600);
    return;
  }
  const pregunta = juegoActual.generarPregunta();
  renderizarPregunta(pregunta);
  actualizarProgreso();
  juegoActual.iniciarTimer((seg) => actualizarTimer(seg), () => { onTiempoAgotado(); });
}

function renderizarPregunta(pregunta) {
  const area = $('game-area-content');
  area.innerHTML = '';
  area.style.animation = 'none';
  void area.offsetWidth;
  area.style.animation = '';
  const card = document.createElement('div');
  card.className = 'question-card';
  const pregLabel = currentLang === 'en' ? 'Question' : 'Pregunta';
  const ofLabel = currentLang === 'en' ? 'of' : 'de';
  const badgeText = juegoActual.formato === 'clasico' ? `${pregLabel} ${juegoActual.preguntaActual + 1} ${ofLabel} ${juegoActual.totalPreguntas}` : `${pregLabel} ${juegoActual.preguntaActual + 1}`;
  const badge = `<p class="q-badge">${badgeText}</p>`;
  const texto = `<p class="q-text">${pregunta.texto}</p>`;
  let displayHTML = '';
  if (pregunta.tipo !== 'poblacion' && pregunta.tipo !== 'banderas_inverso' && pregunta.display) {
    displayHTML = `<div class="q-display"><img src="flags/w160/${pregunta.display}.png" alt="Bandera" class="flag-img-large" /></div>`;
  }
  card.innerHTML = badge + texto + displayHTML;
  area.appendChild(card);
  if (pregunta.tipo === 'poblacion') renderizarOpcionesPoblacion(pregunta, area);
  else if (pregunta.tipo === 'banderas_inverso') renderizarOpcionesBanderasInverso(pregunta, area);
  else renderizarOpcionesEstandar(pregunta, area);
}

function renderizarOpcionesBanderasInverso(pregunta, area) {
  const grid = document.createElement('div');
  grid.className = 'options-grid quad';
  pregunta.opciones.forEach(opcion => {
    const btn = document.createElement('button');
    btn.className = 'opt-btn';
    btn.style.padding = '8px';
    btn.innerHTML = `<img src="flags/w160/${opcion}.png" alt="Bandera" class="flag-img-opt" />`;
    btn.dataset.valor = opcion;
    btn.addEventListener('click', () => procesarRespuesta(opcion, btn));
    grid.appendChild(btn);
  });
  area.appendChild(grid);
}

function renderizarOpcionesEstandar(pregunta, area) {
  const grid = document.createElement('div');
  grid.className = 'options-grid quad';
  pregunta.opciones.forEach(opcion => {
    const btn = document.createElement('button');
    btn.className = 'opt-btn';
    btn.textContent = opcion;
    btn.dataset.valor = opcion;
    btn.addEventListener('click', () => procesarRespuesta(opcion, btn));
    grid.appendChild(btn);
  });
  area.appendChild(grid);
}

function renderizarOpcionesPoblacion(pregunta, area) {
  const grid = document.createElement('div');
  grid.className = 'options-grid duo';
  pregunta.opciones.forEach(pais => {
    const btn = document.createElement('button');
    btn.className = 'pop-btn';
    const regionLabel = tRegion(pais.region);
    btn.innerHTML = `<span class="pop-flag"><img src="flags/w40/${pais.code}.png" alt="Bandera" class="flag-img-small" /></span><span>${getNombrePais(pais)}</span><span style="font-size:.75rem;color:var(--text-muted);font-weight:400">${regionLabel}</span>`;
    btn.dataset.valor = getNombrePais(pais);
    btn.addEventListener('click', () => procesarRespuesta(getNombrePais(pais), btn));
    grid.appendChild(btn);
  });
  area.appendChild(grid);
}

function procesarRespuesta(opcion, btnClicado) {
  const juego = juegoActual;
  if (!juego || juego.respondida) return;
  const resultado = juego.responder(opcion);
  const correcto = resultado.correcto;
  const esPoblacion = juego.pregunta.tipo === 'poblacion';
  const selector = esPoblacion ? '.pop-btn' : '.opt-btn';
  document.querySelectorAll(selector).forEach(btn => {
    btn.disabled = true;
    const valor = btn.dataset.valor;
    if (valor === juego.pregunta.correcto) {
      btn.classList.add('correct');
      if (esPoblacion) {
        const paisObj = juego.pregunta.opciones.find(p => getNombrePais(p) === valor);
        if (paisObj) {
          const popSpan = document.createElement('div');
          popSpan.style.marginTop = '8px';
          popSpan.style.fontWeight = 'bold';
          const locale = currentLang === 'en' ? 'en-US' : 'es-ES';
          popSpan.innerHTML = `👥 ${paisObj.poblacion.toLocaleString(locale)}`;
          btn.appendChild(popSpan);
        }
      }
    } else if (btn === btnClicado && !correcto) { btn.classList.add('wrong'); }
    else { btn.classList.add('dim'); }
  });
  if (correcto) {
    playSound('correct');
    mostrarToast(t('toast_correct_pts').replace('{pts}', resultado.puntos), 'correct', 900);
    mostrarPuntosFlotantes(resultado.puntos, btnClicado);
  } else {
    playSound('wrong');
    mostrarToast(t('toasts_wrong') + ' 💔', 'wrong', 900);
  }
  actualizarHUD(resultado);
  actualizarProgreso();
  setTimeout(() => { if (juegoActual === juego) siguientePregunta(); }, correcto ? 1200 : 1600);
}

function onTiempoAgotado() {
  const juego = juegoActual;
  if (!juego || juego.respondida) return;
  playSound('timeout');
  const resultado = juego.tiempoAgotado();
  const esPoblacion = juego.pregunta.tipo === 'poblacion';
  const selector = esPoblacion ? '.pop-btn' : '.opt-btn';
  document.querySelectorAll(selector).forEach(btn => {
    btn.disabled = true;
    if (btn.dataset.valor === juego.pregunta.correcto) btn.classList.add('correct');
    else btn.classList.add('dim');
  });
  const timeoutMsg = currentLang === 'en' ? '⏰ Time\'s up!' : '⏰ ¡Tiempo agotado!';
  mostrarToast(timeoutMsg, 'wrong', 1000);
  actualizarHUD(resultado);
  actualizarProgreso();
  setTimeout(() => {
    if (juegoActual !== juego) return;
    if (juego.terminado) mostrarResultados(); else siguientePregunta();
  }, 1600);
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
//  HUD
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

function actualizarHUD(resultado) {
  const scoreEl = $('hud-score');
  const locale = currentLang === 'en' ? 'en-US' : 'es-ES';
  scoreEl.textContent = (juegoActual?.puntaje ?? 0).toLocaleString(locale);
  scoreEl.style.transform = 'scale(1.15)';
  setTimeout(() => scoreEl.style.transform = '', 200);
  const livesEl = $('hud-lives');
  if (juegoActual?.formato === 'contrareloj') { livesEl.innerHTML = ''; }
  else {
    const vidas = juegoActual?.vidas ?? CONFIG.VIDAS_INICIALES;
    const total = CONFIG.VIDAS_INICIALES;
    livesEl.innerHTML = '';
    for (let i = 0; i < total; i++) {
      const h = document.createElement('span');
      h.className = 'life-heart' + (i >= vidas ? ' lost' : '');
      h.textContent = '❤️';
      if (resultado && !resultado.correcto && i === vidas) h.classList.add('pulse');
      livesEl.appendChild(h);
    }
  }
  const racha = juegoActual?.racha ?? 0;
  const streakEl = $('hud-streak'); const streakNum = $('streak-num');
  if (racha >= 2) { streakEl.classList.add('visible'); streakNum.textContent = racha; }
  else { streakEl.classList.remove('visible'); }
  if (juegoActual) {
    const formatoLabel = tFormato(juegoActual.formato);
    $('game-modo-label').textContent = `${MODOS[juegoActual.modo]?.emoji || '🤣'} ${tModo(juegoActual.modo)} (${formatoLabel}) · ${tRegion(juegoActual.region)}`;
  }
}

function actualizarTimer(segundos) {
  const fill = $('timer-fill'); const numEl = $('timer-num');
  const isCR = juegoActual?.formato === 'contrareloj';
  const total = isCR ? 60 : CONFIG.TIEMPO_POR_PREGUNTA;
  const pct = Math.min((segundos / total) * 100, 100);
  fill.style.width = pct + '%';
  numEl.textContent = segundos;
  fill.classList.remove('medium', 'low');
  numEl.classList.remove('low');
  if (pct <= 30) {
    fill.classList.add('low'); numEl.classList.add('low');
    if (segundos > 0 && segundos <= 5 && juegoActual && !juegoActual.respondida) playWarningSound();
  } else if (pct <= 55) { fill.classList.add('medium'); }
}

function actualizarProgreso() {
  const pregNum = juegoActual.preguntaActual;
  const total = juegoActual.totalPreguntas;
  const progressFill = $('progress-fill');
  const progressLabel = $('progress-label');
  const aciertosLabel = currentLang === 'en' ? 'Hits' : 'Aciertos';
  const preguntaLabel = currentLang === 'en' ? 'Question' : 'Pregunta';
  if (juegoActual.formato === 'clasico') {
    const pct = (pregNum / total) * 100;
    progressFill.style.width = pct + '%';
    progressFill.style.background = '';
    progressLabel.textContent = `${pregNum} / ${total}`;
  } else if (juegoActual.formato === 'supervivencia') {
    progressFill.style.width = '100%';
    progressFill.style.background = 'var(--success)';
    progressLabel.textContent = `${preguntaLabel} ${pregNum + 1} · ${aciertosLabel}: ${juegoActual.aciertos}`;
  } else if (juegoActual.formato === 'contrareloj') {
    progressFill.style.width = '100%';
    progressFill.style.background = 'var(--warning)';
    progressLabel.textContent = `${aciertosLabel}: ${juegoActual.aciertos}`;
  }
  if (juegoActual.formato !== 'contrareloj') actualizarTimer(CONFIG.TIEMPO_POR_PREGUNTA);
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
//  RESULTADOS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

function mostrarResultados() {
  if (!juegoActual || juegoActual._resultadosMostrados) return;
  juegoActual._resultadosMostrados = true;
  juegoActual.detenerTimer();
  const r = juegoActual.obtenerResumen();
  const statsPrevia = obtenerEstadisticas();
  const mejorPrevioModo = statsPrevia.mejorPorModo?.[r.modo] || 0;
  actualizarEstadisticas(r);
  let emoji, titulo, sub;
  const pct = r.porcentaje;
  if (pct === 100) { emoji='🏆'; titulo=t('res_perfecto'); sub=t('res_perfecto_sub'); }
  else if (pct >= 80) { emoji='🌟'; titulo=t('res_excelente'); sub=t('res_excelente_sub'); }
  else if (pct >= 60) { emoji='👏'; titulo=t('res_bien'); sub=t('res_bien_sub'); }
  else if (pct >= 40) { emoji='🙂'; titulo=t('res_mejorar'); sub=t('res_mejorar_sub'); }
  else { emoji='😅'; titulo=t('res_estudiar'); sub=t('res_estudiar_sub'); }
  if (r.formato !== 'contrareloj' && r.vidas <= 0 && r.aciertos < r.total) { emoji = '💔'; titulo = t('res_sin_vidas'); sub = t('res_sin_vidas_sub'); }
  $('res-emoji').textContent = emoji;
  $('res-title').textContent = titulo;
  $('res-sub').textContent = sub;
  const locale = currentLang === 'en' ? 'en-US' : 'es-ES';
  $('res-score-val').textContent = r.puntaje.toLocaleString(locale);
  const formatoLabel = tFormato(r.formato);
  $('res-modo').textContent = `${tModo(r.modo)} (${formatoLabel}) · ${tRegion(r.region)}`;
  $('res-stat-aciertos').textContent = `${r.aciertos}/${r.total}`;
  $('res-stat-pct').textContent = `${r.porcentaje}%`;
  $('res-stat-racha').textContent = r.racha;
  $('res-stat-puntaje').textContent = Math.max(r.puntaje, mejorPrevioModo).toLocaleString(locale);
  const esMejorPuntaje = r.puntaje > mejorPrevioModo && r.puntaje > 0;
  if (pct === 100 || esMejorPuntaje) {
    playVictorySound();
    if (typeof confetti === 'function') confetti({ particleCount: 150, spread: 80, origin: { y: 0.6 } });
  } else {
    if (r.formato !== 'contrareloj' && r.vidas <= 0) playDefeatSound();
    else playVictorySound();
  }
  const historyList = $('history-list');
  historyList.innerHTML = '';
  const content = $('history-content');
  const wrapper = $('history-accordion');
  content.style.maxHeight = '0px';
  wrapper.classList.remove('open');
  const respLabel = currentLang === 'en' ? 'Answer' : 'Respuesta';
  const correctRespLabel = currentLang === 'en' ? 'Correct answer' : 'Respuesta correcta';
  const timeoutLabel = currentLang === 'en' ? 'Time out' : 'Tiempo agotado';
  r.historial.forEach((item, index) => {
    const li = document.createElement('li');
    li.className = `history-item ${item.correcto ? 'correct' : 'wrong'}`;
    const statusText = item.correcto ? t('correct_hist') : t('wrong_hist');
    let answersHTML = '';
    if (item.correcto) answersHTML = `${respLabel}: <span class="hl">${item.respuestaCorrecta}</span>`;
    else {
      if (item.opcionSeleccionada === '__tiempo_agotado__') answersHTML = `<span class="hl-wrong">${timeoutLabel}</span> ${correctRespLabel}: <span class="hl">${item.respuestaCorrecta}</span>`;
      else answersHTML = `<span class="hl-wrong">${item.opcionSeleccionada}</span> ${correctRespLabel}: <span class="hl">${item.respuestaCorrecta}</span>`;
    }
    li.innerHTML = `<div class="history-item-header"><span class="history-item-q">#${index + 1}. ${item.preguntaTexto}</span><span class="history-item-status">${statusText}</span></div><div class="history-item-a">${answersHTML}</div>`;
    historyList.appendChild(li);
  });
  mostrarScreen('results');
  animarNumero($('res-score-val'), 0, r.puntaje, 800);
}

function mostrarResultadosConResumen(r) {
  const statsPrevia = obtenerEstadisticas();
  const mejorPrevioModo = statsPrevia.mejorPorModo?.[r.modo] || 0;
  actualizarEstadisticas(r);
  const pct = r.porcentaje;
  let emoji, titulo, sub;
  if (pct === 100) { emoji='🏆'; titulo=t('res_perfecto'); sub=t('res_id_perfecto_sub'); }
  else if (pct >= 80) { emoji='🌟'; titulo=t('res_excelente'); sub=t('res_id_excelente_sub'); }
  else if (pct >= 60) { emoji='👏'; titulo=t('res_bien'); sub=t('res_id_bien_sub'); }
  else if (pct >= 40) { emoji='🙂'; titulo=t('res_mejorar'); sub=t('res_id_mejorar_sub'); }
  else { emoji='😅'; titulo=t('res_id_practicar'); sub=t('res_id_practicar_sub'); }
  $('res-emoji').textContent = emoji;
  $('res-title').textContent = titulo;
  $('res-sub').textContent = sub;
  const locale = currentLang === 'en' ? 'en-US' : 'es-ES';
  $('res-score-val').textContent = r.puntaje.toLocaleString(locale);
  $('res-modo').textContent = r.modo === 'idiomas_audio' ? (currentLang === 'en' ? '🔊 Languages · Audio' : '🔊 Idiomas · Audio') : (currentLang === 'en' ? '✍️ Languages · Writing' : '✍️ Idiomas · Escritura');
  $('res-stat-aciertos').textContent = `${r.aciertos}/${r.total}`;
  $('res-stat-pct').textContent = `${r.porcentaje}%`;
  $('res-stat-racha').textContent = r.racha;
  $('res-stat-puntaje').textContent = Math.max(r.puntaje, mejorPrevioModo).toLocaleString(locale);
  if (pct === 100 || r.puntaje > mejorPrevioModo) {
    playVictorySound();
    if (typeof confetti === 'function') confetti({ particleCount: 150, spread: 80, origin: { y: 0.6 } });
  } else if (pct < 40) {
    playDefeatSound();
  } else {
    playVictorySound();
  }
  const historyList = $('history-list');
  historyList.innerHTML = '';
  const histContent = $('history-content');
  const histWrapper = $('history-accordion');
  if (histContent) histContent.style.maxHeight = '0px';
  if (histWrapper) histWrapper.classList.remove('open');
  const correctLabel = currentLang === 'en' ? '✓ Correct' : '✓ Correcto';
  const wrongLabel = currentLang === 'en' ? '✗ Incorrect' : '✗ Incorrecto';
  r.historial.forEach((item, i) => {
    const li = document.createElement('li');
    li.className = `history-item ${item.correcto ? 'correct' : 'wrong'}`;
    li.innerHTML = `<div class="history-item-header"><span class="history-item-q">#${i+1}. ${item.idioma}</span><span class="history-item-status">${item.correcto ? correctLabel : wrongLabel}</span></div>`;
    historyList.appendChild(li);
  });
  mostrarScreen('results');
  animarNumero($('res-score-val'), 0, r.puntaje, 800);
}

function animarNumero(el, desde, hasta, duracion) {
  const inicio = performance.now();
  const diff = hasta - desde;
  const step = ts => {
    const t = Math.min((ts - inicio) / duracion, 1);
    const ease = t < .5 ? 2*t*t : -1+(4-2*t)*t;
    const locale = currentLang === 'en' ? 'en-US' : 'es-ES';
    el.textContent = Math.round(desde + diff * ease).toLocaleString(locale);
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

let _ultimoSubModoIdiomas = null;
$('btn-jugar-de-nuevo').addEventListener('click', () => {
  if (_ultimoSubModoIdiomas) iniciarJuegoIdiomas(_ultimoSubModoIdiomas);
  else if (juegoActual) iniciarJuego(juegoActual.modo, juegoActual.region);
  else abrirMenu();
});
$('btn-cambiar-modo').addEventListener('click', () => { detenerJuegoActual(); mostrarScreen('menu'); inicializarMenu(); });

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
//  UTILIDADES UI
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

function mostrarToast(mensaje, tipo, duracion = 1200) {
  const toast = $('feedback-toast');
  toast.textContent = mensaje;
  toast.className = `feedback-toast ${tipo} show`;
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => { toast.classList.remove('show'); }, duracion);
}

function mostrarPuntosFlotantes(puntos, btn) {
  if (!btn) return;
  const rect = btn.getBoundingClientRect();
  const el = document.createElement('div');
  el.className = 'float-points';
  el.textContent = `+${puntos}`;
  el.style.left = (rect.left + rect.width / 2) + 'px';
  el.style.top = (rect.top - 10) + 'px';
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 950);
}

$('btn-salir-juego').addEventListener('click', () => { detenerJuegoActual(); mostrarScreen('menu'); inicializarMenu(); });

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
//  ATLAS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

function abrirAtlas() { mostrarScreen('atlas'); renderizarAtlas(); }
function cerrarAtlas() { cerrarFichaPais(false); mostrarScreen('menu'); inicializarMenu(); }

let atlasGlobo = null;
let atlasPaisActual = null;
let atlasUltimoFoco = null;
let atlasModoGlobo = false;

function bloquearScrollAtlas(bloqueado) {
  document.documentElement.classList.toggle('atlas-modal-open', !!bloqueado);
  document.body.classList.toggle('atlas-modal-open', !!bloqueado);
}

function actualizarBotonesZoom(zoom, enMin, enMax) {
  const minZoom = (typeof GloboAtlas !== 'undefined' && GloboAtlas.MIN_ZOOM) || 1;
  const maxZoom = (typeof GloboAtlas !== 'undefined' && GloboAtlas.MAX_ZOOM) || 2;
  const z = typeof zoom === 'number' ? zoom : (atlasGlobo ? atlasGlobo.getZoom() : minZoom);
  const btnIn = $('btn-globe-zoom-in');
  const btnOut = $('btn-globe-zoom-out');
  const group = document.querySelector('.atlas-pais-zoom');
  if (group) group.setAttribute('aria-label', t('atlas_zoom_group'));
  if (btnIn) {
    const label = t('atlas_zoom_in');
    btnIn.setAttribute('aria-label', label);
    btnIn.title = label;
    btnIn.disabled = typeof enMax === 'boolean' ? enMax : z >= maxZoom - 0.001;
  }
  if (btnOut) {
    const label = t('atlas_zoom_out');
    btnOut.setAttribute('aria-label', label);
    btnOut.title = label;
    btnOut.disabled = typeof enMin === 'boolean' ? enMin : z <= minZoom + 0.001;
  }
}

function crearGloboAtlas() {
  if (!atlasGlobo && typeof GloboAtlas !== 'undefined') {
    const canvas = $('atlas-globe-canvas');
    if (canvas) {
      atlasGlobo = GloboAtlas.crear(canvas, {
        selectable: new Set(PAISES.map(p => p.code)),
        onSelect: code => {
          const pais = PAISES.find(p => p.code === code);
          if (pais) mostrarFichaPais(pais);
        },
        onZoomChange: (zoom, enMin, enMax) => actualizarBotonesZoom(zoom, enMin, enMax)
      });
    }
  }
  return atlasGlobo;
}

function mostrarFichaPais(pais) {
  const modal = $('atlas-pais-modal');
  if (!modal || !pais) return;
  atlasPaisActual = pais;

  const datos = (typeof DATOS_PAISES !== 'undefined' && DATOS_PAISES[pais.code]) || {};
  const locale = currentLang === 'en' ? 'en-US' : 'es-ES';
  const nombre = getNombrePais(pais);

  const superficie = datos.superficie || 0;
  const densidad = superficie > 0 ? pais.poblacion / superficie : 0;
  const areaValue = superficie ? `${superficie.toLocaleString(locale)} km²` : '—';
  const densityValue = densidad
    ? `${densidad.toLocaleString(locale, { maximumFractionDigits: 1 })} ${t('atlas_detail_density_unit')}`
    : '—';
  const info = {
    name: nombre,
    areaLabel: t('atlas_detail_area'),
    areaValue,
    densityLabel: t('atlas_detail_density'),
    densityValue
  };

  $('atlas-pais-nombre').textContent = nombre;
  $('atlas-pais-globo-hint').textContent = t(atlasModoGlobo ? 'atlas_globe_hint_selected' : 'atlas_detail_hint');
  const btnCentrar = $('btn-globe-centrar');
  if (btnCentrar) { btnCentrar.textContent = t('atlas_detail_recenter'); btnCentrar.hidden = false; }
  actualizarBotonesZoom();

  const estabaAbierto = modal.classList.contains('open');
  if (!estabaAbierto) {
    atlasUltimoFoco = document.activeElement;
    modal.classList.add('open');
    modal.setAttribute('aria-hidden', 'false');
    bloquearScrollAtlas(true);
  }
  const canvas = $('atlas-globe-canvas');
  if (canvas) {
    const coords = (typeof COORDENADAS !== 'undefined' && COORDENADAS[pais.nombre]) || [15, 0];
    canvas.setAttribute('aria-label', `${t('atlas_detail_globe_aria')}: ${nombre}. ${info.areaLabel}: ${areaValue}. ${info.densityLabel}: ${densityValue}.`);
    const globo = crearGloboAtlas();
    if (globo) {
      globo.start();
      globo.setPais(pais.code, coords[0], coords[1], `flags/w160/${pais.code}.png`, info, false);
    }
  }
  if (!estabaAbierto) {
    const btnCerrar = $('btn-cerrar-atlas-pais');
    if (btnCerrar) btnCerrar.focus();
  }
}

function abrirFichaPais(code) {
  const pais = PAISES.find(p => p.code === code);
  if (!pais) return;
  atlasModoGlobo = false;
  mostrarFichaPais(pais);
}

function abrirGloboAtlas() {
  const modal = $('atlas-pais-modal');
  if (!modal) return;
  atlasModoGlobo = true;
  atlasPaisActual = null;
  $('atlas-pais-nombre').textContent = t('atlas_globe_title');
  $('atlas-pais-globo-hint').textContent = t('atlas_globe_hint');
  const btnCentrar = $('btn-globe-centrar');
  if (btnCentrar) btnCentrar.hidden = true;
  actualizarBotonesZoom();

  const estabaAbierto = modal.classList.contains('open');
  if (!estabaAbierto) {
    atlasUltimoFoco = document.activeElement;
    modal.classList.add('open');
    modal.setAttribute('aria-hidden', 'false');
    bloquearScrollAtlas(true);
  }
  const canvas = $('atlas-globe-canvas');
  if (canvas) {
    canvas.setAttribute('aria-label', t('atlas_globe_aria'));
    const globo = crearGloboAtlas();
    if (globo) {
      globo.start();
      globo.clearPais(true);
    }
  }
  if (!estabaAbierto) {
    const btnCerrar = $('btn-cerrar-atlas-pais');
    if (btnCerrar) btnCerrar.focus();
  }
}

function cerrarFichaPais(restaurarFoco = true) {
  const modal = $('atlas-pais-modal');
  if (!modal || !modal.classList.contains('open')) return;
  modal.classList.remove('open');
  modal.setAttribute('aria-hidden', 'true');
  bloquearScrollAtlas(false);
  if (atlasGlobo) {
    atlasGlobo.stop();
    atlasGlobo.clearPais(true);
  }
  atlasPaisActual = null;
  atlasModoGlobo = false;
  if (restaurarFoco && atlasUltimoFoco && document.contains(atlasUltimoFoco)) {
    try { atlasUltimoFoco.focus(); } catch (_) { /* noop */ }
  }
  atlasUltimoFoco = null;
}

function renderizarAtlas() {
  const query = $('atlas-search').value.toLowerCase().trim();
  const region = $('atlas-filter-region').value;
  const grid = $('atlas-grid');
  grid.innerHTML = '';
  let filtrados = PAISES;
  if (region !== 'mundo') filtrados = filtrados.filter(p => p.region === region);
  if (query) {
    filtrados = filtrados.filter(p => {
      const matchNombreEs = p.nombre.toLowerCase().includes(query);
      const matchCapitalEs = p.capital.toLowerCase().includes(query);
      const matchNombreEn = p.nombreEn ? p.nombreEn.toLowerCase().includes(query) : false;
      const matchCapitalEn = p.capitalEn ? p.capitalEn.toLowerCase().includes(query) : false;
      const matchAlias = p.alias ? p.alias.some(a => a.toLowerCase().includes(query)) : false;
      const tradNombre = TRADUCCIONES_PAISES[p.nombre];
      const tradCapital = TRADUCCIONES_CAPITALES[p.capital];
      const matchTradNombre = tradNombre && tradNombre.toLowerCase().includes(query);
      const matchTradCapital = tradCapital && tradCapital.toLowerCase().includes(query);
      return matchNombreEs || matchCapitalEs || matchNombreEn || matchCapitalEn || matchAlias || matchTradNombre || matchTradCapital;
    });
  }
  if (filtrados.length === 0) { grid.innerHTML = `<div class="atlas-empty-msg">${t('atlas_empty')}</div>`; return; }
  const ordenados = [...filtrados].sort((a, b) => {
    const nombreA = currentLang === 'en' && TRADUCCIONES_PAISES[a.nombre] ? TRADUCCIONES_PAISES[a.nombre] : a.nombre;
    const nombreB = currentLang === 'en' && TRADUCCIONES_PAISES[b.nombre] ? TRADUCCIONES_PAISES[b.nombre] : b.nombre;
    return nombreA.localeCompare(nombreB);
  });
  ordenados.forEach(p => {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'atlas-card glass';
    card.dataset.code = p.code;
    const nombreMostrar = getNombrePais(p);
    const capitalMostrar = getNombreCapital(p);
    const locale = currentLang === 'en' ? 'en-US' : 'es-ES';
    card.setAttribute('aria-label', `${t('atlas_open')}: ${nombreMostrar}`);
    card.innerHTML = `<div class="atlas-card-flag" aria-hidden="true"><img src="flags/w80/${p.code}.png" alt="" class="flag-img-atlas" /></div><div class="atlas-card-details"><div class="atlas-card-name">${nombreMostrar}</div><div class="atlas-card-info">🏙️ ${t('atlas_capital_lbl')}: <span>${capitalMostrar}</span></div><div class="atlas-card-info">👥 ${t('atlas_pop_lbl')}: <span>${p.poblacion.toLocaleString(locale)}</span></div><div class="atlas-card-info"> ${t('atlas_region_lbl')}: <span>${tRegion(p.region)}</span></div></div><span class="atlas-card-chevron" aria-hidden="true">›</span>`;
    grid.appendChild(card);
  });
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
//  I18N
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

const I18N = {
  es: {
    nav: 'Navegación', atlas: 'Atlas de Geografía',
    theme_label: 'Tema', theme: 'Apariencia',
    theme_dark: 'Oscuro', theme_light: 'Claro',
    theme_flags_light: 'Banderas (claro)', theme_flags_dark: 'Banderas (oscuro)',
    lang_label: 'Idioma',
    menu_title: 'El juego de geografía mundial',
    menu_subtitle: 'Pon a prueba tu conocimiento geográfico.',
    menu_tags: 'Banderas · Capitales · Población',
    choose_mode: 'Elige un modo de juego', filter_region: 'Filtrar por región', play_now: 'Jugar ahora',
    wordle_btn: '🌍 GeoWordle del Día',
    mode_banderas: 'Banderas', mode_banderas_desc: 'Identifica el país por su bandera',
    mode_capitales: 'Capitales', mode_capitales_desc: 'Encuentra la capital del país',
    mode_poblacion: 'Población', mode_poblacion_desc: '¿Qué país tiene más habitantes?',
    mode_inverso: 'Banderas Inverso', mode_inverso_desc: 'Identifica la bandera por el nombre',
    mode_idiomas: 'Idiomas', mode_idiomas_desc: 'Reconoce idiomas por escritura',
    mode_idiomas_badge: '✨ Nuevo',
    fmt_clasico: '⏱️ Clásico', fmt_supervivencia: '❤️ Supervivencia', fmt_contrareloj: '⚡ Contra Reloj',
    region_mundo: '🌍 Todo el mundo', region_america_norte: '🌎 América del Norte',
    region_america_sur: '🌎 América del Sur', region_europa: '🌍 Europa',
    region_asia: '🌏 Asia', region_africa: '🌍 África', region_oceania: '🌏 Oceanía',
    your_progress: '🗺️ Tu Progreso', geowordle_lbl: '🌍 GeoWordle',
    play_today: '🎯 Jugar GeoWordle de hoy',
    played_won: '✅ ¡Adivinaste el país de hoy!', played_lost: '❌ Ya jugaste hoy',
    country_day: '☀️ País del Día', did_you_know: '💡 ¿Sabías que...?',
    your_stats: '📊 Tus Estadísticas',
    stat_partidas: 'Partidas', stat_aciertos: 'Aciertos', stat_mejor: 'Mejor', stat_racha: 'Racha',
    streak_current: 'Racha actual', streak_max: 'Racha máxima 🔥',
    played: 'Jugados', won: 'Ganados',
    stat_precision: 'Precisión', stat_racha_max: 'Racha máxima 🔥', stat_mejor_puntaje: 'Mejor en este modo',
    best_by_mode: '🏅 Mejor por modo', no_best_yet: 'Aún no hay marcas. ¡Juega una partida!',
    play_again_txt: '🔄 Jugar de nuevo', back_menu_txt: '🏠 Volver al menú',
    atlas_title: 'Atlas Geográfico',
    atlas_subtitle: 'Explora banderas, capitales y poblaciones en la lista o abre el globo interactivo y toca cualquier país.',
    atlas_globe_open: '🌍 Abrir globo interactivo',
    atlas_globe_title: 'Globo terráqueo interactivo',
    atlas_globe_hint: 'Toca un país · rueda o pellizca para zoom',
    atlas_globe_hint_selected: 'Toca otro país · arrastra para girar · rueda o pellizca para zoom',
    atlas_globe_aria: 'Globo terráqueo interactivo. Toca un país para ver su superficie y densidad. Usa la rueda o pellizca para hacer zoom.',
    atlas_zoom_in: 'Acercar',
    atlas_zoom_out: 'Alejar',
    atlas_zoom_group: 'Zoom del globo',
    atlas_search: 'Buscar por país o capital...',
    atlas_filter_all: 'Todas', atlas_filter_norte: '🌎 América del Norte',
    atlas_filter_sur: '🌎 América del Sur', atlas_filter_europa: '🌍 Europa',
    atlas_filter_asia: '🌏 Asia', atlas_filter_africa: '🌍 África',
    atlas_filter_oceania: '🌏 Oceanía', atlas_back: '← Volver',
    wordle_subtitle: 'Adivina el país del día', wordle_back: '🏠 Volver',
    wordle_stats_btn: '📊 Stats', wordle_attempts: '4 intentos restantes',
    wordle_attempt_1: '1 intento restante',
    wordle_hint_continent: 'Continente', wordle_hint_pop: 'Población',
    wordle_hint_capital: 'Capital', wordle_hint_neighbors: 'Vecinos',
    wordle_input_ph: 'Escribe un país...', wordle_guess_btn: 'Adivinar →',
    wordle_next: '🕐 Próximo en:', wordle_wrong: '✗ Incorrecto',
    idiomas_title: 'Modo Idiomas', idiomas_sub: '¿Cómo quieres identificar el idioma?',
    idiomas_writing: 'Escritura', idiomas_writing_desc: 'Lee un fragmento y adivina el idioma',
    toasts_correct: '¡Correcto!', toasts_wrong: 'Incorrecto', toasts_timeout: '¡Tiempo!',
    modo_banderas: 'Banderas', modo_capitales: 'Capitales', modo_poblacion: 'Población',
    modo_banderas_inverso: 'Banderas Inverso',
    modo_idiomas_escritura: 'Idiomas · Escritura', modo_idiomas_audio: 'Idiomas · Audio',
    fmt_clasico_lbl: 'Clásico', fmt_supervivencia_lbl: 'Supervivencia', fmt_contrareloj_lbl: 'Contra Reloj',
    region_mundo_lbl: 'Todo el mundo', region_norte_lbl: 'América del Norte',
    region_sur_lbl: 'América del Sur', region_europa_lbl: 'Europa',
    region_asia_lbl: 'Asia', region_africa_lbl: 'África', region_oceania_lbl: 'Oceanía',
    wordle_incorrect: '✗ Incorrecto', wordle_result_win: '¡Lo adivinaste!',
    wordle_result_lose_pre: 'Era ', wordle_result_win_sub: 'Lo lograste en {n} {intento}',
    wordle_intento_sg: 'intento', wordle_intento_pl: 'intentos',
    wordle_result_lose_sub: 'Mañana habrá un nuevo país. ¡Vuelve a intentarlo!',
    wordle_no_vecinos: 'Ninguno (país insular)',
    wordle_timeout_safe: 'El país de hoy no tiene coordenadas registradas.',
    res_score_label: 'puntos totales', review_answers: '🔍 Revisar respuestas',
    menu_right_title: '🌍 País del Día · Estadísticas',
    res_perfecto: '¡Perfecto!', res_perfecto_sub: '¡Lo has clavado todo! Eres un experto.',
    res_excelente: '¡Excelente!', res_excelente_sub: '¡Gran conocimiento geográfico!',
    res_bien: '¡Bien hecho!', res_bien_sub: '¡Eso estuvo bastante bien!',
    res_mejorar: 'Puedes mejorar', res_mejorar_sub: '¡Sigue practicando y lo lograrás!',
    res_estudiar: '¡A estudiar!', res_estudiar_sub: '¡La próxima vez mejor!',
    res_sin_vidas: 'Sin vidas', res_sin_vidas_sub: '¡Sin vidas, pero fue emocionante!',
    res_id_perfecto_sub: '¡Reconociste todos los idiomas!',
    res_id_excelente_sub: '¡Oído y vista de lingüista!',
    res_id_bien_sub: '¡Buen trabajo con los idiomas!',
    res_id_mejorar_sub: '¡Sigue escuchando idiomas!',
    res_id_practicar: '¡A practicar!', res_id_practicar_sub: '¡Los idiomas son difíciles, no te rindas!',
    toast_correct_pts: '¡Correcto! +{pts}', toast_timeout: '¡Tiempo! ⏱️',
    toast_no_paises: 'No hay suficientes países en esta región',
    toast_pocos: '¡Solo hay {n} países en esa región!',
    toast_stats: '🎮 {j} jugados · ✅ {pct}% ganados · 🔥 Racha: {r}',
    hud_lives_label: 'vidas', hud_questions_label: 'preguntas',
    atlas_capital_lbl: 'Capital', atlas_pop_lbl: 'Población', atlas_region_lbl: 'Región',
    atlas_open: 'Ver país en el globo',
    atlas_detail_close: 'Cerrar ficha',
    atlas_detail_hint: 'Arrastra para girar · rueda o pellizca para zoom · doble clic para centrar',
    atlas_detail_recenter: '🎯 Centrar país',
    atlas_detail_globe_aria: 'Globo terráqueo centrado en',
    atlas_detail_area: 'Superficie',
    atlas_detail_density: 'Densidad',
    atlas_detail_density_unit: 'hab./km²',
    toast_pais_invalido: 'Escribe un país válido de la lista',
    toast_ya_intentado: 'Ya intentaste ese país',
    dist_hint_title: '¿Qué significa la distancia?',
    dist_hint_body: 'Es la distancia en línea recta desde el centro del país que elegiste hasta el país correcto. Cuanto más pequeña, ¡más cerca estás!',
    atlas_empty: '🔍 No se encontraron países que coincidan.',
    correct_hist: '✓ Correcto', wrong_hist: '✗ Incorrecto',
    back_menu_game: '🏠 Menú principal',
  },
  en: {
    nav: 'Navigation', atlas: 'Geography Atlas',
    theme_label: 'Theme', theme: 'Appearance',
    theme_dark: 'Dark', theme_light: 'Light',
    theme_flags_light: 'Flags (light)', theme_flags_dark: 'Flags (dark)',
    lang_label: 'Language',
    menu_title: 'The world geography game',
    menu_subtitle: 'Test your geographic knowledge.',
    menu_tags: 'Flags · Capitals · Population',
    choose_mode: 'Choose a game mode', filter_region: 'Filter by region', play_now: 'Play now',
    wordle_btn: '🌍 GeoWordle of the Day',
    mode_banderas: 'Flags', mode_banderas_desc: 'Identify the country by its flag',
    mode_capitales: 'Capitals', mode_capitales_desc: 'Find the capital of the country',
    mode_poblacion: 'Population', mode_poblacion_desc: 'Which country has more inhabitants?',
    mode_inverso: 'Reverse Flags', mode_inverso_desc: 'Identify the flag by the country name',
    mode_idiomas: 'Languages', mode_idiomas_desc: 'Recognize languages by writing',
    mode_idiomas_badge: '✨ New',
    fmt_clasico: '⏱️ Classic', fmt_supervivencia: '❤️ Survival', fmt_contrareloj: '⚡ Time Attack',
    region_mundo: '🌍 Whole world', region_america_norte: '🌎 North America',
    region_america_sur: '🌎 South America', region_europa: '🌍 Europe',
    region_asia: '🌏 Asia', region_africa: '🌍 Africa', region_oceania: '🌏 Oceania',
    your_progress: '🗺️ Your Progress', geowordle_lbl: '🌍 GeoWordle',
    play_today: '🎯 Play today\'s GeoWordle',
    played_won: '✅ You guessed today\'s country!', played_lost: '❌ Already played today',
    country_day: '☀️ Country of the Day', did_you_know: '💡 Did you know...?',
    your_stats: '📊 Your Quick Stats',
    stat_partidas: 'Games', stat_aciertos: 'Correct', stat_mejor: 'Best', stat_racha: 'Streak',
    streak_current: 'Current streak', streak_max: 'Best streak 🔥',
    played: 'Played', won: 'Won',
    stat_precision: 'Accuracy', stat_racha_max: 'Best streak 🔥', stat_mejor_puntaje: 'Best in this mode',
    best_by_mode: '🏅 Best by mode', no_best_yet: 'No records yet. Play a game!',
    play_again_txt: '🔄 Play again', back_menu_txt: '🏠 Back to menu',
    atlas_title: 'Geography Atlas',
    atlas_subtitle: 'Explore flags, capitals and populations in the list, or open the interactive globe and tap any country.',
    atlas_globe_open: '🌍 Open interactive globe',
    atlas_globe_title: 'Interactive world globe',
    atlas_globe_hint: 'Tap a country · scroll or pinch to zoom',
    atlas_globe_hint_selected: 'Tap another country · drag to rotate · scroll or pinch to zoom',
    atlas_globe_aria: 'Interactive world globe. Tap a country to see its area and density. Use the scroll wheel or pinch to zoom.',
    atlas_zoom_in: 'Zoom in',
    atlas_zoom_out: 'Zoom out',
    atlas_zoom_group: 'Globe zoom',
    atlas_search: 'Search by country or capital...',
    atlas_filter_all: 'All', atlas_filter_norte: '🌎 North America',
    atlas_filter_sur: '🌎 South America', atlas_filter_europa: '🌍 Europe',
    atlas_filter_asia: '🌏 Asia', atlas_filter_africa: '🌍 Africa',
    atlas_filter_oceania: '🌏 Oceania', atlas_back: '← Back',
    wordle_subtitle: 'Guess the country of the day', wordle_back: '🏠 Back',
    wordle_stats_btn: '📊 Stats', wordle_attempts: '4 attempts remaining',
    wordle_attempt_1: '1 attempt remaining',
    wordle_hint_continent: 'Continent', wordle_hint_pop: 'Population',
    wordle_hint_capital: 'Capital', wordle_hint_neighbors: 'Neighbors',
    wordle_input_ph: 'Type a country...', wordle_guess_btn: 'Guess →',
    wordle_next: '🕐 Next in:', wordle_wrong: '✗ Incorrect',
    idiomas_title: 'Languages Mode', idiomas_sub: 'How do you want to identify the language?',
    idiomas_writing: 'Writing', idiomas_writing_desc: 'Read a text and guess the language',
    toasts_correct: 'Correct!', toasts_wrong: 'Incorrect', toasts_timeout: 'Time\'s up!',
    modo_banderas: 'Flags', modo_capitales: 'Capitals', modo_poblacion: 'Population',
    modo_banderas_inverso: 'Reverse Flags',
    modo_idiomas_escritura: 'Languages · Writing', modo_idiomas_audio: 'Languages · Audio',
    fmt_clasico_lbl: 'Classic', fmt_supervivencia_lbl: 'Survival', fmt_contrareloj_lbl: 'Time Attack',
    region_mundo_lbl: 'Whole world', region_norte_lbl: 'North America',
    region_sur_lbl: 'South America', region_europa_lbl: 'Europe',
    region_asia_lbl: 'Asia', region_africa_lbl: 'Africa', region_oceania_lbl: 'Oceania',
    wordle_incorrect: '✗ Incorrect', wordle_result_win: 'You got it!',
    wordle_result_lose_pre: 'It was ', wordle_result_win_sub: 'You got it in {n} {intento}',
    wordle_intento_sg: 'attempt', wordle_intento_pl: 'attempts',
    wordle_result_lose_sub: 'There will be a new country tomorrow. Come back!',
    wordle_no_vecinos: 'None (island country)',
    wordle_timeout_safe: 'Today\'s country has no registered coordinates.',
    res_score_label: 'total points', review_answers: '🔍 Review my answers',
    menu_right_title: '🌍 Country of the Day · Stats',
    res_perfecto: 'Perfect!', res_perfecto_sub: 'You nailed every single one! Geography expert.',
    res_excelente: 'Excellent!', res_excelente_sub: 'Great geographic knowledge!',
    res_bien: 'Well done!', res_bien_sub: 'That was pretty good!',
    res_mejorar: 'Room to improve', res_mejorar_sub: 'Keep practicing and you will get there!',
    res_estudiar: 'Back to the books!', res_estudiar_sub: 'Better luck next time!',
    res_sin_vidas: 'Out of lives', res_sin_vidas_sub: 'No lives left, but what a ride!',
    res_id_perfecto_sub: 'You recognized every language!',
    res_id_excelente_sub: 'Eyes and ears of a linguist!',
    res_id_bien_sub: 'Good work with the languages!',
    res_id_mejorar_sub: 'Keep listening to languages!',
    res_id_practicar: 'Keep practicing!', res_id_practicar_sub: 'Languages are tough — don\'t give up!',
    toast_correct_pts: 'Correct! +{pts}', toast_timeout: 'Time\'s up! ⏱️',
    toast_no_paises: 'Not enough countries in this region',
    toast_pocos: 'Only {n} countries in that region!',
    toast_stats: '🎮 {j} played · ✅ {pct}% won · 🔥 Streak: {r}',
    hud_lives_label: 'lives', hud_questions_label: 'questions',
    atlas_capital_lbl: 'Capital', atlas_pop_lbl: 'Population', atlas_region_lbl: 'Region',
    atlas_open: 'View country on the globe',
    atlas_detail_close: 'Close details',
    atlas_detail_hint: 'Drag to rotate · scroll or pinch to zoom · double-click to center',
    atlas_detail_recenter: '🎯 Center country',
    atlas_detail_globe_aria: 'Globe centered on',
    atlas_detail_area: 'Area',
    atlas_detail_density: 'Density',
    atlas_detail_density_unit: 'per km²',
    toast_pais_invalido: 'Enter a valid country from the list',
    toast_ya_intentado: 'You already tried that country',
    dist_hint_title: 'What does the distance mean?',
    dist_hint_body: 'It\'s the straight-line distance from the center of the country you chose to the correct country. The smaller, the closer you are!',
    atlas_empty: '🔍 No countries matched your search.',
    correct_hist: '✓ Correct', wrong_hist: '✗ Incorrect',
    back_menu_game: '🏠 Main menu',
  }
};

function detectarIdioma() {
  const saved = localStorage.getItem('mq_lang');
  if (saved) return saved;
  const navLang = (navigator.language || navigator.userLanguage || 'es').toLowerCase();
  return navLang.startsWith('en') ? 'en' : 'es';
}

let currentLang = detectarIdioma();

function t(key) { return I18N[currentLang]?.[key] || I18N['es'][key] || key; }

function tModo(modo) {
  const map = {
    'banderas': t('modo_banderas'), 'capitales': t('modo_capitales'),
    'poblacion': t('modo_poblacion'), 'banderas_inverso': t('modo_banderas_inverso'),
    'idiomas_escritura': t('modo_idiomas_escritura'), 'idiomas_audio': t('modo_idiomas_audio'),
  };
  return map[modo] || (MODOS[modo]?.label || modo);
}

function tFormato(formato) {
  const map = { 'clasico': t('fmt_clasico_lbl'), 'supervivencia': t('fmt_supervivencia_lbl'), 'contrareloj': t('fmt_contrareloj_lbl') };
  return map[formato] || formato;
}

function tRegion(region) {
  const map = {
    'mundo': t('region_mundo_lbl'), 'america_norte': t('region_norte_lbl'),
    'america_sur': t('region_sur_lbl'), 'europa': t('region_europa_lbl'),
    'asia': t('region_asia_lbl'), 'africa': t('region_africa_lbl'),
    'oceania': t('region_oceania_lbl'),
  };
  return map[region] || (REGIONES[region]?.label || region);
}

function aplicarIdioma() {
  document.documentElement.setAttribute('lang', currentLang === 'en' ? 'en' : 'es');
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.dataset.i18n;
    if (I18N[currentLang]?.[key]) el.textContent = I18N[currentLang][key];
  });
  document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
    const key = el.dataset.i18nPlaceholder;
    if (I18N[currentLang]?.[key]) el.placeholder = I18N[currentLang][key];
  });
  const maps = {
    'btn-wordle-menu': t('wordle_btn'), 'menu-subtitle': t('menu_subtitle'),
    'menu-tags': t('menu_tags'), 'lbl-modo': t('choose_mode'),
    'lbl-region': t('filter_region'), 'region-mundo': t('region_mundo'),
    'region-america-norte': t('region_america_norte'), 'region-america-sur': t('region_america_sur'),
    'region-europa': t('region_europa'), 'region-asia': t('region_asia'),
    'region-africa': t('region_africa'), 'region-oceania': t('region_oceania'),
  };
  const panelMaps = { 'panel-progreso-header': t('your_progress'), 'panel-wordle-header': t('geowordle_lbl'), 'ww-estado-hoy': null };
  Object.entries(panelMaps).forEach(([id, txt]) => { if (txt) { const el = $(id); if (el) el.textContent = txt; } });
  const qstats = document.querySelectorAll('.qstat-lbl');
  const qkeys = ['stat_partidas','stat_aciertos','stat_mejor','stat_racha'];
  qstats.forEach((el, i) => { if (qkeys[i]) el.textContent = t(qkeys[i]); });
  Object.entries(maps).forEach(([id, txt]) => { const el = $(id); if (el) el.textContent = txt; });
  const modeMap = {
    'modo-banderas': ['mode_banderas', 'mode_banderas_desc'],
    'modo-capitales': ['mode_capitales', 'mode_capitales_desc'],
    'modo-poblacion': ['mode_poblacion', 'mode_poblacion_desc'],
    'modo-banderas-inverso': ['mode_inverso', 'mode_inverso_desc'],
    'modo-idiomas': ['mode_idiomas', 'mode_idiomas_desc'],
  };
  Object.entries(modeMap).forEach(([id, [nameKey, descKey]]) => {
    const card = $(id);
    if (!card) return;
    const name = card.querySelector('.modo-nombre');
    const desc = card.querySelector('.modo-desc');
    if (name) name.textContent = t(nameKey);
    if (desc) desc.textContent = t(descKey);
    if (id !== 'modo-idiomas') {
      const mainRow = card.querySelector('.modo-card-main');
      if (mainRow) mainRow.setAttribute('aria-label', t(nameKey));
      const arrow = card.querySelector('.modo-arrow');
      if (arrow) arrow.title = t('play_now');
    }
  });
  document.querySelectorAll('.formato-pill[data-formato="clasico"]').forEach(p => p.textContent = t('fmt_clasico'));
  document.querySelectorAll('.formato-pill[data-formato="supervivencia"]').forEach(p => p.textContent = t('fmt_supervivencia'));
  document.querySelectorAll('.formato-pill[data-formato="contrareloj"]').forEach(p => p.textContent = t('fmt_contrareloj'));
  const atlasSearch = $('atlas-search'); if (atlasSearch) atlasSearch.placeholder = t('atlas_search');
  const btnCerrarAtlasPais = $('btn-cerrar-atlas-pais'); if (btnCerrarAtlasPais) btnCerrarAtlasPais.setAttribute('aria-label', t('atlas_detail_close'));
  actualizarBotonesZoom();
  const wordleInput = $('wordle-input'); if (wordleInput) wordleInput.placeholder = t('wordle_input_ph');
  const btnAdiv = $('btn-wordle-adivinar'); if (btnAdiv) btnAdiv.textContent = t('wordle_guess_btn');
  const wordleSub = document.querySelector('.wordle-subtitle'); if (wordleSub) wordleSub.textContent = t('wordle_subtitle');
  const btnSalirW = $('btn-salir-wordle'); if (btnSalirW) btnSalirW.textContent = t('wordle_back');
  const btnWStats = $('btn-wordle-stats'); if (btnWStats) btnWStats.textContent = t('wordle_stats_btn');
  const hintMap = {
    'pista-label-continente': 'wordle_hint_continent', 'pista-label-poblacion': 'wordle_hint_pop',
    'pista-label-capital': 'wordle_hint_capital', 'pista-label-vecinos': 'wordle_hint_neighbors',
  };
  Object.entries(hintMap).forEach(([id, key]) => { const el = $(id); if (el) el.textContent = t(key); });
  const atlasSelect = $('atlas-filter-region');
  if (atlasSelect) {
    const optMap = { '': t('atlas_filter_all'), 'america_norte': t('atlas_filter_norte'), 'america_sur': t('atlas_filter_sur'), 'europa': t('atlas_filter_europa'), 'asia': t('atlas_filter_asia'), 'africa': t('atlas_filter_africa'), 'oceania': t('atlas_filter_oceania') };
    Array.from(atlasSelect.options).forEach(opt => { if (optMap[opt.value] !== undefined) opt.text = optMap[opt.value]; });
  }
  const idiomasModalTitulo = document.querySelector('.idiomas-modal-titulo'); if (idiomasModalTitulo) idiomasModalTitulo.textContent = t('idiomas_title');
  const idiomasModalSub = document.querySelector('.idiomas-modal-sub'); if (idiomasModalSub) idiomasModalSub.textContent = t('idiomas_sub');
  const proxLabel = document.querySelector('.wordle-proximo');
  if (proxLabel) {
    const countdown = $('wordle-countdown');
    const time = countdown ? countdown.textContent : '--:--:--';
    proxLabel.innerHTML = `${t('wordle_next')} <strong id="wordle-countdown">${time}</strong>`;
  }
  const distTitle = document.querySelector('.wordle-dist-hint-text strong');
  const distBody = document.querySelector('.wordle-dist-hint-text');
  if (distTitle) distTitle.textContent = t('dist_hint_title');
  if (distBody) {
    const strong = distBody.querySelector('strong');
    distBody.textContent = '';
    if (strong) distBody.appendChild(strong);
    distBody.appendChild(document.createTextNode(' ' + t('dist_hint_body')));
  }
  const btnCambiarModo = $('btn-cambiar-modo');
  if (btnCambiarModo) { const span = btnCambiarModo.querySelector('[data-i18n]') || btnCambiarModo; span.textContent = t('back_menu_game'); }
  document.querySelectorAll('.lang-item').forEach(btn => { btn.classList.toggle('active', btn.dataset.lang === currentLang); });
  // Estos textos los genera el estado del Wordle, no una traducción fija.
  if (typeof actualizarWordleWidget === 'function') actualizarWordleWidget();
  if (typeof renderDots === 'function') renderDots();
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
//  TEMAS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

function aplicarTema(theme) {
  document.documentElement.classList.add('changing-theme');
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem('mq_theme', theme);
  document.querySelectorAll('[data-theme-val]').forEach(btn => { btn.classList.toggle('active', btn.dataset.themeVal === theme); });
  const flagsBg = $('flags-bg');
  if (flagsBg) {
    if (theme === 'flags-light' || theme === 'flags-dark') {
      if (!flagsBg.children.length) iniciarFondoBanderas(flagsBg, theme);
      flagsBg.style.display = 'flex';
    } else { flagsBg.style.display = 'none'; }
  }
  requestAnimationFrame(() => { requestAnimationFrame(() => { document.documentElement.classList.remove('changing-theme'); }); });
}

function iniciarFondoBanderas(container, theme = 'flags-light') {
  container.innerHTML = '';
  container.dataset.mode = theme;
  const allCodes = ['us','gb','fr','de','es','it','jp','cn','br','mx','ar','ru','ca','au','in','kr','tr','sa','eg','za','ng','ke','th','id','pk','bd','vn','ph','my','co','ve','pe','cl','ec','bo','py','uy','gt','cu','do','hn','sv','ni','cr','pa','jm','ht','tt','no','se','dk','fi','nl','be','ch','at','pl','cz','ro','hu','gr','pt','ie','sk','bg','hr','rs','si','ba','al','mk','me','ua','by','md','lt','lv','ee','kz','uz','tm','kg','tj','af','ir','iq','jo','lb','il','ae','kw','qa','om','ye','mn','np'];
  const flagW = 62;
  const perRow = Math.ceil((window.innerWidth * 2) / flagW) + 4;
  const numRows = Math.ceil(window.innerHeight / 52) + 2;
  for (let r = 0; r < numRows; r++) {
    const row = document.createElement('div');
    row.className = 'flags-row';
    const offset = (r * 17) % allCodes.length;
    const rowCodes = [];
    for (let i = 0; i < perRow; i++) rowCodes.push(allCodes[(offset + i) % allCodes.length]);
    const doubled = [...rowCodes, ...rowCodes];
    doubled.forEach(code => {
      const img = document.createElement('img');
      img.src = `flags/w40/${code}.png`;
      img.alt = ''; img.width = 54; img.height = 36; img.loading = 'lazy'; img.draggable = false;
      row.appendChild(img);
    });
    container.appendChild(row);
  }
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
//  MENÚ DE OPCIONES
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

function inicializarOptionsMenu() {
  const btnOpts = $('btn-options'); const dropdown = $('options-dropdown');
  if (!btnOpts || !dropdown) return;
  btnOpts.addEventListener('click', (e) => { e.stopPropagation(); dropdown.classList.toggle('open'); });
  document.addEventListener('click', (e) => { if (!e.target.closest('.options-menu-wrap')) dropdown.classList.remove('open'); });
  $('opt-atlas')?.addEventListener('click', () => { dropdown.classList.remove('open'); abrirAtlas(); });
  const themeToggle = $('opt-theme-toggle'); const themeSubmenu = $('theme-submenu');
  themeToggle?.addEventListener('click', () => {
    themeSubmenu.classList.toggle('open');
    themeToggle.classList.toggle('open');
    themeToggle.setAttribute('aria-expanded', themeSubmenu.classList.contains('open'));
  });
  document.querySelectorAll('[data-theme-val]').forEach(btn => { btn.addEventListener('click', () => { aplicarTema(btn.dataset.themeVal); }); });
  document.querySelectorAll('.lang-item').forEach(btn => {
    btn.addEventListener('click', () => {
      currentLang = btn.dataset.lang;
      localStorage.setItem('mq_lang', currentLang);
      aplicarIdioma();
      inicializarPanelesLaterales();
    });
  });
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
//  INICIALIZACIÓN
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

document.addEventListener('DOMContentLoaded', () => {
  const savedTheme = localStorage.getItem('mq_theme') || 'dark';
  aplicarTema(savedTheme);
  currentLang = detectarIdioma();
  aplicarIdioma();
  const versionEl = $('app-version');
  if (versionEl) versionEl.textContent = 'v' + APP_VERSION;
  window.MAPQUIZ_VERSION = APP_VERSION;
  inicializarOptionsMenu();
  const headerMaps = [['panel-pais-dia', 'country_day', '.panel-header'], ['panel-curiosidades', 'did_you_know', '.panel-header']];
  headerMaps.forEach(([panelId, key, sel]) => {
    const panel = $(panelId);
    if (panel) { const h = panel.querySelector(sel); if (h) h.setAttribute('data-i18n', key); }
  });
  aplicarIdioma();
});

document.addEventListener('DOMContentLoaded', () => {
  document.querySelector('[data-modo="banderas"]')?.classList.add('selected');
  document.querySelector('[data-region="mundo"]')?.classList.add('selected');
  document.querySelector('[data-formato="clasico"]')?.classList.add('selected');
  actualizarMuteUI();
  $('btn-mute').addEventListener('click', toggleMute);
  $('btn-mute-game').addEventListener('click', toggleMute);
  $('btn-toggle-history').addEventListener('click', () => {
    const content = $('history-content'); const wrapper = $('history-accordion');
    const isClosed = content.style.maxHeight === '0px' || content.style.maxHeight === '';
    if (isClosed) { content.style.maxHeight = '500px'; wrapper.classList.add('open'); }
    else { content.style.maxHeight = '0px'; wrapper.classList.remove('open'); }
  });
  if ($('btn-atlas-menu')) $('btn-atlas-menu').addEventListener('click', abrirAtlas);
  $('btn-salir-atlas').addEventListener('click', cerrarAtlas);
  $('atlas-search').addEventListener('input', renderizarAtlas);
  $('atlas-filter-region').addEventListener('change', renderizarAtlas);
  $('atlas-grid')?.addEventListener('click', e => {
    const card = e.target.closest('.atlas-card');
    if (card && card.dataset.code) abrirFichaPais(card.dataset.code);
  });
  $('btn-atlas-globo')?.addEventListener('click', abrirGloboAtlas);
  $('btn-cerrar-atlas-pais')?.addEventListener('click', () => cerrarFichaPais());
  $('atlas-pais-modal')?.addEventListener('click', e => {
    if (e.target === $('atlas-pais-modal')) cerrarFichaPais();
  });
  $('atlas-pais-modal')?.addEventListener('wheel', e => { e.preventDefault(); }, { passive: false });
  $('btn-globe-centrar')?.addEventListener('click', () => { if (atlasGlobo) atlasGlobo.resetView(); });
  $('btn-globe-zoom-in')?.addEventListener('click', () => { if (atlasGlobo) atlasGlobo.zoomIn(); });
  $('btn-globe-zoom-out')?.addEventListener('click', () => { if (atlasGlobo) atlasGlobo.zoomOut(); });
  document.addEventListener('keydown', e => {
    const modalPais = $('atlas-pais-modal');
    if (!modalPais || !modalPais.classList.contains('open')) return;
    if (e.key === 'Escape') { cerrarFichaPais(); return; }
    if (e.key === 'Tab') {
      const focusables = Array.from(modalPais.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'))
        .filter(el => !el.hidden && !el.disabled && el.offsetParent !== null);
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
  screens = { menu: $('screen-menu'), game: $('screen-game'), results: $('screen-results'), wordle: $('screen-wordle'), atlas: $('screen-atlas') };
  inicializarMenuListeners();
  inicializarAcordeonesMovil();
  if (typeof inicializarWordleListeners === 'function') inicializarWordleListeners();
  if (typeof inicializarIdiomasListeners === 'function') inicializarIdiomasListeners();
  refrescarMenu();
  document.querySelector('[data-region="mundo"]')?.classList.add('selected');
  inicializarPanelesLaterales();
  mostrarScreen('menu');
  if ($('btn-wordle-menu') && typeof abrirWordle === 'function') $('btn-wordle-menu').addEventListener('click', abrirWordle);
  const cardIdiomas = $('modo-idiomas');
  if (cardIdiomas && typeof abrirIdiomasModal === 'function') {
    cardIdiomas.addEventListener('click', abrirIdiomasModal);
    cardIdiomas.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') abrirIdiomasModal(); });
  }

  // PWA: service worker para funcionar sin conexión.
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').catch(err => {
        console.warn('[PWA] No se pudo registrar el service worker:', err);
      });
    });
  }
});