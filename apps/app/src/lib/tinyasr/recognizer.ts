/**
 * tinyasr's C API (`include/tinyasr.h` of the commit in README.md) over its WebAssembly build: bytes in, text out.
 * It uses no worker or page globals, so the recognition worker and the tests run the same code.
 */

/** The exports called here. The module also has a streaming API (`tinyasr_session_*`) that nothing uses yet. */
type Api = {
  memory: WebAssembly.Memory;
  tinyasr_alloc(bytes: number): number;
  tinyasr_dealloc(pointer: number, bytes: number): void;
  tinyasr_load(model: number, modelBytes: number, vad: number, vadBytes: number, error: number, errorBytes: number): number;
  tinyasr_lang_count(models: number): number;
  tinyasr_lang(models: number, index: number): number;
  tinyasr_file_new(models: number, language: number, beam: number, error: number, errorBytes: number): number;
  tinyasr_file_push(file: number, pcm: number, samples: number): void;
  tinyasr_file_finish(file: number): void;
  tinyasr_file_next(file: number): number;
  tinyasr_file_free(file: number): void;
};

const ERROR_BYTES = 512;
/** Samples handed over per call: 5 s, as the library's own page does. */
const CHUNK_SAMPLES = 80_000;
/**
 * Beam width of the decoding pass; 1 is greedy. On 120 spoken workout commands in four noise conditions the
 * library's default of 4 understood 355 of 480 against 348 and gave 51 wrong commands against 63, for 1 to 12 %
 * more time. It was behind only under echo, voices and noise together (59 against 62 of 120).
 */
const BEAM = 4;

export type Recognizer = {
  /** The language codes of the loaded model, as it names them ("en", "es", "it", "pt"). */
  languages: string[];
  /** The text of a finished recording: mono samples at 16 kHz in [-1, 1], spoken in one language. */
  transcribe(pcm: Float32Array, language: string): string;
};

/**
 * Loads the recognizer. `model` and `vad` are the uncompressed model files; the library copies them and checks
 * them itself, so a damaged or outdated file throws with its reason instead of misbehaving later.
 */
export function createRecognizer(wasm: BufferSource, model: Uint8Array, vad: Uint8Array): Recognizer {
  const instance = new WebAssembly.Instance(new WebAssembly.Module(wasm), { env: { now: () => performance.now() / 1000 } });
  const api = instance.exports as unknown as Api;
  // Read on every use: the buffer is replaced whenever the module's memory grows.
  const memory = () => new Uint8Array(api.memory.buffer);
  const alloc = (bytes: number) => api.tinyasr_alloc(bytes) >>> 0;
  const put = (data: Uint8Array) => {
    const pointer = alloc(data.length);
    memory().set(data, pointer);
    return pointer;
  };
  const text = (pointer: number): string => {
    const start = pointer >>> 0;
    const bytes = memory();
    let end = start;
    while (bytes[end]) end++;
    return new TextDecoder().decode(bytes.slice(start, end));
  };
  /** Runs a call that reports failure by returning 0 and writing its reason; returns what the call returned. */
  const orThrow = (call: (error: number) => number, fallback: string): number => {
    const error = alloc(ERROR_BYTES);
    memory()[error] = 0;
    try {
      const result = call(error) >>> 0;
      if (!result) throw new Error(text(error) || fallback);
      return result;
    } finally {
      api.tinyasr_dealloc(error, ERROR_BYTES);
    }
  };

  const modelAt = put(model);
  const vadAt = put(vad);
  let models: number;
  try {
    models = orThrow((error) => api.tinyasr_load(modelAt, model.length, vadAt, vad.length, error, ERROR_BYTES), 'tinyasr could not load the model');
  } finally {
    api.tinyasr_dealloc(modelAt, model.length);
    api.tinyasr_dealloc(vadAt, vad.length);
  }
  const languages = Array.from({ length: api.tinyasr_lang_count(models) }, (_, index) => text(api.tinyasr_lang(models, index)));

  function transcribe(pcm: Float32Array, language: string): string {
    const code = new TextEncoder().encode(`${language}\0`);
    const codeAt = put(code);
    let file: number;
    try {
      file = orThrow((error) => api.tinyasr_file_new(models, codeAt, BEAM, error, ERROR_BYTES), 'tinyasr could not start');
    } finally {
      api.tinyasr_dealloc(codeAt, code.length);
    }
    const pieces: string[] = [];
    const drain = () => {
      for (let json = api.tinyasr_file_next(file); json; json = api.tinyasr_file_next(file)) {
        for (const piece of JSON.parse(text(json)) as { text: string }[]) pieces.push(piece.text);
      }
    };
    try {
      for (let offset = 0; offset < pcm.length; offset += CHUNK_SAMPLES) {
        const chunk = pcm.subarray(offset, offset + CHUNK_SAMPLES);
        const at = alloc(chunk.length * 4);
        new Float32Array(api.memory.buffer, at, chunk.length).set(chunk);
        api.tinyasr_file_push(file, at, chunk.length);
        api.tinyasr_dealloc(at, chunk.length * 4);
        drain();
      }
      api.tinyasr_file_finish(file);
      drain();
    } finally {
      api.tinyasr_file_free(file);
    }
    return pieces.join(' ').replace(/\s+/g, ' ').trim();
  }

  return { languages, transcribe };
}
