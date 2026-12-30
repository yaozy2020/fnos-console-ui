import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'

const root = join(import.meta.dirname, '..')
const key = 'node_modules/fnos-console-ui'
const url = sha => `https://codeload.github.com/yaozy2020/fnos-console-ui/tar.gz/${sha}`
const pin = { version: '0.8.0', resolved: url('a'.repeat(40)), integrity: `sha512-${Buffer.alloc(64).toString('base64')}` }

function fixture(dir, shared, installed = shared) {
  const web = join(dir, 'web')
  mkdirSync(join(web, key), { recursive: true })
  const pkg = { dependencies: { 'fnos-console-ui': shared.resolved } }
  const write = (name, data) => writeFileSync(join(web, name), JSON.stringify(data))
  write('package.json', pkg)
  write('package-lock.json', { packages: { '': pkg, [key]: shared } })
  write('node_modules/.package-lock.json', { packages: { [key]: installed } })
  write(`${key}/package.json`, { version: installed.version })
}

test('联合检查在构建前拒绝可变引用、同版本不同提交、归档漂移和过期的安装来源', t => {
  const dir = mkdtempSync(join(root, '.work-pin-test-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const env = { ...process.env, KIMICODE_ROOT: join(dir, 'k'), QWENPAW_ROOT: join(dir, 'q') }
  fixture(env.KIMICODE_ROOT, pin)
  const different = { ...pin, resolved: url('b'.repeat(40)) }
  for (const [lock, installed, error] of [
    [{ ...pin, resolved: url('main') }, undefined, /固定提交/],
    [{ ...pin, integrity: undefined }, undefined, /归档校验值/],
    [{ ...pin, version: '0.8.1' }, undefined, /两端共享库/],
    [different, undefined, /两端共享库/],
    [{ ...pin, integrity: `sha512-${Buffer.alloc(64, 1).toString('base64')}` }, undefined, /两端共享库/],
    [pin, different, /安装来源/],
  ]) {
    fixture(env.QWENPAW_ROOT, lock, installed)
    const result = spawnSync(process.execPath, [join(root, 'tools/verify-consumers.mjs')], {
      cwd: dir, env, encoding: 'utf8', timeout: 10000,
    })
    assert.equal(result.status, 1, result.stderr)
    assert.match(result.stderr, error)
    assert.doesNotMatch(result.stdout, /npm run build/)
  }
})
