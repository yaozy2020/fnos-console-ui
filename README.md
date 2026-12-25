# fnos-console-ui

fnOS 控制台共享 UI 层：品牌中立的**骨架 CSS** + **Miuix 风格层** + 一组 **Vue 3 组件原语**。

两个控制台项目（QwenPaw、KimiCode）原先各自手搓了一份 miuix 风格适配，重复且容易漂移。
本仓库把双方一致的骨架抽成单一来源，颜色与品牌调色板全部留在各项目自己的主题文件里。

## 分层

| 层 | 文件 | 内容 | 颜色 |
| --- | --- | --- | --- |
| 骨架层 | `css/base.css` | 结构、控件语言、中性几何 token | 无 |
| Miuix 风格层 | `css/miuix.css` | 几何 token 覆盖 + 结构差异（悬浮胶囊导航、大圆角无描边卡片、胶囊操作、拨动开关） | 无 |
| 飞牛原生风格层 | `css/fnos.css` | 贴合 fnOS 官方 App 与桌面系统应用：灰底白卡（桌面细线、移动端无描边）、卡片外深色分组标题、行内无分隔线、iOS 拨杆、贴边白底栏、通高侧栏、浅语义底状态横幅 | 无 |
| 品牌 token | 消费方 `styles/theme.css` | 完整调色板（深/浅 × 各风格） | 有 |
| 项目差异 | 消费方 `styles/local.css` | 该项目独有的结构差异 | 尽量无 |

`css/*.css` 里**没有任何颜色字面量**——颜色一律来自 `var(--*)`，由消费方主题文件提供。

## 引入顺序（不能改）

两套风格层（`css/fnos.css`、`css/miuix.css`）分别由 `html[data-ui-style="fnos"]` 与 `html[data-ui-style="miuix"]` 门控，运行时按 `data-ui-style` 互斥命中，并非导入时二选一。支持运行时切换风格的消费方会**同时引入两套风格层**，并与各自的一套 `styles/theme.css`、`styles/local.css` 组合。

当前两个消费方的实际引入顺序如下：

```ts
// QwenPaw-for-fnOS (web/src/main.ts)
// 本地层排在共享层之后，靠“后者胜出”守住原有层叠结果
import 'fnos-console-ui/css/base.css'
import 'fnos-console-ui/css/fnos.css'
import 'fnos-console-ui/css/miuix.css'
import './styles/theme.css'
import './styles/local.css'
```

```ts
// KimiCode-for-fnOS (web/src/main.ts)
// 本地层排在共享层之前，主题层最后用双属性选择器提权覆盖颜色与组件几何 token
import './styles/local.css'
import 'fnos-console-ui/css/base.css'
import 'fnos-console-ui/css/fnos.css'
import 'fnos-console-ui/css/miuix.css'
import './styles/theme.css'
```

两套风格层在运行时互斥，同一属性不会同时命中（由不变量第 8 条守卫）。
消费方选择哪种本地层落位方式，取决于抽取 `styles/local.css` 时所依据的层叠基准；引入后不得随意调换相对顺序。

## 标准

共享层定标准，消费方只做适配。三条所有权边界：

| 归谁 | 内容 | 消费方怎么用 |
| --- | --- | --- |
| 共享层 | 结构、几何 token（`--r-*` / `--sp-*` / `--fs-*` / `--miuix-*`）、组件与组件内部尺寸（空状态图标、图标按钮命中区、导航与对话框结构） | 只引用，不重复定义；确需覆盖时写进 `styles/local.css` |
| 消费方主题 | 全部颜色与品牌调色板（`styles/theme.css`） | 自由 |
| 消费方本地层 | 该项目独有的结构差异与项目几何覆盖（`styles/local.css`） | 自由，但不得复制共享层已有规则 |

### 写法标准

