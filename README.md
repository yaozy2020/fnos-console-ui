# fnos-console-ui

fnOS 控制台共享 UI 层：品牌中立的**骨架 CSS** + **Miuix 风格层** + 一个带行为的组件 `MxSwitch`。

两个控制台项目（QwenPaw、KimiCode）原先各自手搓了一份 miuix 风格适配，重复且容易漂移。
本仓库把双方一致的骨架抽成单一来源，颜色与品牌调色板全部留在各项目自己的主题文件里。

## 分层

| 层 | 文件 | 内容 | 颜色 |
| --- | --- | --- | --- |
| 骨架层 | `css/base.css` | 结构、控件语言、中性几何 token | 无 |
| Miuix 风格层 | `css/miuix.css` | 几何 token 覆盖 + 结构差异（悬浮胶囊导航、大圆角无描边卡片、胶囊操作、拨动开关） | 无 |
| 品牌 token | 消费方 `styles/theme-*.css` | 完整调色板（深/浅 × 默认/Miuix） | 有 |
| 项目差异 | 消费方 `styles/local-*.css` | 该项目独有的结构差异 | 尽量无 |

`css/*.css` 里**没有任何颜色字面量**——颜色一律来自 `var(--*)`，由消费方主题文件提供。

## 引入顺序（不能改）

```ts
import 'fnos-console-ui/css/base.css'   // 共享骨架
import './styles/theme-default.css'     // 品牌 token · 默认风格
import './styles/local-base.css'        // 本项目独有结构差异
import 'fnos-console-ui/css/miuix.css'  // Miuix 风格层
import './styles/theme-miuix.css'       // 品牌 token · Miuix 风格（完整调色板，不依赖默认风格层）
import './styles/local-miuix.css'       // 本项目独有结构差异
```

本地层必须排在共享层之后：原样式表靠"后者胜出"定胜负，把本地层整体追加到共享层之后才能保持原有层叠结果。
`local-*.css` 里除本项目差异外，还会带上少量"原本排在它后面的共享规则"的副本，用于守住同样的相对顺序。

## token 契约

共享层引用但未定义的 token 全部列在 [`tokens.contract.json`](./tokens.contract.json)：

- `required`（57 个）：消费方必须在**每个主题组合**里都定义；
- `optional`：`--font-mono` —— 沿用既有写法，无回退且两个消费方当前都未定义，补上会改变渲染，由消费方自行决定。

`npm run check` 会校验契约与 `css/*.css` 的引用保持一致（不多不少）。

主题选择器约定：默认风格深色用 `:root`，默认风格浅色用 `html:not([data-ui-style="miuix"])[data-theme="light"]`，
Miuix 风格用 `html[data-ui-style="miuix"][data-theme="light"|"dark"]`，`color-scheme` 一并写入。

## MxSwitch

只有"带行为"的部分才做成组件；纯 CSS 的开关仍保留在 `css/miuix.css` 里（`.toggle-row input[type="checkbox"]`）。

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { MxSwitch } from 'fnos-console-ui'

const autostart = ref(false)
</script>

<template>
  <label class="toggle-row">
    <span>开机自启</span>
    <MxSwitch v-model="autostart" aria-label="开机自启" />
  </label>
</template>
```

- `v-model` 双向绑定；`role="switch"` + `aria-checked`，键盘可达；
- 弹簧回弹：滑块用带过冲的缓动曲线（`cubic-bezier(0.34, 1.56, 0.64, 1)`），按压时拉伸；
- `prefers-reduced-motion` 下动效收敛到 0.01ms；
- 颜色走 `--miuix-switch-off` / `--miuix-switch-knob` / `--miuix-switch-knob-shadow` / `--primary`，缺失时有中性兜底。

## 自检

```bash
npm install
npm run check
```

`tools/check.mjs` 守卫四条不变量：

1. `css/*.css` 不含颜色字面量（`url(data:...)` 里的图标除外）；
2. `!important` 只允许出现在 `[hidden]` 与 `@media (prefers-reduced-motion)` 里;
3. `css/miuix.css` 的每条规则都以 `html[data-ui-style="miuix"]` 门控;
4. token 契约与共享层引用完全一致。

## 预览

`demo/index.html` 用中性占位调色板（`demo/theme.css`，由 `tools/gen-demo-theme.mjs` 生成）预览两层共享 CSS，
右上角可切换深浅与风格。

## 浏览器基线

Chrome/Edge 111、Firefox 114、Safari 16.4。只对已知兼容问题保留局部兜底，不承诺旧版浏览器整体兼容；
`:focus-visible` 保留 `@supports` 守卫。

## 改动如何验证

本仓库的 CSS 层是从两个项目的原样式表抽离的，抽离时按下面的标准验收：

- 无头 Chrome 抓取每个「主题 × 风格 × 视口」组合下**所有元素的全部计算样式与盒模型**（含展开隐藏元素、强制 hover/focus/active 的 mutated 态），改前改后逐属性比对，差异必须为 0；
- 同组组合的整页截图像素比对，差异必须为 0 px；
- 消费方仓库的 `vue-tsc --noEmit`、单测与构建保持通过。

后续改动共享层时，请沿用同样的标准。

## 许可

Apache-2.0，来源与归属见 [NOTICE](./NOTICE)。
