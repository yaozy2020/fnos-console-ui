import { computed, ref } from 'vue';
export function parseThemeMode(value) {
    return value === 'light' || value === 'dark' ? value : 'system';
}
export function parseUiStyle(value) {
    return value === 'fnos' ? 'fnos' : 'miuix';
}
export function readThemeMode(storage, key) {
    if (!storage || !key)
        return 'system';
    try {
        return parseThemeMode(storage.getItem(key));
    }
    catch {
        return 'system';
    }
}
export function writeThemeMode(mode, storage, key) {
    if (!storage || !key)
        return;
    try {
        if (mode === 'system')
            storage.removeItem(key);
        else
            storage.setItem(key, mode);
    }
    catch {
        /* Storage may be blocked; keep the choice in memory for this page. */
    }
}
export function readUiStyle(storage, key) {
    if (!storage || !key)
        return 'miuix';
    try {
        return parseUiStyle(storage.getItem(key));
    }
    catch {
        return 'miuix';
    }
}
export function writeUiStyle(style, storage, key) {
    if (!storage || !key)
        return;
    try {
        storage.setItem(key, style);
    }
    catch {
        /* Storage may be blocked; keep the choice in memory for this session. */
    }
}
export function resolveTheme(mode, systemDark) {
    return mode === 'system' ? (systemDark ? 'dark' : 'light') : mode;
}
/**
 * 页头开关在当前解析结果上直接翻转；回到"跟随系统"由设置页负责。
 */
export function nextThemeMode(mode, systemDark) {
    return resolveTheme(mode, systemDark) === 'dark' ? 'light' : 'dark';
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
function detectSystemDark(mediaQuery) {
    try {
        return typeof window !== 'undefined' && !!window.matchMedia?.(mediaQuery).matches;
    }
    catch {
        return false;
    }
}
const DEFAULT_MEDIA = '(prefers-color-scheme: dark)';
/**
 * 初始深浅色模式：当前键优先，其次旧键，最后跟随系统。
 */
function initialThemeMode(storage, keys, legacy) {
    if (!storage)
        return 'system';
    const current = readThemeMode(storage, keys?.theme);
    if (current !== 'system')
        return current;
    return legacy ?? 'system';
}
/**
 * 建立一个主题控制器。消费方在应用入口调用一次，拿到状态与操作方法。
 */
export function createTheme(options = {}) {
    const keys = options.keys;
    const mediaQuery = options.mediaQuery ?? DEFAULT_MEDIA;
    const storage = options.storage !== undefined ? options.storage : safeStorage();
    // 读取旧键一次，之后不再写回；旧键由消费方自行清理。
    let legacy = null;
    if (keys?.legacyTheme && storage) {
        try {
            const raw = storage.getItem(keys.legacyTheme);
            if (raw === 'light' || raw === 'dark')
                legacy = raw;
        }
        catch {
            legacy = null;
        }
    }
    const themeMode = ref(initialThemeMode(storage, keys, legacy));
    const systemDark = ref(detectSystemDark(mediaQuery));
    const currentTheme = computed(() => resolveTheme(themeMode.value, systemDark.value));
    const uiStyle = ref(storage ? readUiStyle(storage, keys?.uiStyle) : (options.initialStyle ?? 'miuix'));
    function syncDocumentTheme(resolved = currentTheme.value, mode = themeMode.value, style = uiStyle.value) {
        if (typeof document === 'undefined')
            return;
        document.documentElement.dataset.theme = resolved;
        document.documentElement.dataset.themeMode = mode;
        document.documentElement.dataset.uiStyle = style;
        const color = options.themeColor?.(resolved, style);
        if (color) {
            const meta = document.querySelector('meta[name="theme-color"]');
            if (meta)
                meta.setAttribute('content', color);
        }
    }
    function setThemeMode(mode, persist = true) {
        const normalized = parseThemeMode(mode);
        themeMode.value = normalized;
        if (persist)
            writeThemeMode(normalized, storage, keys?.theme);
        const resolved = resolveTheme(normalized, systemDark.value);
        syncDocumentTheme(resolved, normalized, uiStyle.value);
        return resolved;
    }
    function toggleTheme(persist = true) {
        return setThemeMode(nextThemeMode(themeMode.value, systemDark.value), persist);
    }
    function syncThemeFromStorage() {
        if (typeof window === 'undefined')
            return currentTheme.value;
        themeMode.value = readThemeMode(storage, keys?.theme);
        syncDocumentTheme(currentTheme.value, themeMode.value, uiStyle.value);
        return currentTheme.value;
    }
    function syncThemeFromSystem(isDark) {
        systemDark.value = isDark;
        syncDocumentTheme(currentTheme.value, themeMode.value, uiStyle.value);
        return currentTheme.value;
    }
    function setUiStyle(style, persist = true) {
        const normalized = parseUiStyle(style);
        uiStyle.value = normalized;
        if (persist)
            writeUiStyle(normalized, storage, keys?.uiStyle);
        syncDocumentTheme(currentTheme.value, themeMode.value, normalized);
        return normalized;
    }
    function syncUiStyleFromStorage() {
        if (typeof window === 'undefined')
            return uiStyle.value;
        const stored = readUiStyle(storage, keys?.uiStyle);
        uiStyle.value = stored;
        syncDocumentTheme(currentTheme.value, themeMode.value, stored);
        return stored;
    }
    /** 订阅系统深浅色变化。返回取消订阅函数。 */
    function watchSystemTheme(onChange) {
        if (typeof window === 'undefined' || !window.matchMedia)
            return () => { };
        const media = window.matchMedia(mediaQuery);
        const listener = (event) => onChange(event.matches);
        media.addEventListener('change', listener);
        return () => media.removeEventListener('change', listener);
    }
    return {
        themeMode,
        systemDark,
        currentTheme,
        uiStyle,
        setThemeMode,
        toggleTheme,
        syncThemeFromStorage,
        syncThemeFromSystem,
        setUiStyle,
        syncUiStyleFromStorage,
        syncDocumentTheme,
        watchSystemTheme,
    };
}
