// 轻量 toast 仓库：单例状态，命令式调用，组件侧只负责渲染。
import { reactive } from 'vue';
const toasts = reactive([]);
let seq = 0;
function dismiss(id) {
    const index = toasts.findIndex((toast) => toast.id === id);
    if (index >= 0)
        toasts.splice(index, 1);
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
    if (toast.timeout > 0)
        setTimeout(() => dismiss(toast.id), toast.timeout);
    return toast.id;
}
export function useToast() {
    return { toasts, push, dismiss };
}