- **卡片**：`MxCard` + `#header` 插槽，标题写 `<h2 class="card-heading">`（图标 + 文字，图标 20px 由共享层给），不要再造项目自己的标题类。
- **空状态**：`MxEmpty` 的图标尺寸由组件负责（Miuix 28px、飞牛 56px 线性图标），消费方不要再写 `.mx-empty__icon svg`。
- **图标按钮**：`<MxButton square aria-label="…">`，命中区固定 44px（`--mx-square-size` 可覆盖），不要再用项目 CSS 把按钮压成方形。
- **提示**：轻量提示统一 `useToast().push({ message, tone, timeout, action })` + 根部挂一次 `<MxToasts />`；只有常驻进度 / 忙碌态才写项目自己的固定条。
- **表单**：`MxField` + `MxInput` / `MxSelect`（`id` / `describedBy` 由 `MxField` 下发）；开关用 `MxSwitch`（`<button role="switch">`，`<label for>` 不生效，可见文案要自己做成可点击元素 + `aria-label`）。
- **对话框**：`MxDialog`（焦点陷阱、Esc、背景点击、滚动锁定、关闭后归还焦点都由组件负责；窄屏为底部抽屉，可从 grabber / 标题区下滑关闭），不要再用原生 `<dialog>` 或自绘遮罩。
- **玻璃**：默认关闭。在根节点写 `data-glass="on"` 才启用，只作用于 Miuix 的悬浮胶囊底栏与下拉浮层；色层、描边、模糊半径来自 `--glass-tint` / `--glass-stroke` / `--glass-blur`。系统开启"减少透明度"或浏览器不支持背景模糊时自动回退到不透明表面。
  头部内容用 `#head` 插槽；需要自定义 `aria-labelledby` / `aria-describedby` 时传 `panel-attrs`；
  外部按 class 断言开关状态时加 `keep-mounted`（关闭后保留 DOM、隐藏并去掉 `active` 类）。
- **组件内部不写语义化地标元素**：卡片头与对话框头一律用 `<div>`，不要用 `<header>` / `<footer>`——
  消费方的全局元素规则（如 `header { … }`）会污染组件内部，测试里的 `locator('header')` 也会撞上严格模式。
- **导航**：`MxNav`（桌面侧栏 / 移动底栏与悬浮胶囊都由组件负责），消费方只提供 token 与网格落位。
- **死规则**：迁移后按源码引用清理项目 CSS——选择器里只要有一个 class 在源码（模板 + 脚本 + 共享组件）里不出现，这条规则就必须删掉。
  例外：`:not(.x)` 里的 class 不算（元素没有该 class 时选择器照样命中）。

## token 契约

共享层引用但未定义的 token 全部列在 [`tokens.contract.json`](./tokens.contract.json)：

- `required`：消费方必须在**每个主题组合**里都定义（`npm run check` 会核对引用与契约完全一致）；
  其中 `--on-primary` / `--on-danger` 是实心按钮上的前景色，**不要**与 `--primary-text` 混用：
  `--primary-text` 是 `--primary-soft` 底上的文字/图标色；
- `optional`：`--font-mono` —— 沿用既有写法，无回退且两个消费方当前都未定义，补上会改变渲染，由消费方自行决定。

`npm run check` 会校验契约与 `css/*.css` 的引用保持一致（不多不少）。

主题选择器约定：Miuix 风格用 `html[data-ui-style="miuix"][data-theme="light"|"dark"]`，
飞牛原生风格用 `html[data-ui-style="fnos"][data-theme="light"|"dark"]`，`color-scheme` 一并写入。
`data-ui-style` 缺省时按 Miuix 处理。

## 组件

带行为的部分做成组件，纯样式仍留在 `css/*.css`。组件样式只用主题 token，不写颜色字面量。

> **组件与当前 UI 不同构。** `Mx*` 组件是按第三版设计稿写的，结构与类名
> （`mx-card__*` / `mx-status__*`）自成一套，与两个应用现在用的
> `.card` / `.card-title` / `.status-head` 不同。直接换过去会改掉界面观感，
> 而第三版设计已被否决，所以这两个应用目前**不使用** `Mx*` 组件 ——
> 它们统一的是骨架类名与几何 token，不是组件实例。
>
> 要新增界面时，先看 `css/base.css` 里有没有现成的类；有就直接用类，
> 没有再考虑 `Mx*`。把 `Mx*` 组件接进现有页面之前，先做一次计算样式对比，
> 确认观感没变。

