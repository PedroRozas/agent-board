import { drawSprite, drawText, fillRect, spriteSize, textWidth } from './paint.mjs'
import { COLORS, THEMES } from './sprites.mjs'

export const WALL_HEIGHT = 80

const ROOM_SEED = 7
const WINDOW_WIDTH = 56
const WINDOW_HEIGHT = 30
const KANBAN_WIDTH = 96
const KANBAN_HEIGHT = 36
const PLANK_HEIGHT = 6
const NEON_LABEL = 'AGENT BOARD'

const WIDE_DECOR = {
  windows: [{ x: 20, y: 14 }, { x: 296, y: 14 }],
  celestial: { x: 60, y: 18 },
  neonCenter: 152,
  kanban: { x: 104, y: 21 },
  clock: { x: 86, y: 22 },
  shelf: { x: 234, y: 30 },
  plant: { x: 2, y: 66 },
  rack: { x: 372, y: 34 },
}

const NARROW_DECOR = {
  windows: [{ x: 22, y: 14 }],
  celestial: { x: 62, y: 18 },
  neonCenter: 146,
  kanban: { x: 98, y: 21 },
  clock: null,
  shelf: null,
  plant: { x: 2, y: 66 },
  rack: null,
}

const createRandom = seed => {
  let state = seed

  return () => {
    state = (state + 0x6d2b79f5) | 0
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state)
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed

    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296
  }
}

export const withAlpha = (hex, opacity) =>
  `${hex}${Math.round(Math.max(0, Math.min(1, opacity)) * 255)
    .toString(16)
    .padStart(2, '0')}`

const isOnMullion = (dx, dy) => {
  const mullionX = Math.floor(WINDOW_WIDTH / 2)
  const mullionY = Math.floor(WINDOW_HEIGHT / 2)

  return dx === mullionX || dx === mullionX + 1 || dy === mullionY || dy === mullionY + 1
}

const planWindow = (window, random) => {
  const stars = Array.from({ length: 9 }, (_, index) => ({
    x: window.x + Math.floor(random() * WINDOW_WIDTH),
    y: window.y + Math.floor(random() * (WINDOW_HEIGHT - 16)),
    phase: index * 8,
  })).filter(star => !isOnMullion(star.x - window.x, star.y - window.y))
  const buildings = []
  const lights = []
  let offset = 0

  while (offset < WINDOW_WIDTH) {
    const buildingWidth = 4 + Math.floor(random() * 6)
    const buildingHeight = 7 + Math.floor(random() * 12)
    const width = Math.min(buildingWidth, WINDOW_WIDTH - offset)
    buildings.push({ x: window.x + offset, y: window.y + WINDOW_HEIGHT - buildingHeight, w: width, h: buildingHeight, tone: random() > 0.5 ? 0 : 1 })

    for (let wy = window.y + WINDOW_HEIGHT - buildingHeight + 2; wy < window.y + WINDOW_HEIGHT - 1; wy += 3) {
      for (let wx = window.x + offset + 1; wx < window.x + offset + width - 1; wx += 2) {
        if (random() > 0.72) {
          const flickers = random() > 0.8

          if (!isOnMullion(wx - window.x, wy - window.y)) {
            lights.push({ x: wx, y: wy, flickers, phase: Math.floor(random() * 50) })
          }
        }
      }
    }

    offset += buildingWidth
  }

  return { ...window, stars, buildings, lights }
}

const planLeds = (rack, random) =>
  rack === null
    ? []
    : Array.from({ length: 7 }, (_, unit) =>
        Array.from({ length: 3 }, (_, slot) => ({
          x: rack.x + 5 + slot * 3,
          y: rack.y + 5 + unit * 7,
          color: COLORS.leds[Math.floor(random() * COLORS.leds.length)],
          period: 6 + Math.floor(random() * 16),
          phase: Math.floor(random() * 20),
        })),
      ).flat()

const planPlanks = (width, height, random) => {
  const rows = []

  for (let y = WALL_HEIGHT, row = 0; y < height; y += PLANK_HEIGHT, row += 1) {
    const seams = []
    const knots = []
    let x = -Math.floor(random() * 40)

    while (x < width) {
      x += 30 + Math.floor(random() * 40)
      seams.push(x)

      if (random() > 0.7) {
        knots.push(x + 10 + Math.floor(random() * 10))
      }
    }

    rows.push({ y, row, seams, knots })
  }

  return rows
}

const roomPlans = new Map()

