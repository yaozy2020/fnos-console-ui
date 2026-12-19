/**
 * 共享主题模块：深浅色 + 风格双轨（Miuix / 飞牛原生）。
 *
 * 消费方只提供品牌色板与风格开关，主题状态的读写由本模块负责。
 * 存储键由消费方传入，避免两个应用共用同一个键而互相覆盖。
 */
export type Theme = 'light' | 'dark';
export type ThemeMode = 'system' | Theme;
/** 界面风格：Miuix（默认）/ 飞牛原生。 */
export type UiStyle = 'miuix' | 'fnos';
export interface ThemeStorageKeys {
    /** 深浅色偏好。 */
    theme: string;
    /** 风格选择（Miuix / 飞牛原生）。 */
    uiStyle: string;
    /** 旧版本的深浅色键，读取时兼容、写入时不再使用。 */
    legacyTheme?: string;
}
export interface ThemeOptions {
    /** 存储键；不传则不持久化，只在本次会话内生效。 */
    keys?: ThemeStorageKeys;
    /** 初始风格。 */
    initialStyle?: UiStyle;
    /** 跟随系统时使用的匹配查询。 */
    mediaQuery?: string;
    /** 主题色，用于 meta[name=theme-color]。 */
    themeColor?: (theme: Theme, style: UiStyle) => string;
    /** 覆盖存储实现；不传则用 window.localStorage。 */
    storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null;
}
export declare function parseThemeMode(value: unknown): ThemeMode;
export declare function parseUiStyle(value: unknown): UiStyle;
export declare function readThemeMode(storage?: Pick<Storage, 'getItem'> | null, key?: string): ThemeMode;
export declare function writeThemeMode(mode: ThemeMode, storage?: Pick<Storage, 'setItem' | 'removeItem'> | null, key?: string): void;
export declare function readUiStyle(storage?: Pick<Storage, 'getItem'> | null, key?: string): UiStyle;
export declare function writeUiStyle(style: UiStyle, storage?: Pick<Storage, 'setItem' | 'removeItem'> | null, key?: string): void;
export declare function resolveTheme(mode: ThemeMode, systemDark: boolean): Theme;
/**
 * 页头开关在当前解析结果上直接翻转；回到"跟随系统"由设置页负责。
 */
export declare function nextThemeMode(mode: ThemeMode, systemDark: boolean): Theme;
/**
 * 建立一个主题控制器。消费方在应用入口调用一次，拿到状态与操作方法。
 */
export declare function createTheme(options?: ThemeOptions): {
    themeMode: import("vue").Ref<ThemeMode, ThemeMode>;
    systemDark: import("vue").Ref<boolean, boolean>;
    currentTheme: import("vue").ComputedRef<Theme>;
    uiStyle: import("vue").Ref<UiStyle, UiStyle>;
    setThemeMode: (mode: ThemeMode, persist?: boolean) => Theme;
    toggleTheme: (persist?: boolean) => Theme;
    syncThemeFromStorage: () => Theme;
    syncThemeFromSystem: (isDark: boolean) => Theme;
    setUiStyle: (style: UiStyle, persist?: boolean) => UiStyle;
    syncUiStyleFromStorage: () => UiStyle;
    syncDocumentTheme: (resolved?: Theme, mode?: ThemeMode, style?: UiStyle) => void;
    watchSystemTheme: (onChange: (isDark: boolean) => void) => () => void;
};
export type ThemeController = ReturnType<typeof createTheme>;
