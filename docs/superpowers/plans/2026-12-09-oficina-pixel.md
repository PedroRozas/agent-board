# Oficina pixel art: plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Agregar al dashboard web una vista «Oficina» en pixel art, dibujada en canvas, donde cada sesión es un agente en un escritorio fijo y sus subagentes se sientan al lado.

**Architecture:** Módulos ES sin dependencias en `dashboard/office/`, servidos por `server.mjs` desde una lista fija. Las reglas (escritorios, estados, textos, geometría) son funciones puras en `layout.mjs`, probadas con `node --test`. El dibujo (`sprites.mjs`, `paint.mjs`, `scene.mjs`) recibe una fábrica de canvas para poder probarse con un contexto falso. `office.mjs` controla el canvas, el bucle, la capa de botones y el tooltip. `index.html` arma los datos de entrada, agrega el selector de vista y el panel lateral, y carga el módulo con `import()` dinámico.

**Tech Stack:** JavaScript ES2022 en el navegador y Node 22 (solo librería estándar), Canvas 2D, `node:test`, playwright-core para `scripts/demo/capture.mjs`.

**Spec:** `docs/superpowers/specs/2026-12-09-oficina-pixel-design.md`. La fuente del arte es `.superpowers/brainstorm/oficina-v3-generator.mjs` y la referencia visual es `.superpowers/brainstorm/oficina-v3.png`.

## Global Constraints

- Sin dependencias nuevas, sin build y sin cargar nada desde internet.
- Cero comentarios en el código (ni JSDoc ni `TODO`).
- Commits en Conventional Commits. **Nunca commitear sin el permiso explícito de Pedro, pedido cada vez.** Sin trailer `Co-Authored-By`. Nunca pushear ni crear PRs.
- Todo el trabajo va en una sola rama: `feat/office-view`.
- Seguir el estilo del dashboard: `const` y arrow functions, sin punto y coma, comillas simples, 2 espacios.
- Constantes del spec: escena de 400 px lógicos de ancho (200 en modo angosto), cambio a una columna con menos de 800 px de pantalla, puesto de 160 × 66 px lógicos, escritorio principal de 72 px, escritorios chicos de 40 px, 2 subagentes sentados como máximo, permanencia de 2 min (`120_000` ms) para los terminados, unos 10 cuadros por segundo, globo de 16 caracteres como máximo.
- Claves de `localStorage`: `agent-board.view` (`board` | `office`) y `agent-board.desks` (id de sesión → índice de escritorio). Parámetro de URL: `?view=office`.
- Español e inglés. Tema claro (de día) y oscuro (de noche).

## Review Focus

1. **`agent-board.desks` corrupto o viejo** (JSON inválido, índices negativos o repetidos, ids que ya no existen): se ignoran las entradas malas y nunca se lanza un error. Test en la Tarea 2.
2. **Dos sesiones con el mismo `startedAt` en el mismo refresco:** el orden se desempata por `id` para que sea determinista. Test en la Tarea 2.
3. **Proyectos y resúmenes con minúsculas, emoji, alfabetos no latinos o muy largos:** se recortan y los caracteres sin glifo se dibujan con un glifo de reemplazo, sin lanzar errores. Tests en las Tareas 2 y 3.
4. **Sesión trabajando sin herramienta en curso, y subagente `running` sin herramienta con alerta `quiet`:** el globo muestra «pensando» y el subagente marca los minutos de trabado. Test en la Tarea 2.
5. **Cambio de ancho (de dos columnas a una) con escritorios ya asignados:** la asignación no cambia; solo cambian las posiciones. Test en la Tarea 2 y verificación en la Tarea 7.

---

### Tarea 1: Servir los módulos de la oficina y correr sus tests en CI

**Files:**
- Modify: `dashboard/server.mjs`
- Create: `dashboard/office/layout.mjs` (vacío salvo `export {}`, lo llena la Tarea 2)
- Create: `tests/office/server.test.mjs`
- Modify: `.github/workflows/ci.yml`
- Create: `.gitignore`

**Interfaces:**
- Produces: `GET /office/<nombre>.mjs` responde 200 con `content-type: text/javascript; charset=utf-8` y `cache-control: no-store` para los nombres de `OFFICE_FILES`; cualquier otro responde 404 con `{ error: 'not found' }`.
- Produces: `OFFICE_FILES = new Set(['office.mjs', 'layout.mjs', 'sprites.mjs', 'paint.mjs', 'scene.mjs', 'strings.mjs'])`.

- [ ] **Step 1: Crear la rama**

Run: `git switch -c feat/office-view`
Expected: `Switched to a new branch 'feat/office-view'`

- [ ] **Step 2: Escribir el test que falla**

En `tests/office/server.test.mjs`, con `node:test` y `node:assert/strict`, levantar `node dashboard/server.mjs <puerto libre>` con `HOME` apuntando a un directorio temporal, esperar el `agent-board: http://` en stdout y matar el proceso en `after`. Tests:

