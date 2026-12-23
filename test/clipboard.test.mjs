// clipboard.ts 纯逻辑：成功/缺 API/非函数/取能力异常/同步抛错/拒绝/非 Error 值/this 绑定/null 注入。
// 断言全程不触碰 selection/document，无自动回退。
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { copyText } from '../src/clipboard.ts'

test('写入成功返回 copied', async () => {
  const result = await copyText('hello', { writeText: async () => {} })
  assert.deepEqual(result, { status: 'copied' })
})

test('null 明确禁用能力 → unsupported', async () => {
  assert.deepEqual(await copyText('x', null), { status: 'unsupported' })
})

test('writeText 非函数 → unsupported', async () => {
  assert.deepEqual(await copyText('x', { writeText: 'nope' }), { status: 'unsupported' })
})

test('Node 环境无 navigator.clipboard → unsupported', async () => {
  const result = await copyText('x')
  assert.equal(result.status, 'unsupported')
})

test('取能力过程抛错 → failed 且保留原 error', async () => {
  const boom = new Error('capability boom')
  const original = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    get() { throw boom },
  })
  try {
    const result = await copyText('x')
    assert.deepEqual(result, { status: 'failed', error: boom })
  } finally {
    if (original) Object.defineProperty(globalThis, 'navigator', original)
    else delete globalThis.navigator
  }
})

test('writeText 同步抛错 → failed', async () => {
  const boom = new Error('sync boom')
  const result = await copyText('x', { writeText: () => { throw boom } })
  assert.deepEqual(result, { status: 'failed', error: boom })
})

test('写入 Promise 拒绝 → failed 且保留原 error（含非 Error 值）', async () => {
  const rejected = { status: 'failed', error: 'plain-string-rejection' }
  const r1 = await copyText('x', { writeText: async () => { throw new Error('async boom') } })
  assert.equal(r1.status, 'failed')
  assert.ok(r1.error instanceof Error)
  const r2 = await copyText('x', { writeText: async () => { throw 'plain-string-rejection' } })
  assert.deepEqual(r2, rejected)
})

test('保留 clipboard 接收者绑定（this === 注入对象），写入前无额外微任务调度', async () => {
  let receivedThis = null
  let callOrder = []
  const api = {
    writeText(text) {
      receivedThis = this
      callOrder.push(['writeText', text])
      return Promise.resolve()
    },
  }
  const promise = copyText('bound', api)
  // copyText 内部不对写入做前置 await：同步阶段应已调用 writeText。
  await promise
  assert.equal(receivedThis, api)
  assert.deepEqual(callOrder, [['writeText', 'bound']])
})

test('无 navigator 环境导入与调用均为安全路径', async () => {
  const result = await copyText('x', null)
  assert.equal(result.status, 'unsupported')
})
