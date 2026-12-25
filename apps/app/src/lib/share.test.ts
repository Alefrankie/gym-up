import { afterEach, expect, it, vi } from 'vitest';
import { nudge } from '#lib/nudge.svelte';
import { sharePicture } from './share';

const show = vi.spyOn(nudge, 'show').mockImplementation(() => {});
const draw = async () => new Blob(['x']);
const phone = (extra: object) => vi.stubGlobal('navigator', { ...extra });
const said = () => show.mock.calls.map((c) => c[2]);

afterEach(() => {
  show.mockClear();
  vi.unstubAllGlobals();
});

it('closing the share sheet says nothing and copies nothing', async () => {
  const writeText = vi.fn();
  phone({ share: async () => { throw new DOMException('', 'AbortError'); }, clipboard: { writeText } });
  await sharePicture('hi', draw);
  expect(writeText).not.toHaveBeenCalled();
  expect(said()).toEqual([]);
});

it('a share sheet that fails leaves the text copied', async () => {
  const writeText = vi.fn(async () => {});
  phone({ share: async () => { throw new DOMException('', 'NotAllowedError'); }, clipboard: { writeText } });
  await sharePicture('hi', draw);
  expect(writeText).toHaveBeenCalledWith('hi');
  expect(said()).toEqual(['confirmation']);
});

it('says so when nothing works, and can be tried again', async () => {
  phone({ clipboard: { writeText: async () => { throw new DOMException('', 'NotAllowedError'); } } });
  await sharePicture('hi', draw);
  phone({});
  await sharePicture('hi', draw);
  expect(said()).toEqual(['error', 'error']);
});