export const roomPlan = (width, height) => {
  const key = `${width}x${height}`
  const cached = roomPlans.get(key)

  if (cached !== undefined) {
    return cached
  }

  const random = createRandom(ROOM_SEED)
  const decor = width >= 400 ? WIDE_DECOR : NARROW_DECOR
  const plan = {
    width,
    height,
    decor,
    windows: decor.windows.map(window => planWindow(window, random)),
    leds: planLeds(decor.rack, random),
    planks: planPlanks(width, height, random),
  }
  roomPlans.set(key, plan)

  return plan
}

const paintWall = (ctx, width, palette) => {
  fillRect(ctx, 0, 0, width, WALL_HEIGHT, palette.wall)

  for (let x = 0; x < width; x += 10) {
    fillRect(ctx, x, 4, 2, WALL_HEIGHT - 30, palette.wallStripe)
    fillRect(ctx, x + 5, 10, 1, 1, palette.wallDot)
    fillRect(ctx, x + 5, 30, 1, 1, palette.wallDot)
  }

  fillRect(ctx, 0, 0, width, 4, palette.ceiling)
  fillRect(ctx, 0, 4, width, 1, COLORS.outline)
  fillRect(ctx, 0, WALL_HEIGHT - 28, width, 3, palette.rail)
  fillRect(ctx, 0, WALL_HEIGHT - 28, width, 1, palette.railHi)
  fillRect(ctx, 0, WALL_HEIGHT - 25, width, 1, COLORS.outline)
  fillRect(ctx, 0, WALL_HEIGHT - 24, width, 19, palette.wainscot)

  for (let x = 4; x < width; x += 34) {
    fillRect(ctx, x, WALL_HEIGHT - 21, 28, 13, palette.wainscotPanel)
    fillRect(ctx, x, WALL_HEIGHT - 21, 28, 1, palette.wainscotPanelTop)
    fillRect(ctx, x, WALL_HEIGHT - 9, 28, 1, palette.wainscotPanelBottom)
  }

  fillRect(ctx, 0, WALL_HEIGHT - 5, width, 4, palette.baseboard)
  fillRect(ctx, 0, WALL_HEIGHT - 5, width, 1, palette.baseboardHi)
  fillRect(ctx, 0, WALL_HEIGHT - 1, width, 1, COLORS.outline)
}

const paintFloor = (ctx, plan, palette) => {
  for (const { y, row, seams, knots } of plan.planks) {
    fillRect(ctx, 0, y, plan.width, PLANK_HEIGHT, palette.planks[row % palette.planks.length])
    fillRect(ctx, 0, y, plan.width, 1, palette.plankHi)
    fillRect(ctx, 0, y + 5, plan.width, 1, palette.plankGap)
    seams.forEach(x => {
      fillRect(ctx, x, y, 1, PLANK_HEIGHT, palette.plankSeam)
      fillRect(ctx, x + 1, y + 1, 1, 4, palette.plankHi)
    })
    knots.forEach(x => fillRect(ctx, x, y + 2, 2, 1, palette.plankKnot))
  }

  fillRect(ctx, 0, WALL_HEIGHT, plan.width, 2, palette.floorShadow[0])
  fillRect(ctx, 0, WALL_HEIGHT + 2, plan.width, 2, palette.floorShadow[1])
}

const paintBeam = (ctx, window, palette) => {
  const bottom = window.y + WINDOW_HEIGHT
  ctx.fillStyle = withAlpha(palette.beam, palette.beamOpacity)
  ctx.beginPath()
  ctx.moveTo(window.x, bottom)
  ctx.lineTo(window.x + WINDOW_WIDTH, bottom)
  ctx.lineTo(window.x + WINDOW_WIDTH + 40, bottom + 90)
  ctx.lineTo(window.x + 30, bottom + 90)
  ctx.closePath()
  ctx.fill()
}

const paintCurtain = (ctx, x, y, palette) => {
  for (let strip = 0; strip < 8; strip += 1) {
    fillRect(ctx, x + strip, y - 6, 1, WINDOW_HEIGHT + 10 - (strip % 3), strip % 2 === 0 ? palette.curtain : palette.curtainShade)
  }

  fillRect(ctx, x, y - 6, 8, 1, COLORS.outline)
}

const paintGlow = (ctx, x, y, radius, color, opacity) => {
  ctx.fillStyle = withAlpha(color, opacity)
  ctx.beginPath()
  ctx.arc(x, y, radius, 0, Math.PI * 2)
  ctx.fill()
}

