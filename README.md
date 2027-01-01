# fnos-console-ui

fnOS 控制台共享 UI 层：品牌中立的**骨架 CSS** + **Miuix 风格层** + **飞牛原生风格层** + 一组 **Vue 3 组件原语**。

QwenPaw 与 KimiCode 两个管理台原先各自实现了一套 Miuix 风格适配，重复且容易漂移。本仓库把两端一致的骨架、风格层与组件契约收敛为单一来源；颜色与品牌调色板全部留在各项目自己的主题文件里。

## 分层

| 层 | 文件 | 内容 | 颜色 |
| --- | --- | --- | --- |
| 骨架层 | `css/base.css` | 结构、控件语言、中性几何 token | 无 |
| Miuix 风格层 | `css/miuix.css` | 几何 token 覆盖 + 结构差异（悬浮胶囊导航、大圆角无描边卡片、胶囊操作、拨动开关） | 无 |
| 飞牛原生风格层 | `css/fnos.css` | 贴合 fnOS 官方 App 与桌面系统应用：灰底白卡（桌面细线、移动端无描边）、卡片外深色分组标题、行内无分隔线、iOS 拨杆、贴边白底栏、通高侧栏、浅语义底状态横幅 | 无 |
| 品牌 token | 消费方 `styles/theme.css` | 完整调色板（深/浅 × 各风格） | 有 |
| 项目差异 | 消费方 `styles/local.css` | 该项目独有的结构差异 | 尽量无 |

`css/*.css` 里**没有任何颜色字面量**——颜色一律来自 `var(--*)`，由消费方主题文件提供。

## 控制台入口与引入顺序

两端管理页使用 `fnos-console-ui/css/console.css`，它组合 `base.css`、`console-fnos.css`、`console-miuix.css` 和移动导航。新版外观预览单独按 `base.css` → `fnos.css` → `miuix.css` 引入。两种入口共用 `miuix-common.css`，运行时按 `html[data-ui-style]` 切换风格；每页只选一套入口。

- QwenPaw：`styles/console.css` → `styles/theme.css` → `styles/local.css`。
- KimiCode：`styles/local.css` → `styles/console.css` → `styles/theme.css` → `styles/fnos.css`。

从 `0.8.0` 起，两端直接从 `fnos-console-ui/console` 引入 `MxAboutDialog` 和 `MxPreferenceGroup`。组件只在共享库的 `src/console/` 维护。应用的 `styles/console.css` 先导入共享样式入口，再提供业务规则。

升级时，等 GitHub 归档可下载后，将两端 `web/package.json` 和 `web/package-lock.json` 一起更新到同一个 `https://codeload.github.com/yaozy2020/fnos-console-ui/tar.gz/<40 位提交 SHA>`，核对版本和归档的 SHA-512 校验值，在两个 `web/` 目录分别执行 `npm ci`。开发联测时可以直接对照本地候选包和两端的锁定包，无需提前更新应用依赖。

一个 `#consoleRoot` 直接包含跳转链接、`MxSectionNav` 和 `main#main.main-content[tabindex="-1"]`。标题可在根下或正文内。桌面与移动共用导航；≤768px 时按可见链接自动等分，隐藏品牌，短标签替换长标签。`--bar-height`、`--bar-padding`、`--bar-space`、`--bar-scroll`、`--bar-inset` 和 `--bar-bottom` 分别控制单项高度、内边距、正文底部留白、滚动留白、两侧和底部偏移。业务 ID、分区锚点和安装状态由应用维护。

## 标准

共享层定标准，消费方只做适配。三条所有权边界：

| 归谁 | 内容 | 消费方怎么用 |
| --- | --- | --- |
| 共享层 | 结构、几何 token（`--r-*` / `--sp-*` / `--fs-*` / `--miuix-*`）、组件与组件内部尺寸（空状态图标、图标按钮命中区、导航与对话框结构） | 只引用，不重复定义；确需覆盖时写进 `styles/local.css` |
| 消费方主题 | 全部颜色与品牌调色板（`styles/theme.css`） | 自由 |
| 消费方本地层 | 该项目独有的结构差异与项目几何覆盖（`styles/local.css`） | 自由，但不得复制共享层已有规则 |

