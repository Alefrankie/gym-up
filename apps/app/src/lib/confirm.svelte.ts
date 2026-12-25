/**
 * In-app replacement for window.confirm(): one dialog at a time, rendered by ConfirmDialog in the root layout.
 * Cancel is the default (focused) choice so a stray Enter never confirms a destructive action.
 */
export type ConfirmRequest = {
  message: string;
  title?: string;
  confirmLabel?: string;
  /** Says what the safe choice does, when "Cancel" would not. */
  cancelLabel?: string;
  danger?: boolean;
};

type Pending = ConfirmRequest & { resolve: (ok: boolean) => void };

export const confirmState = $state<{ current: Pending | null }>({ current: null });

export function askConfirm(request: ConfirmRequest | string): Promise<boolean> {
  const req = typeof request === 'string' ? { message: request } : request;
  // A new request supersedes an unanswered one, which counts as cancelled.
  confirmState.current?.resolve(false);
  return new Promise((resolve) => {
    confirmState.current = { ...req, resolve };
  });
}

export function answerConfirm(ok: boolean) {
  const pending = confirmState.current;
  confirmState.current = null;
  pending?.resolve(ok);
}
