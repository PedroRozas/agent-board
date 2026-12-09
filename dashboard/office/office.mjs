import { NARROW_BELOW_PX, buildOfficeModel, pickScale } from './layout.mjs'
import { createSpriteCache } from './paint.mjs'
import { drawScene } from './scene.mjs'
import { OFFICE_STRINGS } from './strings.mjs'

const DESKS_STORAGE_KEY = 'agent-board.desks'
const FRAME_MS = 100
const TOOLTIP_GAP = 6

export const createDeskStore = (storage, logger = console) => {
  let desks = null

  const load = () => {
    try {
      return JSON.parse(storage.getItem(DESKS_STORAGE_KEY) ?? '{}')
    } catch (error) {
      logger.warn(`agent-board: could not read ${DESKS_STORAGE_KEY} (${error.message})`)

      return {}
    }
  }

  return {
    current: () => {
      desks ??= load()

      return desks
    },
    remember: next => {
      desks = next

      try {
        storage.setItem(DESKS_STORAGE_KEY, JSON.stringify(next))
      } catch (error) {
        logger.warn(`agent-board: could not save ${DESKS_STORAGE_KEY} (${error.message})`)
      }
    },
  }
}

const createCanvas = (width, height) => {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height

  return { canvas, ctx: canvas.getContext('2d') }
}

const toolText = tool => (tool === null ? null : `${tool.name}: ${tool.summary}`)

const sessionState = (look, strings) => {
  if (look.plate === 'red') {
    return strings.states.stuck
  }

  return look.pose === 'absent' ? strings.states.offline : look.pose === 'sleeping' ? strings.states.waiting : strings.states.working
}

const agentState = (look, strings) => {
  if (look.pose === 'worried') {
    return strings.states.stuck
  }

  if (look.pose === 'typing') {
    return strings.states.working
  }

  return look.bubble.icon === 'failed' ? strings.states.failed : strings.states.done
}

const targetsFor = (model, strings) =>
  model.stations
    .filter(station => station.session !== null)
    .flatMap(station => {
      const { session } = station
      const sessionTarget = {
        id: session.id,
        sessionId: session.id,
        agentId: null,
        region: station.regions.session,
        label: strings.sessionLabel(session.project, sessionState(station.look, strings), toolText(session.tool)),
        tooltip: [`${session.project} · ${strings.tooltipBranch(session.branch)}`, sessionState(station.look, strings), toolText(session.tool)],
      }
      const agentTargets = station.seated.map(({ agent, look }, index) => ({
        id: agent.id,
        sessionId: session.id,
        agentId: agent.id,
        region: station.regions.agents[index],
        label: strings.agentLabel(agent.type, agentState(look, strings), toolText(agent.tool)),
        tooltip: [agent.type, agentState(look, strings), toolText(agent.tool)],
      }))
      const overflowTarget =
        station.overflow > 0
          ? [
              {
                id: `${session.id}:overflow`,
                sessionId: session.id,
                agentId: null,
                region: station.regions.overflow,
                label: strings.overflowLabel(station.overflow),
                tooltip: [session.project, strings.overflowLabel(station.overflow), null],
              },
            ]
          : []

      return [sessionTarget, ...agentTargets, ...overflowTarget].map(target => ({ ...target, key: `${session.id}\u0000${target.id}` }))
    })

