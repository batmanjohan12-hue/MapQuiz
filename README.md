# 🌍 MapQuiz

Juego de geografía mundial para el navegador. Pon a prueba cuánto sabes de países, banderas, capitales, población e idiomas, con partidas rápidas, un reto diario y estadísticas de tu progreso.

**Versión actual:** `2.2.1`

---

## ✨ Qué ofrece

- **134 países** con bandera, capital, población, región y vecinos.
- **5 modos de juego:** Banderas, Capitales, Población, Banderas Inverso e Idiomas.
- **3 formatos:** Clásico, Supervivencia y Contra Reloj.
- **Filtro por región:** Mundo, América del Norte, América del Sur, Europa, Asia, África y Oceanía.
- **GeoWordle del Día:** adivina el país con pistas de continente, población, capital y vecinos.
- **Modo Idiomas:** reconoce idiomas por escritura o por audio.
- **Atlas de geografía** con búsqueda, filtro por región, globo terráqueo interactivo para explorar y tocar cualquier país, y vista de cada país con su bandera sobre el territorio y su superficie y densidad dentro del globo.
- **Estadísticas y mejores puntajes** guardados en tu navegador.
- **Interfaz en español e inglés.**
- **4 temas:** oscuro, claro, banderas claro y banderas oscuro.
- **Diseño responsive**, accesible con teclado y lectores de pantalla.
- **Instalable y sin conexión (PWA):** se puede instalar como app y funciona aunque no haya internet.
- **Recursos locales:** banderas, fuentes y sonidos propios, sin depender de CDN externos.

---

## 🎮 Modos de juego

| Modo | Qué se pregunta |
| --- | --- |
| 🚩 **Banderas** | Identifica el país a partir de su bandera. |
| 🏛️ **Capitales** | Elige la capital correcta de un país. |
| 👥 **Población** | Decide qué país tiene más habitantes. |
| 🔄 **Banderas Inverso** | Elige la bandera correcta a partir del nombre del país. |
| 🗣️ **Idiomas** | Reconoce un idioma por un texto o por una locución. |

### Formatos

- **⏱️ Clásico:** 10 preguntas con 15 segundos por pregunta.
- **❤️ Supervivencia:** empiezas con 3 vidas; cada fallo o tiempo agotado resta una.
- **⚡ Contra Reloj:** 60 segundos en total; cada acierto suma 3 segundos.

---

## 🗣️ Modo Idiomas

Incluye dos submodos:

- **Escritura:** lee un fragmento y adivina en qué idioma está escrito.
- **Audio:** escucha una locución generada con la Web Speech API y elige el idioma.

Idiomas disponibles: español, inglés, francés, alemán, portugués, italiano, japonés, chino, árabe, ruso, coreano, hindi, turco, griego, polaco y holandés.

> El submodo de audio depende de las voces instaladas en el navegador y el sistema operativo. Si no hay voz para un idioma, se usa la más cercana disponible.

---

## 🌍 GeoWordle del Día

Un país secreto distinto cada día (según la fecha local). Tienes 4 intentos y pistas que se desbloquean con los fallos:

- Continente
- Población
- Capital
- Vecinos

El progreso se guarda en el navegador y se reinicia a medianoche local.

---

## 🗺️ Atlas de geografía

Explora los 134 países con búsqueda y filtro por región. Puedes abrir directamente el **globo interactivo** desde la opción «Abrir globo interactivo» del Atlas y tocar cualquier país del globo para seleccionarlo, o tocar un país de la lista para abrir el globo centrado en él. El globo se puede arrastrar para girar, hacer zoom con la rueda del ratón, pellizcando en pantalla táctil o con los botones `+` y `−`, y se recentra con doble clic o con el botón correspondiente. Mientras la vista del globo está abierta, el desplazamiento de la página de fondo queda bloqueado. Sobre el país destaca su bandera y, dentro del propio globo, se muestran su superficie y su densidad de población.

---

## 📊 Estadísticas y mejores puntajes

- **Estadísticas locales:** partidas, aciertos, preguntas, mejor puntaje, racha máxima y progreso por modo y región.
- **Mejor puntaje por modo:** se muestra en el menú principal y en los resultados de cada partida.
- **Todo se guarda solo en tu navegador.** No hay cuentas, clasificaciones globales ni envío de puntajes a internet.

---

## 🌐 Idiomas de la interfaz

La interfaz está disponible en **español** e **inglés**. El idioma se detecta automáticamente la primera vez y luego se recuerda en el navegador.

---

## 🎨 Temas

- 🌙 Oscuro
- ☀️ Claro
- 🏳️ Banderas (claro)
- 🏴 Banderas (oscuro)

El tema elegido se guarda en el navegador.

---

## ♿ Accesibilidad

- Navegación con teclado en menús, modos y opciones.
- Indicadores de foco visibles.
- Roles y etiquetas ARIA en controles interactivos.
- Textos alternativos en banderas e imágenes.
- Respeto por `prefers-reduced-motion` en las animaciones principales.

---

## 🔢 Versión

La versión actual es **`2.2.1`** y se muestra en el pie del menú principal.

### Historial

#### 2.2.1 — 2026-12-30

- El globo del Atlas incorpora zoom con rueda, gesto de pellizco y botones `+` / `−`.
- El fondo del Atlas queda bloqueado al desplazarse mientras el globo está abierto.

#### 2.2.0 — 2026-12-30

- El Atlas incluye una opción para abrir directamente el globo terráqueo 3D interactivo y tocar cualquier país.
- Las tarjetas del Atlas abren una vista limpia de cada país con globo terráqueo 3D interactivo.
- La bandera flota sobre el país señalado y el globo muestra dentro su superficie y densidad de población.

#### 2.1.0 — 2026-12-30

- Se añade soporte PWA y funcionamiento sin conexión.
- Banderas, fuentes y sonidos pasan a ser recursos locales, sin CDN externos.

#### 2.0.0 — 2026-12-07

- Se eliminan las clasificaciones globales y locales.
- Las estadísticas y los mejores puntajes por modo se guardan únicamente en el navegador.
- Se añade el mejor puntaje por modo al menú principal y a los resultados.
- Se simplifican el menú y la pantalla de resultados.

#### 1.0.0 — 2026-12-07

Primera versión publicada. Incluye:

- Modos Banderas, Capitales, Población, Banderas Inverso e Idiomas.
- Formatos Clásico, Supervivencia y Contra Reloj.
- GeoWordle del Día con pistas y estadísticas.
- Atlas de geografía con búsqueda y filtros.
- Interfaz bilingüe (español/inglés) y cuatro temas.
- Mejoras de accesibilidad y navegación por teclado.
- Confeti local sin dependencias CDN.
- Correcciones de partidas, temporizadores, Wordle y textos.

---

## 🙏 Créditos

- Banderas: [flagcdn.com](https://flagcdn.com) (copias locales).
- Tipografías: [Google Fonts](https://fonts.google.com) (Outfit e Inter, copias locales).
- Algunos efectos de sonido: [Mixkit](https://mixkit.co) (copias locales).
- Voces del modo audio: Web Speech API del navegador.
- Datos ampliados de países (superficie): [mledoze/countries](https://github.com/mledoze/countries).
- Geometría del globo: [Natural Earth](https://www.naturalearthdata.com/) (dominio público, simplificada localmente).

---

Hecho con cariño para aprender geografía jugando. 🌎
