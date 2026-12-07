# 🌍 MapQuiz

Juego de geografía mundial para el navegador. Pon a prueba cuánto sabes de países, banderas, capitales, población e idiomas, con partidas rápidas, ranking global y un reto diario.

**Versión actual:** `1.0.0`

---

## ✨ Características

- **134 países** con bandera, capital, población, región y vecinos.
- **5 modos de juego:** Banderas, Capitales, Población, Banderas Inverso e Idiomas.
- **3 formatos:** Clásico, Supervivencia y Contra Reloj.
- **Filtro por región:** Mundo, América del Norte, América del Sur, Europa, Asia, África y Oceanía.
- **GeoWordle del Día:** adivina el país con pistas de continente, población, capital y vecinos.
- **Modo Idiomas:** reconoce idiomas por escritura o por audio (16 idiomas).
- **Ranking global** compartido en la nube y estadísticas locales.
- **Atlas de geografía** con búsqueda y filtro por región.
- **Interfaz en español e inglés.**
- **4 temas:** oscuro, claro, banderas claro y banderas oscuro.
- **Diseño responsive**, accesible con teclado y lectores de pantalla.
- **Sin build step:** es un sitio estático que funciona directamente en el navegador.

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

El progreso se guarda en `localStorage` y se reinicia a medianoche local.

---

## 🏆 Clasificación y estadísticas

- **Ranking local:** se guarda en el navegador.
- **Ranking global:** se sincroniza con JSONBin y se cachea para evitar peticiones excesivas.
- **Estadísticas:** partidas, aciertos, preguntas, mejor puntaje, racha máxima y progreso por modo y región.

El ranking global valida y sanea todos los datos que recibe (nombres, puntajes, modos, regiones y fechas) antes de mostrarlos.

---

## 🌐 Idiomas de la interfaz

La interfaz está disponible en **español** e **inglés**. El idioma se detecta automáticamente la primera vez y luego se recuerda en `localStorage`.

---

## 🎨 Temas

- 🌙 Oscuro
- ☀️ Claro
- 🏳️ Banderas (claro)
- 🏴 Banderas (oscuro)

El tema elegido se guarda en `localStorage`.

---

## ♿ Accesibilidad

- Navegación con teclado en menús, modos y opciones.
- Indicadores de foco visibles.
- Roles y etiquetas ARIA en controles interactivos.
- Textos alternativos en banderas e imágenes.
- Respeto por `prefers-reduced-motion` en las animaciones principales.

---

## 🚀 Cómo ejecutarlo

No requiere instalación ni compilación. Basta con abrir `index.html`, aunque se recomienda servirlo con un servidor local para que funcionen correctamente las peticiones `fetch`, el audio y las voces del navegador.

### Con Python

```bash
python -m http.server 8000
```

Luego abre <http://localhost:8000>.

### Con VS Code

Puedes usar la extensión **Live Server** y abrir `index.html` con “Open with Live Server”.

---

## 📁 Estructura del proyecto

```text
MapQuiz/
├── index.html          # Estructura de la interfaz
├── css/
│   └── style.css       # Estilos, temas y responsive
├── js/
│   ├── data.js         # Países, regiones, vecinos, coordenadas y traducciones
│   ├── storage.js      # Ranking local/nube y estadísticas
│   ├── game.js         # Motor de los modos clásicos
│   ├── wordle.js       # GeoWordle del Día
│   ├── idiomas.js      # Modo Idiomas (escritura y audio)
│   ├── confetti.js     # Confeti local (sin CDN)
│   └── main.js         # Controlador principal, i18n, menús y ranking
├── audio/
│   ├── sonido_de_acierto.mp3
│   └── sonido_de_fallo.mp3
├── README.md
└── SEGURIDAD.md        # Modelo de seguridad y configuración de la nube
```

---

## 🔢 Versionado

El proyecto usa **versionado semántico** (`MAJOR.MINOR.PATCH`):

- **MAJOR:** cambios incompatibles o rediseños importantes.
- **MINOR:** nuevas funcionalidades compatibles.
- **PATCH:** correcciones de errores y mejoras pequeñas.

La versión actual es **`1.0.0`** y se muestra en el pie del menú principal. La constante `APP_VERSION` de `js/main.js` es la fuente de verdad para la interfaz.

### Historial de versiones

#### 1.0.0 — 2026-12-07

Primera versión publicada. Incluye:

- Modos Banderas, Capitales, Población, Banderas Inverso e Idiomas.
- Formatos Clásico, Supervivencia y Contra Reloj.
- GeoWordle del Día con pistas y estadísticas.
- Ranking global con validación, saneo y respaldo local.
- Atlas de geografía con búsqueda y filtros.
- Interfaz bilingüe (español/inglés) y cuatro temas.
- Mejoras de accesibilidad y navegación por teclado.
- Confeti local sin dependencias CDN.
- Correcciones de partidas, temporizadores, Wordle, ranking y textos.

---

## 🔐 Seguridad y ranking en la nube

La configuración y el modelo de seguridad del ranking compartido están documentados en [`SEGURIDAD.md`](SEGURIDAD.md).

Resumen:

- La clave de JSONBin viaja al navegador y es pública por diseño.
- Se recomienda usar una Access Key limitada a lectura y actualización del bin.
- El ranking se valida y sanea antes de mostrarse o guardarse.
- Hay un límite de envíos para reducir el spam.

---

## 🛠️ Desarrollo

- Los archivos son **UTF-8** y no requieren transpilación.
- No hay dependencias de npm ni proceso de build.
- Para probar cambios, sirve la carpeta con un servidor local y recarga con caché desactivada.

---

## 🙏 Créditos

- Banderas: [flagcdn.com](https://flagcdn.com).
- Tipografías: [Google Fonts](https://fonts.google.com) (Outfit e Inter).
- Algunos efectos de sonido: [Mixkit](https://mixkit.co).
- Voces del modo audio: Web Speech API del navegador.

---

Hecho con cariño para aprender geografía jugando. 🌎
