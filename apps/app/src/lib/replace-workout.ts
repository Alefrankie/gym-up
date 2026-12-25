import { askConfirm } from '#lib/confirm.svelte';
import { t, tn } from '#lib/i18n';

/** Asks before another workout takes the place of the one under way: with sets done it is saved, never thrown away. */
export const askReplace = (name: string) => (current: string, sets: number): Promise<boolean> =>
  askConfirm(
    sets
      ? { title: t('routine.closeTitle', { current }), message: tn('routine.closeText', sets, { name }), confirmLabel: t('routine.closeGo'), danger: false }
      : { message: t('routine.replaceConfirm', { current, name }) },
  );