const paintWindow = (ctx, window, palette, isFirst, decor) => {
  const { x, y } = window
  const w = WINDOW_WIDTH
  const h = WINDOW_HEIGHT
  paintBeam(ctx, window, palette)
  fillRect(ctx, x - 3, y - 3, w + 6, h + 6, COLORS.outline)
  fillRect(ctx, x - 2, y - 2, w + 4, h + 4, palette.windowFrame)
  fillRect(ctx, x - 2, y - 2, w + 4, 1, palette.windowFrameHi)
  const bandHeight = Math.ceil(h / palette.sky.length)
  palette.sky.forEach((color, band) => {
    fillRect(ctx, x, y + band * bandHeight, w, Math.min(bandHeight, h - band * bandHeight), color)

    if (band > 0) {
      for (let dx = band % 2; dx < w; dx += 2) {
        fillRect(ctx, x + dx, y + band * bandHeight, 1, 1, palette.sky[band - 1])
      }
    }
  })

  if (palette.clouds) {
    drawSprite(ctx, 'cloud', x + 6, y + 5)
    drawSprite(ctx, 'cloud', x + 34, y + 10)
  }

  if (isFirst) {
    const celestial = palette.celestial
    const { w: cw, h: ch } = spriteSize(celestial)
    const cx = decor.celestial.x - (celestial === 'sun' ? 1 : 0)
    paintGlow(ctx, cx + cw / 2, decor.celestial.y + ch / 2, 7, palette.celestialGlow, 0.12)
    drawSprite(ctx, celestial, cx, decor.celestial.y)
  }

  window.buildings.forEach(building => fillRect(ctx, building.x, building.y, building.w, building.h, palette.buildings[building.tone]))
  fillRect(ctx, x + Math.floor(w / 2), y, 2, h, palette.windowFrame)
  fillRect(ctx, x, y + Math.floor(h / 2), w, 2, palette.windowFrame)
  fillRect(ctx, x + 1, y + 1, 3, 1, palette.windowShine)
  fillRect(ctx, x + 1, y + 2, 1, 3, palette.windowShine)
  fillRect(ctx, x - 5, y + h + 3, w + 10, 3, COLORS.outline)
  fillRect(ctx, x - 4, y + h + 3, w + 8, 1, palette.sill)
  fillRect(ctx, x - 4, y + h + 4, w + 8, 1, palette.sillShade)
  fillRect(ctx, x - 12, y - 8, w + 24, 2, COLORS.outline)
  fillRect(ctx, x - 12, y - 8, w + 24, 1, palette.rodHi)
  paintCurtain(ctx, x - 10, y, palette)
  paintCurtain(ctx, x + w + 2, y, palette)
}

const neonBox = center => {
  const width = textWidth(NEON_LABEL) + 10

  return { x: Math.round(center - width / 2), y: 8, w: width }
}

const paintNeon = (ctx, center, palette) => {
  const box = neonBox(center)
  fillRect(ctx, box.x, box.y, box.w, 11, COLORS.outline)
  fillRect(ctx, box.x + 1, box.y + 1, box.w - 2, 9, COLORS.neonBox)

  if (!palette.neonOn) {
    drawText(ctx, NEON_LABEL, box.x + 5, box.y + 3, palette.neonText)
  }
}

const paintKanban = (ctx, { x, y }, labels) => {
  const w = KANBAN_WIDTH
  const h = KANBAN_HEIGHT
  fillRect(ctx, x - 1, y - 1, w + 2, h + 2, COLORS.outline)
  fillRect(ctx, x, y, w, h, COLORS.kanbanFrame)
  fillRect(ctx, x + 2, y + 2, w - 4, h - 4, COLORS.kanbanBoard)
  const columnWidth = Math.floor((w - 4) / 3)
  const counts = [3, 2, 4]
  labels.forEach((label, column) => {
    const left = x + 2 + column * columnWidth

    if (column > 0) {
      fillRect(ctx, left, y + 3, 1, h - 6, COLORS.kanbanDivider)
    }

    drawText(ctx, label, left + 3, y + 4, COLORS.kanbanText)

    for (let note = 0; note < counts[column]; note += 1) {
      const nx = left + 4 + (note % 2) * 13
      const ny = y + 12 + Math.floor(note / 2) * 9
      fillRect(ctx, nx, ny, 10, 7, COLORS.kanbanNotes[column])
      fillRect(ctx, nx, ny + 6, 10, 1, COLORS.postitShadow)
      fillRect(ctx, nx + 2, ny + 2, 6, 1, COLORS.postitInk)
      fillRect(ctx, nx + 2, ny + 4, 4, 1, COLORS.postitInk)
    }
  })
  fillRect(ctx, x + 10, y + h + 1, w - 20, 2, COLORS.kanbanTray)
  fillRect(ctx, x + 20, y + h, 6, 1, COLORS.marker[0])
  fillRect(ctx, x + 30, y + h, 6, 1, COLORS.marker[1])
}

