import { programDetailDtoSchema, type ProgramDetailDto } from '@gym-up/contracts';
import { cachedGet, type Cached } from '#lib/offline/cache';

/**
 * Opens a program in an editor: the saved copy at once, then the server's only if it is a different one, so an
 * answer that takes a while does not erase what the person has already changed. When it is different it does replace
 * them, since saving sends the whole program: `lost` says that there were unsaved changes.
 */
export async function openProgram(
  id: string,
  show: (program: ProgramDetailDto) => void,
  dirty: () => boolean,
): Promise<Cached<ProgramDetailDto> & { lost: boolean }> {
  let shown = '';
  const res = await cachedGet(`/programs/${id}`, programDetailDtoSchema, {
    onCached: (c) => {
      shown = JSON.stringify(c.data);
      show(c.data);
    },
  });
  if (JSON.stringify(res.data) === shown) return { ...res, lost: false };
  const lost = dirty();
  show(res.data);
  return { ...res, lost };
}
