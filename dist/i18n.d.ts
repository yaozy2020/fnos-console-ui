/**
 * 共享多语言模块。
 *
 * 词典由消费方提供（每个应用一套），语言检测、存储、插值与回退规则由本模块负责。
 * 存储键由消费方传入，避免两个应用共用同一个键而互相覆盖。
 */
export type Locale = 'zh-CN' | 'en';
export type LocaleMode = 'system' | Locale;
export type MessageDictionary = Record<string, string>;
export interface LocaleOptions {
    /** 可用语言；默认 zh-CN 与 en。 */
    locales?: readonly Locale[];
    /** 首选语言；未指定时用列表第一项。 */
    fallback?: Locale;
    /** 存储键；不传则不持久化。 */
    storageKey?: string;
    /** 词典，按语言索引。 */
    dictionaries: Partial<Record<Locale, MessageDictionary>>;
    /** 后端错误码到文案键的映射。 */
    backendCodes?: Readonly<Record<string, string>>;
    /** 覆盖存储实现；不传则用 window.localStorage。 */
    storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null;
}
export declare function normalizeLocale(value: unknown): Locale | null;
export declare function detectBrowserLocale(languages?: readonly string[] | null, language?: string | null): Locale;
export declare function readStoredLocale(storage?: Pick<Storage, 'getItem'> | null, key?: string): Locale | null;
export declare function writeStoredLocale(locale: Locale | null, storage?: Pick<Storage, 'setItem' | 'removeItem'> | null, key?: string): void;
export declare function readLocaleMode(storage?: Pick<Storage, 'getItem'> | null, key?: string): LocaleMode;
export declare function resolveInitialLocale(storage?: Pick<Storage, 'getItem'> | null, languages?: readonly string[] | null, language?: string | null, key?: string): Locale;
export declare function formatMessage(template: string, params?: Record<string, string | number>): string;
/**
 * 建立一个语言控制器。消费方在应用入口调用一次，拿到状态与翻译函数。
 */
export declare function createI18n(options: LocaleOptions): {
    localeMode: import("vue").Ref<LocaleMode, LocaleMode>;
    currentLocale: import("vue").Ref<Locale, Locale>;
    setLocaleMode: (mode: LocaleMode, persist?: boolean) => Locale;
    toggleLocale: () => Locale;
    syncLocaleFromStorage: () => void;
    syncLocaleFromSystem: () => void;
    syncDocumentLocale: (locale?: Locale, mode?: LocaleMode) => void;
    t: (key: string, params?: Record<string, string | number>) => string;
    tFor: (locale: Locale, key: string, params?: Record<string, string | number>) => string;
    localizeBackendMessage: (code: unknown, fallback?: string, locale?: Locale) => string;
};
export type I18nController = ReturnType<typeof createI18n>;
