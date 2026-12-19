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
declare function push(input: MxToastInput): number;
export declare function useToast(): {
    toasts: import("vue").Reactive<MxToast[]>;
    push: typeof push;
    dismiss: typeof dismiss;
};
export {};
