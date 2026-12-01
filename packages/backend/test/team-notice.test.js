import { test } from 'node:test'
import assert from 'node:assert/strict'
import { advanceNotice, acknowledgeNotice } from '../src/commerce/team-notice.js'

test('only new maximum group produces and merges a pending notice', () => {
  assert.deepEqual(advanceNotice({ highest: 3, from: null, to: null }, 3), { highest: 3, from: null, to: null })
  assert.deepEqual(advanceNotice({ highest: 3, from: null, to: null }, 4), { highest: 4, from: 3, to: 4 })
  assert.deepEqual(advanceNotice({ highest: 4, from: 3, to: 4 }, 6), { highest: 6, from: 3, to: 6 })
})
test('acknowledging an older popup preserves later growth', () => {
  assert.deepEqual(acknowledgeNotice({ highest: 6, from: 3, to: 6 }, 4), { highest: 6, from: 4, to: 6 })
  assert.deepEqual(acknowledgeNotice({ highest: 6, from: 3, to: 6 }, 6), { highest: 6, from: null, to: null })
})