| 组件 | 作用 | 关键行为 |
| --- | --- | --- |
| `MxSwitch` | 拨动开关 | `v-model`、`role="switch"` + `aria-checked`、键盘可达、弹簧回弹、触控命中区 44px；非 Miuix 风格用基础 token，Miuix 风格用 `--miuix-switch-*` |
| `MxButton` | 按钮 / 链接按钮 | `primary/secondary/ghost/danger/danger-ghost` × `xs/sm/md/lg`、`loading`、`block`（整行，窄容器允许换行）、`square`（图标按钮 44px 命中区）、`pressed`（分段控件选中态，配合 `aria-pressed`）、按压回弹；传 `href`（可加 `new-window`）渲染为同外观的 `<a>`；窄屏只抬命中区高度到 44px，不抬宽度（避免把同行标题挤成竖排） |
| `MxCard` | 内容卡片 | 标题 / 描述 / 操作 / 页脚插槽，跟随 `--miuix-card-*` 几何；标题行 `flex-wrap`，放不下时操作区换行而不是挤压标题；`icon` 传 SVG path 的 `d`，任意节点用 `icon` 插槽 |
| `MxField` | 表单字段外壳 | 作用域插槽下发 `id` / `describedBy` / `invalid`，自动关联提示与错误 |
| `MxInput` | 文本输入 | `v-model`、错误态；触控下 44px + 16px 字号（避免 iOS 聚焦缩放）；`ref.focus()` 可用 |
| `MxSelect` | 下拉选择 | 原生 `<select>`，保留键盘与移动端系统选择器 |
| `MxDialog` | 对话框 | 桌面居中 / 窄屏底部抽屉；焦点陷阱（只算可见可聚焦元素）、Esc（`close-on-esc`）、背景点击（`close-on-backdrop`）、滚动锁定、关闭后归还焦点；初始焦点优先 `[data-mx-autofocus]`，其次跳过关闭按钮；`#head` 插槽自定义头部、`panel-attrs` 追加面板属性、`keep-mounted` 保留关闭后的 DOM；窄屏抽屉可从 grabber / 标题区下滑关闭，松手不够远回弹 |
| `MxNav` | 分区导航 | ≥769px 竖向侧栏 / ≤768px 底部标签栏（miuix 下为悬浮胶囊，带安全区）；`brand` 插槽、`shortLabel` 窄屏短文案、方向键 roving tabindex、`aria-current`；条目可带 `href`（渲染为 `<a>`）与 `attrs`，`select` 事件把原始鼠标/键盘事件交给消费方（消费方自己决定是否 `preventDefault`） |
| `MxToasts` + `useToast()` | 提示条 | 命令式 `push({ message, tone, timeout, action })`，`aria-live` 播报；触摸横向滑动关闭（退场方向与拖动一致），`hold(id)` / `release(id)` 暂停与恢复自动关闭 |
| `MxEmpty` | 空状态 | 图标 / 标题 / 说明 / 操作插槽；图标尺寸（28px 线性图标）由组件负责 |
| `MxSpinner` | 载入指示 | 跟随 `currentColor`，传 `label` 时播报 |
| `MxNotice` | 页面内提示条 | `info` / `warning` / `danger` 三种语气、`size="sm"` 紧凑版、`clickable` 可点击提示（配 `role="button"` 与键盘焦点）；图标与操作走插槽 |
| `MxBadge` | 状态徽标 | `neutral` / `success` / `warning` / `danger` / `primary`；`#dot` 插槽加状态点；只表达状态，不承载点击 |
| `MxInfoRow` | 键值信息行 | 名称 + 当前值，`hint` 补充说明；`as="button"` 时由消费方自行绑定点击；`icon` 同 `MxCard` |
| `MxSectionLabel` | 分组小标题 | 把同一张卡内的内容切成几组；只负责标题与分隔线 |
| `MxStatusHead` | 服务状态行 | 状态点 + 状态词 + 说明；`state` 取 `running` / `stopped` / `degraded` / `uninstalled` / `unknown`，只影响取色 |
| `MxConfirmDialog` | 确认弹窗 | 危险或不可逆操作；初始焦点落在取消键，Esc 与背景点击不关闭，确认动作由 `#confirm` 或默认按钮触发 |
| `MxLogList` | 日志行列表 | 逐行渲染并按 `info` / `warn` / `error` / `success` 着色，`keyword` 命中片段高亮；日志获取、过滤与滚动跟随仍由消费方负责 |
| `MxToolbar` | 页头工具条 | 标题 / 说明 / 操作区；窄屏时操作区换行，消费方不用为每个断点重写布局；`icon` 同 `MxCard` |

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { MxField, MxInput, MxSwitch } from 'fnos-console-ui'