```js
test('serves an office module as JavaScript', async () => {
  const response = await fetch(`${base}/office/layout.mjs`)
  assert.equal(response.status, 200)
  assert.equal(response.headers.get('content-type'), 'text/javascript; charset=utf-8')
})

test('rejects office files that are not listed', async () => {
  assert.equal((await fetch(`${base}/office/unknown.mjs`)).status, 404)
  assert.equal((await rawGet('/office/%2e%2e/server.mjs')).status, 404)
})

test('keeps rejecting foreign hosts on office routes', async () => {
  assert.equal((await rawGet('/office/layout.mjs', { host: 'evil.example' })).status, 403)
})
```

`rawGet(path, headers)` usa `node:http.request` para que la ruta no se normalice.

- [ ] **Step 3: Verificar que falla**

Run: `node --test tests/office/`
Expected: FAIL; `serves an office module as JavaScript` recibe 404.

- [ ] **Step 4: Implementar la ruta en `dashboard/server.mjs`**

`OFFICE_DIR = join(dirname(PAGE_PATH), 'office')`. En `handleRequest`, después de la validación de host y de método: si `pathname.startsWith('/office/')`, tomar `pathname.slice('/office/'.length)`, buscarlo en `OFFICE_FILES` y leerlo de `OFFICE_DIR`; si no está, 404.

- [ ] **Step 5: Verificar que pasa**

Run: `node --test tests/office/`
Expected: PASS, 3 tests.

- [ ] **Step 6: CI y `.gitignore`**

En `ci.yml`, después de `setup-node`, agregar `- run: node --test tests/office/`. En `.gitignore`: `.superpowers/`, `.playwright-mcp/` y `.DS_Store`.

- [ ] **Step 7: Pedir permiso para commitear**

Mensaje propuesto: `feat(dashboard): serve office modules`. Commitear solo si Pedro lo aprueba.

---

### Tarea 2: Reglas de la oficina (`layout.mjs`)

**Files:**
- Modify: `dashboard/office/layout.mjs`
- Test: `tests/office/layout.test.mjs`

**Interfaces:**
- Consumes: nada.
- Produces, como entrada que arma `index.html` (Tarea 6):
  - `OfficeSession = { id, project, branch, startedAt, health: 'working' | 'idle' | 'stale', staleForMs, tool: { name, summary } | null, agents: OfficeAgent[] }`
  - `OfficeAgent = { id, type, status, startedAt, endedAt: number | null, tool: { name, summary } | null, alert: { kind: 'slowTool' | 'quiet', ms } | { kind: 'failing', errors } | null }`
- Produces, como exports de `layout.mjs`:
  - `FINISHED_LINGER_MS = 120_000`, `MAX_SEATED = 2`, `WIDE_WIDTH = 400`, `NARROW_WIDTH = 200`, `NARROW_BELOW_PX = 800`, `ROW_HEIGHT = 66`, `FIRST_DESK_TOP = 128`
  - `hashString(text: string): number`, con FNV-1a de 32 bits sin signo.
  - `assignDesks(sessions: { id, startedAt }[], saved: unknown): Record<string, number>`
  - `visibleSubagents(agents: OfficeAgent[], now: number): { seated: OfficeAgent[], overflow: number }`
  - `toolIcon(toolName: string | null): 'edit' | 'read' | 'bash' | 'web' | 'task' | 'other'`
  - `bubbleLabel(summary: string): string`, `plateLabel(project: string): string`, `agentShortName(type: string): string`
  - `stationLook(session: OfficeSession): { pose: 'typing' | 'sleeping' | 'absent', plate: 'green' | 'yellow' | 'grey' | 'red', screen: ScreenKind, bubble: Bubble | null }`
  - `subagentLook(agent: OfficeAgent, now: number): { pose: 'typing' | 'worried' | 'resting', screen: ScreenKind, bubble: Bubble }`
  - `ScreenKind = 'edit' | 'read' | 'bash' | 'web' | 'done' | 'off' | 'closed'`
  - `Bubble = { icon: 'edit' | 'read' | 'bash' | 'web' | 'task' | 'other' | 'done' | 'failed' | 'alert', tone: 'normal' | 'alert' | 'done', text: { key: 'tool', value: string } | { key: 'waiting' } | { key: 'thinking' } | { key: 'minutes', value: number } | { key: 'errors', value: number } | null }`
  - `appearance(projectKey: string, id: string): { shirt: number, hairStyle: 'short' | 'long' | 'bun' | 'cap', hair: number }`, con `shirt` en 0..5 y `hair` en 0..4.
  - `sceneLayout(deskCount: number, mode: 'wide' | 'narrow'): { width, height, columns, desks: { x, y }[] }`
  - `pickScale(sceneWidth, sceneHeight, availableWidth, availableHeight: number | null): number`
  - `hitRegions(desk: { x, y }, seatedCount: number, hasOverflow: boolean): { session: Rect, agents: Rect[], overflow: Rect | null }`, con `Rect = { x, y, w, h }` en píxeles lógicos.
  - `buildOfficeModel(sessions: OfficeSession[], saved: unknown, now: number, mode: 'wide' | 'narrow'): { desks: Record<string, number>, layout, stations: Station[] }`
  - `Station = { index, desk: { x, y }, session: OfficeSession | null, look, appearance, seated: { agent, look, appearance }[], overflow: number, regions }`. Si `session` es `null`, es un escritorio libre.