### 独立组件选型（存量页面按保形要求迁移）

- **卡片**：`MxCard` + `#header` 插槽，标题写 `<h2 class="card-heading">`（图标 + 文字，图标 20px 由共享层给），不要再造项目自己的标题类。
- **空状态**：`MxEmpty` 的图标尺寸由组件负责（Miuix 28px、飞牛 56px 线性图标），消费方不要再写 `.mx-empty__icon svg`。
- **图标按钮**：`<MxButton square aria-label="…">`，命中区固定 44px（`--mx-square-size` 可覆盖），不要再用项目 CSS 把按钮压成方形。
- **提示**：轻量提示统一 `useToast().push({ message, tone, timeout, action })`，新页面在根部挂一次 `<MxToasts />`。QwenPaw 保留 `#toast`，只显示自己的最新一条，2.5 秒后隐藏；弹窗内的复制反馈由弹窗自己的 `role="status"` 播报。
- **表单**：`MxField` + `MxInput` / `MxSelect`（`id` / `describedBy` 由 `MxField` 下发）；开关用 `MxSwitch`（`<button role="switch">`，`<label for>` 不生效，可见文案要自己做成可点击元素 + `aria-label`）。
- **对话框**：两端的「关于」使用基于原生 `<dialog>` 的 `MxAboutDialog`。独立弹窗使用 `MxDialog`（焦点陷阱、Esc、背景点击、滚动锁定、关闭后归还焦点都由组件负责；窄屏为底部抽屉，可从 grabber / 标题区下滑关闭）。
  头部内容用 `#head` 插槽；需要自定义 `aria-labelledby` / `aria-describedby` 时传 `panel-attrs`；
  外部按 class 断言开关状态时加 `keep-mounted`（关闭后保留 DOM、隐藏并去掉 `active` 类）。
- **玻璃**：默认关闭。在根节点写 `data-glass="on"` 才启用，只作用于 Miuix 的悬浮胶囊底栏与下拉浮层；色层、描边、模糊半径来自 `--glass-tint` / `--glass-stroke` / `--glass-blur`。系统开启「减少透明度」或浏览器不支持背景模糊时自动回退到不透明表面。控制台入口的导航同样默认不透明，只有 `data-glass="on"` 时才加背景模糊；此时主题层要在 `html[data-glass="on"]` 下给 `--sidebar-bg` / `--tabbar-bg` 半透明值，否则模糊没有可见效果。
- **组件内部不写语义化地标元素**：卡片头与对话框头一律用 `<div>`，不要用 `<header>` / `<footer>`——
  消费方的全局元素规则（如 `header { … }`）会污染组件内部，测试里的 `locator('header')` 也会撞上严格模式。
- **导航**：两端管理页使用 `MxSectionNav`；应用处理 `select` 事件、路由与焦点恢复，品牌与自定义图标使用插槽。`MxNav` 用于独立的组件预览。
- **死规则**：迁移后按源码引用清理项目 CSS——选择器里只要有一个 class 在源码（模板 + 脚本 + 共享组件）里不出现，这条规则就必须删掉。
  例外：`:not(.x)` 里的 class 不算（元素没有该 class 时选择器照样命中）。

## token 契约

共享层引用但未定义的 token 全部列在 [`tokens.contract.json`](./tokens.contract.json)：

- `required`：消费方必须在**每个主题组合**里都定义（`npm run check` 会核对引用与契约完全一致）；
  其中 `--on-primary` / `--on-danger` 是实心按钮上的前景色，**不要**与 `--primary-text` 混用：
  `--primary-text` 是 `--primary-soft` 底上的文字/图标色；
  `--primary-fill` 是实心主按钮、分段选中态与确认弹窗主按钮的填充色，必须与 `--on-primary` 达到 4.5:1；
  `--primary` 留给品牌描边、进度、开关与复选框；
  `--danger-fill` 是实心危险按钮的填充色，必须与 `--on-danger` 达到 4.5:1；
  `--danger-text` 是浅底上的文字色，不能拿来当实心填充（深色主题下它是浅红，配 `--on-danger` 达不到对比度）。

