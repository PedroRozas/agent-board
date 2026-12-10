import assert from 'node:assert/strict'
import { test } from 'node:test'

import { createSpriteCache, drawText, textWidth } from '../../dashboard/office/paint.mjs'
import { BASE_PALETTE, FONT, PERSON_KEYS, SPRITE_PALETTES, SPRITES, THEMES } from '../../dashboard/office/sprites.mjs'
import { OFFICE_STRINGS } from '../../dashboard/office/strings.mjs'
import { fakeCanvas, fakeContext } from './fakes.mjs'

const drawnTexts = strings => [
  strings.waiting,
  strings.thinking,
  strings.offline('2 min'),
  strings.minutes(7),
  strings.errors(3),
  strings.empty,
  ...strings.kanban,
]

test('every sprite row has the width of its sprite and only known colors', () => {
  for (const [name, rows] of Object.entries(SPRITES)) {
    assert.ok(rows.every(row => row.length === rows[0].length), `${name}: uneven rows`)
    const known = { ...BASE_PALETTE, ...(SPRITE_PALETTES[name] ?? {}) }
    const unknown = [...rows.join('')].filter(ch => ch !== '.' && !(ch in known) && !PERSON_KEYS.includes(ch))
    assert.deepEqual(unknown, [], name)
  }
})

test('the font draws every character of the office texts in both languages', () => {
  for (const language of ['es', 'en']) {
    for (const ch of drawnTexts(OFFICE_STRINGS[language]).join('').toUpperCase()) {
      assert.ok(ch in FONT, `${language}: ${ch}`)
    }
  }
})

test('text with characters outside the font is drawn with the fallback glyph', () => {
  const ctx = fakeContext()
  assert.equal(drawText(ctx, 'ok 日本 🚀', 0, 0, '#fff'), textWidth('ok 日本 🚀'))
  assert.equal(textWidth('ok 日本 🚀'), 7 * 4 - 1)
  assert.ok(ctx.calls.filter(([name]) => name === 'fillRect').length > 10)
})

test('the sprite cache paints each key once', () => {
  let painted = 0
  const cache = createSpriteCache(fakeCanvas, 'dark')
  const first = cache.get('desk', 72, 22, () => painted++)
  const second = cache.get('desk', 72, 22, () => painted++)
  assert.equal(painted, 1)
  assert.equal(first, second)
  assert.equal(first.spriteKey, 'desk')
})

test('both themes define the same keys', () => {
  assert.deepEqual(Object.keys(THEMES.light).sort(), Object.keys(THEMES.dark).sort())
})

test('both languages define the same office texts', () => {
  assert.deepEqual(Object.keys(OFFICE_STRINGS.en).sort(), Object.keys(OFFICE_STRINGS.es).sort())
})
