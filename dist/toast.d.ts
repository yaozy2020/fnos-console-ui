export type MxToastTone = 'info' | 'success' | 'warning' | 'danger';
export interface MxToastAction {
    label: string;
    run: () => void;
}
export interface MxToast {
    id: number;
    message: string;
    tone: MxToastTone;
    timeout: number;
    action?: MxToastAction;
}
export interface MxToastInput {
    message: string;
    tone?: MxToastTone;
    /** 毫秒；0 表示不自动关闭 */
    timeout?: number;
    action?: MxToastAction;
}
declare function dismiss(id: number): void;
/** 暂停自动关闭（手势进行中）：提示条不会在手指下消失。 */
declare function hold(id: number): void;
/** 恢复自动关闭：按原定截止时间补足剩余时间，不重新计时。 */
declare function release(id: number): void;
declare function push(input: MxToastInput): number;
export declare function useToast(): {
    toasts: import("vue").Reactive<MxToast[]>;
    push: typeof push;
    dismiss: typeof dismiss;
    hold: typeof hold;
    release: typeof release;
};
export {};
