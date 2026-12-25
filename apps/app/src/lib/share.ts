import { t } from '#lib/i18n';
import { nudge } from '#lib/nudge.svelte';

let sharing = false;

/**
 * Opens the phone's share sheet with a picture and its text. A phone that cannot share files gets the text alone, and
 * one with no share sheet gets it copied. `draw` runs only when the picture can be sent.
 */
export async function sharePicture(text: string, draw: () => Promise<Blob>): Promise<void> {
  if (sharing) return;
  sharing = true;
  const png = (parts: BlobPart[]) => new File(parts, 'gym-up.png', { type: 'image/png' });
  try {
    const picture = navigator.canShare?.({ files: [png([])] }) ? await draw().then((b) => png([b]), () => null) : null;
    if (picture) await navigator.share({ files: [picture], text });
    else if (navigator.share) await navigator.share({ text });
    else {
      await navigator.clipboard.writeText(text);
      nudge.show(t('summary.copied'), undefined, 'confirmation');
    }
  } catch {
    /* closed the share sheet */
  } finally {
    sharing = false;
  }
}