- [ ] **Step 1: Escribir los tests que fallan**

```js
const session = (id, startedAt, extra = {}) => ({ id, project: 'p', branch: 'main', startedAt, health: 'working', staleForMs: 0, tool: null, agents: [], ...extra })
const agent = (id, extra = {}) => ({ id, type: 'general-purpose', status: 'running', startedAt: 0, endedAt: null, tool: null, alert: null, ...extra })

test('a desk keeps its place when the session changes state', () => {
  const first = assignDesks([session('a', 1), session('b', 2)], {})
  assert.deepEqual(first, { a: 0, b: 1 })
  assert.deepEqual(assignDesks([session('b', 2, { health: 'idle' }), session('a', 1)], first), first)
})

test('a freed desk goes to the next session that arrives', () => {
  assert.deepEqual(assignDesks([session('b', 2), session('c', 3)], { a: 0, b: 1 }), { b: 1, c: 0 })
})

test('sessions that start at the same time are ordered by id', () => {
  assert.deepEqual(assignDesks([session('z', 5), session('m', 5)], {}), { m: 0, z: 1 })
})

test('corrupt saved desks are ignored', () => {
  for (const saved of [null, 'x', [], { a: -1 }, { a: 1.5 }, { a: 0, b: 0 }]) {
    const desks = assignDesks([session('a', 1), session('b', 2)], saved)
    assert.deepEqual(new Set(Object.values(desks)).size, 2)
    assert.ok(Object.values(desks).every(index => Number.isInteger(index) && index >= 0))
  }
})

test('two subagents get a desk and the rest are counted', () => {
  const agents = [agent('1'), agent('2'), agent('3'), agent('old', { status: 'completed', endedAt: 0 })]
  const { seated, overflow } = visibleSubagents(agents, 10 * 60_000)
  assert.equal(seated.length, 2)
  assert.equal(overflow, 1)
})

test('stuck subagents sit first and finished ones linger for two minutes', () => {
  const now = 1_000_000
  const agents = [
    agent('done', { status: 'completed', endedAt: now - 119_000 }),
    agent('ok'),
    agent('stuck', { alert: { kind: 'slowTool', ms: 7 * 60_000 } }),
    agent('gone', { status: 'completed', endedAt: now - 121_000 }),
  ]
  const { seated, overflow } = visibleSubagents(agents, now)
  assert.deepEqual(seated.map(a => a.id), ['stuck', 'ok'])
  assert.equal(overflow, 1)
})

test('tools map to icons', () => {
  assert.equal(toolIcon('Edit'), 'edit')
  assert.equal(toolIcon('MultiEdit'), 'edit')
  assert.equal(toolIcon('Grep'), 'read')
  assert.equal(toolIcon('BashOutput'), 'bash')
  assert.equal(toolIcon('WebSearch'), 'web')
  assert.equal(toolIcon('Agent'), 'task')
  assert.equal(toolIcon('mcp__github__create_issue'), 'other')
  assert.equal(toolIcon(null), 'other')
})

test('labels are cut to fit their sign', () => {
  assert.equal(bubbleLabel('views.tsx'), 'VIEWS.TSX')
  assert.equal(bubbleLabel('npx  playwright test checkout.spec.ts'), 'NPX PLAYWRIGHT …')
  assert.equal(bubbleLabel('npx playwright test').length <= 16, true)
  assert.equal(plateLabel('a-very-long-project-name'), 'A-VERY-LONG-…')
  assert.equal(agentShortName('general-purpose'), 'GENERAL')
  assert.equal(agentShortName('feature-dev:code-reviewer'), 'CODE-REV…')
  assert.equal(agentShortName('Explore'), 'EXPLORE')
})

test('cutting a label never splits an emoji', () => {
  const label = plateLabel('🚀'.repeat(20))
  assert.equal(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])/.test(label), false)
  assert.equal([...label].length, 13)
})

test('the session look follows its health and its subagents', () => {
  assert.equal(stationLook(session('a', 1, { tool: { name: 'Edit', summary: 'views.tsx' } })).plate, 'green')
  assert.deepEqual(stationLook(session('a', 1)).bubble, { icon: 'other', tone: 'normal', text: { key: 'thinking' } })
  assert.deepEqual(stationLook(session('a', 1, { health: 'idle' })).bubble, { icon: 'done', tone: 'done', text: { key: 'waiting' } })
  assert.equal(stationLook(session('a', 1, { health: 'stale' })).pose, 'absent')
  assert.equal(stationLook(session('a', 1, { health: 'idle', agents: [agent('s', { alert: { kind: 'quiet', ms: 4 * 60_000 } })] })).plate, 'red')
})

test('a stuck subagent shows minutes or errors', () => {
  assert.deepEqual(subagentLook(agent('s', { alert: { kind: 'quiet', ms: 7 * 60_000 + 5_000 } }), 0).bubble.text, { key: 'minutes', value: 7 })
  assert.deepEqual(subagentLook(agent('s', { alert: { kind: 'failing', errors: 3 } }), 0).bubble.text, { key: 'errors', value: 3 })
  assert.equal(subagentLook(agent('f', { status: 'failed', endedAt: 0 }), 0).bubble.icon, 'failed')
})

test('the same project always gets the same shirt', () => {
  assert.equal(appearance('agent-board', 'x').shirt, appearance('agent-board', 'y').shirt)
})

test('the scene grows by rows and narrows to one column', () => {
  assert.deepEqual(sceneLayout(4, 'wide').desks.map(d => [d.x, d.y]), [[14, 128], [206, 128], [14, 194], [206, 194]])
  assert.equal(sceneLayout(4, 'wide').height, 222)
  assert.equal(sceneLayout(0, 'wide').height, 156)
  assert.deepEqual(sceneLayout(2, 'narrow').desks.map(d => [d.x, d.y]), [[20, 128], [20, 194]])
  assert.equal(sceneLayout(2, 'narrow').width, 200)
})

test('the scale is the largest whole number that fits', () => {
  assert.equal(pickScale(400, 222, 1888, null), 4)
  assert.equal(pickScale(400, 222, 1888, 700), 3)
  assert.equal(pickScale(400, 222, 300, null), 1)
})

test('changing width keeps every session on its desk', () => {
  const sessions = [session('a', 1), session('b', 2), session('c', 3)]
  const wide = buildOfficeModel(sessions, {}, 0, 'wide')
  const narrow = buildOfficeModel(sessions, wide.desks, 0, 'narrow')
  assert.deepEqual(narrow.desks, wide.desks)
  assert.equal(narrow.layout.columns, 1)
})

test('a hole left by a closed session is drawn as a free desk', () => {
  const model = buildOfficeModel([session('b', 2)], { a: 0, b: 1 }, 0, 'wide')
  assert.equal(model.stations[0].session, null)
  assert.equal(model.stations[1].session.id, 'b')
})
```

