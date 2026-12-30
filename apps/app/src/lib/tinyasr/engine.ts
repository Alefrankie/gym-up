/**
 * On-device speech recognition with tinyasr (see README.md). The model is downloaded once, checked and kept on
 * the device; the audio never leaves it. One worker stays loaded until `releaseTinyAsr()`.
 */
import { readModelCache, writeModelCache } from '../model-cache';
import relaxedWasmUrl from './tinyasr-relaxed.wasm?url';
import wasmUrl from './tinyasr.wasm?url';
import type { WorkerReply, WorkerRequest } from './worker';

/** The Hugging Face revision the vendored library was built with: a fixed commit, never `main`. */
const REVISION = '0b8ad96c026b90e3d47e20fa2b3d7b0c87a68239';
const MODEL_BASE_URL = `https://huggingface.co/TelegramMessenger/TinyASR/resolve/${REVISION}/models/`;

type ModelFile = { name: string; bytes: number; sha256: string };
/** One pack for the app's three languages (and Italian). */
const MODEL: ModelFile = {
  name: 'en-es-it-pt.tzf.gz',
  bytes: 32_201_841,
  sha256: '7f2dcfcf16abd076769291aff538afa48ae08697c1ec69b90c7b9896f28b2e20',
};
/** Silero VAD: the library uses it to find where speech starts and ends. */
const VAD: ModelFile = {
  name: 'silero_vad.onnx.gz',
  bytes: 1_936_861,
  sha256: '4f4fd094f7d05a852d037c5c190c91fd2c0b87047f4f788da63ad7322e7fbc13',
};

/** Where the model comes from, for a screen to link to. */
export const TINYASR_SOURCE_URL = 'https://huggingface.co/TelegramMessenger/TinyASR';
export const TINYASR_DOWNLOAD_BYTES = MODEL.bytes + VAD.bytes;

/** The sample rate the library takes. */
const SAMPLE_RATE = 16_000;

export type TinyAsrLanguage = 'en' | 'es' | 'it' | 'pt';

export type TinyAsrProgress =
  /** `progress` goes from 0 to 1 over both files. */
  | { status: 'downloading'; progress: number }
  | { status: 'loading' }
  | { status: 'transcribing' };

/**
 * Why it failed, for the screen to say in its own words:
 * `unsupported` the browser cannot run the module · `download` no connection or the host refused ·
 * `integrity` the file received is not the expected one · `storage` the device would not keep the model ·
 * `audio` the recording could not be read · `engine` the library itself failed.
 */
export type TinyAsrFailure = 'unsupported' | 'download' | 'integrity' | 'storage' | 'audio' | 'engine';

export class TinyAsrError extends Error {
  constructor(
    readonly reason: TinyAsrFailure,
    detail?: string,
  ) {
    super(detail ?? `tinyasr: ${reason}`);
    this.name = 'TinyAsrError';
  }
}

export type TinyAsrTranscription = {
  text: string;
  elapsedMs: number;
  /** Getting the engine ready for this call: download and load the first time, close to 0 once loaded. */
  modelLoadMs: number;
  inferenceMs: number;
  /** Bytes fetched from the network by this call: 0 when the model was already on the device. */
  downloadedBytes: number;
  /** Size of the model files kept on the device. */
  modelBytes: number;
};

function aborted(): DOMException {
  return new DOMException('Cancelled.', 'AbortError');
}

async function matchesHash(blob: Blob, sha256: string): Promise<boolean> {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', await blob.arrayBuffer()));
  return Array.from(digest, (byte) => byte.toString(16).padStart(2, '0')).join('') === sha256;
}

async function download(file: ModelFile, onBytes: (received: number) => void): Promise<Blob> {
  const chunks: BlobPart[] = [];
  try {
    const response = await fetch(MODEL_BASE_URL + file.name);
    if (!response.ok || !response.body) throw new TinyAsrError('download', `HTTP ${response.status}`);
    const reader = response.body.getReader();
    let received = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      received += value.byteLength;
      onBytes(received);
    }
  } catch (error) {
    throw error instanceof TinyAsrError ? error : new TinyAsrError('download', String(error));
  }
  const blob = new Blob(chunks);
  if (blob.size !== file.bytes || !(await matchesHash(blob, file.sha256))) throw new TinyAsrError('integrity');
  return blob;
}

