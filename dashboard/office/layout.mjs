export const FINISHED_LINGER_MS = 120_000
export const MAX_SEATED = 2
export const WIDE_WIDTH = 400
export const NARROW_WIDTH = 200
export const NARROW_BELOW_PX = 800
export const ROW_HEIGHT = 66
export const FIRST_DESK_TOP = 128
export const MAX_DESK_INDEX = 255

const SCENE_BASE_HEIGHT = 90
const BUBBLE_LIMIT = 16
const PLATE_LIMIT = 13
const AGENT_NAME_LIMIT = 9
const AGENT_NAME_CUT = 8
const AGENT_NAME_MIN_SEGMENT = 5
const SHIRT_COUNT = 6
const HAIR_COUNT = 5
const HAIR_STYLES = ['short', 'long', 'bun', 'cap']
const WIDE_COLUMNS_X = [14, 206]
const NARROW_COLUMNS_X = [20]
const ACTIVE_STATUSES = new Set(['pending', 'running', 'waiting'])
const FAILED_STATUSES = new Set(['failed', 'killed'])

const TOOL_ICONS = new Map([
  ...['Edit', 'Write', 'NotebookEdit', 'MultiEdit'].map(name => [name, 'edit']),
  ...['Read', 'Grep', 'Glob', 'LS'].map(name => [name, 'read']),
  ...['Bash', 'BashOutput'].map(name => [name, 'bash']),
  ...['WebFetch', 'WebSearch'].map(name => [name, 'web']),
  ...['Task', 'Agent'].map(name => [name, 'task']),
])

const SCREEN_FOR_ICON = { edit: 'edit', read: 'read', bash: 'bash', web: 'web', task: 'edit', other: 'edit' }

export const hashString = text => {
  let hash = 0x811c9dc5

  for (const char of text) {
    hash ^= char.codePointAt(0)
    hash = Math.imul(hash, 0x01000193)
  }

  return hash >>> 0
}

const byStartThenId = (a, b) => a.startedAt - b.startedAt || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)

const isPlainObject = value => value !== null && typeof value === 'object' && !Array.isArray(value)

export const assignDesks = (sessions, saved) => {
  const ordered = [...sessions].sort(byStartThenId)
  const stored = isPlainObject(saved) ? saved : {}
  const desks = {}
  const taken = new Set()

  for (const { id } of ordered) {
    const index = stored[id]

    if (Number.isInteger(index) && index >= 0 && index <= MAX_DESK_INDEX && !taken.has(index)) {
      desks[id] = index
      taken.add(index)
    }
  }

  let next = 0

  for (const { id } of ordered) {
    if (desks[id] !== undefined) {
      continue
    }

    while (taken.has(next)) {
      next += 1
    }

    desks[id] = next
    taken.add(next)
  }

  return desks
}

const isActive = agent => ACTIVE_STATUSES.has(agent.status)

const isLingering = (agent, now) => !isActive(agent) && agent.endedAt !== null && now - agent.endedAt < FINISHED_LINGER_MS

const seatRank = agent => (agent.alert !== null ? 0 : isActive(agent) ? 1 : 2)

export const visibleSubagents = (agents, now) => {
  const visible = agents
    .filter(agent => isActive(agent) || isLingering(agent, now))
    .sort((a, b) => seatRank(a) - seatRank(b) || byStartThenId(a, b))

  return { seated: visible.slice(0, MAX_SEATED), overflow: Math.max(0, visible.length - MAX_SEATED) }
}

export const toolIcon = toolName => TOOL_ICONS.get(toolName) ?? 'other'

const cutLabel = (text, limit) => {
  const chars = [...text.replace(/\s+/g, ' ').trim().toUpperCase()]

  return chars.length > limit ? `${chars.slice(0, limit - 1).join('')}…` : chars.join('')
}

export const bubbleLabel = summary => cutLabel(summary, BUBBLE_LIMIT)

export const plateLabel = project => cutLabel(project, PLATE_LIMIT)

export const agentShortName = type => {
  const name = type.slice(type.lastIndexOf(':') + 1)

  if ([...name].length <= AGENT_NAME_LIMIT) {
    return cutLabel(name, AGENT_NAME_LIMIT)
  }

  const [firstSegment] = name.split('-')

  if ([...firstSegment].length >= AGENT_NAME_MIN_SEGMENT && [...firstSegment].length <= AGENT_NAME_LIMIT) {
    return cutLabel(firstSegment, AGENT_NAME_LIMIT)
  }

  return `${[...name.toUpperCase()].slice(0, AGENT_NAME_CUT).join('')}…`
}

