import { beforeNavigate, goto } from '$app/navigation';
import { askConfirm } from './confirm.svelte';
import { t } from '#lib/i18n';

/**
 * Asks before leaving a screen with changes that are not saved. Call it while the component is set up.
 * Returns `allow`: call it before a navigation that makes those changes pointless (the thing was archived).
 */
export function guardUnsaved(dirty: () => boolean): () => void {
  let allowed = false;
  beforeNavigate((nav) => {
    if (allowed || !dirty()) return;
    // Closing the tab: the browser shows its own question.
    if (nav.willUnload) return nav.cancel();
    if (!nav.to || nav.to.url.pathname === nav.from?.url.pathname) return;
    // The session ended: staying would only show a screen that can no longer save.
    if (nav.to.url.pathname === '/login') return;
    const { url } = nav.to;
    const back = nav.type === 'popstate' ? nav.delta : undefined;
    nav.cancel();
    void askConfirm({ title: t('unsaved.title'), message: t('unsaved.text'), confirmLabel: t('unsaved.leave') }).then((ok) => {
      if (!ok) return;
      allowed = true;
      if (back) history.go(back);
      else void goto(url);
    });
  });
  return () => (allowed = true);
}
