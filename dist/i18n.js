import { ref } from 'vue';
export function normalizeLocale(value) {
    if (typeof value !== 'string')
        return null;
    const lower = value.trim().toLowerCase();
    if (!lower)
        return null;
    if (lower.startsWith('zh'))
        return 'zh-CN';
    if (lower.startsWith('en'))
        return 'en';
    return null;
}
export function detectBrowserLocale(languages, language) {
    const candidates = [];
    if (languages) {
        for (const item of languages)
            candidates.push(item);
    }
    if (language)
        candidates.push(language);
    for (const item of candidates) {
        const matched = normalizeLocale(item);
        if (matched)
            return matched;
    }
    return 'zh-CN';
}
export function readStoredLocale(storage, key) {
    if (!storage || !key)
        return null;
    try {
        return normalizeLocale(storage.getItem(key) ?? null);
    }
    catch {
        return null;
    }
}
export function writeStoredLocale(locale, storage, key) {
    if (!storage || !key)
        return;
    try {
        if (locale === null)
            storage.removeItem(key);
        else
            storage.setItem(key, locale);
    }
    catch {
        /* Storage may be blocked; keep the choice in memory for this page. */
    }
}
export function readLocaleMode(storage, key) {
    return readStoredLocale(storage, key) ?? 'system';
}
export function resolveInitialLocale(storage, languages, language, key) {
    return readStoredLocale(storage, key) ?? detectBrowserLocale(languages, language);
}
export function formatMessage(template, params) {
    if (!params)
        return template;
    return template.replace(/\{(\w+)\}/g, (match, name) => Object.prototype.hasOwnProperty.call(params, name) ? String(params[name]) : match);
}
function safeStorage() {
    if (typeof window === 'undefined')
        return null;
    try {
        return window.localStorage;
    }
    catch {
        return null;
    }
}
function browserDetectedLocale() {
    return detectBrowserLocale(typeof navigator !== 'undefined' ? navigator.languages : null, typeof navigator !== 'undefined' ? navigator.language : null);
}
/**
 * 建立一个语言控制器。消费方在应用入口调用一次，拿到状态与翻译函数。
 */
export function createI18n(options) {
    const locales = options.locales ?? ['zh-CN', 'en'];
    const fallback = options.fallback ?? locales[0] ?? 'zh-CN';
    const dictionaries = options.dictionaries;
    const storage = options.storage !== undefined ? options.storage : safeStorage();
    function initialLocaleState() {
        if (typeof window === 'undefined')
            return { mode: 'system', locale: fallback };
        const stored = readStoredLocale(storage, options.storageKey);
        return stored ? { mode: stored, locale: stored } : { mode: 'system', locale: browserDetectedLocale() };
    }
    const initial = initialLocaleState();
    const localeMode = ref(initial.mode);
    const currentLocale = ref(initial.locale);
    function syncDocumentLocale(locale = currentLocale.value, mode = localeMode.value) {
        if (typeof document === 'undefined')
            return;
        document.documentElement.lang = locale;
        document.documentElement.dataset.localeMode = mode;
    }
    function setLocaleMode(mode, persist = true) {
        localeMode.value = mode;
        const resolved = mode === 'system' ? browserDetectedLocale() : mode;
        currentLocale.value = resolved;
        if (persist) {
            writeStoredLocale(mode === 'system' ? null : mode, storage, options.storageKey);
        }
        syncDocumentLocale(resolved, mode);
        return resolved;
    }
    function toggleLocale() {
        const next = currentLocale.value === 'zh-CN' ? 'en' : 'zh-CN';
        return setLocaleMode(next, true);
    }
    function syncLocaleFromStorage() {
        if (typeof window === 'undefined')
            return;
        const stored = readStoredLocale(storage, options.storageKey);
        localeMode.value = stored ?? 'system';
        currentLocale.value = stored ?? browserDetectedLocale();
        syncDocumentLocale(currentLocale.value, localeMode.value);
    }
    function syncLocaleFromSystem() {
        if (localeMode.value !== 'system')
            return;
        currentLocale.value = browserDetectedLocale();
        syncDocumentLocale(currentLocale.value, localeMode.value);
    }
    /** 翻译当前语言。键不存在时回退到首选语言的文案。 */
    function t(key, params) {
        const dict = dictionaries[currentLocale.value] ?? {};
        const base = dictionaries[fallback] ?? {};
        const template = dict[key] ?? base[key] ?? key;
        return formatMessage(template, params);
    }
    /** 翻译指定语言。用于不需要跟随当前语言的场景（如后端消息）。 */
    function tFor(locale, key, params) {
        const dict = dictionaries[locale] ?? dictionaries[fallback] ?? {};
        return formatMessage(dict[key] ?? dictionaries[fallback]?.[key] ?? key, params);
    }
    /**
     * 把后端返回的错误码映射到本地文案。
     * 未登记的码返回调用方给出的兜底文案。
     */
    function localizeBackendMessage(code, fallback, locale = currentLocale.value) {
        const codes = options.backendCodes;
        if (codes && typeof code === 'string') {
            const key = codes[code];
            if (key !== undefined)
                return tFor(locale, key);
        }
        return fallback || '';
    }
    return {
        localeMode,
        currentLocale,
        setLocaleMode,
        toggleLocale,
        syncLocaleFromStorage,
        syncLocaleFromSystem,
        syncDocumentLocale,
        t,
        tFor,
        localizeBackendMessage,
    };
}
