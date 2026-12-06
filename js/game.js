// ============================================================
//  MAP QUIZ — Motor de juego
// ============================================================

const CONFIG = {
  TIEMPO_POR_PREGUNTA: 15,
  VIDAS_INICIALES: 3,
  PUNTOS_BASE: 100,
  BONUS_RACHA: 50,
  TOTAL_PREGUNTAS_CLASICO: 10,
  TIEMPO_CONTRA_RELOJ: 60,
};

class MapQuizGame {
  constructor(modo, region, formato) {
    this.modo = modo;
    this.region = region;
    this.formato = formato;
    this.pool = getPaisesPorRegion(region);
    this.puntaje = 0;
    this.vidas = CONFIG.VIDAS_INICIALES;
    this.racha = 0;
    this.rachaMax = 0;
    this.aciertos = 0;
    this.preguntaActual = 0;
    this.totalPreguntas = formato === 'clasico' ? CONFIG.TOTAL_PREGUNTAS_CLASICO : Infinity;
    this.terminado = false;
    this.respondida = false;
    this.pregunta = null;
    this.historial = [];
    this.timerInterval = null;
    this.tiempoRestante = CONFIG.TIEMPO_POR_PREGUNTA;
    this.tiempoGlobal = CONFIG.TIEMPO_CONTRA_RELOJ;
  }

  generarPregunta() {
    this.respondida = false;
    switch(this.modo) {
      case 'banderas': return this._preguntaBanderas();
      case 'capitales': return this._preguntaCapitales();
      case 'poblacion': return this._preguntaPoblacion();
      case 'banderas_inverso': return this._preguntaBanderasInverso();
      default: return this._preguntaBanderas();
    }
  }

  _getOpciones(correcto, n, extractor) {
    const pool = this.pool.filter(p => p.id !== correcto.id);
    const opts = muestraAleatoria(pool, n);
    return opts.map(extractor || (p => getNombrePais(p)));
  }

  _preguntaBanderas() {
    const correcto = muestraAleatoria(this.pool, 1)[0];
    const incorrectos = this._getOpciones(correcto, 3, p => getNombrePais(p));
    const opciones = mezclar([getNombrePais(correcto), ...incorrectos]);
    this.pregunta = {
      tipo: 'banderas',
      texto: currentLang === 'en' ? 'Which country does this flag belong to?' : '¿De qué país es esta bandera?',
      display: correcto.code,
      correcto: getNombrePais(correcto),
      opciones, pais: correcto
    };
    return this.pregunta;
  }

  _preguntaCapitales() {
    const correcto = muestraAleatoria(this.pool, 1)[0];
    const incorrectos = this._getOpciones(correcto, 3, p => getNombreCapital(p));
    const opciones = mezclar([getNombreCapital(correcto), ...incorrectos]);
    this.pregunta = {
      tipo: 'capitales',
      texto: currentLang === 'en' ? `What is the capital of ${getNombrePais(correcto)}?` : `¿Cuál es la capital de ${getNombrePais(correcto)}?`,
      display: correcto.code,
      correcto: getNombreCapital(correcto),
      opciones, pais: correcto
    };
    return this.pregunta;
  }

  _preguntaPoblacion() {
    const [pA, pB] = muestraAleatoria(this.pool, 2);
    const mayor = pA.poblacion > pB.poblacion ? pA : pB;
    this.pregunta = {
      tipo: 'poblacion',
      texto: currentLang === 'en' ? 'Which country has a larger population?' : '¿Cuál país tiene mayor población?',
      display: null,
      correcto: getNombrePais(mayor),
      opciones: [pA, pB], pais: mayor
    };
    return this.pregunta;
  }

