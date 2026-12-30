import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createRecognizer } from './recognizer';

/** The vendored module itself: the real model (33 MB) is not in the repository, so these stop where it is needed. */
function bytes(name: string): Uint8Array<ArrayBuffer> {
  // From the app folder, where the tests run: `import.meta.url` is not a file path in this environment.
  return new Uint8Array(readFileSync(resolve('src/lib/tinyasr', name)));
}

describe('tinyasr module', () => {
  it.each(['tinyasr.wasm', 'tinyasr-relaxed.wasm'])('%s asks the page for nothing but a clock and has every call the recognizer makes', (name) => {
    const module = new WebAssembly.Module(bytes(name));
    expect(WebAssembly.Module.imports(module)).toEqual([{ module: 'env', name: 'now', kind: 'function' }]);
    const exported = new Set(WebAssembly.Module.exports(module).map((entry) => entry.name));
    for (const name of [
      'memory', 'tinyasr_alloc', 'tinyasr_dealloc', 'tinyasr_load', 'tinyasr_lang_count', 'tinyasr_lang',
      'tinyasr_file_new', 'tinyasr_file_push', 'tinyasr_file_finish', 'tinyasr_file_next', 'tinyasr_file_free',
    ]) {
      expect(exported, name).toContain(name);
    }
  });

  it('refuses a file that is not a model, with the reason the library gives', () => {
    const wasm = bytes('tinyasr.wasm');
    const notAModel = new TextEncoder().encode('this is not a model file, only some text long enough to be read');
    let reason = '';
    try {
      createRecognizer(wasm, notAModel, notAModel);
    } catch (error) {
      reason = (error as Error).message;
    }
    expect(reason).toContain('not a tinyasr model file');
  });

  it('refuses an empty model without crashing', () => {
    const wasm = bytes('tinyasr.wasm');
    expect(() => createRecognizer(wasm, new Uint8Array(0), new Uint8Array(0))).toThrow(Error);
    // The module is still usable after a refusal: a second attempt fails the same way instead of trapping.
    expect(() => createRecognizer(wasm, new Uint8Array(0), new Uint8Array(0))).toThrow(Error);
  });
});
