import { reactive } from 'vue';

export type ToastVariant = 'ok' | 'warn' | 'err';

interface Toast {
  id: number;
  message: string;
  variant: ToastVariant;
  open: boolean;
}

export const toasts = reactive<Toast[]>([]);
let next = 0;

const VISIBLE_MS = 3400;
const LEAVE_MS = 220;

export function showToast(message: string, variant: ToastVariant = 'ok'): void {
  const toast = reactive<Toast>({ id: (next += 1), message, variant, open: false });
  toasts.push(toast);
  requestAnimationFrame(() => (toast.open = true));
  setTimeout(() => {
    toast.open = false;
    setTimeout(() => toasts.splice(toasts.indexOf(toast), 1), LEAVE_MS);
  }, VISIBLE_MS);
}
