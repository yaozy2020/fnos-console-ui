import { execFileSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const root = fileURLToPath(new URL('../', import.meta.url))
const apps = [
  {
    name: 'kimicode', dir: resolve(process.env.KIMICODE_ROOT || join(root, '../KimiCode-for-fnOS')),
    files: ['vite.config.ts', 'index.html', 'public'], manifest: 'app/manifest',
    testFiles: ['app/manifest', 'supervisor/src/npm_web.js'],
    style: 'kimicode.uistyle', theme: 'kimicode.theme', scope: 'kc',
  },
  {
    name: 'qwenpaw', dir: resolve(process.env.QWENPAW_ROOT || join(root, '../qwenpaw/QwenPaw-for-fnOS')),
    files: ['build.mjs', 'build-panel.mjs', 'backdrop-css.mjs'], manifest: 'manifest',
    testFiles: ['app/ui/config', 'config/resource', 'web/local-paths.mjs'],
    style: 'qwenpaw_ui_style_v1', theme: 'qwenpaw_theme_v2', scope: 'qp',
  },
]
const work = mkdtempSync(join(root, '.work-consumers-'))
const env = {
  ...process.env, TMPDIR: work, XDG_CACHE_HOME: join(work, 'cache'), XDG_CONFIG_HOME: join(work, 'config'),
  npm_config_cache: join(work, 'npm'), STRICT_CI: '1', QWENPAW_UI_ARTIFACT_DIR: join(work, 'artifacts'),
}
delete env.KIMICODE_SHARED_LAYER_LOCAL
const json = (file) => JSON.parse(readFileSync(file, 'utf8'))
const run = (cwd, cmd, args, extra = {}) => execFileSync(cmd, args, { cwd, env: { ...env, ...extra }, stdio: 'inherit' })

function checkInstall(web) {
  const lock = json(join(web, 'package-lock.json')).packages
  const installed = json(join(web, 'node_modules/.package-lock.json')).packages
  const pkg = json(join(web, 'package.json'))
  for (const group of ['dependencies', 'devDependencies']) assert.deepEqual(pkg[group], lock[''][group], `${web}: ${group} 与锁文件不一致`)
  for (const [key, dep] of Object.entries(lock)) {
    if (!key || (!installed[key] && dep.optional)) continue
    const file = join(web, key, 'package.json')
    assert.ok(existsSync(file) && json(file).version === dep.version && installed[key]?.integrity === dep.integrity,
      `${file} 与锁文件不一致，请先 npm ci`)
  }
  const key = 'node_modules/fnos-console-ui'
  const shared = lock[key]
  assert.ok(shared, `${web} 的锁文件缺少 fnos-console-ui`)
  assert.equal(shared.resolved, pkg.dependencies['fnos-console-ui'])
  assert.match(shared.resolved, /^https:\/\/codeload\.github\.com\/yaozy2020\/fnos-console-ui\/tar\.gz\/[a-f0-9]{40}$/, `${web} 的共享库必须指向固定提交`)
  assert.match(shared.integrity ?? '', /^sha512-[A-Za-z0-9+/]{86}==$/, `${web} 的共享库缺少有效的 SHA-512 归档校验值`)
  assert.equal(installed[key]?.resolved, shared.resolved, `${web} 的共享库安装来源与锁文件不一致，请先 npm ci`)
  return { version: shared.version, resolved: shared.resolved, integrity: shared.integrity }
}

function build(app, archive) {
  const src = join(app.dir, 'web')
  const web = join(work, app.name, archive ? 'candidate' : 'baseline', 'web')
  const modules = join(web, 'node_modules')
  mkdirSync(modules, { recursive: true })
  for (const name of ['package.json', 'package-lock.json', 'tsconfig.json', 'src', ...app.files]) {
    cpSync(join(src, name), join(web, name), { recursive: true })
  }
  const manifest = join(app.dir, app.manifest)
  const version = readFileSync(manifest, 'utf8').match(/^\s*version\s*=\s*(\S+)\s*$/m)?.[1]
  assert.ok(version, `无法读取 ${manifest} 的版本`)
  for (const name of readdirSync(join(src, 'node_modules'))) {
    if ((name.startsWith('.') && name !== '.bin') || name === 'fnos-console-ui') continue
    symlinkSync(join(src, 'node_modules', name), join(modules, name), 'dir')
  }
  const shared = join(modules, 'fnos-console-ui')
  if (archive) {
    mkdirSync(shared)
    run(web, 'tar', ['-xzf', archive, '--strip-components=1', '-C', shared])
  } else {
    cpSync(join(src, 'node_modules/fnos-console-ui'), shared, { recursive: true })
  }
  if (app.scope === 'qp') {
    cpSync(manifest, join(web, '../manifest'))
    run(web, 'npm', ['run', 'typecheck'])
  }
  run(web, 'npm', ['run', 'build'], { VITE_APP_VERSION: version, BUILD_ID: `v${version}+verify` })
  return join(web, 'dist')
}

function verify(app, archive) {
  const web = join(app.dir, 'web')
  console.log(`\n${app.name}: 锁定版 → ${archive}`)
  run(root, process.execPath, ['tools/check.mjs', '--locales-dir', join(web, 'src/locales')])
  const before = build(app)
  const after = build(app, archive)
  const baseline = process.env[`${app.name.toUpperCase()}_BASELINE_HTML`]
  const errors = []
  const compareEnv = {
    COMPARE_PREFIX: `/app/${app.name}/`, COMPARE_STYLE_KEY: app.style, COMPARE_THEME_KEY: app.theme,
    COMPARE_API_SCOPE: app.scope, COMPARE_ORIGIN: `http://${app.name}.test`,
  }
  if (app.scope === 'qp') {
    for (const dist of [before, after]) {
      try {
        run(app.dir, process.execPath, ['scripts/check-panel-budget.mjs', '--dist', dist, '--json'])
      } catch (error) { errors.push(error) }
    }
  }
  // 样式所有权与成品的绝对标准：锁定版和候选版都要过。
  try {
    run(root, process.execPath, ['tools/check-consumer-styles.mjs', join(app.dir, 'web/src')])
  } catch (error) { errors.push(error) }
  for (const dist of [before, after]) {
    try {
      run(root, process.execPath, ['tools/check-absolute.mjs', join(dist, 'index.html'), '--scope', app.scope], compareEnv)
    } catch (error) { errors.push(error) }
  }
  const pairs = [[join(before, 'index.html'), after]]
  if (baseline) pairs.push([resolve(baseline), before])
  for (const [reference, dist] of pairs) {
    const report = join(dist, '../diff.json')
    console.log(`${reference} → ${dist}`)
    try {
      run(root, process.execPath, ['tools/compare-computed-styles.mjs', reference, join(dist, 'index.html'), report], {
        ...compareEnv,
        COMPARE_SCREENSHOTS: dist === after ? env.COMPARE_SCREENSHOTS : '',
        COMPARE_CONTRACT: join(after, '../node_modules/fnos-console-ui/tokens.contract.json'),
      })
    } catch (error) {
      if (existsSync(report)) {
        for (const { combo, diffs } of json(report)) {
          if (diffs.length) console.error(combo, ...diffs.slice(0, 3).map(d => `${d.selector}: ${d.changed?.map(c => c.property).join(',') || d.kind}`))
        }
      }
      errors.push(error)
    }
  }
  if (process.argv.includes('--with-tests')) {
    const browser = env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || env.COMPARE_CHROMIUM || env.CHROMIUM_PATH
    for (const dist of [before, after]) {
      const copy = dirname(dist)
      console.log(`${app.name}: ${dist === before ? '锁定版' : '候选版'} Web 测试`)
      for (const file of ['web/test', ...app.testFiles]) {
        cpSync(join(app.dir, file), join(copy, '..', file), { recursive: true })
      }
      try {
        run(copy, process.execPath, ['--test', 'test/*.test.mjs'], {
          PLAYWRIGHT_CHROMIUM_EXECUTABLE: browser, QWENPAW_UI_ARTIFACT_DIR: join(copy, 'artifacts'),
        })
      } catch (error) { errors.push(error) }
    }
  }
  if (errors.length) throw new AggregateError(errors, `${app.name}: ${errors.length} 项检查失败`)
}

try {
  const [pin, ...others] = apps.map(app => checkInstall(join(app.dir, 'web')))
  for (const other of others) assert.deepEqual(other, pin, '两端共享库的版本、固定提交或归档校验值不一致')
  console.log(`两端共享库 ${pin.version} ${pin.resolved} ${pin.integrity}`)
  run(root, 'npm', ['run', 'check'])
  const [pkg] = JSON.parse(execFileSync('npm', ['pack', '--json', '--pack-destination', work], { cwd: root, env }))
  console.log(pkg.filename, pkg.integrity)
  for (const app of apps) {
    try {
      verify(app, join(work, pkg.filename))
    } catch (error) {
      console.error(error.message)
      process.exitCode = 1
    }
  }
} finally {
  rmSync(work, { recursive: true, force: true })
}
