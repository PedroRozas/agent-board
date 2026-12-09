import { BASE_PALETTE, FALLBACK_GLYPH, FONT, MARKS, SPRITE_PALETTES, SPRITES } from './sprites.mjs'

const GLYPH_WIDTH = 3
const GLYPH_ADVANCE = 4
const GLYPH_CELLS = 15

export const fillRect = (ctx, x, y, w, h, color) => {
  ctx.fillStyle = color
  ctx.fillRect(x, y, w, h)
}

export const drawRows = (ctx, rows, x, y, palette) => {
  rows.forEach((row, dy) => {
    let dx = 0

    while (dx < row.length) {
      const char = row[dx]

      if (char === '.') {
        dx += 1
        continue
      }

      let run = 1

      while (row[dx + run] === char) {
        run += 1
      }

      fillRect(ctx, x + dx, y + dy, run, 1, palette[char])
      dx += run
    }
  })
}

export const drawSprite = (ctx, name, x, y, extraPalette = {}) =>
  drawRows(ctx, SPRITES[name], x, y, { ...BASE_PALETTE, ...(SPRITE_PALETTES[name] ?? {}), ...extraPalette })

export const spriteSize = name => ({ w: SPRITES[name][0].length, h: SPRITES[name].length })

const glyphsOf = text => [...text.toUpperCase()]

export const textWidth = text => Math.max(0, glyphsOf(text).length * GLYPH_ADVANCE - 1)

const drawMark = (ctx, mark, x, y, color) => {
  if (mark === 'acute') {
    fillRect(ctx, x + 1, y - 2, 2, 1, color)
  } else if (mark === 'dieresis') {
    fillRect(ctx, x, y - 2, 1, 1, color)
    fillRect(ctx, x + 2, y - 2, 1, 1, color)
  } else {
    fillRect(ctx, x, y - 2, GLYPH_WIDTH, 1, color)
  }
}

export const drawText = (ctx, text, x, y, color) => {
  glyphsOf(text).forEach((char, index) => {
    const left = x + index * GLYPH_ADVANCE
    const glyph = FONT[char] ?? FALLBACK_GLYPH

    if (MARKS[char] !== undefined) {
      drawMark(ctx, MARKS[char], left, y, color)
    }

    for (let cell = 0; cell < GLYPH_CELLS; cell += 1) {
      if (glyph[cell] === 'X') {
        fillRect(ctx, left + (cell % GLYPH_WIDTH), y + Math.floor(cell / GLYPH_WIDTH), 1, 1, color)
      }
    }
  })

  return textWidth(text)
}

export const createSpriteCache = (createCanvas, theme) => {
  const canvases = new Map()

  return {
    theme,
    get: (key, w, h, paint) => {
      const cached = canvases.get(key)

      if (cached !== undefined) {
        return cached
      }

      const { canvas, ctx } = createCanvas(w, h)
      paint(ctx)
      canvas.spriteKey = key
      canvases.set(key, canvas)

      return canvas
    },
  }
}
