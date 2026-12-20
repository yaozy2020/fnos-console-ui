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

export interface PollingOptions {
  /** 执行一次刷新。返回 Promise 表示异步刷新。 */
  refresh: () => void | Promise<void>
  /** 刷新间隔（毫秒）。 */
  intervalMs: number
  /** 启动时立即刷新一次。 */
  immediate?: boolean
  /** 页面隐藏时的判断。默认用 document.hidden。 */
  isHidden?: () => boolean
  /** 刷新出错时的处理。默认打到 console.error。 */
  onError?: (error: unknown) => void
}

export interface PollingLifecycle {
  /** 开始轮询；已启动时不做任何事。 */
  start: () => void
  /** 停止轮询；可再次 start。 */
  stop: () => void
  /** 停止并解除所有监听，之后不能再 start。 */
  destroy: () => void
  /** 立即刷新一次（不等待定时器）。 */
  refresh: () => Promise<void>
  /** 定时器是否在跑。 */
  readonly running: boolean
}

export function createPollingLifecycle(options: PollingOptions): PollingLifecycle {
  const { refresh, intervalMs, immediate = false } = options
  const isHidden = options.isHidden ?? (() => typeof document !== 'undefined' && document.hidden)
  const reportError =
    options.onError ??
    ((error: unknown) => {
      console.error('polling refresh err:', error)
    })

  let timer: ReturnType<typeof setInterval> | null = null
  let active = false
  let destroyed = false
  let inFlight: Promise<void> | null = null
  /** 上一次刷新未结束时又来了新请求：结束后补跑一次。 */
  let pending = false

  function run(): Promise<void> {
    if (destroyed || isHidden()) return Promise.resolve()
    if (inFlight) {
      pending = true
      return inFlight
    }
    let result: void | Promise<void>
    try {
      result = refresh()
    } catch (error) {
      reportError(error)
      return Promise.resolve()
    }
    if (!result) return Promise.resolve()
    inFlight = Promise.resolve(result)
      .catch(reportError)
      .then(() => {
        inFlight = null
        const rerun = pending
        pending = false
        if (rerun && !destroyed && !isHidden()) return run()
      })
    return inFlight
  }

  function startTimer(): void {
    if (timer === null && active && !isHidden()) {
      timer = setInterval(() => {
        void run()
      }, intervalMs)
    }
  }

  function stopTimer(): void {
    if (timer !== null) clearInterval(timer)
    timer = null
  }

  function onVisibilityChange(): void {
    if (isHidden()) {
      pending = false
      stopTimer()
      return
    }
    if (!active) return
    void run()
    startTimer()
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', onVisibilityChange)
  }

  function start(): void {
    if (active || destroyed) return
    active = true
    startTimer()
    if (immediate) void run()
  }

  function stop(): void {
    active = false
    pending = false
    stopTimer()
  }

  function destroy(): void {
    destroyed = true
    stop()
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }

  return {
    start,
    stop,
    destroy,
    refresh: run,
    get running() {
      return timer !== null
    },
  }
}
