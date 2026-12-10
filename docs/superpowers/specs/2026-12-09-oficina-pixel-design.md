# Oficina pixel art: diseño

Fecha: 2026-12-09
Estado: aprobado por Pedro (incluye el orden estable de escritorios)

## Intención

Una vista nueva del dashboard web de agent-board: una oficina en pixel art donde cada sesión de Claude Code es un agente trabajando en su escritorio y sus subagentes se sientan al lado.

**Por qué (en palabras de Pedro):** ver de un vistazo qué hace cada agente, en una vista más bonita de lo que está sucediendo. La pidió «mucho más pulida» que un boceto simple; el nivel visual de referencia es la versión 3 del boceto.

Referencias visuales (fuera del repo, en `.superpowers/brainstorm/`):

- `oficina-v3.png`: captura de la versión aprobada.
- `oficina-v3-generator.mjs`: el generador del boceto. Contiene los sprites como mapas de caracteres (personaje con cuatro peinados y tres caras, silla, escritorio, monitor, laptop, lámpara, taza, globo, íconos, tipografía pixel 3x5, ventana, kanban, rack, gato, plantas) y las paletas. **Es la fuente del arte**: se porta tal cual, no se redibuja.

## Metas

1. Saber el estado de cada sesión y subagente sin leer texto: postura, animación, luz de la placa y globo lo dicen.
2. Saber qué está haciendo cada uno leyendo una sola línea: el globo con la herramienta y su objetivo.
3. Que se vea pulida y viva: animaciones de reposo (respirar, parpadear), ambiente (estrellas, ciudad, neón, LEDs) y el nivel de detalle de la versión 3.
4. Que sirva tanto para dejarla abierta en una segunda pantalla como para echar un vistazo.

## No metas

- Nada en el panel dentro de Claude Code ni en la vista de texto.
- Personajes que caminan o se mueven por la oficina. Cada uno se queda en su escritorio.
- Elegir o personalizar avatares.
- Sonido.
- Historial o repetición de lo que pasó.

## Anti-metas (si pasa esto, fracasó aunque funcione)

- Agregar dependencias, un build, imágenes externas o cualquier carga desde internet. El plugin promete «sin npm install y nada desde internet».
- Que el escritorio de una sesión cambie de lugar mientras la sesión sigue abierta. Lo que hace legible la oficina es que tu sesión esté siempre en el mismo sitio.
- Que la pestaña consuma CPU cuando está oculta o cuando se está mirando la otra vista.
- Que la vista Tablero actual cambie de comportamiento o empeore.
- Que haya que leer el globo para saber si algo anda mal.

## Restricciones

- El dashboard es `dashboard/index.html`, sin dependencias, servido por `dashboard/server.mjs` (Node, solo librería estándar, `127.0.0.1`). Hoy solo sirve `/` y `/api/*`.
- Los datos vienen de `GET /api/sessions` cada 2 s (`POLL_MS`). No se agregan campos al snapshot. Todo lo necesario ya existe: `isWorking`, `updatedAt`, `turnStartedAt`, `currentTool`, `agents[]` (con `status`, `currentTool`, `lastActivityAt`, `consecutiveErrors`, `endedAt`), `project`, `branch`.
- Español e inglés, como el resto del dashboard (`STRINGS`).
- Tema claro y oscuro, como el resto del dashboard (`data-theme`).
- La navegación con teclado debe funcionar; `scripts/demo/capture.mjs check` ya la verifica para el tablero.
- Estilo de código del usuario: TypeScript o JS con tipos explícitos donde aplique, cero comentarios, Conventional Commits.

## Enfoques considerados

| Enfoque | Ventajas | Desventajas |
| --- | --- | --- |
| **A · Canvas con sprites definidos en código** (elegido) | Fluido con muchas sesiones, reutiliza los sprites del boceto tal cual, cero archivos de imagen, cero dependencias | Hay que calcular a mano el clic y el hover; la accesibilidad exige una capa de botones aparte |
| B · SVG con un elemento por píxel, como el boceto | Clic, hover y accesibilidad casi gratis | El boceto con 4 sesiones ya pesa unos 260 KB y tiene miles de nodos; con muchas sesiones, redibujar cada 2 s y animar se vuelve pesado |
| C · Imágenes PNG en el repo y canvas | Permite arte más fino hecho en un editor | Necesita a alguien que dibuje y mantenga esas imágenes; como los sprites salen de código, es A con un paso extra |

