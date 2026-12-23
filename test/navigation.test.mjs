// navigation.ts 纯逻辑：isPlainNavigationClick 六字段真值组合与入参不变性。
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { isPlainNavigationClick } from '../src/navigation.ts'

function click(overrides = {}) {
  return {
    defaultPrevented: false,
    button: 0,
    metaKey: false,
    ctrlKey: false,
    shiftKey: false,
    altKey: false,
    ...overrides,
  }
}

test('普通左键无修饰点击为 true', () => {
  assert.equal(isPlainNavigationClick(click()), true)
})

test('defaultPrevented 已为 true 时为 false', () => {
  assert.equal(isPlainNavigationClick(click({ defaultPrevented: true })), false)
})

test('非左键（中键/右键）为 false', () => {
  assert.equal(isPlainNavigationClick(click({ button: 1 })), false)
  assert.equal(isPlainNavigationClick(click({ button: 2 })), false)
})

test('任一修饰键为 true 时均为 false', () => {
  assert.equal(isPlainNavigationClick(click({ metaKey: true })), false)
  assert.equal(isPlainNavigationClick(click({ ctrlKey: true })), false)
  assert.equal(isPlainNavigationClick(click({ shiftKey: true })), false)
  assert.equal(isPlainNavigationClick(click({ altKey: true })), false)
})

test('不修改入参', () => {
  const input = click({ metaKey: true })
  const snapshot = { ...input }
  isPlainNavigationClick(input)
  assert.deepEqual(input, snapshot)
})

test('仅 Pick 的六个字段参与判定，多余字段不影响', () => {
  assert.equal(isPlainNavigationClick({ ...click(), target: null, type: 'click' }), true)
})
