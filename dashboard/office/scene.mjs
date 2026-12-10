import { FIRST_DESK_TOP, ROW_HEIGHT, agentShortName, hashString, plateLabel } from './layout.mjs'
import { drawSprite, drawText, fillRect, spriteSize, textWidth } from './paint.mjs'
import { WALL_HEIGHT, drawAmbient, drawVignette, paintRoom, roomPlan, withAlpha } from './room.mjs'
import { BUBBLE_TONES, COLORS, HAIRS, SCREENS, SHIRTS, THEMES } from './sprites.mjs'
import { OFFICE_STRINGS } from './strings.mjs'

const MAIN_DESK_WIDTH = 72
const SUB_DESK_WIDTH = 40
const DESK_HEIGHT = 23
const PERSON_WIDTH = 16
const PERSON_HEIGHT = 20
const BUBBLE_HEIGHT = 13
const BUBBLE_CANVAS_HEIGHT = 15
const ICON_SIZE = 7
const MONITOR_WIDTH = 26
const MONITOR_HEIGHT = 23
const LAPTOP_WIDTH = 22
const LAPTOP_HEIGHT = 14
const GRAIN_VARIANTS = 3
const FREE_SLOT_X = [14, 206]
const HOVER_LIGHT = '#262626'

const createRandom = seed => {
  let state = seed

  return () => {
    state = (state + 0x6d2b79f5) | 0
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state)
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed

    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296
  }
}