Pedro eligió **A**.

## Lo que decidió Pedro

- La metáfora es una **oficina**: escritorios fijos por sesión. Descartó el pueblo por actividad y las islas por proyecto.
- El nivel visual es el de la **versión 3** del boceto.
- **Dónde vive:** dentro del dashboard web, con un selector «Tablero / Oficina» junto al título que recuerda la elección.
- **Muchos subagentes:** hasta dos escritorios chicos por sesión y un «+N» si hay más (ver abajo cómo se dibuja).
- **Clic en un agente:** abre el detalle que el dashboard ya tiene, en un panel encima de la oficina.
- **Día y noche** según el tema: noche con el oscuro, día con el claro.
- **Construcción:** enfoque A.

## Lo que propuse yo (mis decisiones, para revisar)

- **Orden estable de los escritorios.** Antes propuse ordenar por estado (trabajando primero), pero eso movería los escritorios cada vez que una sesión cambia de estado y rompe la meta 1. En su lugar, cada sesión recibe un escritorio cuando aparece, en orden de `startedAt`, y lo conserva mientras siga visible. Cuando una sesión desaparece, su escritorio queda libre y el siguiente que llega lo ocupa. Los escritorios no se compactan mientras la vista está abierta. **Esto corrige algo que ya aprobaste: confírmalo.**
- **Ocupa todo el ancho y tiene un botón de pantalla completa** (Fullscreen API) para dejarla en una segunda pantalla.
- **Aviso en el título de la pestaña:** si hay un subagente trabado, el título empieza con «⚠». Aplica en las dos vistas, porque el aviso sirve igual desde el tablero.
- **Apariencia estable por proyecto:** el color de la ropa sale de un hash del nombre del proyecto, y el peinado y el color de pelo de un hash del id de la sesión. Los subagentes usan un tono más claro de la ropa de su sesión, con peinado y pelo según el hash del id del agente.
- **Subagentes que terminan:** se quedan 2 minutos con la laptop cerrada y un ✓ en el globo, y después su escritorio se libera.
- **Orden de los subagentes en sus dos puestos:** primero los trabados, después los activos y al final los recién terminados. Cambian de puesto entre ellos, pero nunca salen del área de su sesión.
- **Los escritorios se mantienen al recargar.** La asignación se guarda en `localStorage` (`agent-board.desks`: id de sesión → índice de escritorio). Así no cambia al recargar la página ni al pasar de Tablero a Oficina y volver. Una entrada se borra cuando su sesión ya no aparece en `/api/sessions`. Si el almacenamiento falla, se asigna en memoria por `startedAt`, igual que `storePreference` hoy.
- **El «+N» es un letrero, no un tercer escritorio.** Un puesto ocupa justo 160 px y no hay lugar para un tercer escritorio. Con tres o más subagentes visibles se ven los dos primeros, y sobre el segundo cuelga un letrero «+N» en la tipografía pixel. N cuenta solo los subagentes visibles que no tienen escritorio: activos, trabados o terminados hace menos de 2 minutos. Los que terminaron hace más tiempo no cuentan. El letrero tiene su propio botón en la capa accesible («y 3 subagentes más») y abre el detalle de la sesión, que ya lista todos sus subagentes.
- **Qué se ve en la vista Oficina.** Se mantienen el encabezado (título, selectores, uso del plan) y el aviso de conexión. Se ocultan los KPI, la tabla de sesiones, los gráficos, la línea de tiempo y el bloque de detalle y registro. La oficina sale del ancho máximo de `.shell` y ocupa todo el ancho de la ventana con 16 px de margen, para que en una segunda pantalla de 1920 px la escala llegue a 4. El panel lateral no duplica nada: mueve los nodos `#detail` y `#log` existentes al panel mientras está abierto y los devuelve al cerrarlo o al volver a Tablero. La selección sigue usando el hash de la URL, compartido con el Tablero.

## Comportamiento

### Estados de una sesión (escritorio principal)