  _preguntaBanderasInverso() {
    const correcto = muestraAleatoria(this.pool, 1)[0];
    const incorrectos = this._getOpciones(correcto, 3, p => p.code);
    const opciones = mezclar([correcto.code, ...incorrectos]);
    this.pregunta = {
      tipo: 'banderas_inverso',
      texto: currentLang === 'en' ? `Which is the flag of ${getNombrePais(correcto)}?` : `¿Cuál es la bandera de ${getNombrePais(correcto)}?`,
      display: null,
      correcto: correcto.code,
      opciones, pais: correcto
    };
    return this.pregunta;
  }

  responder(opcion) {
    if (this.respondida || !this.pregunta) return { correcto: false, puntos: 0 };
    this.respondida = true;
    this.detenerTimer();
    const esCorrecto = opcion === this.pregunta.correcto;
    let puntos = 0;
    if (esCorrecto) {
      this.aciertos++;
      this.racha++;
      if (this.racha > this.rachaMax) this.rachaMax = this.racha;
      puntos = CONFIG.PUNTOS_BASE + (this.racha > 1 ? CONFIG.BONUS_RACHA * (this.racha - 1) : 0);
      if (this.formato === 'contrareloj') this.tiempoGlobal += 3;
      this.puntaje += puntos;
    } else {
      this.racha = 0;
      if (this.formato !== 'contrareloj') this.vidas--;
    }
    this.historial.push({
      preguntaTexto: this.pregunta.texto,
      opcionSeleccionada: opcion,
      respuestaCorrecta: this.pregunta.correcto,
      correcto: esCorrecto
    });
    this.preguntaActual++;
    this._verificarFin();
    return { correcto: esCorrecto, puntos };
  }

  tiempoAgotado() {
    if (this.respondida || !this.pregunta) return { correcto: false, puntos: 0 };
    this.respondida = true;
    this.detenerTimer();
    this.racha = 0;
    if (this.formato !== 'contrareloj') this.vidas--;
    this.historial.push({
      preguntaTexto: this.pregunta.texto,
      opcionSeleccionada: '__tiempo_agotado__',
      respuestaCorrecta: this.pregunta.correcto,
      correcto: false
    });
    this.preguntaActual++;
    this._verificarFin();
    return { correcto: false, puntos: 0 };
  }

  _verificarFin() {
    if (this.formato === 'clasico' && this.preguntaActual >= this.totalPreguntas) this.terminado = true;
    if (this.formato !== 'contrareloj' && this.vidas <= 0) this.terminado = true;
  }

  iniciarTimer(onTick, onTimeout) {
    this.detenerTimer();
    if (this.formato === 'contrareloj') {
      this.tiempoRestante = this.tiempoGlobal;
      onTick(this.tiempoRestante);
      this.timerInterval = setInterval(() => {
        this.tiempoGlobal--;
        this.tiempoRestante = this.tiempoGlobal;
        onTick(this.tiempoGlobal);
        if (this.tiempoGlobal <= 0) { this.detenerTimer(); this.terminado = true; onTimeout(); }
      }, 1000);
    } else {
      this.tiempoRestante = CONFIG.TIEMPO_POR_PREGUNTA;
      onTick(this.tiempoRestante);
      this.timerInterval = setInterval(() => {
        this.tiempoRestante--;
        onTick(this.tiempoRestante);
        if (this.tiempoRestante <= 0) { this.detenerTimer(); onTimeout(); }
      }, 1000);
    }
  }

  detenerTimer() {
    if (this.timerInterval) { clearInterval(this.timerInterval); this.timerInterval = null; }
  }

  obtenerResumen() {
    // Si el jugador pierde todas las vidas antes de la pregunta 10, el total
    // debe ser las preguntas realmente jugadas, no 10 (si no, el % y las
    // estadísticas se hundían injustamente).
    const total = Math.max(this.preguntaActual, 1);
    return {
      puntaje: this.puntaje, aciertos: this.aciertos, total,
      porcentaje: total > 0 ? Math.round((this.aciertos / total) * 100) : 0,
      racha: this.rachaMax, vidas: this.vidas,
      modo: this.modo, region: this.region, formato: this.formato,
      historial: this.historial
    };
  }
}