const paintShelf = (ctx, { x, y }) => {
  fillRect(ctx, x, y + 12, 44, 2, COLORS.shelf)
  fillRect(ctx, x, y + 14, 44, 1, COLORS.outline)
  fillRect(ctx, x + 3, y + 15, 2, 3, COLORS.outline)
  fillRect(ctx, x + 39, y + 15, 2, 3, COLORS.outline)
  let bookX = x + 2
  COLORS.books.forEach(([color, height]) => {
    fillRect(ctx, bookX, y + 12 - height, 4, height, COLORS.outline)
    fillRect(ctx, bookX + 1, y + 13 - height, 2, height - 2, color)
    fillRect(ctx, bookX + 1, y + 15 - height, 2, 1, COLORS.bookShine)
    bookX += 4
  })
  drawSprite(ctx, 'smallPlant', x + 33, y + 5)
}

const paintRack = (ctx, { x, y }) => {
  fillRect(ctx, x + 2, y + 52, 22, 2, '#00000050')
  fillRect(ctx, x, y, 24, 52, COLORS.outline)
  fillRect(ctx, x + 1, y + 1, 22, 50, COLORS.rack)
  fillRect(ctx, x + 1, y + 1, 22, 1, COLORS.rackHi)

  for (let unit = 0; unit < 7; unit += 1) {
    const uy = y + 3 + unit * 7
    fillRect(ctx, x + 3, uy, 18, 5, COLORS.rackUnit)
    fillRect(ctx, x + 3, uy, 18, 1, COLORS.rackUnitHi)
    fillRect(ctx, x + 15, uy + 2, 4, 1, COLORS.rackUnitHi)
  }
}

export const paintRoom = (ctx, plan, theme, kanbanLabels) => {
  const palette = THEMES[theme]
  const { decor } = plan
  paintWall(ctx, plan.width, palette)
  paintFloor(ctx, plan, palette)
  plan.windows.forEach((window, index) => paintWindow(ctx, window, palette, index === 0, decor))
  paintNeon(ctx, decor.neonCenter, palette)
  paintKanban(ctx, decor.kanban, kanbanLabels)

  if (decor.clock !== null) {
    drawSprite(ctx, 'clock', decor.clock.x, decor.clock.y)
  }

  if (decor.shelf !== null) {
    paintShelf(ctx, decor.shelf)
  }

  drawSprite(ctx, 'bigPlant', decor.plant.x, decor.plant.y)

  if (decor.rack !== null) {
    paintRack(ctx, decor.rack)
  }
}

const isNeonFlickering = frame => {
  const tick = frame % 60

  return tick === 54 || tick === 57
}

export const drawAmbient = (ctx, plan, theme, frame) => {
  const palette = THEMES[theme]

  if (palette.stars) {
    plan.windows.forEach(window =>
      window.stars.forEach(star => {
        if ((frame + star.phase) % 24 < 17) {
          fillRect(ctx, star.x, star.y, 1, 1, palette.star)
        }
      }),
    )
  }

  if (palette.cityLights) {
    plan.windows.forEach(window =>
      window.lights.forEach(light => {
        if (!light.flickers || (frame + light.phase) % 50 < 40) {
          fillRect(ctx, light.x, light.y, 1, 1, palette.cityLight)
        }
      }),
    )
  }

  plan.leds.forEach(led => {
    if (Math.floor((frame + led.phase) / led.period) % 2 === 0) {
      fillRect(ctx, led.x, led.y, 1, 1, led.color)
    }
  })

  if (palette.neonOn) {
    const box = neonBox(plan.decor.neonCenter)
    const dim = isNeonFlickering(frame)
    ctx.globalAlpha = dim ? 0.4 : 1
    fillRect(ctx, box.x - 4, box.y - 3, box.w + 8, 17, withAlpha(palette.neonGlow, 0.08))
    drawText(ctx, NEON_LABEL, box.x + 5, box.y + 3, palette.neonText)
    ctx.globalAlpha = 1
  }
}

export const drawVignette = (ctx, width, height, theme) => {
  const palette = THEMES[theme]
  const gradient = ctx.createRadialGradient(width / 2, height * 0.55, 0, width / 2, height * 0.55, Math.max(width, height) * 0.75)
  gradient.addColorStop(0.55, withAlpha(palette.vignette, 0))
  gradient.addColorStop(1, withAlpha(palette.vignette, palette.vignetteOpacity))
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, width, height)
}
