import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  agentShortName,
  appearance,
  assignDesks,
  bubbleLabel,
  buildOfficeModel,
  pickScale,
  plateLabel,
  sceneLayout,
  stationLook,
  subagentLook,
  toolIcon,
  visibleSubagents,
} from '../../dashboard/office/layout.mjs'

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
    assert.equal(new Set(Object.values(desks)).size, 2)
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

test('a working session shows its tool in the bubble', () => {
  assert.deepEqual(stationLook(session('a', 1, { tool: { name: 'Bash', summary: 'npm test' } })).bubble, {
    icon: 'bash',
    tone: 'normal',
    text: { key: 'tool', value: 'NPM TEST' },
  })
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

test('each station exposes the regions of its seated agents and its sign', () => {
  const agents = [agent('1'), agent('2'), agent('3')]
  const [station] = buildOfficeModel([session('a', 1, { agents })], {}, 0, 'wide').stations
  assert.deepEqual(station.regions.session, { x: 14, y: 88, w: 72, h: 60 })
  assert.deepEqual(station.regions.agents.map(r => r.x), [90, 134])
  assert.deepEqual(station.regions.overflow, { x: 158, y: 76, w: 16, h: 9 })
  assert.equal(station.overflow, 1)
})

test('a session without signal seats no subagents', () => {
  const [station] = buildOfficeModel([session('a', 1, { health: 'stale', agents: [agent('1'), agent('2'), agent('3')] })], {}, 0, 'wide').stations
  assert.equal(station.seated.length, 0)
  assert.equal(station.overflow, 0)
})

test('a saved desk index too large to draw is ignored', () => {
  for (const index of [4294967296, 5_000_000, 256]) {
    const desks = assignDesks([session('a', 1)], { a: index })
    assert.deepEqual(desks, { a: 0 })
  }

  assert.deepEqual(assignDesks([session('a', 1)], { a: 255 }), { a: 255 })
})