const cacheKey = (file: ModelFile) => `tinyasr-${REVISION.slice(0, 12)}-${file.name}`;

/** Whether the model is already here: if not, the first use downloads `TINYASR_DOWNLOAD_BYTES`. */
export async function tinyAsrOnDevice(): Promise<boolean> {
  const saved = await Promise.all([MODEL, VAD].map((file) => readModelCache(cacheKey(file)).then((r) => r?.blob.size === file.bytes, () => false)));
  return saved.every(Boolean);
}

/** A model file from the device, or from the network the first time. */
async function modelFile(file: ModelFile, onBytes: (received: number) => void): Promise<{ blob: Blob; downloaded: number }> {
  const key = cacheKey(file);
  const saved = await readModelCache(key).catch(() => undefined);
  if (saved?.blob.size === file.bytes) return { blob: saved.blob, downloaded: 0 };
  const blob = await download(file, onBytes);
  try {
    await writeModelCache({ key, blob, bytes: blob.size });
  } catch (error) {
    throw new TinyAsrError('storage', String(error));
  }
  return { blob, downloaded: blob.size };
}

/** The faster build where the browser has Relaxed SIMD, else the plain SIMD one. */
async function wasmModule(): Promise<ArrayBuffer> {
  for (const url of [relaxedWasmUrl, wasmUrl]) {
    let bytes: ArrayBuffer;
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      bytes = await response.arrayBuffer();
    } catch (error) {
      throw new TinyAsrError('download', String(error));
    }
    if (WebAssembly.validate(bytes)) return bytes;
  }
  throw new TinyAsrError('unsupported');
}

type Pending = { resolve: (text: string) => void; reject: (error: Error) => void };
type Engine = { worker: Worker; pending: Map<number, Pending>; languages: string[]; downloadedBytes: number };

let engine: Promise<Engine> | undefined;
/** Whoever asked last hears how the start goes: a screen closed and opened again picks the download up where it is. */
let listener: ((progress: TinyAsrProgress) => void) | undefined;
let nextId = 1;

async function start(): Promise<Engine> {
  if (typeof Worker === 'undefined' || typeof WebAssembly === 'undefined' || typeof DecompressionStream === 'undefined') {
    throw new TinyAsrError('unsupported');
  }
  const received = { model: 0, vad: 0 };
  const report = () => listener?.({ status: 'downloading', progress: (received.model + received.vad) / TINYASR_DOWNLOAD_BYTES });
  const [wasm, model, vad] = await Promise.all([
    wasmModule(),
    modelFile(MODEL, (bytes) => { received.model = bytes; report(); }),
    modelFile(VAD, (bytes) => { received.vad = bytes; report(); }),
  ]);
  listener?.({ status: 'loading' });
  const [modelBytes, vadBytes] = await Promise.all([model.blob.arrayBuffer(), vad.blob.arrayBuffer()]);

  const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  const pending = new Map<number, Pending>();
  const fail = (error: Error) => {
    for (const waiting of pending.values()) waiting.reject(error);
    pending.clear();
  };
  const languages = await new Promise<string[]>((resolve, reject) => {
    worker.onmessage = ({ data: reply }: MessageEvent<WorkerReply>) => {
      if (reply.type === 'ready') resolve(reply.languages);
      else if (reply.type === 'result') {
        pending.get(reply.id)?.resolve(reply.text);
        pending.delete(reply.id);
      } else if (reply.id === undefined) reject(new TinyAsrError('engine', reply.message));
      else {
        pending.get(reply.id)?.reject(new TinyAsrError('engine', reply.message));
        pending.delete(reply.id);
      }
    };
    // The worker died (out of memory, most likely): nothing it was asked will be answered.
    worker.onerror = (event) => {
      const error = new TinyAsrError('engine', event.message);
      reject(error);
      fail(error);
      releaseTinyAsr();
    };
    const request: WorkerRequest = { type: 'load', wasm, model: modelBytes, vad: vadBytes };
    worker.postMessage(request, [wasm, modelBytes, vadBytes]);
  }).catch((error: unknown) => {
    worker.terminate();
    throw error;
  });
  return { worker, pending, languages, downloadedBytes: model.downloaded + vad.downloaded };
}