Se usan las reglas que ya existen en el dashboard: `health()` y `STALE_AFTER_MS`.

| Estado | Personaje | Globo | Luz de la placa | Lámpara y monitor |
| --- | --- | --- | --- | --- |
| Trabajando (`isWorking`) | Teclea y respira | Ícono de la herramienta y su objetivo | Verde con pulso | Encendidos; la pantalla corre según la herramienta |
| Te espera (`!isWorking`, con señal) | Duerme con «Z»; la taza humea | ✓ «te espera» | Amarilla fija | Encendidos; cursor parpadeando |
| Sin señal (más de 20 s sin actualizar) | No está; la silla está corrida | No hay globo; arriba dice «sin señal · 2 min» | Gris | Apagados; post-it en el monitor |

Si alguno de sus subagentes está trabado, la luz de la placa de la sesión pasa a **roja parpadeante**, sin importar el estado de la sesión.

### Estados de un subagente (escritorio chico)

Trabado = `agentAlertText(agent) !== null`. Es la regla que ya existe: herramienta corriendo 3 min o más, 3 min sin actividad, o 3 errores seguidos.

| Estado | Personaje | Globo |
| --- | --- | --- |
| Activo (`pending`, `running`, `waiting`) | Teclea | Solo el ícono de la herramienta |
| Trabado | Cara de preocupación y gota de sudor | Rojo parpadeante: «!» y el tiempo («7 min») o «3 errores» |
| Terminado hace menos de 2 min | Quieto, laptop cerrada | ✓ (✗ si `failed` o `killed`) |

### Herramienta → ícono y pantalla

| Herramientas | Ícono | Pantalla |
| --- | --- | --- |
| Edit, Write, NotebookEdit, MultiEdit | Lápiz | Código de colores |
| Read, Grep, Glob, LS | Lupa | Página clara con líneas de texto |
| Bash, BashOutput | Terminal | Texto verde sobre negro |
| WebFetch, WebSearch | Globo terráqueo (nuevo) | Página con barra de navegador (nueva) |
| Task, Agent | Dos personitas (nuevo) | Código de colores |
| Cualquier otra, incluidas las MCP | Engranaje (nuevo) | Código de colores |

Texto del globo de la sesión: el `summary` de la herramienta reducido a su parte más reconocible (nombre del archivo sin ruta, o las primeras palabras del comando), en mayúsculas y cortado a 16 caracteres con «…». Si no hay herramienta en curso pero está trabajando, va el ícono de engranaje con «pensando».

### Disposición

- La escena tiene una resolución lógica fija de 400 px de ancho y se escala por un factor entero, el mayor que entra en el ancho disponible (mínimo 1), sin suavizado.
- La pared de arriba (ventanas, neón, kanban, reloj, repisa, rack) va siempre. Debajo, una grilla de puestos de 2 columnas, cada uno de 160 × 66 px lógicos: escritorio principal de 72 px y dos escritorios chicos de 40 px. Si el ancho disponible es menor que 800 px de pantalla, la grilla pasa a 1 columna y la escena a 200 px lógicos de ancho, con la pared recortada a una sola ventana y el kanban.
- La altura crece con las filas. Si no entra en la pantalla, la página hace scroll; en pantalla completa se elige la escala para que entre todo, y si con escala 1 sigue sin entrar, se hace scroll dentro.
- Los decorados (gato, plantas) se ubican en los huecos que quedan libres en la última fila.
- Sin sesiones: la oficina vacía, con las lámparas apagadas y el texto «Sin sesiones abiertas» en la tipografía pixel.

### Interacción

- **Hover:** el agente se ilumina y aparece un tooltip HTML (no dibujado en el canvas) con proyecto, rama, estado y la herramienta completa.
- **Clic o Enter** sobre un agente: abre un panel lateral derecho con el detalle que el dashboard ya tiene (`renderDetail` y `renderLog`), seleccionando la sesión o el subagente con `selectSession` o `selectAgent`. **Esc** o el botón de cerrar lo cierran y devuelven el foco al agente.
- **Teclado y lectores de pantalla:** encima del canvas va una capa de `<button>` transparentes, uno por agente y posicionados sobre su sprite, con `aria-label` («agent-board, trabajando: Edit views.tsx»). Tab los recorre en orden de lectura. El canvas tiene `aria-hidden="true"`.
- **Selector de vista:** un control segmentado «Tablero / Oficina» en `.preferences`. Se guarda en `localStorage` (`agent-board.view`) y también acepta `?view=office` en la URL, igual que hoy se hace con `?lang=`.

