import { reactive } from 'vue';

export type ToastVariant = 'ok' | 'warn' | 'err';

export interface ToastAction {
  label: string;
  onClick: () => void;
}

interface Toast {
  id: number;
  message: string;
  variant: ToastVariant;
  action?: ToastAction;
  open: boolean;
}

export const toasts = reactive<Toast[]>([]);
let next = 0;

const VISIBLE_MS = 3400;
const ACTION_MS = 5200;
const LEAVE_MS = 220;

export function dismissToast(id: number): void {
  const idx = toasts.findIndex((t) => t.id === id);
  if (idx === -1) return;
  const toast = toasts[idx]!;
  toast.open = false;
  setTimeout(() => {
    const pos = toasts.indexOf(toast);
    if (pos !== -1) toasts.splice(pos, 1);
  }, LEAVE_MS);
}

export function showToast(message: string, variant: ToastVariant = 'ok', action?: ToastAction): void {
  const toast = reactive<Toast>({ id: (next += 1), message, variant, action, open: false });
  toasts.push(toast);
  requestAnimationFrame(() => (toast.open = true));
  // erro fica na tela até a pessoa fechar
  if (variant !== 'err') setTimeout(() => dismissToast(toast.id), action ? ACTION_MS : VISIBLE_MS);
}