- [ ] **Step 2: Verificar que fallan**

Run: `node --test tests/office/`
Expected: FAIL; `assignDesks is not a function`.

- [ ] **Step 3: Implementar `layout.mjs`**

Reglas que los tests no fijan del todo:
- `assignDesks`: primero sanea `saved` (solo objetos planos con enteros ≥ 0 sin repetir; ante un índice repetido, gana el primero en el orden de las sesiones), conserva a las sesiones presentes y asigna a las nuevas, ordenadas por `startedAt` y luego `id`, el índice libre más bajo.
- `bubbleLabel`: colapsa los espacios, pasa a mayúsculas y, si supera 16 caracteres, corta a 15 y agrega `…`. Los cortes cuentan por punto de código (`[...text]`), no por unidad UTF-16. `plateLabel`: lo mismo con 13. `agentShortName`: toma lo que sigue al último `:`; si tiene 9 caracteres o menos lo usa; si no, usa el primer segmento antes de `-` cuando ese segmento tiene 5 o más caracteres; si no, corta a 8 y agrega `…`. Todo en mayúsculas.
- `stationLook`: `stale` → `absent`, placa gris, pantalla `off`, sin globo. `idle` → `sleeping`, placa amarilla, pantalla `done`. `working` → `typing`, placa verde, pantalla según `toolIcon` (`task` y `other` usan `edit`). La placa pasa a `red` si cualquier agente tiene `alert !== null`.
- `subagentLook`: un agente con `alert` → `worried`, tono `alert`, ícono `alert`, texto en minutos (`Math.floor(ms / 60_000)`) o errores. Activo → `typing`, solo el ícono, `text: null`. Terminado → `resting`, pantalla `closed`, ícono `done` o `failed` (`failed`, `killed`).
- `sceneLayout`: `rows = Math.max(1, Math.ceil(deskCount / columns))`, `height = 90 + 66 * rows`. En modo ancho los escritorios van en `x` 14 y 206; en modo angosto, en `x` 20.
- `hitRegions(desk)`: sesión `{ x: desk.x, y: desk.y - 40, w: 72, h: 60 }`, agente i `{ x: desk.x + 76 + 44 * i, y: desk.y - 40, w: 40, h: 60 }`, letrero `{ x: desk.x + 144, y: desk.y - 52, w: 16, h: 9 }`.
- `appearance`: `shirt = hashString(projectKey) % 6`; `hairStyle` y `hair` salen de `hashString(id)`.