当前没有 `optional` token。

`npm run check` 会校验契约与 `css/*.css` 的引用保持一致（不多不少）。

主题选择器约定：Miuix 风格用 `html[data-ui-style="miuix"][data-theme="light"|"dark"]`，
飞牛原生风格用 `html[data-ui-style="fnos"][data-theme="light"|"dark"]`，`color-scheme` 一并写入。
`data-ui-style` 缺省时按 Miuix 处理。

## 组件

带行为的部分做成组件，纯样式仍留在 `css/*.css`。组件样式只用主题 token，不写颜色字面量。

> 两端均使用根入口的 `MxSectionNav` 及 `fnos-console-ui/console` 子路径的 `MxAboutDialog`、`MxPreferenceGroup`。子路径导出 Vue 源码，复用消费方的应用样式，触屏弹窗按钮的最小尺寸由组件保证。其余组件按需迁移，替换前验证计算样式和交互。
>
> 浏览器构建通过 `browser` 条件将 `fnos-console-ui/toast` 指向 `src/toast.ts`，和根入口、`MxToasts` 共用一个队列。Node 的默认子路径继续加载 `dist/toast.js`。

| 组件 | 作用 | 关键行为 |
| --- | --- | --- |
| `MxSwitch` | 拨动开关 | `v-model`、`role="switch"` + `aria-checked`、键盘可达、弹簧回弹、触控命中区 44px；非 Miuix 风格用基础 token，Miuix 风格用 `--miuix-switch-*` |
| `MxButton` | 按钮 / 链接按钮 | `primary/secondary/ghost/danger/danger-ghost` × `xs/sm/md/lg`、`loading`、`block`（整行，窄容器允许换行）、`square`（图标按钮 44px 命中区）、`pressed`（分段控件选中态，配合 `aria-pressed`）、按压回弹；传 `href`（可加 `new-window`）渲染为同外观的 `<a>`，新窗口读屏提示可用 `new-window-label` 覆盖；窄屏只抬命中区高度到 44px，不抬宽度（避免把同行标题挤成竖排） |
| `MxCard` | 内容卡片 | 标题 / 描述 / 操作 / 页脚插槽，跟随 `--miuix-card-*` 几何；标题行 `flex-wrap`，放不下时操作区换行而不是挤压标题；`icon` 传 SVG path 的 `d`，任意节点用 `icon` 插槽 |
| `MxField` | 表单字段外壳 | 作用域插槽下发 `id` / `describedBy` / `invalid`，自动关联提示与错误 |
| `MxInput` | 文本输入 | `v-model`、错误态；触控下 44px + 16px 字号（避免 iOS 聚焦缩放）；`ref.focus()` 可用 |
| `MxSelect` | 下拉选择 | 原生 `<select>`，保留键盘与移动端系统选择器 |
| `MxDialog` | 对话框 | 桌面居中 / 窄屏底部抽屉；焦点陷阱（只算可见可聚焦元素）、Esc（`close-on-esc`）、背景点击（`close-on-backdrop`）、滚动锁定、关闭后归还焦点；初始焦点优先 `[data-mx-autofocus]`，其次跳过关闭按钮；关闭按钮 `aria-label` 用 `close-label` 传入（默认「关闭」）；`#head` 插槽自定义头部、`panel-attrs` 追加面板属性、`keep-mounted` 保留关闭后的 DOM（不带 `active` 类）；窄屏抽屉可从 grabber / 标题区下滑关闭，松手不够远回弹 |
| `MxAboutDialog` | 控制台关于弹窗 | `open()` / `close()`；版本、链接、FAQ 与复制文案由应用传入，`#runtime` 插槽展示运行信息。打开时聚焦顶部关闭按钮，复制反馈在弹窗内播报，异步结果仅对当前打开的本次复制生效 |
| `MxPreferenceGroup` | 主题、风格和语言 | `options`、`active` 与 `select` 控制选择。默认原生单选卡片；传入 `buttons: { groupId, labelId }` 则为带 `aria-pressed` 的按钮组 |
| `MxSectionNav` | 管理页分区导航 | `active` 标记当前链接，`select` 传递分区 ID 和原始事件，`brand` / `icon` 插槽保留业务差异，窄屏用 `shortLabel`，无障碍名称保留长标签 |
| `MxNav` | 独立导航 | ≥769px 竖向侧栏 / ≤768px 底部标签栏（miuix 下为悬浮胶囊，带安全区）；`brand` 插槽、`shortLabel` 窄屏短文案、方向键 roving tabindex、`aria-current`；条目可带 `href`（渲染为 `<a>`）与 `attrs`，`select` 事件把原始鼠标/键盘事件交给消费方（消费方自己决定是否 `preventDefault`） |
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

