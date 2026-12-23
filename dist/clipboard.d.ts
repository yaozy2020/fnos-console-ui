/**
 * clipboard.ts —— 剪贴板写入原语。
 * 只做一次写入与结果分类：不做回退、选区、提示、计时或取消。
 * API 错误转成结果返回，不 reject，也不悄悄报告成功。
 */
export type CopyTextResult = {
    status: 'copied';
} | {
    status: 'unsupported';
} | {
    status: 'failed';
    error: unknown;
};
type ClipboardWrite = Pick<Clipboard, 'writeText'>;
/**
 * @param text 要写入的文本
 * @param clipboard 省略/undefined 时在调用点安全探测 navigator.clipboard；
 *                  传 null 明确禁用能力（便于单测与降级路径）。
 */
export declare function copyText(text: string, clipboard?: ClipboardWrite | null): Promise<CopyTextResult>;
export {};