const port = ref('8080')
const autostart = ref(false)
</script>

<template>
  <MxField label="端口" hint="留空则自动分配">
    <template #default="{ id, describedBy }">
      <MxInput v-model="port" :id="id" :described-by="describedBy" inputmode="numeric" />
    </template>
  </MxField>
  <MxSwitch v-model="autostart" aria-label="开机自启" />
</template>
```
> **TypeScript 配置前提（经根入口导入时）**：根入口 `fnos-console-ui` 直接暴露源码 `src/index.ts`，
> 其中 `./theme` 与 `./i18n` 使用显式 `.ts` 扩展名相对导入。消费端做类型检查需 TypeScript ≥ 5.7 并在
> `tsconfig.json` 开启 `"allowImportingTsExtensions": true` 与 `"noEmit": true`（`skipLibCheck` 不能替代，
> 它只跳过 `.d.ts`）。仅经子路径 `./theme` / `./i18n` / `./toast` / `./polling` 消费编译产物则无此要求。

交互契约（所有组件共同遵守）：

- 触控设备（`pointer: coarse`）命中区不小于 44px，视觉尺寸不变；
- 焦点可见：`:focus-visible` 用 `--primary` 描边；
- 键盘可达：开关 Space/Enter、导航方向键、对话框 Tab 陷阱 + Esc；
- 动效统一走 `--dur-fast` / `--dur-med` + `--ease-out`，`prefers-reduced-motion` 下收敛；
- 移动端安全区：底部导航与抽屉使用 `env(safe-area-inset-*)`。

### 移动端紧凑尺寸

窄屏下按钮的**可见高度与触控高度分开**：表面 38px（小操作 32px），命中区始终 44px。
做法是 44px 盒高配透明边框占位（`border-block: 3px solid transparent` + `background-clip: padding-box`），
主按钮表面因此是 38px，命中区仍是 44px。

这套尺寸沿用 KimiCode-for-fnOS 1.3.0 已验证的做法。两个消费方都要用同一套规则，
否则同一个按钮在两个应用里会差几像素。

## 主题与多语言

共享层提供两个模块，词典和品牌色板仍由消费方负责。

### `fnos-console-ui/theme`

深浅色 + 风格双轨。消费方在应用入口建一次控制器，之后读状态、调操作。

```ts
import { createTheme } from 'fnos-console-ui/theme'

const theme = createTheme({
  keys: { theme: 'myapp.theme', uiStyle: 'myapp.style' },
  themeColor: (value, style) => (style === 'miuix' ? '#131315' : '#141518'),
})

theme.setThemeMode('dark')
theme.setUiStyle('miuix')
```

- 存储键由消费方传入，两个应用不会互相覆盖。
- `system` 模式跟随系统实时变化；页头开关在当前解析结果上直接翻转，不经过 `system`。
- 旧版本键只读一次，不影响当前键。

### `fnos-console-ui/i18n`

```ts
import { createI18n } from 'fnos-console-ui/i18n'

const i18n = createI18n({
  storageKey: 'myapp.locale',
  dictionaries: { 'zh-CN': zhCN, en },
  backendCodes: { service_started: 'backend.service_started' },
})

i18n.t('nav.overview')
i18n.localizeBackendMessage('service_started', 'fallback')
```

- 键缺失时回退到首选语言；完全缺失的键返回键本身，不抛错。
- `backendCodes` 把后端错误码映射到文案键，未登记的码返回调用方给的兜底文案。

### `fnos-console-ui/polling`

轮询生命周期：定时刷新 + 页面可见性感知 + 并发抑制。

```ts
import { createPollingLifecycle } from 'fnos-console-ui/polling'

