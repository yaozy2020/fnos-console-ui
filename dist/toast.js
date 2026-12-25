// 轻量 toast 仓库：单例状态，命令式调用，组件侧只负责渲染。
import { reactive } from 'vue';
const toasts = reactive([]);
let seq = 0;
// 每个提示条一条计时器；手势进行中用 hold 暂停，release 按原定截止时间恢复。
const timers = new Map();
const deadlines = new Map();
const held = new Set();
function clearTimer(id) {
    const timer = timers.get(id);
    if (timer !== undefined)
        clearTimeout(timer);
    timers.delete(id);
}
function schedule(id, milliseconds) {
    clearTimer(id);
    if (milliseconds <= 0)
        return;
    deadlines.set(id, Date.now() + milliseconds);
    timers.set(id, setTimeout(() => dismiss(id), milliseconds));
}
function dismiss(id) {
    clearTimer(id);
    deadlines.delete(id);
    held.delete(id);
    const index = toasts.findIndex((toast) => toast.id === id);
    if (index >= 0)
        toasts.splice(index, 1);
}
/** 暂停自动关闭（手势进行中）：提示条不会在手指下消失。 */
function hold(id) {
    if (held.has(id))
        return;
    held.add(id);
    if (!timers.has(id))
        return;
    clearTimer(id);
}
/** 恢复自动关闭：按原定截止时间补足剩余时间，不重新计时。 */
function release(id) {
    if (!held.delete(id))
        return;
    if (!toasts.some((toast) => toast.id === id))
        return;
    const deadline = deadlines.get(id);
    if (deadline === undefined)
        return; // 不自动关闭的提示条没有截止时间
    const remaining = deadline - Date.now();
    if (remaining <= 0) {
        dismiss(id);
        return;
    }
    schedule(id, remaining);
}
function push(input) {
    seq += 1;
    const toast = {
        id: seq,
        message: input.message,
        tone: input.tone ?? 'info',
        timeout: input.timeout ?? 3200,
        action: input.action,
    };
    toasts.push(toast);
    schedule(toast.id, toast.timeout);
    return toast.id;
}
export function useToast() {
    return { toasts, push, dismiss, hold, release };
}