### Animación y rendimiento

- Un único bucle con `requestAnimationFrame`, limitado a unos 10 cuadros por segundo. Todas las animaciones son por pasos, como en el boceto.
- Los sprites se pintan una vez a canvas fuera de pantalla (por paleta y estado) al cargar o al cambiar de tema. El bucle solo copia imágenes.
- El bucle se detiene si `document.hidden` es verdadero o si la vista activa es Tablero.
- Con `prefers-reduced-motion: reduce` se pinta un solo cuadro por actualización de datos. El estado sigue legible por la postura, el globo y la luz.

### Día y noche

- **Oscuro:** la escena del boceto tal cual.
- **Claro:** cielo de día en las ventanas (celeste, nubes, sin estrellas ni luces de ciudad), pared y paneles más claros, lámparas encendidas pero sin halo, y el neón apagado como letrero simple. Paleta exacta: la decide quien construye, siguiendo el mismo nivel de detalle.

### Idiomas

Todos los textos dibujados («te espera», «sin señal», «pensando», columnas del kanban, «Sin sesiones abiertas») y los `aria-label` salen de `STRINGS`, en español e inglés. La tipografía pixel incluye las mayúsculas acentuadas (Á, É, Í, Ó, Ú, Ü, Ñ) y los signos ¿ ¡ … ✓ ✗.

## Archivos (propuesta)

- `dashboard/office/sprites.mjs`: mapas de caracteres y paletas portados del generador.
- `dashboard/office/layout.mjs`: funciones puras. Asignación estable de escritorios, orden de subagentes, estado visual de cada agente, mapeo de herramienta a ícono y texto del globo.
- `dashboard/office/renderer.mjs`: canvas, caché de sprites, bucle y hit-testing.
- `dashboard/index.html`: selector de vista, contenedor, capa de botones, panel lateral y textos nuevos en `STRINGS`. Carga `office/*.mjs` con `<script type="module">`.
- `dashboard/server.mjs`: sirve `GET /office/<nombre>.mjs` desde una lista fija de archivos, con `content-type: text/javascript`. Mantiene la validación de host.

Se separa en archivos porque `index.html` ya tiene 2.500 líneas, y porque así `layout.mjs` se puede probar con `node --test`, que no necesita dependencias.

## Pruebas

- **Unitarias** con `node --test` sobre `layout.mjs`:
  - un escritorio no cambia de lugar cuando cambia el estado de su sesión;
  - un escritorio libre se reutiliza;
  - la asignación guardada sobrevive a una recarga y se limpia cuando la sesión desaparece;
  - la regla de trabado coincide con `agentAlertText`;
  - el «+N» aparece con tres o más subagentes;
  - el mapeo de herramientas y el corte del texto del globo.
- Se agrega el paso `node --test` al CI.
- **`scripts/demo/capture.mjs check`:** cambiar a Oficina, recorrer los agentes con Tab, abrir el detalle con Enter y cerrarlo con Esc devolviendo el foco.
- **`scripts/demo/capture.mjs stills`:** captura de la oficina en claro y oscuro para `docs/`, con los datos de `scenario.mjs`.

## Documentación

- README: la vista Oficina en la lista de vistas, con una captura.
- CHANGELOG: la entrada de la versión que la publique.

## Lo que queda en manos de quien construye

- La paleta exacta del modo día.
- Los sprites nuevos (globo terráqueo, dos personitas, engranaje, ✗, pantalla de navegador), con el mismo estilo de los existentes.
- La forma del control segmentado y del panel lateral, siguiendo los estilos actuales del dashboard.
- Cómo compartir con `office/*.mjs` lo que hoy vive dentro de `index.html` (`agentAlertText`, `health`, `t`): pasarlo como parámetros o moverlo a un módulo.
- La posición exacta de los decorados de la pared en el modo de una columna.
