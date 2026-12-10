import assert from 'node:assert/strict'
import { test } from 'node:test'

import { createDeskStore } from '../../dashboard/office/office.mjs'

const quiet = { warn: () => {} }

test('desks stay in memory when storage fails', () => {
  const broken = {
    getItem: () => {
      throw new Error('denied')
    },
    setItem: () => {
      throw new Error('quota')
    },
  }
  const store = createDeskStore(broken, quiet)
  assert.deepEqual(store.current(), {})
  store.remember({ a: 1 })
  assert.deepEqual(store.current(), { a: 1 })
})

test('desks are read from storage once and written back', () => {
  let reads = 0
  const data = new Map([['agent-board.desks', '{"a":2}']])
  const storage = {
    getItem: key => {
      reads += 1

      return data.get(key) ?? null
    },
    setItem: (key, value) => data.set(key, value),
  }
  const store = createDeskStore(storage, quiet)
  assert.deepEqual(store.current(), { a: 2 })
  assert.deepEqual(store.current(), { a: 2 })
  assert.equal(reads, 1)
  store.remember({ b: 0 })
  assert.equal(data.get('agent-board.desks'), '{"b":0}')
})

test('invalid stored desks start empty', () => {
  const store = createDeskStore({ getItem: () => '{nope', setItem: () => {} }, quiet)
  assert.deepEqual(store.current(), {})
})
