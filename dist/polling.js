/**
 * 共享轮询生命周期：定时刷新 + 页面可见性感知 + 并发抑制。
 *
 * 两个控制台都要定期拉服务端状态。轮询本身写起来不难，难的是边界：
 * 页面切到后台时不该继续请求、刷新未结束时不该并发发第二次、
 * 组件卸载后定时器必须停掉。这三件事两个应用各写一遍，
 * 收编到这里共用一份。
 *
 * 纯逻辑，不含样式与 DOM 结构假设 —— 消费方只提供"怎么刷新"。
 */
export function createPollingLifecycle(options) {
    const { refresh, intervalMs, immediate = false } = options;
    const isHidden = options.isHidden ?? (() => typeof document !== 'undefined' && document.hidden);
    const reportError = options.onError ??
        ((error) => {
            console.error('polling refresh err:', error);
        });
    let timer = null;
    let active = false;
    let destroyed = false;
    let inFlight = null;
    /** 上一次刷新未结束时又来了新请求：结束后补跑一次。 */
    let pending = false;
    function run() {
        if (destroyed || isHidden())
            return Promise.resolve();
        if (inFlight) {
            pending = true;
            return inFlight;
        }
        let result;
        try {
            result = refresh();
        }
        catch (error) {
            reportError(error);
            return Promise.resolve();
        }
        if (!result)
            return Promise.resolve();
        inFlight = Promise.resolve(result)
            .catch(reportError)
            .then(() => {
            inFlight = null;
            const rerun = pending;
            pending = false;
            if (rerun && !destroyed && !isHidden())
                return run();
        });
        return inFlight;
    }
    function startTimer() {
        if (timer === null && active && !isHidden()) {
            timer = setInterval(() => {
                void run();
            }, intervalMs);
        }
    }
    function stopTimer() {
        if (timer !== null)
            clearInterval(timer);
        timer = null;
    }
    function onVisibilityChange() {
        if (isHidden()) {
            pending = false;
            stopTimer();
            return;
        }
        if (!active)
            return;
        void run();
        startTimer();
    }
    if (typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', onVisibilityChange);
    }
    function start() {
        if (active || destroyed)
            return;
        active = true;
        startTimer();
        if (immediate)
            void run();
    }
    function stop() {
        active = false;
        pending = false;
        stopTimer();
    }
    function destroy() {
        destroyed = true;
        stop();
        if (typeof document !== 'undefined') {
            document.removeEventListener('visibilitychange', onVisibilityChange);
        }
    }
    return {
        start,
        stop,
        destroy,
        refresh: run,
        get running() {
            return timer !== null;
        },
    };
}
