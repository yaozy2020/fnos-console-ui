// fnos-console-ui 组件入口。
// 共享 CSS 层是纯样式，按需直接 import：
//   import 'fnos-console-ui/css/base.css'
//   import 'fnos-console-ui/css/miuix.css'
// 带行为的部分做成组件；样式全部走主题 token，组件内不写颜色字面量。
export { default as MxBadge } from './MxBadge.vue'
export { default as MxButton } from './MxButton.vue'
export { default as MxCard } from './MxCard.vue'
export { default as MxConfirmDialog } from './MxConfirmDialog.vue'
export { default as MxDialog } from './MxDialog.vue'
export { default as MxEmpty } from './MxEmpty.vue'
export { default as MxField } from './MxField.vue'
export { default as MxInfoRow } from './MxInfoRow.vue'
export { default as MxInput } from './MxInput.vue'
export { default as MxLogList } from './MxLogList.vue'
export type { MxLogLine } from './MxLogList.vue'
export { default as MxNav } from './MxNav.vue'
export type { MxNavItem } from './MxNav.vue'
export { default as MxNotice } from './MxNotice.vue'
export { default as MxSectionLabel } from './MxSectionLabel.vue'
export { default as MxSectionNav } from './MxSectionNav.vue'
export { default as MxSectionNavIcon } from './MxSectionNavIcon.vue'
export type { NavigationClick, SectionNavIconName, SectionNavItem } from './navigation'
export { default as MxSelect } from './MxSelect.vue'
export { default as MxSpinner } from './MxSpinner.vue'
export { default as MxStatusHead } from './MxStatusHead.vue'
export { default as MxSwitch } from './MxSwitch.vue'
export { default as MxToasts } from './MxToasts.vue'
export { default as MxToolbar } from './MxToolbar.vue'
export { createTheme } from './theme'
export type {
  Theme,
  ThemeController,
  ThemeMode,
  ThemeOptions,
  ThemeStorageKeys,
  UiStyle,
} from './theme'
export {
  createI18n,
  detectBrowserLocale,
  formatMessage,
  normalizeLocale,
  readLocaleMode,
  readStoredLocale,
  resolveInitialLocale,
  writeStoredLocale,
} from './i18n'
export type {
  I18nController,
  Locale,
  LocaleMode,
  LocaleOptions,
  MessageDictionary,
} from './i18n'
export { useToast } from './toast'
export type { MxToast, MxToastAction, MxToastInput, MxToastTone } from './toast'