export const createOffice = ({ root, fullscreenTarget = root, language, theme, onOpen }) => {
  const state = {
    language,
    theme,
    sessions: [],
    now: 0,
    model: null,
    scale: 1,
    frame: 0,
    hoverId: null,
    visible: false,
    lastDrawAt: 0,
    animationId: null,
  }
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
  let cache = createSpriteCache(createCanvas, theme)
  const deskStore = createDeskStore({
    getItem: key => window.localStorage.getItem(key),
    setItem: (key, value) => window.localStorage.setItem(key, value),
  })

  const toolbar = document.createElement('div')
  toolbar.className = 'office-toolbar'
  const fullscreenButton = document.createElement('button')
  fullscreenButton.type = 'button'
  fullscreenButton.className = 'office-fullscreen'
  toolbar.append(fullscreenButton)

  const stage = document.createElement('div')
  stage.className = 'office-stage'
  const canvas = document.createElement('canvas')
  canvas.className = 'office-canvas'
  canvas.setAttribute('aria-hidden', 'true')
  const hits = document.createElement('div')
  hits.className = 'office-hits'
  const tooltip = document.createElement('div')
  tooltip.className = 'office-tooltip'
  tooltip.setAttribute('role', 'tooltip')
  tooltip.hidden = true
  stage.append(canvas, hits, tooltip)
  root.replaceChildren(toolbar, stage)

  const ctx = canvas.getContext('2d')
  const strings = () => OFFICE_STRINGS[state.language]
  const isFullscreen = () => document.fullscreenElement === fullscreenTarget
  const isRunning = () => state.visible && !document.hidden && !reducedMotion.matches

  const draw = () => {
    if (state.model === null) {
      return
    }

    const ratio = window.devicePixelRatio || 1
    ctx.setTransform(state.scale * ratio, 0, 0, state.scale * ratio, 0, 0)
    drawScene(ctx, {
      model: state.model,
      theme: state.theme,
      language: state.language,
      frame: reducedMotion.matches ? 0 : state.frame,
      now: state.now,
      hoverId: state.hoverId,
      cache,
    })
  }

  const hideTooltip = () => {
    tooltip.hidden = true
  }

  const showTooltip = (target, button) => {
    tooltip.replaceChildren(
      ...target.tooltip
        .filter(line => line !== null)
        .map((line, index) => {
          const row = document.createElement(index === 0 ? 'strong' : 'span')
          row.textContent = line

          return row
        }),
    )
    tooltip.hidden = false
    const left = Math.min(button.offsetLeft, stage.clientWidth - tooltip.offsetWidth)
    tooltip.style.left = `${Math.max(0, left)}px`
    tooltip.style.top = `${Math.max(0, button.offsetTop - tooltip.offsetHeight - TOOLTIP_GAP)}px`
  }

  const setHover = id => {
    if (state.hoverId !== id) {
      state.hoverId = id
      draw()
    }
  }

  const buttons = new Map()

  const placeButton = (button, target) => {
    button.setAttribute('aria-label', target.label)
    button.style.left = `${target.region.x * state.scale}px`
    button.style.top = `${target.region.y * state.scale}px`
    button.style.width = `${target.region.w * state.scale}px`
    button.style.height = `${target.region.h * state.scale}px`
  }

  const createButton = (key, id) => {
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'office-hit'
    button.dataset.officeId = id
    const currentTarget = () => buttons.get(key).target
    const enter = () => {
      setHover(id)
      showTooltip(currentTarget(), button)
    }
    const leave = () => {
      if (state.hoverId === id) {
        setHover(null)
      }

      hideTooltip()
    }
    button.addEventListener('pointerenter', enter)
    button.addEventListener('focus', enter)
    button.addEventListener('pointerleave', leave)
    button.addEventListener('blur', leave)
    button.addEventListener('click', () => {
      const { sessionId, agentId } = currentTarget()
      onOpen({ sessionId, agentId, returnFocusTo: button })
    })

    return button
  }

  const syncTargets = () => {
    const targets = targetsFor(state.model, strings())
    const keys = new Set(targets.map(target => target.key))

    for (const [key, entry] of buttons) {
      if (!keys.has(key)) {
        entry.button.remove()
        buttons.delete(key)
      }
    }

    for (const target of targets) {
      const entry = buttons.get(target.key) ?? { button: createButton(target.key, target.id), target }
      entry.target = target
      buttons.set(target.key, entry)
      placeButton(entry.button, target)

      if (state.hoverId === target.id && !tooltip.hidden) {
        showTooltip(target, entry.button)
      }
    }

    const ordered = targets.map(target => buttons.get(target.key).button)
    const inOrder = ordered.length === hits.children.length && ordered.every((button, index) => hits.children[index] === button)

    if (!inOrder) {
      hits.replaceChildren(...ordered)
    }

    if (state.hoverId !== null && !targets.some(target => target.id === state.hoverId)) {
      state.hoverId = null
      hideTooltip()
    }
  }

  const syncSize = () => {
    const { width, height } = state.model.layout
    const availableHeight = isFullscreen() ? window.innerHeight - toolbar.offsetHeight : null
    state.scale = pickScale(width, height, root.clientWidth, availableHeight)
    const ratio = window.devicePixelRatio || 1
    canvas.style.width = `${width * state.scale}px`
    canvas.style.height = `${height * state.scale}px`
    canvas.width = width * state.scale * ratio
    canvas.height = height * state.scale * ratio
    stage.style.width = `${width * state.scale}px`
    stage.style.height = `${height * state.scale}px`
    toolbar.style.width = `${width * state.scale}px`
  }

  const rebuild = () => {
    const mode = root.clientWidth < NARROW_BELOW_PX ? 'narrow' : 'wide'
    state.model = buildOfficeModel(state.sessions, deskStore.current(), state.now, mode)
    deskStore.remember(state.model.desks)
    syncSize()
    syncTargets()
    draw()
  }

  const tick = time => {
    state.animationId = null

    if (!isRunning()) {
      return
    }

    if (time - state.lastDrawAt >= FRAME_MS) {
      state.lastDrawAt = time
      state.frame += 1
      draw()
    }

    state.animationId = window.requestAnimationFrame(tick)
  }

  const start = () => {
    if (isRunning() && state.animationId === null) {
      state.animationId = window.requestAnimationFrame(tick)
    }
  }

  const stop = () => {
    if (state.animationId !== null) {
      window.cancelAnimationFrame(state.animationId)
      state.animationId = null
    }
  }

  const applyTexts = () => {
    fullscreenButton.textContent = isFullscreen() ? strings().exitFullscreen : strings().fullscreen
    root.setAttribute('aria-label', strings().canvasLabel)
  }

  fullscreenButton.addEventListener('click', () => {
    const request = isFullscreen() ? document.exitFullscreen() : fullscreenTarget.requestFullscreen()
    request.catch(error => console.warn(`agent-board: full screen failed (${error.message})`))
  })

  document.addEventListener('fullscreenchange', () => {
    applyTexts()

    if (state.model !== null) {
      rebuild()
    }
  })

  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()))
  reducedMotion.addEventListener('change', () => {
    stop()
    start()
    draw()
  })
  new ResizeObserver(() => {
    if (state.visible && state.model !== null) {
      rebuild()
    }
  }).observe(root)

  applyTexts()

  return {
    update: (sessions, now) => {
      state.sessions = sessions
      state.now = now
      rebuild()
    },
    show: () => {
      state.visible = true

      if (state.model !== null) {
        rebuild()
      }

      start()
    },
    hide: () => {
      state.visible = false
      stop()
      hideTooltip()
    },
    setLanguage: next => {
      state.language = next
      applyTexts()

      if (state.model !== null) {
        syncTargets()
        draw()
      }
    },
    setTheme: next => {
      state.theme = next
      cache = createSpriteCache(createCanvas, next)
      draw()
    },
  }
}