const toolBubble = tool =>
  tool === null
    ? { icon: 'other', tone: 'normal', text: { key: 'thinking' } }
    : { icon: toolIcon(tool.name), tone: 'normal', text: { key: 'tool', value: bubbleLabel(tool.summary) } }

export const stationLook = session => {
  const hasStuckAgent = session.agents.some(agent => agent.alert !== null)
  const plateFor = base => (hasStuckAgent ? 'red' : base)

  if (session.health === 'stale') {
    return { pose: 'absent', plate: plateFor('grey'), screen: 'off', bubble: null }
  }

  if (session.health === 'idle') {
    return { pose: 'sleeping', plate: plateFor('yellow'), screen: 'done', bubble: { icon: 'done', tone: 'done', text: { key: 'waiting' } } }
  }

  const icon = session.tool === null ? 'other' : toolIcon(session.tool.name)

  return { pose: 'typing', plate: plateFor('green'), screen: SCREEN_FOR_ICON[icon], bubble: toolBubble(session.tool) }
}

const alertText = alert =>
  alert.kind === 'failing' ? { key: 'errors', value: alert.errors } : { key: 'minutes', value: Math.floor(alert.ms / 60_000) }

export const subagentLook = (agent, now) => {
  const icon = agent.tool === null ? 'other' : toolIcon(agent.tool.name)

  if (agent.alert !== null) {
    return { pose: 'worried', screen: SCREEN_FOR_ICON[icon], bubble: { icon: 'alert', tone: 'alert', text: alertText(agent.alert) } }
  }

  if (isActive(agent)) {
    return { pose: 'typing', screen: SCREEN_FOR_ICON[icon], bubble: { icon, tone: 'normal', text: null } }
  }

  const failed = FAILED_STATUSES.has(agent.status)

  return { pose: 'resting', screen: 'closed', bubble: { icon: failed ? 'failed' : 'done', tone: 'done', text: null } }
}

export const appearance = (projectKey, id) => {
  const idHash = hashString(id)

  return {
    shirt: hashString(projectKey) % SHIRT_COUNT,
    hairStyle: HAIR_STYLES[idHash % HAIR_STYLES.length],
    hair: Math.floor(idHash / HAIR_STYLES.length) % HAIR_COUNT,
  }
}

export const sceneLayout = (deskCount, mode) => {
  const columnsX = mode === 'narrow' ? NARROW_COLUMNS_X : WIDE_COLUMNS_X
  const columns = columnsX.length
  const rows = Math.max(1, Math.ceil(deskCount / columns))
  const desks = Array.from({ length: deskCount }, (_, index) => ({
    x: columnsX[index % columns],
    y: FIRST_DESK_TOP + ROW_HEIGHT * Math.floor(index / columns),
  }))

  return { width: mode === 'narrow' ? NARROW_WIDTH : WIDE_WIDTH, height: SCENE_BASE_HEIGHT + ROW_HEIGHT * rows, columns, desks }
}

export const pickScale = (sceneWidth, sceneHeight, availableWidth, availableHeight) => {
  const byWidth = Math.floor(availableWidth / sceneWidth)
  const byHeight = availableHeight === null ? byWidth : Math.floor(availableHeight / sceneHeight)

  return Math.max(1, Math.min(byWidth, byHeight))
}

export const hitRegions = (desk, seatedCount, hasOverflow) => ({
  session: { x: desk.x, y: desk.y - 40, w: 72, h: 60 },
  agents: Array.from({ length: seatedCount }, (_, index) => ({ x: desk.x + 76 + 44 * index, y: desk.y - 40, w: 40, h: 60 })),
  overflow: hasOverflow ? { x: desk.x + 144, y: desk.y - 52, w: 16, h: 9 } : null,
})

export const buildOfficeModel = (sessions, saved, now, mode) => {
  const desks = assignDesks(sessions, saved)
  const deskCount = Object.values(desks).reduce((count, index) => Math.max(count, index + 1), 0)
  const layout = sceneLayout(deskCount, mode)
  const sessionByDesk = new Map(sessions.map(session => [desks[session.id], session]))

  const stations = layout.desks.map((desk, index) => {
    const session = sessionByDesk.get(index) ?? null

    if (session === null) {
      return { index, desk, session: null, look: null, appearance: null, seated: [], overflow: 0, regions: null }
    }

    const { seated, overflow } = session.health === 'stale' ? { seated: [], overflow: 0 } : visibleSubagents(session.agents, now)

    return {
      index,
      desk,
      session,
      look: stationLook(session),
      appearance: appearance(session.project, session.id),
      seated: seated.map(agent => ({ agent, look: subagentLook(agent, now), appearance: appearance(session.project, agent.id) })),
      overflow,
      regions: hitRegions(desk, seated.length, overflow > 0),
    }
  })

  return { desks, layout, stations }
}