> **共享组件的内置中文默认值**：组件本身不绑定业务词典，部分默认文案是中文——`MxConfirmDialog` 的 `confirmLabel="确认"` / `cancelLabel="取消"`、`MxDialog` 的 `closeLabel="关闭"`、`MxLogList` 的 `emptyText="暂无记录"`、`MxNav` 的 `ariaLabel="主导航"`、`MxButton` 的 `newWindowLabel="（在新标签页打开）"`。英文界面必须显式传入对应 props（`MxDialog` 的 `title`、按钮文本和 `MxEmpty` 插槽本就由调用方提供）；根入口代码示例中的中文标签也只是示例值。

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
> 它只跳过 `.d.ts`）。子路径 `./theme` / `./i18n` / `./polling` 使用编译产物；`./toast` 在浏览器构建时加载 TypeScript 源码，默认条件下加载编译产物。

交互契约（所有组件共同遵守）：

- 触控设备（`pointer: coarse`）命中区不小于 44px，视觉尺寸不变；
- 焦点可见：`:focus-visible` 用 `--primary-text` 描边（组件内部用 `--primary`）；
- 键盘可达：开关 Space/Enter、`MxSectionNav` 原生链接 Tab/Enter、`MxNav` 方向键、对话框 Tab 陷阱 + Esc；
- 动效统一走 `--dur-fast` / `--dur-med` + `--ease-out`，`prefers-reduced-motion` 下收敛；
- 移动端安全区：底部导航与抽屉使用 `env(safe-area-inset-*)`。

### 移动端紧凑尺寸

窄屏下按钮的**可见高度与触控高度分开**：表面 38px（小操作 32px），命中区始终 44px。
做法是 44px 盒高配透明边框占位（`border-block: 3px solid transparent` + `background-clip: padding-box`），
主按钮表面因此是 38px，命中区仍是 44px。

这套尺寸沿用 KimiCode-for-fnOS 1.3.0 已验证的做法。两个消费方都要用同一套规则，
否则同一个按钮在两个应用里会差几像素。

飞牛风格的 34px 按钮高度只作用于 ≥769px；窄屏下 `button` 与 `a.btn` 都由 `base.css` 抬到 44px。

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

### 为什么不引入全局事件总线（MiBus）

早期交接曾评估过「MiBus」全局事件总线，但未引入：QwenPaw 用 `provide` / `inject`（`panelKey` + `usePanel()`）做单向下发，KimiCode 用标准 props / emit 在父子间传递，两端都没有跨层级广播需求。引入全局总线会让依赖方向变得隐式；将来确有跨层广播场景时，也优先复用 Vue 自带的 `provide` / `inject` 或显式状态模块。

### 与 miuix-vue 的关系

