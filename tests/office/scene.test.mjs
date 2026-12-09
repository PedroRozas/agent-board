import assert from 'node:assert/strict'
import { test } from 'node:test'

import { buildOfficeModel } from '../../dashboard/office/layout.mjs'
import { createSpriteCache } from '../../dashboard/office/paint.mjs'
import { drawScene } from '../../dashboard/office/scene.mjs'
import { fakeCanvas, fakeContext } from './fakes.mjs'

const NOW = 10_000_000

const agent = (id, extra = {}) => ({ id, type: 'general-purpose', status: 'running', startedAt: NOW - 60_000, endedAt: null, tool: { name: 'Read', summary: 'views.tsx' }, alert: null, ...extra })

const sampleSession = (extra = {}) => ({
  id: 'one',
  project: 'agent-board',
  branch: 'main',
  startedAt: NOW - 600_000,
  health: 'working',
  staleForMs: 0,
  tool: { name: 'Edit', summary: 'views.tsx' },
  agents: [],
  ...extra,
})

const VARIANTS = [
  { health: 'working', agents: [agent('a1'), agent('a2', { tool: { name: 'Grep', summary: 'snapshot' } })] },
  { health: 'working', tool: { name: 'Bash', summary: 'npm test' }, agents: [agent('b1', { tool: { name: 'Bash', summary: 'npx playwright test' }, alert: { kind: 'slowTool', ms: 7 * 60_000 } })] },
  { health: 'idle', tool: null },
  { health: 'stale', staleForMs: 120_000, tool: null },
  { health: 'working', tool: { name: 'WebFetch', summary: 'https://example.com' }, agents: [agent('c1'), agent('c2'), agent('c3'), agent('c4', { status: 'failed', endedAt: NOW - 30_000 })] },
]

const sampleSessions = count =>
  Array.from({ length: count }, (_, index) =>
    sampleSession({ id: `s${index}`, project: `project-${index}`, startedAt: NOW - 600_000 + index, ...VARIANTS[index % VARIANTS.length] }),
  )

const sceneWith = (sessions, extra = {}) => ({
  model: buildOfficeModel(sessions, {}, NOW, 'wide'),
  theme: 'dark',
  language: 'es',
  frame: 0,
  now: NOW,
  hoverId: null,
  cache: createSpriteCache(fakeCanvas, 'dark'),
  ...extra,
})

test('draws an office for 0, 1 and 7 sessions in both themes and both widths without throwing', () => {
  for (const count of [0, 1, 7]) {
    for (const theme of ['dark', 'light']) {
      for (const mode of ['wide', 'narrow']) {
        const model = buildOfficeModel(sampleSessions(count), {}, NOW, mode)
        assert.doesNotThrow(() =>
          drawScene(fakeContext(), { model, theme, language: 'es', frame: 3, now: NOW, hoverId: null, cache: createSpriteCache(fakeCanvas, theme) }),
        )
      }
    }
  }
})

test('animation frames change what is drawn and the same frame draws the same thing', () => {
  const base = sceneWith(sampleSessions(4))
  const draw = frame => {
    const ctx = fakeContext()
    drawScene(ctx, { ...base, frame })

    return JSON.stringify(ctx.calls)
  }

  assert.equal(draw(2), draw(2))
  assert.notEqual(draw(2), draw(3))
})

test('an offline session draws no person on its desk', () => {
  const ctx = fakeContext()
  drawScene(ctx, sceneWith([sampleSession({ health: 'stale', staleForMs: 90_000 })]))
  assert.equal(ctx.labels.some(label => label.startsWith('person')), false)
  assert.equal(ctx.labels.some(label => label.startsWith('desk')), true)
})

test('a working session draws its person', () => {
  const ctx = fakeContext()
  drawScene(ctx, sceneWith([sampleSession()]))
  assert.equal(ctx.labels.some(label => label.startsWith('person')), true)
})

test('the room is painted once and reused across frames', () => {
  const scene = sceneWith(sampleSessions(2))
  const rooms = new Set()

  for (const frame of [0, 1, 2]) {
    const ctx = fakeContext()
    drawScene(ctx, { ...scene, frame })
    ctx.labels.filter(label => label.startsWith('room')).forEach(label => rooms.add(label))
  }

  assert.equal(rooms.size, 1)
})

test('bubble texts are drawn on top of a cached frame, not cached one by one', () => {
  const ctx = fakeContext()
  drawScene(ctx, sceneWith([sampleSession({ tool: { name: 'Edit', summary: 'views.tsx' } })]))
  const bubbles = ctx.labels.filter(label => label.startsWith('bubble'))
  assert.ok(bubbles.length > 0)
  assert.equal(bubbles.some(label => label.includes('VIEWS')), false)
})
