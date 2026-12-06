# Seguridad del ranking

## Cómo funciona hoy

El navegador habla directamente con JSONBin (`js/storage.js`) usando una clave
que viaja en el código. Eso significa que **la clave es pública**: cualquiera
puede verla en el repositorio o en las herramientas del navegador.

## Qué protege el código desde ahora

- **Validación de todo lo que llega de la nube**: nombre (máx. 20 caracteres,
  sin caracteres de control), puntaje numérico entre 0 y 1.000.000, modo y
  región dentro de listas permitidas, y máximo 20 entradas.
- **Sin XSS**: los nombres se pintan con `textContent`, así que un nombre como
  `<img onerror=...>` se muestra como texto y no se ejecuta.
- **Límite anti-spam**: como máximo un envío a la nube cada 10 segundos por
  navegador.
- **Respaldo local**: si el bin aparece vacío o corrupto, se usa el último
  ranking bueno guardado en caché, y el siguiente guardado lo repuebla.

## El riesgo que queda

La documentación oficial de JSONBin indica que la **Master Key no se puede
borrar ni rotar**. Como la actual ya está publicada, sigue siendo válida para
siempre: alguien podría borrar el bin o crear/borrar otros bins de la cuenta.

Las validaciones evitan el daño en la web (XSS, datos falsos, spam), pero **no
pueden impedir que alguien con la Master Key vacíe el bin**.

## Plan recomendado (sigue siendo JSONBin, ~10 minutos)

1. Crear una **cuenta nueva** en https://jsonbin.io (así la Master Key vieja
   queda asociada a una cuenta abandonada y sin valor).
2. En la cuenta nueva, crear un bin privado llamado `mapquiz-ranking` con este
   contenido inicial:
   ```json
   { "ranking": [] }
   ```
   Anotar el **Bin ID** (aparece en la URL del bin).
3. En https://jsonbin.io/app/api-keys crear una **Access Key**:
   - `bins.read`: ✅
   - `bins.update`: ✅
   - `bins.create`: ❌
   - `bins.delete`: ❌
4. Copiar el Bin ID y la Access Key en `js/storage.js`:
   ```js
   BIN_ID:  'EL_BIN_ID_NUEVO',
   API_KEY: 'LA_ACCESS_KEY',
   ```
5. Cambiar el header de autenticación:
   ```js
   const CLOUD_AUTH_HEADER = 'X-Access-Key';
   ```
6. Probar: jugar una partida, guardar el puntaje y recargar. El ranking debe
   aparecer y mantenerse.

Con la Access Key, incluso si alguien la copia, **no puede borrar el bin ni
tocar otros bins de la cuenta**: solo leer y actualizar.

## Si no quieres crear otra cuenta

Puedes quedarte como estás, pero asume que la Master Key publicada puede usarse
para vaciar el ranking. Las validaciones seguirán evitando el XSS y los datos
falsos, y el respaldo local mostrará el último ranking bueno.

## Checklist

- [ ] Cuenta nueva creada
- [ ] Bin privado `mapquiz-ranking` creado
- [ ] Access Key con solo `read` + `update`
- [ ] `BIN_ID` actualizado
- [ ] `API_KEY` actualizada
- [ ] `CLOUD_AUTH_HEADER` cambiado a `X-Access-Key`
- [ ] Partida de prueba guardada y visible tras recargar

## Decisión (6/12/2026)

Se decidió **mantener la cuenta y el bin actuales** y asumir el riesgo: el peor
caso es que alguien vacíe la clasificación, algo que el respaldo local mitiga
parcialmente.

Regla práctica: **no usar esta cuenta de JSONBin para nada más** (ni datos
personales, ni otros proyectos), porque su Master Key ya es pública y no se
puede revocar.

Si en el futuro el ranking pasa a ser importante, aplicar el plan de arriba.