export const formatShortDuration = ms => {
  const seconds = Math.max(0, Math.floor(ms / 1000))

  if (seconds < 60) {
    return `${seconds} s`
  }

  const minutes = Math.floor(seconds / 60)

  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h`
}

const bubbleText = (text, strings) => {
  if (text === null) {
    return ''
  }

  if (text.key === 'tool') {
    return text.value
  }

  if (text.key === 'minutes') {
    return strings.minutes(text.value)
  }

  if (text.key === 'errors') {
    return strings.errors(text.value)
  }

  return strings[text.key]
}

const paintDesk = (ctx, w, variant) => {
  const random = createRandom(101 + variant * 17 + w)
  fillRect(ctx, 2, 20, w - 2, 2, COLORS.deskShadow)
  fillRect(ctx, 4, 22, w - 6, 1, COLORS.deskShadowSoft)
  fillRect(ctx, 0, 0, w, 1, COLORS.outline)
  fillRect(ctx, 0, 1, w, 5, COLORS.deskTop)

  for (let grain = 0; grain < w / 6; grain += 1) {
    fillRect(ctx, 1 + Math.floor(random() * (w - 8)), 1 + Math.floor(random() * 5), 3 + Math.floor(random() * 5), 1, COLORS.deskGrain)
  }

  fillRect(ctx, 0, 6, w, 1, COLORS.deskLip)
  fillRect(ctx, 0, 7, w, 1, COLORS.outline)
  fillRect(ctx, 0, 8, 1, 12, COLORS.outline)
  fillRect(ctx, w - 1, 8, 1, 12, COLORS.outline)
  fillRect(ctx, 1, 8, w - 2, 11, COLORS.deskFront)
  fillRect(ctx, 1, 8, w - 2, 1, COLORS.deskFrontTop)
  fillRect(ctx, 3, 10, w - 6, 7, COLORS.deskPanel)
  fillRect(ctx, 3, 10, w - 6, 1, COLORS.deskPanelTop)
  fillRect(ctx, 3, 16, w - 6, 1, COLORS.deskPanelBottom)
  fillRect(ctx, 0, 19, w, 1, COLORS.outline)
}

const paintPerson = (ctx, appearance, tone, face) => {
  const shirt = SHIRTS[appearance.shirt]
  const hair = HAIRS[appearance.hair]
  const palette = {
    C: tone === 'main' ? shirt.shirt : shirt.light,
    c: tone === 'main' ? shirt.shade : shirt.lightShade,
    H: hair.hair,
    h: hair.hairHi,
  }
  drawSprite(ctx, `hair.${appearance.hairStyle}`, 0, 0, palette)
  drawSprite(ctx, `face.${face}`, 0, 7, palette)
  drawSprite(ctx, `lowerFace.${appearance.hairStyle === 'long' ? 'long' : 'short'}`, 0, 9, palette)
  drawSprite(ctx, 'body', 0, 12, palette)
}

const paintMonitor = ctx => {
  fillRect(ctx, 0, 0, 26, 18, COLORS.outline)
  fillRect(ctx, 1, 1, 24, 16, COLORS.bezel)
  fillRect(ctx, 1, 1, 24, 1, COLORS.bezelHi)
  fillRect(ctx, 11, 18, 4, 3, COLORS.outline)
  fillRect(ctx, 12, 18, 2, 3, COLORS.bezelHi)
  fillRect(ctx, 7, 21, 12, 2, COLORS.outline)
  fillRect(ctx, 8, 21, 10, 1, COLORS.bezelHi)
}

const paintLaptop = ctx => {
  fillRect(ctx, 2, 0, 18, 12, COLORS.outline)
  fillRect(ctx, 3, 1, 16, 10, COLORS.bezelHi)
  fillRect(ctx, 0, 12, 22, 2, COLORS.outline)
  fillRect(ctx, 1, 12, 20, 1, COLORS.laptopBase)
}

const paintClosedLaptop = ctx => {
  fillRect(ctx, 2, 9, 18, 3, COLORS.outline)
  fillRect(ctx, 3, 10, 16, 2, COLORS.laptopLid)
  fillRect(ctx, 3, 10, 16, 1, COLORS.laptopLidHi)
  fillRect(ctx, 0, 12, 22, 2, COLORS.outline)
  fillRect(ctx, 1, 12, 20, 1, COLORS.laptopBase)
}

const paintKeyboard = ctx => {
  fillRect(ctx, 0, 0, 16, 3, COLORS.outline)
  fillRect(ctx, 1, 0, 14, 2, COLORS.keyboard)
  fillRect(ctx, 1, 1, 14, 1, COLORS.keyboardShade)

  for (let key = 0; key < 6; key += 1) {
    fillRect(ctx, 2 + key * 2, 0, 1, 1, COLORS.keyboardKey)
  }
}

const paintPapers = ctx => {
  fillRect(ctx, 0, 1, 10, 3, COLORS.outline)
  fillRect(ctx, 1, 1, 8, 1, COLORS.papers)
  fillRect(ctx, 1, 2, 8, 1, COLORS.papersShade)
  fillRect(ctx, 2, 0, 7, 1, COLORS.outline)
  fillRect(ctx, 3, 0, 5, 1, COLORS.papersTop)
}

const paintPostit = ctx => {
  fillRect(ctx, 0, 0, 5, 5, COLORS.postit)
  fillRect(ctx, 0, 4, 5, 1, COLORS.postitShadow)
  fillRect(ctx, 1, 1, 3, 1, COLORS.postitInk)
  fillRect(ctx, 1, 3, 2, 1, COLORS.postitInk)
}

const paintPlate = (ctx, label) => {
  const w = textWidth(label) + 13
  fillRect(ctx, 0, 0, w, 9, COLORS.outline)
  fillRect(ctx, 1, 1, w - 2, 7, COLORS.plate)
  fillRect(ctx, 1, 1, w - 2, 1, COLORS.plateHi)
  fillRect(ctx, 1, 7, w - 2, 1, COLORS.plateLo)
  fillRect(ctx, 3, 3, 3, 3, COLORS.outline)
  drawText(ctx, label, 9, 2, COLORS.plateText)
}

const paintBubble = (ctx, w, tone, icon, tailX) => {
  const colors = BUBBLE_TONES[tone]
  const h = BUBBLE_HEIGHT
  fillRect(ctx, 2, h, w - 2, 1, COLORS.bubbleShadow)
  fillRect(ctx, 1, 0, w - 2, 1, colors.border)
  fillRect(ctx, 1, h - 1, w - 2, 1, colors.border)
  fillRect(ctx, 0, 1, 1, h - 2, colors.border)
  fillRect(ctx, w - 1, 1, 1, h - 2, colors.border)
  fillRect(ctx, 1, 1, w - 2, h - 2, colors.fill)
  fillRect(ctx, 1, h - 3, w - 2, 2, colors.shade)
  fillRect(ctx, 2, 2, 2, 1, COLORS.bubbleHighlight)
  fillRect(ctx, tailX, h - 1, 4, 1, colors.shade)
  fillRect(ctx, tailX - 1, h - 1, 1, 2, colors.border)
  fillRect(ctx, tailX + 4, h - 1, 1, 1, colors.border)
  fillRect(ctx, tailX, h, 3, 1, colors.shade)
  fillRect(ctx, tailX + 3, h, 1, 1, colors.border)
  fillRect(ctx, tailX, h + 1, 2, 1, colors.border)
  drawSprite(ctx, `icon.${icon}`, 4, 3)
}

const paintOverflowSign = (ctx, label) => {
  const w = textWidth(label) + 6
  fillRect(ctx, 0, 0, w, 9, COLORS.outline)
  fillRect(ctx, 1, 1, w - 2, 7, COLORS.plate)
  fillRect(ctx, 1, 1, w - 2, 1, COLORS.plateHi)
  drawText(ctx, label, 3, 2, COLORS.plateText)
}

const blit = (ctx, cache, key, w, h, paint, x, y) => ctx.drawImage(cache.get(key, w, h, paint), x, y)

const drawGlow = (ctx, cx, cy, rx, ry, color, opacity) => {
  ctx.fillStyle = withAlpha(color, opacity)
  ctx.beginPath()
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2)
  ctx.fill()
}

const drawScreen = (ctx, x, y, w, h, kind, frame, phase) => {
  if (kind === 'off') {
    fillRect(ctx, x, y, w, h, COLORS.screenOff)
    fillRect(ctx, x + 1, y + 1, 3, 1, COLORS.screenOffShine)
    fillRect(ctx, x + 1, y + 2, 1, 2, COLORS.screenOffShine)

    return
  }

  const screen = SCREENS[kind]
  fillRect(ctx, x, y, w, h, screen.bg)
  const top = kind === 'web' ? y + 3 : y + 1

  if (kind === 'web') {
    fillRect(ctx, x, y, w, 2, screen.bar)
    fillRect(ctx, x + 1, y, 1, 1, screen.dot)
  }

  ctx.save()
  ctx.beginPath()
  ctx.rect(x, top - 1, w, y + h - top + 1)
  ctx.clip()
  const total = screen.lines.length * 2
  const step = kind === 'done' ? 0 : Math.floor((frame + phase) / 4) % screen.lines.length

  for (let pass = 0; pass < 2; pass += 1) {
    screen.lines.forEach(([color, length], index) => {
      const indent = index % 4 === 1 || index % 4 === 2 ? 2 : 0
      fillRect(ctx, x + 1 + indent, top + pass * total + index * 2 - step * 2, Math.min(length, w - 2 - indent), 1, color)
    })
  }

  ctx.restore()

  if (kind === 'done' && Math.floor(frame / 5) % 2 === 0) {
    fillRect(ctx, x + 4, top, 2, 1, screen.lines[0][0])
  }

  fillRect(ctx, x, y, w, 1, COLORS.screenGlare)
  fillRect(ctx, x + w - 3, y + 1, 2, 1, COLORS.screenShine)
}

const drawHands = (ctx, x, y, typing, frame) => {
  const lift = typing ? Math.floor(frame / 3) % 2 : -1
  drawSprite(ctx, 'hand', x, y - (lift === 0 ? 1 : 0))
  drawSprite(ctx, 'hand', x + 6, y - (lift === 1 ? 1 : 0))
}

const personFace = (pose, frame, offset) => {
  if (pose === 'sleeping') {
    return 'closed'
  }

  if (pose === 'worried') {
    return 'worry'
  }

  return (frame + offset) % 42 === 0 ? 'closed' : 'open'
}

const drawPerson = (ctx, cache, appearance, tone, pose, id, x, y, frame) => {
  const offset = hashString(id) % 42
  const face = personFace(pose, frame, offset)
  const period = pose === 'sleeping' ? 19 : 13
  const breath = Math.floor((frame + offset) / period) % 2
  const key = `person:${appearance.hairStyle}:${appearance.shirt}:${appearance.hair}:${tone}:${face}`
  blit(ctx, cache, key, PERSON_WIDTH, PERSON_HEIGHT, c => paintPerson(c, appearance, tone, face), x, y + breath)
}

const drawBubble = (ctx, cache, bubble, cx, bottom, sceneWidth, strings, frame) => {
  const label = bubbleText(bubble.text, strings)
  const w = (label === '' ? ICON_SIZE : ICON_SIZE + 4 + textWidth(label)) + 8
  const x = Math.max(2, Math.min(sceneWidth - w - 2, Math.round(cx - w / 2)))
  const y = bottom - BUBBLE_HEIGHT - 3
  const tailX = Math.max(2, Math.min(w - 6, Math.round(cx) - 2 - x))
  const bob = Math.floor(frame / 9) % 2
  const dimmed = bubble.tone === 'alert' && frame % 9 >= 5
  ctx.globalAlpha = dimmed ? 0.3 : 1
  blit(
    ctx,
    cache,
    `bubble:${bubble.tone}:${bubble.icon}:${w}:${tailX}`,
    w,
    BUBBLE_CANVAS_HEIGHT,
    c => paintBubble(c, w, bubble.tone, bubble.icon, tailX),
    x,
    y - bob,
  )

  if (label !== '') {
    drawText(ctx, label, x + 15, y - bob + 4, BUBBLE_TONES[bubble.tone].text)
  }

  ctx.globalAlpha = 1
}

const drawZzz = (ctx, x, y, frame, color, period) => {
  ;[0, Math.floor(period / 2)].forEach((delay, index) => {
    const progress = ((frame + delay) % period) / period
    const step = Math.floor(progress * 6)

    if (step > 0) {
      ctx.globalAlpha = 1 - step / 6
      drawText(ctx, 'Z', x + index * 5 + Math.floor(step * 0.7), y - index * 6 - Math.floor(step * 1.6), color)
    }
  })
  ctx.globalAlpha = 1
}

const drawSteam = (ctx, x, y, frame) => {
  const rise = Math.floor((frame % 18) / 4.5)
  COLORS.steam.forEach((color, index) => fillRect(ctx, x + 1 + (index % 2), y - 3 - index * 2 - rise, 1, 1, color))
}

const drawSweat = (ctx, x, y, frame) => {
  const step = Math.floor((frame % 14) / 2.8)

  if (step < 4) {
    drawSprite(ctx, 'sweat', x, y + Math.max(0, step - 1) * 2)
  }
}

const plateLight = (ctx, x, y, plate, frame) => {
  const color = COLORS.lights[plate]
  const pulsing = plate === 'green' && Math.floor(frame / 7) % 2 === 1
  const blinking = plate === 'red' && frame % 9 >= 5
  ctx.globalAlpha = pulsing ? 0.45 : blinking ? 0.3 : 1
  fillRect(ctx, x + 4, y + 4, 1, 1, color)

  if (plate === 'green' || plate === 'red') {
    fillRect(ctx, x + 2, y + 2, 5, 5, withAlpha(color, 0.25))
  }

  ctx.globalAlpha = 1
}

const drawLamp = (ctx, cache, x, y, on, theme) => {
  const halo = THEMES[theme].lampHalo

  if (on && halo > 0) {
    drawGlow(ctx, x + 14, y + 13, 22, 5, COLORS.lampHalo, 0.16 * halo)
    drawGlow(ctx, x + 10, y + 13, 11, 3, COLORS.lampHaloCore, 0.18 * halo)
  }

  const name = on ? 'lamp.on' : 'lamp.off'
  const { w, h } = spriteSize(name)
  blit(ctx, cache, name, w, h, c => drawSprite(c, name, 0, 0), x, y)
}

const drawMug = (ctx, cache, x, y, color) => {
  const { w, h } = spriteSize('mug')
  blit(ctx, cache, `mug:${color}`, w, h, c => drawSprite(c, 'mug', 0, 0, { c: color }), x, y)
}

const drawChair = (ctx, cache, x, y) => {
  const { w, h } = spriteSize('chair')
  blit(ctx, cache, 'chair', w, h, c => drawSprite(c, 'chair', 0, 0), x, y)
}

const drawDesk = (ctx, cache, x, y, w, variant) =>
  blit(ctx, cache, `desk:${w}:${variant}`, w, DESK_HEIGHT, c => paintDesk(c, w, variant), x, y)

const drawMonitor = (ctx, cache, x, y, kind, frame, phase) => {
  const glow = kind === 'off' ? null : SCREENS[kind].glow

  if (glow !== null) {
    drawGlow(ctx, x + 13, y + 10, 22, 14, glow, 0.07)
  }

  blit(ctx, cache, 'monitor', MONITOR_WIDTH, MONITOR_HEIGHT, paintMonitor, x, y)
  drawScreen(ctx, x + 3, y + 3, 20, 12, kind, frame, phase)

  if (glow !== null) {
    fillRect(ctx, x + 3, y + 24, 20, 2, withAlpha(glow, 0.12))
  }
}

const drawLaptop = (ctx, cache, x, y, kind, frame, phase) => {
  if (kind === 'closed') {
    blit(ctx, cache, 'laptop:closed', LAPTOP_WIDTH, LAPTOP_HEIGHT, paintClosedLaptop, x - 2, y)

    return
  }

  drawGlow(ctx, x + 9, y + 6, 14, 9, SCREENS[kind].glow, 0.07)
  blit(ctx, cache, 'laptop', LAPTOP_WIDTH, LAPTOP_HEIGHT, paintLaptop, x - 2, y)
  drawScreen(ctx, x + 2, y + 2, 14, 8, kind, frame, phase)
}

const drawHover = (ctx, region) => {
  ctx.globalCompositeOperation = 'lighter'
  fillRect(ctx, region.x, region.y, region.w, region.h, HOVER_LIGHT)
  ctx.globalCompositeOperation = 'source-over'
}

const drawSubagent = (ctx, cache, station, seat, index, scene) => {
  const { frame, hoverId, layout, strings, theme } = scene
  const x = station.desk.x + 76 + 44 * index
  const y = station.desk.y
  const { agent, look, appearance } = seat
  const phase = hashString(agent.id) % 40
  drawChair(ctx, cache, x + 1, y - 12)
  drawPerson(ctx, cache, appearance, 'sub', look.pose, agent.id, x + 3, y - 19, frame)

  if (look.screen === 'closed') {
    drawLaptop(ctx, cache, x + 21, y - 11, 'closed', frame, phase)
  } else {
    drawLaptop(ctx, cache, x + 21, y - 11, look.screen, frame, phase)
  }

  drawDesk(ctx, cache, x, y, SUB_DESK_WIDTH, station.index % GRAIN_VARIANTS)
  drawHands(ctx, x + 5, y + 2, look.pose === 'typing', frame + phase)

  if (look.pose === 'worried') {
    drawSweat(ctx, x + 18, y - 20, frame)
  }

  drawBubble(ctx, cache, look.bubble, x + 11, y - 21, layout.width, strings, frame)
  const name = agentShortName(agent.type)
  drawText(ctx, name, x + Math.round((SUB_DESK_WIDTH - textWidth(name)) / 2), y + 11, THEMES[theme].agentName)

  if (hoverId === agent.id) {
    drawHover(ctx, station.regions.agents[index])
  }
}

const drawFreeDesk = (ctx, cache, station) => {
  const { x, y } = station.desk
  drawChair(ctx, cache, x + 8, y - 12)
  blit(ctx, cache, 'monitor', MONITOR_WIDTH, MONITOR_HEIGHT, paintMonitor, x + 42, y - 22)
  drawScreen(ctx, x + 45, y - 19, 20, 12, 'off', 0, 0)
  drawDesk(ctx, cache, x, y, MAIN_DESK_WIDTH, station.index % GRAIN_VARIANTS)
  drawLamp(ctx, cache, x + 1, y - 9, false, 'dark')
  blit(ctx, cache, 'keyboard', 16, 3, paintKeyboard, x + 11, y + 2)
  blit(ctx, cache, 'papers', 10, 4, paintPapers, x + 58, y + 2)
}

const drawStation = (ctx, cache, station, scene) => {
  const { frame, hoverId, layout, strings, theme } = scene
  const { x, y } = station.desk
  const { session, look, appearance } = station
  const present = look.pose !== 'absent'
  const phase = hashString(session.id) % 40
  const shirt = SHIRTS[appearance.shirt].shirt
  drawChair(ctx, cache, x + 8 + (present ? 0 : 6), y - 12)

  if (present) {
    drawPerson(ctx, cache, appearance, 'main', look.pose, session.id, x + 10, y - 19, frame)
  }

  drawMonitor(ctx, cache, x + 42, y - 22, look.screen, frame, phase)

  if (!present) {
    blit(ctx, cache, 'postit', 5, 5, paintPostit, x + 63, y - 21)
  }

  drawDesk(ctx, cache, x, y, MAIN_DESK_WIDTH, station.index % GRAIN_VARIANTS)
  drawLamp(ctx, cache, x + 1, y - 9, present, theme)
  blit(ctx, cache, 'keyboard', 16, 3, paintKeyboard, x + 11, y + 2)

  if (present) {
    drawHands(ctx, x + 12, y + 2, look.pose === 'typing', frame + phase)
  }

  drawMug(ctx, cache, x + 31, y - 2, shirt)

  if (look.pose === 'sleeping') {
    drawSteam(ctx, x + 31, y - 2, frame + phase)
  }

  blit(ctx, cache, 'papers', 10, 4, paintPapers, x + 58, y + 2)
  const label = plateLabel(session.project)
  const plateWidth = textWidth(label) + 13
  const plateX = Math.round(x + MAIN_DESK_WIDTH / 2 - plateWidth / 2)
  blit(ctx, cache, `plate:${label}`, plateWidth, 9, c => paintPlate(c, label), plateX, y + 10)
  plateLight(ctx, plateX, y + 10, look.plate, frame)

  if (look.pose === 'sleeping') {
    drawZzz(ctx, x + 25, y - 19, frame + phase, COLORS.zzz, 26)
  }

  if (look.bubble !== null) {
    drawBubble(ctx, cache, look.bubble, x + 18, y - 22, layout.width, strings, frame)
  }

  if (!present) {
    drawText(ctx, strings.offline(formatShortDuration(session.staleForMs)), x + 2, y - 32, THEMES[theme].label)
  }

  if (hoverId === session.id) {
    drawHover(ctx, station.regions.session)
  }

  station.seated.forEach((seat, index) => drawSubagent(ctx, cache, station, seat, index, scene))

  if (station.overflow > 0) {
    const sign = `+${station.overflow}`
    const region = station.regions.overflow
    blit(ctx, cache, `sign:${sign}`, textWidth(sign) + 6, 9, c => paintOverflowSign(c, sign), region.x, region.y)

    if (hoverId === `${session.id}:overflow`) {
      drawHover(ctx, region)
    }
  }
}

const drawCatCorner = (ctx, cache, model, frame) => {
  const { columns } = model.layout
  const count = model.stations.length

  if (columns < 2 || count === 0 || count % columns === 0) {
    return
  }

  const slotX = FREE_SLOT_X[count % columns]
  const slotY = FIRST_DESK_TOP + ROW_HEIGHT * Math.floor(count / columns)
  const catX = slotX + 60
  const catY = slotY + 6
  const { w, h } = spriteSize('cat')
  blit(ctx, cache, 'cat', w, h, c => drawSprite(c, 'cat', 0, 0), catX, catY)
  drawSprite(ctx, 'catTail', catX + 13, catY + 5 - (Math.floor(frame / 12) % 2))
  drawZzz(ctx, catX + 2, catY - 7, frame, COLORS.catZzz, 34)
  drawSprite(ctx, 'smallPlant', slotX + 140, slotY + 5)
}

export const drawScene = (ctx, { model, theme, language, frame, hoverId, cache }) => {
  const { layout } = model
  const strings = OFFICE_STRINGS[language]
  const plan = roomPlan(layout.width, layout.height)
  ctx.imageSmoothingEnabled = false
  blit(ctx, cache, `room:${theme}:${language}:${layout.width}x${layout.height}`, layout.width, layout.height, c => paintRoom(c, plan, theme, strings.kanban), 0, 0)
  drawAmbient(ctx, plan, theme, frame)
  const scene = { frame, hoverId, layout, strings, theme }

  model.stations.forEach(station => {
    if (station.session === null) {
      drawFreeDesk(ctx, cache, station)
    } else {
      drawStation(ctx, cache, station, scene)
    }
  })

  drawCatCorner(ctx, cache, model, frame)

  if (model.stations.every(station => station.session === null)) {
    const width = textWidth(strings.empty)
    drawText(ctx, strings.empty, Math.round((layout.width - width) / 2), WALL_HEIGHT + 30, THEMES[theme].emptyText)
  }

  drawVignette(ctx, layout.width, layout.height, theme)
}
