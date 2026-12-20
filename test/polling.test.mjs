// 轮询生命周期的单元测试。
// 行为以 QwenPaw-for-fnOS 已验证的实现为准（web/src/pollingLifecycle.ts），
// 迁移到共享层后行为必须一致。
import test from 'node:test'
import assert from 'node:assert/strict'
import { createPollingLifecycle } from '../src/polling.ts'

/** 造一个可控的时钟环境：手动推进定时器、切换隐藏状态。 */
function harness() {
  let now = 0
  let nextId = 1
  const timers = new Map()
  let hidden = false
  const listeners = new Set()

  globalThis.document = {
    get hidden() { return hidden },
    addEventListener: (_type, fn) => { listeners.add(fn) },
    removeEventListener: (_type, fn) => { listeners.delete(fn) },
  }
  globalThis.setInterval = (fn, ms) => {
    const id = nextId++
    const arm = () => timers.set(id, { fn, ms, at: now + ms, arm })
    arm()
    return id
  }
  globalThis.clearInterval = (id) => { timers.delete(id) }

  return {
    /** 推进时间，触发到期的定时器。 */
    advance(ms) {
      now += ms
      for (const [id, timer] of [...timers]) {
        if (timer.at <= now) {
          timers.delete(id)
          timer.fn()
          /* 真实 setInterval 会按间隔重新排期。 */
          if (timers.has(id)) continue
          timer.arm()
        }
      }
    },
    setHidden(value) {
      hidden = value
      for (const fn of [...listeners]) fn()
    },
    get timerCount() { return timers.size },
    get listenerCount() { return listeners.size },
  }
}

function teardown() {
  delete globalThis.document
}

test('启动后按间隔触发刷新', async () => {
  const clock = harness()
  try {
    let calls = 0
    const polling = createPollingLifecycle({ refresh: () => { calls += 1 }, intervalMs: 1000 })
    polling.start()
    assert.equal(calls, 0)
    clock.advance(1000)
    assert.equal(calls, 1)
    clock.advance(1000)
    assert.equal(calls, 2)
    polling.destroy()
  } finally {
    teardown()
  }
})

test('immediate 会在启动时立刻刷新一次', () => {
  const clock = harness()
  try {
    let calls = 0
    const polling = createPollingLifecycle({ refresh: () => { calls += 1 }, intervalMs: 1000, immediate: true })
    polling.start()
    assert.equal(calls, 1)
    polling.destroy()
  } finally {
    teardown()
  }
})

test('页面隐藏时停止定时器，恢复可见后立即刷新并重新计时', () => {
  const clock = harness()
  try {
    let calls = 0
    const polling = createPollingLifecycle({ refresh: () => { calls += 1 }, intervalMs: 1000 })
    polling.start()
    clock.advance(1000)
    assert.equal(calls, 1)

    clock.setHidden(true)
    assert.equal(clock.timerCount, 0)
    clock.advance(5000)
    assert.equal(calls, 1)

    clock.setHidden(false)
    assert.equal(calls, 2)
    assert.equal(clock.timerCount, 1)
    polling.destroy()
  } finally {
    teardown()
  }
})

test('刷新未结束时不会并发发第二次，结束后补跑一次', async () => {
  const clock = harness()
  try {
    let started = 0
    let release
    const polling = createPollingLifecycle({
      refresh: () => {
        started += 1
        return new Promise((resolve) => { release = resolve })
      },
      intervalMs: 1000,
    })
    polling.start()
    clock.advance(1000)
    assert.equal(started, 1)

    clock.advance(1000)
    assert.equal(started, 1)
    /* 第一轮结束时会补跑一次。 */
    release()
    await new Promise((resolve) => setImmediate(resolve))
    assert.equal(started, 2)
    polling.destroy()
  } finally {
    teardown()
  }
})

test('刷新抛错不会中断轮询', () => {
  const clock = harness()
  try {
    const errors = []
    let calls = 0
    const polling = createPollingLifecycle({
      refresh: () => { calls += 1; throw new Error('boom') },
      intervalMs: 1000,
      onError: (error) => errors.push(error),
    })
    polling.start()
    clock.advance(1000)
    assert.equal(calls, 1)
    assert.equal(errors.length, 1)
    clock.advance(1000)
    assert.equal(calls, 2)
    polling.destroy()
  } finally {
    teardown()
  }
})

test('stop 停止刷新，destroy 解除监听', () => {
  const clock = harness()
  try {
    let calls = 0
    const polling = createPollingLifecycle({ refresh: () => { calls += 1 }, intervalMs: 1000 })
    polling.start()
    assert.equal(clock.listenerCount, 1)
    polling.stop()
    clock.advance(5000)
    assert.equal(calls, 0)
    assert.equal(clock.timerCount, 0)

    polling.destroy()
    assert.equal(clock.listenerCount, 0)
  } finally {
    teardown()
  }
})