/** Decodes a recording (whatever the browser recorded: WebM, MP4, WAV) into the mono 16 kHz samples the library takes. */
async function toPcm(audio: Blob): Promise<Float32Array> {
  try {
    // Decoding resamples to the context's rate, and an offline context needs no audio device.
    const decoded = await new OfflineAudioContext(1, 1, SAMPLE_RATE).decodeAudioData(await audio.arrayBuffer());
    if (decoded.sampleRate !== SAMPLE_RATE) throw new Error(`decoded at ${decoded.sampleRate} Hz`);
    const pcm = new Float32Array(decoded.length);
    for (let channel = 0; channel < decoded.numberOfChannels; channel++) {
      const samples = decoded.getChannelData(channel);
      for (let i = 0; i < pcm.length; i++) pcm[i] = pcm[i]! + samples[i]! / decoded.numberOfChannels;
    }
    return pcm;
  } catch (error) {
    throw new TinyAsrError('audio', String(error));
  }
}

/** Rejects when `signal` aborts; the work behind `promise` goes on, and its result is used by the next call. */
function untilAborted<T>(promise: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return promise;
  if (signal.aborted) return Promise.reject(aborted());
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => reject(aborted());
    signal.addEventListener('abort', onAbort, { once: true });
    promise.then(resolve, reject).finally(() => signal.removeEventListener('abort', onAbort));
  });
}

function started(onProgress?: (progress: TinyAsrProgress) => void): Promise<Engine> {
  if (onProgress) listener = onProgress;
  if (!engine) {
    const starting = start();
    engine = starting;
    // A failed start must not be remembered: the next call tries again.
    starting.catch(() => { if (engine === starting) engine = undefined; });
  }
  return engine;
}

/** Downloads (the first time) and loads the engine ahead of a recording. Throws like `transcribeWithTinyAsr`. */
export async function prepareTinyAsr(onProgress?: (progress: TinyAsrProgress) => void): Promise<void> {
  await started(onProgress);
}

/**
 * Transcribes a recording spoken in `language`. The first call downloads about 33 MB and loads the model; later
 * ones reuse the loaded engine. Throws `TinyAsrError`, or an `AbortError` when `signal` aborts.
 */
export async function transcribeWithTinyAsr(
  audio: Blob,
  options: { language: TinyAsrLanguage; onProgress?: (progress: TinyAsrProgress) => void; signal?: AbortSignal },
): Promise<TinyAsrTranscription> {
  const { language, onProgress, signal } = options;
  const startedAt = performance.now();
  const fresh = !engine;
  const [loaded, pcm] = await untilAborted(Promise.all([started(onProgress), toPcm(audio)]), signal);
  const modelLoadMs = performance.now() - startedAt;
  if (!loaded.languages.includes(language)) throw new TinyAsrError('engine', `no ${language} in ${loaded.languages.join(', ')}`);

  onProgress?.({ status: 'transcribing' });
  const inferenceStartedAt = performance.now();
  const id = nextId++;
  const text = await untilAborted(
    new Promise<string>((resolve, reject) => {
      loaded.pending.set(id, { resolve, reject });
      const request: WorkerRequest = { type: 'transcribe', id, pcm, language };
      loaded.worker.postMessage(request, [pcm.buffer]);
    }),
    signal,
  );
  return {
    text,
    elapsedMs: performance.now() - startedAt,
    modelLoadMs,
    inferenceMs: performance.now() - inferenceStartedAt,
    downloadedBytes: fresh ? loaded.downloadedBytes : 0,
    modelBytes: TINYASR_DOWNLOAD_BYTES,
  };
}

/** Frees the loaded model (about 115 MB of memory). The files stay on the device. */
export function releaseTinyAsr(): void {
  const loaded = engine;
  engine = undefined;
  void loaded?.then(({ worker }) => worker.terminate()).catch(() => undefined);
}
