import { reactive } from 'vue';

export interface ConfirmRequest {
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => void | Promise<void>;
}

export const confirmState = reactive<{ open: boolean; request: ConfirmRequest | null }>({
  open: false,
  request: null,
});

/** Toda confirmação passa por aqui: modal próprio do produto, nunca confirm() do navegador. */
export function confirmDialog(request: ConfirmRequest): void {
  confirmState.request = request;
  confirmState.open = true;
}
