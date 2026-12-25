import { t, tn } from '#lib/i18n';
import { sync } from '#lib/offline/sync.svelte';

/** "Sin conexión: 3 cambios por enviar", or null while there is nothing worth telling. */
export function waitingText(): string | null {
  if (!sync.waiting) return null;
  const why = sync.offline ? t('sync.offline') : sync.serverDown ? t('sync.serverDown') : sync.syncing ? t('sync.syncing') : t('sync.pending');
  return `${why}: ${tn('sync.changesToSend', sync.pending)}`;
}
