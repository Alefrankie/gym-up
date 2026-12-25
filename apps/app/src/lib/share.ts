import { t } from '#lib/i18n';
import { nudge } from '#lib/nudge.svelte';

let sharing = false;

/**
 * Opens the phone's share sheet with a picture and its text. A phone that cannot share files gets the text alone, and
 * one with no share sheet, or whose sheet fails, gets it copied. When nothing works it says so. `draw` runs only when the picture can be sent.
 */
export async function sharePicture(text: string, draw: () => Promise<Blob>): Promise<void> {
  if (sharing) return;
  sharing = true;
  const png = (parts: BlobPart[]) => new File(parts, 'gym-up.png', { type: 'image/png' });
  try {
    const picture = navigator.canShare?.({ files: [png([])] }) ? await draw().then((b) => png([b]), () => null) : null;
    if (navigator.share) {
      try {
        return await navigator.share(picture ? { files: [picture], text } : { text });
      } catch (e) {
        // Closed by the person: done. Any other failure goes on to the copy.
        if (e instanceof DOMException && e.name === 'AbortError') return;
      }
    }
    await navigator.clipboard.writeText(text);
    nudge.show(t('summary.copied'), undefined, 'confirmation');
  } catch {
    nudge.show(t('summary.shareFailed'), 5000, 'error');
  } finally {
    sharing = false;
  }
}
