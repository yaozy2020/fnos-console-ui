/**
 * navigation.ts —— 分区导航纯类型与判定原语。
 * 不依赖 Vue/浏览器实例，不查 href、不执行导航。
 */

export type SectionNavIconName = 'overview' | 'configuration' | 'authorization' | 'logs'

export interface SectionNavItem {
  id: string
  href: string
  label: string
  shortLabel?: string
  icon?: SectionNavIconName
}

export type NavigationClick = Pick<
  MouseEvent,
  'defaultPrevented' | 'button' | 'metaKey' | 'ctrlKey' | 'shiftKey' | 'altKey'
>

/**
 * 仅未取消、左键、无修饰键的普通点击为 true。
 * 修饰点击 / 中键 / 右键 / 新标签页交给原生链接，由消费端决定是否拦截。
 * 不修改入参。
 */
export function isPlainNavigationClick(input: NavigationClick): boolean {
  return (
    !input.defaultPrevented &&
    input.button === 0 &&
    !input.metaKey &&
    !input.ctrlKey &&
    !input.shiftKey &&
    !input.altKey
  )
}