const polling = createPollingLifecycle({ refresh: fetchStatus, intervalMs: 30000 })
polling.start()
// 页面切到后台自动停表，恢复可见时立刻补一次
polling.destroy()
```

- 刷新未结束时不会并发发第二次请求，结束后若期间有新触发则补跑一次。
- 刷新抛错只记日志，不中断轮询。
- `isHidden` 与 `onError` 可覆盖，测试里可注入假的时钟与隐藏状态。

### 为什么没有 MiBus

交接时列过一项「MiBus 事件总线」，实际调研后没有做：

- QwenPaw 的跨组件通信是 `provide` / `inject`（`panelKey` + `usePanel()`），
  单向下发，没有广播场景。
- KimiCode 的跨组件通信是标准的 props / emit，父子之间单向。
- 两个应用都没有"任意两层之间互相通知"的需求，加一个全局总线只会把
  隐式依赖写得更散。

真出现跨层广播的需求时再引入，且优先考虑 Vue 的 provide / inject ——
它有明确的依赖方向，比全局总线好追。

### 与 miuix-vue 的关系

[YuKongA/miuix-vue](https://github.com/YuKongA/miuix-vue) 是同生态的 Vue 3 Miuix 组件库，
token 体系、动效曲线和组件命名可以参考。本仓库面向 fnOS 应用场景，不引入该库的运行时依赖：
框架保持零依赖，颜色 token 由消费方提供，动效统一走 `--dur-fast` / `--dur-med` + `--ease-out`。
该库使用 `motion-v` 实现物理弹簧动画，若后续需要更接近原生 Miuix 的手感，
可单独评估是否引入，而不是现在就把依赖带进来。

## 自检

```bash
npm install
npm run check        # 八条不变量（其中词典对齐为条件检查）
npm run typecheck    # vue-tsc --noEmit（组件与模块自身）
npm test             # 单元测试 + 可选的 QwenPaw 行为对照（通过 QWENPAW_WEB_SRC 指定）
npm run build:demo   # 构建组件预览页
npm run verify:demo  # 浏览器验证预览页的渲染与交互（支持 PLAYWRIGHT_MODULE / CHROMIUM_PATH）
```

`tools/check.mjs` 守卫八条不变量：

1. `css/*.css` 与 `src/*.vue` 的样式不含颜色字面量（`url(data:...)` 里的图标除外）；
2. `!important` 只允许出现在 `css/base.css` 的 `[hidden]` 与 `@media (prefers-reduced-motion)` 里，组件样式一律不许用；
3. 风格层（`css/miuix.css`、`css/fnos.css`）的每条规则都以各自的 `html[data-ui-style="…"]` 门控；
4. token 契约与共享层（CSS + 组件）的引用完全一致；带兜底值的 `var(--x, fallback)` 视为组件自持，不进契约；
5. `package.json` 的 `exports` / `files` 指向的文件真实存在；
6. `src/index.ts` 的导出面与 `src/*.vue` 一一对应——少导出或多导出都会被查出来；
7. 词典键对齐（条件检查）：共享层本身不承载业务词典，默认运行会显式报告 `locales: skipped`；仅当存在 `src/locales/{zh-CN,en}.ts` 或显式传入 `--locales-dir` / `CHECK_LOCALES_DIR` 时校验中英文键一致（缺单边或显式目录缺失即报错）；
8. 两套风格层（`css/miuix.css`、`css/fnos.css`）不得声明同名选择器，防止切换风格时同时命中两套规则。

`test/parity-qwenpaw.test.mjs` 把共享实现与 QwenPaw 已验证的实现放在同一组输入下比对（可通过 `QWENPAW_WEB_SRC` 指定 QwenPaw 的 `web/src` 目录，未设置时默认探测同级 `../QwenPaw-for-fnOS/web/src`；路径不存在时显式 skip 并打印原因）。

组件样式里的 `html[data-ui-style="miuix"]` 门控写法与 `css/miuix.css` 一致：两套风格共用组件，差异只体现在 token 与几何上。

## 预览

`demo/index.html` 用中性占位调色板（`demo/theme.css`，由 `tools/gen-demo-theme.mjs` 生成）预览两层共享 CSS，
右上角可切换深浅与风格。

`demo/components.html` 是组件预览页：真实渲染每个组件，可以点开关、开弹窗、发提示条。
`npm run build:demo` 产出到 `dist-demo/`，`npm run verify:demo` 用无头浏览器核对渲染、交互与移动端尺寸。

## 浏览器基线

Chrome/Edge 111、Firefox 114、Safari 16.4。只对已知兼容问题保留局部兜底，不承诺旧版浏览器整体兼容；
`:focus-visible` 保留 `@supports` 守卫。

## 改动如何验证

本仓库的 CSS 层是从两个项目的原样式表抽离的，抽离时按下面的标准验收：

- 无头 Chrome 抓取每个「主题 × 风格 × 视口」组合下**所有元素的全部计算样式与盒模型**（含展开隐藏元素、强制 hover/focus/active 的 mutated 态），改前改后逐属性比对，差异必须为 0；
- 同组组合的整页截图像素比对，差异必须为 0 px；
- 消费方仓库的 `vue-tsc --noEmit`、单测与构建保持通过。

后续改动共享层时，请沿用同样的标准。

### 计算样式对比怎么跑

`tools/compare-computed-styles.mjs` 做上面的逐属性比对。两个消费方的参数不同，
用环境变量区分：

```bash
# QwenPaw：基线是改造前（或上一版共享层）的构建产物
COMPARE_CHROMIUM=/usr/bin/chromium node tools/compare-computed-styles.mjs \
  <基线>/dist/index.html <对照>/dist/index.html /tmp/diff.json

# KimiCode：前缀、存储键与 API 替身分组都不同
COMPARE_CHROMIUM=/usr/bin/chromium \
COMPARE_PREFIX=/app/kimicode/ \
COMPARE_STYLE_KEY=kimicode.uistyle \
COMPARE_THEME_KEY=kimicode.theme \
COMPARE_API_SCOPE=kc \
  node tools/compare-computed-styles.mjs \
  <基线>/dist/index.html <对照>/dist/index.html /tmp/diff.json
```

- `COMPARE_CHROMIUM`：Chromium 可执行文件。Playwright 自带的浏览器版本未必
  与本机匹配，指定系统 Chromium 更稳（不设则用 Playwright 下载的）。
- `COMPARE_PREFIX`：应用挂载前缀，静态资源的路径要靠它剥离。
- `COMPARE_STYLE_KEY` / `COMPARE_THEME_KEY`：风格与深浅色在 localStorage 里的键。
- `COMPARE_API_SCOPE`：API 替身的分组前缀，QwenPaw 用 `qp`，KimiCode 用 `kc`。

差异不为 0 时，输出 JSON 里逐条列出选择器与属性差值，按选择器反查规则即可。
`tools/trace-matched-styles.mjs` 用浏览器的 matched styles 指出某个元素命中了
哪些规则、分别来自哪张样式表；用法与上面同样的环境变量。

### 抽取本地层

`tools/extract-local-layer.mjs` 从消费方的原样式表生成 `local-*.css`：

```bash
node tools/extract-local-layer.mjs --shared-dir <参照版本目录> <消费方样式表>... <输出路径>
```

- `--shared-dir` 指向**消费方当时钉住的那个共享层版本**（内含 `css/base.css`、
  `css/fnos.css`、`css/miuix.css`）。判定"消费方的声明当时是否生效"必须以
  那个版本为准：共享层后来新增的同名选择器在改造前并不存在，拿最新版做参照
  会把原本生效的本地声明当成死规则删掉。
- 多个输入文件按给定顺序合并，层叠语义与页面里的引入顺序一致。

判定按特异性比较，并展开 `padding` / `margin` / `gap` 等简写属性，
保留 `!important`，输出时保持原规则顺序 —— 这几处都会影响最终观感。

## 许可

Apache-2.0，来源与归属见 [NOTICE](./NOTICE)。