[YuKongA/miuix-vue](https://github.com/YuKongA/miuix-vue) 是同生态的 Vue 3 Miuix 组件库，
token 体系、动效曲线和组件命名可以参考。本仓库面向 fnOS 应用场景，不引入该库的运行时依赖：
框架保持零依赖，颜色 token 由消费方提供，动效统一走 `--dur-fast` / `--dur-med` + `--ease-out`。
该库使用 `motion-v` 实现物理弹簧动画，若后续需要更接近原生 Miuix 的手感，
可单独评估是否引入，而不是现在就把依赖带进来。

## 自检

```bash
npm ci
npm run check        # 九条不变量与 CSS 边界检查（词典对齐为条件检查）
npm run typecheck    # vue-tsc --noEmit（组件与模块自身）
npm test             # 单元测试 + 可选的 QwenPaw 行为对照（通过 QWENPAW_WEB_SRC 指定）
npm run build:demo   # 构建组件预览页
npm run verify:demo  # 浏览器验证预览页的渲染与交互（支持 PLAYWRIGHT_MODULE / CHROMIUM_PATH）
node tools/check-consumer-styles.mjs <消费方 web/src>                # 样式所有权：除 theme.css 外无颜色字面量、无未定义 token 的硬编码回退
node tools/check-absolute.mjs <消费方 dist/index.html> --scope kc|qp # 成品绝对标准：首帧定题、color-scheme、对比度、触控命中区、横向溢出、标准 backdrop-filter
```

`tools/check.mjs` 守卫九条不变量：

1. `css/*.css` 与 `src/*.vue` 的样式不含颜色字面量（`url(data:...)` 里的图标除外）；
2. `!important` 只允许出现在 `css/base.css` 的 `[hidden]` 与 `@media (prefers-reduced-motion)` 里，组件样式一律不许用；
3. 风格层（`css/miuix.css`、`css/fnos.css`）的每条规则都以各自的 `html[data-ui-style="…"]` 门控；
4. token 契约与共享层（CSS + 组件）的引用完全一致；带兜底值的 `var(--x, fallback)` 视为组件自持，不进契约；
5. `package.json` 的 `exports` / `files` 指向的文件真实存在；
6. `src/index.ts` 的导出面与 `src/*.vue` 一一对应——少导出或多导出都会被查出来；
7. 词典键对齐（条件检查）：共享层本身不承载业务词典，默认运行会显式报告 `locales: skipped`；仅当存在 `src/locales/{zh-CN,en}.ts` 或显式传入 `--locales-dir` / `CHECK_LOCALES_DIR` 时校验中英文键一致（缺单边或显式目录缺失即报错）；
8. 两套风格层（`css/miuix.css`、`css/fnos.css`）不得声明同名选择器，防止切换风格时同时命中两套规则；
9. 每条标准 `backdrop-filter` 声明都紧跟在同值的 `-webkit-backdrop-filter` 之后——Lightning CSS 等压缩器把两者当同一属性、只保留靠后的一条，标准声明写在前面会被裁掉。

`test/parity-qwenpaw.test.mjs` 把共享实现与 QwenPaw 已验证的实现放在同一组输入下比对（可通过 `QWENPAW_WEB_SRC` 指定 QwenPaw 的 `web/src` 目录，未设置时默认探测同级 `../QwenPaw-for-fnOS/web/src`；路径不存在时显式 skip 并打印原因）。

组件样式里的 `html[data-ui-style="miuix"]` 门控写法与 `css/miuix.css` 一致：两套风格共用组件，差异只体现在 token 与几何上。

## 预览

`demo/index.html` 用中性占位调色板（`demo/theme.css`，由 `tools/gen-demo-theme.mjs` 生成）预览两层共享 CSS，
右上角可切换深浅与风格。修改调色板后运行 `node tools/gen-demo-theme.mjs`，`npm run check` 会校验深浅两套主题与契约和生成结果一致。

`demo/components.html` 是组件预览页：真实渲染每个组件，可以点开关、开弹窗、发提示条。
`npm run build:demo` 产出到 `dist-demo/`，`npm run verify:demo` 用无头浏览器核对渲染、交互与移动端尺寸。

## 浏览器基线

Chrome/Edge 111、Firefox 114、Safari 16.4。只对已知兼容问题保留局部兜底，不承诺旧版浏览器整体兼容；
`:focus-visible` 保留 `@supports` 守卫。

## 改动如何验证

在三个仓库各自按锁文件安装依赖，准备 Node 24、`tar` 和 Chromium。在共享库运行：

```bash
KIMICODE_ROOT=/path/to/KimiCode-for-fnOS \
QWENPAW_ROOT=/path/to/QwenPaw-for-fnOS \
COMPARE_CHROMIUM=/path/to/chromium npm run verify:consumers
```

未设置环境变量时，脚本默认探测相对本仓库的 `../KimiCode-for-fnOS` 与 `../qwenpaw/QwenPaw-for-fnOS`。在当前 fnOS 工作区目录结构下，直接在**工作区根目录**执行 `./fpk run ui npm run verify:consumers` 即可（`fpk run` 会自动注入正确的 `KIMICODE_ROOT` 与 `QWENPAW_ROOT`）；独立摆放三仓或目录不同时，显式设置这两个环境变量。`verify:consumers` 先核对两端的依赖清单、锁文件与安装记录，确认两端共享库的版本、固定提交和归档校验值一致，再检查共享层并执行一次 `npm pack`。每个应用检查词典后，分别用锁定包和解包后的本地候选包执行类型检查、生产构建。其余依赖链接到各应用已安装的目录。临时副本退出时清理。QwenPaw 两次构建均须通过原有体积预算。

- 用本地 API 替身在飞牛/Miuix、深/浅和 1440/768/390px 共 12 个组合中加载页面。对比概览的 `body` 后代、打开的关于弹窗和外观选项，按标签、ID、类与出现次序核对 35 项计算属性与盒模型（位置、尺寸容差 0.5 CSS px）。关于弹窗取样时，参照页定位到顶部关闭按钮；受测页首次打开和滚动后重开均须自行回到顶部。缺资源、脚本异常、页面未就绪、主题不符、任意差异均非零退出。
- 另验必需主题变量、唯一挂载根、键盘跳转与焦点、导航留白、320px 触控区、跟随系统、跨标签同步、语言切换、复制失败及异步结果过期。`KIMICODE_BASELINE_HTML` 和 `QWENPAW_BASELINE_HTML` 可追加历史产物与当前锁定版的对照；`COMPARE_SCREENSHOTS` 指定目录保存 390px 候选版截图。
- 锁定版与候选版还要各自通过两项绝对检查：`tools/check-absolute.mjs`（首帧已定题、根节点 `color-scheme` 跟随主题、文本对比度 ≥ 4.5:1、粗指针命中区 ≥ 44px、无横向溢出、成品 CSS 里每条前缀模糊声明后都有标准声明）和 `tools/check-consumer-styles.mjs`（除 `styles/theme.css` 外无颜色字面量、无未定义 token 的硬编码回退）。
- `npm run verify:consumers -- --with-tests` 还会在锁定版与候选版副本中分别运行两端 `web/test/*.test.mjs`，含 QwenPaw 严格模式浏览器测试。指定 `COMPARE_CHROMIUM` 可共用同一浏览器。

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
- `COMPARE_CONTRACT`：设为 `tokens.contract.json` 路径，启用主题契约、关于、外观与交互检查。单独调用脚本默认只比较概览；`verify:consumers` 自动传入候选包契约。

差异不为 0 时，输出 JSON 里逐条列出选择器与属性差值，按选择器反查规则即可。
`tools/trace-matched-styles.mjs` 用浏览器的 matched styles 指出某个元素命中了
哪些规则、分别来自哪张样式表；用法与上面同样的环境变量。

### 抽取本地层

`tools/extract-local-layer.mjs` 从消费方的原样式表生成 `local-*.css`：

```bash
node tools/extract-local-layer.mjs --shared-dir <参照版本目录> <消费方样式表>... <输出路径>
```

- `--shared-dir` 指向**消费方当时钉住的那个共享层版本**（内含 `css/base.css`、
  `css/fnos.css`、`css/miuix.css`）。判定「消费方的声明当时是否生效」必须以
  那个版本为准：共享层后来新增的同名选择器在改造前并不存在，拿最新版做参照
  会把原本生效的本地声明当成死规则删掉。
- 多个输入文件按给定顺序合并，层叠语义与页面里的引入顺序一致。

判定按特异性比较，并展开 `padding` / `margin` / `gap` 等简写属性，
保留 `!important`，输出时保持原规则顺序 —— 这几处都会影响最终观感。

## 许可

Apache-2.0，来源与归属见 [NOTICE](./NOTICE)。
