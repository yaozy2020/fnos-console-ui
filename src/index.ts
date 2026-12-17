// fnos-console-ui 组件入口。
// 共享 CSS 层是纯样式，按需直接 import：
//   import 'fnos-console-ui/css/base.css'
//   import 'fnos-console-ui/css/miuix.css'
// 带行为的部分做成组件；样式全部走主题 token，组件内不写颜色字面量。
export { default as MxButton } from './MxButton.vue'
export { default as MxCard } from './MxCard.vue'
export { default as MxDialog } from './MxDialog.vue'
export { default as MxEmpty } from './MxEmpty.vue'
export { default as MxField } from './MxField.vue'
export { default as MxInput } from './MxInput.vue'
export { default as MxNav } from './MxNav.vue'
export type { MxNavItem } from './MxNav.vue'
export { default as MxSelect } from './MxSelect.vue'
export { default as MxSpinner } from './MxSpinner.vue'
export { default as MxSwitch } from './MxSwitch.vue'
export { default as MxToasts } from './MxToasts.vue'
export { useToast } from './toast'
export type { MxToast, MxToastAction, MxToastInput, MxToastTone } from './toast'