- [ ] **Step 4: Verificar que pasan**

Run: `node --test tests/office/`
Expected: PASS, todos los tests de `layout` y de `server`.

- [ ] **Step 5: Pedir permiso para commitear**

Mensaje propuesto: `feat(office): add desk assignment and agent look rules`.

---

### Tarea 3: Sprites, tipografía y textos (`sprites.mjs`, `paint.mjs`, `strings.mjs`)

**Files:**
- Create: `dashboard/office/sprites.mjs`
- Create: `dashboard/office/paint.mjs`
- Create: `dashboard/office/strings.mjs`
- Test: `tests/office/sprites.test.mjs`

**Interfaces:**
- Consumes: los nombres de íconos y de `ScreenKind` de la Tarea 2.
- Produces:
  - `sprites.mjs`: `SPRITES` (mapas de caracteres portados del generador: `hair.short|long|bun|cap`, `faces.open|closed|worry`, `lowerFace.short|long`, `body`, `chair`, `lamp`, `mug`, `cat`, `bigPlant`, `smallPlant`, `clock`, `moon`), `ICONS` (los del generador más `web`, `task`, `other` y `failed`), `FONT` (glifos 3×5 del generador más Á É Í Ó Ú Ü Ñ ¿ ¡ … ✓ ✗ _ ' # % & ( ) = y un glifo de reemplazo `FALLBACK`), `BASE_PALETTE`, `SHIRTS` (6 pares `{ shirt, shade }`), `HAIRS` (5 pares `{ hair, hairHi }`), `SCREENS` (los del generador más `web` y `closed`) y `THEMES = { dark, light }`, con las mismas claves: muro, paneles, piso, cielo, ciudad, neón, halo de lámpara y viñeta.
  - `paint.mjs`: `drawRows(ctx, rows: string[], x, y, palette)`, `drawText(ctx, text: string, x, y, color): number` (devuelve el ancho dibujado), `textWidth(text: string): number` y `createSpriteCache(createCanvas: (w, h) => { canvas, ctx }, theme: 'dark' | 'light')`, que devuelve `{ get(key: string, w, h, paint: (ctx) => void): canvas }` con caché por clave.
  - `strings.mjs`: `OFFICE_STRINGS = { es, en }` con `waiting`, `thinking`, `offline(duration)`, `minutes(n)`, `errors(n)`, `empty`, `kanban: [string, string, string]`, `fullscreen`, `close`, `sessionLabel(project, state, tool)`, `agentLabel(name, state, tool)`, `overflowLabel(n)` y `states: { working, waiting, offline, stuck, done, failed }`.

- [ ] **Step 1: Escribir los tests que fallan**

```js
test('every sprite row has the width of its sprite and only known colors', () => {
  for (const [name, rows] of allSprites()) {
    assert.ok(rows.every(row => row.length === rows[0].length), name)
    assert.ok(rows.join('').split('').every(ch => ch === '.' || ch in BASE_PALETTE || ch in OVERRIDE_KEYS), name)
  }
})

test('the font draws every character of the office texts in both languages', () => {
  for (const language of ['es', 'en']) {
    const texts = sampleTexts(OFFICE_STRINGS[language])
    for (const ch of texts.join('').toUpperCase()) assert.ok(ch === ' ' || ch in FONT, `${language}: ${ch}`)
  }
})

test('text with characters outside the font is drawn with the fallback glyph', () => {
  const ctx = fakeContext()
  assert.equal(drawText(ctx, 'ok 日本 🚀', 0, 0, '#fff'), textWidth('ok 日本 🚀'))
  assert.ok(ctx.calls.length > 0)
})

test('the sprite cache paints each key once', () => {
  let painted = 0
  const cache = createSpriteCache(fakeCanvas, 'dark')
  cache.get('desk', 72, 22, () => painted++)
  cache.get('desk', 72, 22, () => painted++)
  assert.equal(painted, 1)
})

test('both themes define the same keys', () => {
  assert.deepEqual(Object.keys(THEMES.light).sort(), Object.keys(THEMES.dark).sort())
})
```

`fakeContext()` registra las llamadas a `fillRect` y `drawImage`; `fakeCanvas(w, h)` devuelve `{ canvas: { width: w, height: h }, ctx: fakeContext() }`. `sampleTexts` llama a cada función de `OFFICE_STRINGS` con valores de ejemplo (`7`, `'2 min'`, `'agent-board'`). `OVERRIDE_KEYS` son las letras que cada sprite recibe por paleta (`C c H h t T`, entre otras).

- [ ] **Step 2: Verificar que fallan**

Run: `node --test tests/office/`
Expected: FAIL; no se encuentra el módulo `sprites.mjs`.

- [ ] **Step 3: Portar el arte e implementar `paint.mjs` y `strings.mjs`**

Copiar los mapas tal cual desde `.superpowers/brainstorm/oficina-v3-generator.mjs`. Los sprites nuevos (`web`, `task`, `other`, `failed`, pantalla `web` con barra de navegador, pantalla `closed` con la laptop cerrada) se dibujan en el mismo estilo: contorno `#1a1220` y 7×7 para los íconos. `drawRows` agrupa los píxeles de igual color por fila, igual que el `draw` del generador, y usa `fillRect`. Los textos en español son los del spec («te espera», «pensando», «sin señal · 2 min», «Sin sesiones abiertas», kanban `HACER / CURSO / LISTO`); en inglés: «waiting», «thinking», «no signal · 2 min», «No open sessions», `TODO / DOING / DONE`.

- [ ] **Step 4: Verificar que pasan**

Run: `node --test tests/office/`
Expected: PASS.

- [ ] **Step 5: Pedir permiso para commitear**

Mensaje propuesto: `feat(office): add pixel sprites, font and office texts`.

---

### Tarea 4: Escena (`scene.mjs`)

**Files:**
- Create: `dashboard/office/scene.mjs`
- Test: `tests/office/scene.test.mjs`

**Interfaces:**
- Consumes: `buildOfficeModel` y sus tipos (Tarea 2); `SPRITES`, `THEMES`, `drawRows`, `drawText`, `createSpriteCache` y `OFFICE_STRINGS` (Tarea 3).
- Produces: `drawScene(ctx, { model, theme: 'dark' | 'light', language: 'es' | 'en', frame: number, now: number, hoverId: string | null, cache }): void`. `frame` cuenta cuadros a unos 10 por segundo; con `prefers-reduced-motion` se pasa siempre `0`.

- [ ] **Step 1: Escribir los tests que fallan**

```js
test('draws an office for 0, 1 and 7 sessions in both themes and both widths without throwing', () => {
  for (const count of [0, 1, 7]) for (const theme of ['dark', 'light']) for (const mode of ['wide', 'narrow']) {
    const model = buildOfficeModel(sampleSessions(count), {}, NOW, mode)
    assert.doesNotThrow(() => drawScene(fakeContext(), { model, theme, language: 'es', frame: 3, now: NOW, hoverId: null, cache: createSpriteCache(fakeCanvas, theme) }))
  }
})

test('animation frames change what is drawn and the same frame draws the same thing', () => {
  const draw = frame => { const ctx = fakeContext(); drawScene(ctx, { ...base, frame }); return JSON.stringify(ctx.calls) }
  assert.equal(draw(4), draw(4))
  assert.notEqual(draw(4), draw(5))
})

test('an offline session draws no person on its desk', () => {
  const ctx = fakeContext()
  drawScene(ctx, sceneWith([sampleSession({ health: 'stale' })]))
  assert.equal(ctx.labels.includes('person'), false)
})
```

`fakeContext()` también registra un `label` por cada sprite cacheado que dibuja (la clave de caché que pasó por `drawImage`). `sampleSessions(count)` mezcla los estados de la referencia v3: trabajando con 2 subagentes, uno con un subagente trabado, uno que espera y uno sin señal.

- [ ] **Step 2: Verificar que fallan**

Run: `node --test tests/office/`
Expected: FAIL; no se encuentra `scene.mjs`.

- [ ] **Step 3: Implementar `drawScene`**

Recrear la composición de `oficina-v3.png` con el orden de capas del generador: muro, piso de tablas, pared (ventanas con cortinas, neón, kanban, reloj, repisa, rack), estaciones por fila, gato y plantas en huecos libres de la última fila y viñeta. Lo aleatorio (vetas, estrellas, edificios, LEDs) usa el `rand` con semilla del generador, para que el mismo cuadro siempre dibuje lo mismo. Las animaciones del CSS del generador se traducen a cuadros: teclear alterna cada 3 cuadros, parpadeo 1 cuadro de cada 42, respiración cada 13, «Z» en 6 pasos sobre 26 cuadros, la pantalla avanza un paso cada 4 cuadros, y las estrellas, los LEDs y el neón tienen sus propios periodos. Una estación con `hoverId` igual a su id se dibuja con el brillo subido (`ctx.filter = 'brightness(1.15)'` o un overlay claro). Un escritorio libre se dibuja sin placa, con la lámpara y el monitor apagados y la silla en su lugar. El texto «Sin sesiones abiertas» va centrado en el piso cuando no hay sesiones.

- [ ] **Step 4: Verificar que pasan**

Run: `node --test tests/office/`
Expected: PASS.

- [ ] **Step 5: Pedir permiso para commitear**

Mensaje propuesto: `feat(office): draw the office scene`.

---

### Tarea 5: Controlador de la vista (`office.mjs`)

**Files:**
- Create: `dashboard/office/office.mjs`

**Interfaces:**
- Consumes: `buildOfficeModel`, `pickScale`, `NARROW_BELOW_PX` (Tarea 2); `createSpriteCache` y `OFFICE_STRINGS` (Tarea 3); `drawScene` (Tarea 4).
- Produces: `createOffice({ root: HTMLElement, language, theme, onOpen: (target: { sessionId: string, agentId: string | null, returnFocusTo: HTMLElement }) => void }): { update(sessions: OfficeSession[], now: number), show(), hide(), setLanguage(language), setTheme(theme) }`.

- [ ] **Step 1: Implementar `createOffice`**

- Dentro de `root` crea un `<canvas aria-hidden="true">` con `image-rendering: pixelated` y `imageSmoothingEnabled = false`, una capa `.office-hits` con un `<button>` por región, un tooltip `role="tooltip"` y un botón de pantalla completa (`root.requestFullscreen()`).
- `update` lee `agent-board.desks` (con `try/catch`; si falla, usa `{}`), llama a `buildOfficeModel` con `mode` según `root.clientWidth < NARROW_BELOW_PX`, guarda `model.desks` y reconstruye los botones solo si cambiaron sus ids o regiones. Si el botón enfocado sigue existiendo, conserva el foco.
- Cada botón lleva `data-office-id`, `aria-label` (`sessionLabel` o `agentLabel` de `OFFICE_STRINGS`, o `overflowLabel` para el letrero), y su posición y tamaño son la región por la escala. Los botones se ordenan por estación y, dentro de cada una, sesión, agentes y letrero. `click` y Enter llaman a `onOpen`. `pointerenter` y `focus` muestran el tooltip con proyecto, rama, estado y herramienta completa, y fijan `hoverId`.
- El bucle usa `requestAnimationFrame` y dibuja solo si pasaron al menos 100 ms desde el último cuadro. Se detiene con `hide()` o `document.hidden`, y se reanuda con `show()` o `visibilitychange`. Con `prefers-reduced-motion: reduce` no hay bucle: se dibuja una vez por `update`, con `frame` 0.
- La escala sale de `pickScale` en cada `ResizeObserver` de `root` y en `fullscreenchange`. En pantalla completa pasa también la altura disponible. El canvas mide `width × scale` por `height × scale` píxeles de CSS, con `devicePixelRatio` aplicado al tamaño del buffer.
- `setTheme` y `setLanguage` recrean la caché de sprites y redibujan.

- [ ] **Step 2: Verificar que carga**

Run: `node --test tests/office/ && node -e "import('./dashboard/office/office.mjs').then(m => console.log(typeof m.createOffice))"`
Expected: los tests pasan e imprime `function`. El módulo no puede tocar `document` ni `window` al importarse.

- [ ] **Step 3: Pedir permiso para commitear**

Mensaje propuesto: `feat(office): add the office view controller`.

---

### Tarea 6: Integración en el dashboard (`index.html`)

**Files:**
- Modify: `dashboard/index.html`

**Interfaces:**
- Consumes: `createOffice` (Tarea 5) vía `import('/office/office.mjs')`; tipos `OfficeSession` y `OfficeAgent` (Tarea 2).
- Produces: `agentAlert(agent): { kind: 'slowTool' | 'quiet', ms } | { kind: 'failing', errors } | null` y `agentAlertText(agent)` reescrita sobre `agentAlert`, sin cambiar sus textos. También `toOfficeSession(session): OfficeSession`, `VIEW_STORAGE_KEY = 'agent-board.view'` y `body[data-view]` con `board` o `office`.

- [ ] **Step 1: Separar la regla de alerta de su texto**

`agentAlert` devuelve la misma decisión que hoy toma `agentAlertText` (mismo orden: errores, herramienta lenta, silencio). `agentAlertText` solo la formatea. El Tablero debe mostrar exactamente lo mismo que antes.

- [ ] **Step 2: Agregar el selector de vista**

En `.preferences`, un grupo `role="group"` con dos botones `aria-pressed` («Tablero» / «Oficina»; «Board» / «Office»), con las claves `viewBoard` y `viewOffice` en `STRINGS`. La vista inicial sale de `?view=` y, si no está, de `agent-board.view` (`readStoredPreference`), y si tampoco, es `board`. Al cambiar, se guarda con `storePreference` y se escribe `?view=` como ya se hace con `?lang=`.

- [ ] **Step 3: Marcar las secciones de cada vista**

Las secciones `#kpis`, sesiones, la fila de gráficos, la línea de tiempo y `.lower` llevan la clase `board-only`. Se agrega `<section id="office" class="office-only">` después de `#notice`, que sale del ancho de `.shell` (todo el ancho de la ventana con 16 px de margen). También `<aside id="office-drawer" hidden>` con un botón de cerrar. Con CSS sobre `body[data-view]` se oculta lo que no corresponde.

- [ ] **Step 4: Conectar la oficina**

- `toOfficeSession` arma la entrada desde una sesión normalizada: `health(session)`, `staleForMs = state.now - session.updatedAt`, `tool` desde `session.currentTool`, y para cada agente `alert: agentAlert(agent)`.
- En `render()`, si la vista es `office`, se llama a `office.update(sessions.map(toOfficeSession), state.now)`.
- La primera vez que se entra a Oficina se hace `import('/office/office.mjs')`, se crea la oficina con el idioma y el tema actuales y se llama a `show()`. Al volver a Tablero se llama a `hide()`.
- `changeLanguage` y `changeTheme` avisan a la oficina si existe. Para el tema se usa `document.documentElement.dataset.theme`.

- [ ] **Step 5: Panel lateral**

`onOpen({ sessionId, agentId, returnFocusTo })` llama a `selectSession(sessionId)` y, si hay agente, a `selectAgent(agentId)`. Mueve los nodos `#detail` y la sección del registro al `#office-drawer`, lo muestra y enfoca el botón de cerrar. Al cerrar (botón, Esc o cambio a Tablero), devuelve esos nodos a `.lower`, oculta el panel y enfoca `returnFocusTo`.

- [ ] **Step 6: Aviso en el título**

En `renderHeader`, si alguna sesión tiene un agente con `agentAlert(agent) !== null`, el título empieza con `⚠ `. Aplica en las dos vistas.

- [ ] **Step 7: Verificar a mano con datos de demo**

Run: `HOME=$(mktemp -d) sh -c 'node -e "import(\"./scripts/demo/scenario.mjs\").then(m => m.writeScenario(process.env.HOME + \"/.claude/agent-board/sessions\", 230))" && node dashboard/server.mjs 4399'`
Abrir `http://127.0.0.1:4399/?view=office`. Expected: la oficina se ve como la referencia v3, los subagentes de demo tienen escritorio y el agente trabado de 7 min parpadea en rojo; con clic se abre el detalle y con Esc se cierra; Tablero se ve igual que antes. La consola no muestra errores.

- [ ] **Step 8: Pedir permiso para commitear**

Mensaje propuesto: `feat(dashboard): add the office view`.

---

### Tarea 7: Verificación en navegador, capturas y documentación

**Files:**
- Modify: `scripts/demo/capture.mjs`
- Modify: `README.md`
- Modify: `CHANGELOG.md`
- Create: `docs/office-dark.png`, `docs/office-light.png`

**Interfaces:**
- Consumes: `data-office-id` en los botones, `#office-drawer` y `body[data-view]` (Tarea 6).

- [ ] **Step 1: Agregar los checks de la oficina a `runChecks`**

```js
await page.goto(`http://127.0.0.1:${PORT}/?lang=es&view=office`)
await page.waitForSelector('[data-office-id="agent-e2e"]')
await page.focus('[data-office-id="agent-e2e"]')
await page.keyboard.press('Enter')
expectEqual('office drawer opens', await page.locator('#office-drawer').isVisible(), true)
expectEqual('office drawer shows the subagent', await page.locator('#log-session').textContent(), 'shop-api · general-purpose')
await page.keyboard.press('Escape')
expectEqual('focus returns to the desk', await page.evaluate(() => document.activeElement?.dataset?.officeId), 'agent-e2e')
expectEqual('stuck subagent marks the title', (await page.title()).startsWith('⚠ '), true)
const before = await page.evaluate(() => localStorage.getItem('agent-board.desks'))
await page.setViewportSize({ width: 700, height: 1600 })
await advance(240)
expectEqual('desks survive a narrow window', await page.evaluate(() => localStorage.getItem('agent-board.desks')), before)
await page.reload()
await page.waitForSelector('[data-office-id="agent-e2e"]')
expectEqual('desks survive a reload', await page.evaluate(() => localStorage.getItem('agent-board.desks')), before)
```

- [ ] **Step 2: Correr los checks**

Run: `PLAYWRIGHT_CORE=<ruta a playwright-core> node scripts/demo/capture.mjs check`
Expected: `agent-board demo checks passed`, sin errores de página.

- [ ] **Step 3: Agregar las capturas de la oficina a `captureStills`**

Con `?view=office` en claro y oscuro, recortado a `#office`, guardar `office-light.png` y `office-dark.png`.

Run: `PLAYWRIGHT_CORE=<ruta> node scripts/demo/capture.mjs stills`
Expected: aparecen `docs/office-dark.png` y `docs/office-light.png`. Revisarlas contra `.superpowers/brainstorm/oficina-v3.png`.

- [ ] **Step 4: README y CHANGELOG**

- README: la vista **Office** en la lista de vistas (en inglés, como el resto del README), con una línea sobre el selector «Board / Office», `?view=office` y la pantalla completa, y un `<details>` con las capturas usando `<picture>`, igual que las existentes.
- CHANGELOG: una sección `## Unreleased` con `### Added`, que describe la vista y el `⚠` en el título.

- [ ] **Step 5: Correr todo**

Run: `node --test tests/office/ && claude plugin validate --strict . && claude plugin test .`
Expected: todo pasa.

- [ ] **Step 6: Pedir permiso para commitear**

Mensaje propuesto: `docs: add the office view to the README and demo captures`.
