// toast 仓库：自动关闭、dismiss、手势暂停与恢复。
import assert from 'node:assert/strict'
import test from 'node:test'
import { useToast } from '../src/toast.ts'

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const has = (id) => useToast().toasts.some((toast) => toast.id === id)

test('toast: 超时后自动移除，dismiss 立即移除', async () => {
  const { push, dismiss } = useToast()
  const timed = push({ message: 'timed', timeout: 30 })
  assert.equal(has(timed), true)
  await sleep(90)
  assert.equal(has(timed), false, '超时后应自动移除')

  const manual = push({ message: 'manual', timeout: 0 })
  dismiss(manual)
  assert.equal(has(manual), false, 'dismiss 应立即移除')
})

test('toast: timeout 为 0 时不自动关闭', async () => {
  const { push } = useToast()
  const id = push({ message: 'sticky', timeout: 0 })
  await sleep(90)
  assert.equal(has(id), true, 'timeout 0 不应自动关闭')
  useToast().dismiss(id)
})

test('toast: hold 暂停自动关闭，release 按原定截止时间恢复', async () => {
  const { push, hold, release } = useToast()
  const id = push({ message: 'held', timeout: 80 })
  hold(id)
  await sleep(160)
  assert.equal(has(id), true, '暂停期间不应自动关闭')
  release(id)
  await sleep(160)
  assert.equal(has(id), false, '恢复后按剩余时间关闭')
})

test('toast: 重复 hold 与未暂停时 release 都不改变计时', async () => {
  const { push, hold, release, dismiss } = useToast()
  const id = push({ message: 'repeat', timeout: 60 })
  hold(id)
  hold(id)
  release(id)
  release(id)
  await sleep(120)
  assert.equal(has(id), false, '恢复后仍应按原截止时间关闭')
  const other = push({ message: 'other', timeout: 0 })
  release(other)
  dismiss(other)
})
