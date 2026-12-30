// Speech recognition off the main thread: loading the model and each transcription would freeze the screen there.
import { createRecognizer, type Recognizer } from './recognizer';

export type WorkerRequest =
  /** The module and both model files, still gzipped as they were downloaded. Sent once. */
  | { type: 'load'; wasm: ArrayBuffer; model: ArrayBuffer; vad: ArrayBuffer }
  | { type: 'transcribe'; id: number; pcm: Float32Array; language: string };

export type WorkerReply =
  | { type: 'ready'; languages: string[] }
  | { type: 'result'; id: number; text: string }
  /** Without `id`, loading failed. */
  | { type: 'error'; id?: number; message: string };

// Typed by hand: the worker library types cannot be loaded next to the page's (see src/app.d.ts).
const scope = self as unknown as {
  onmessage: ((event: MessageEvent<WorkerRequest>) => void) | null;
  postMessage(reply: WorkerReply): void;
};

let recognizer: Recognizer | undefined;

async function gunzip(data: ArrayBuffer): Promise<Uint8Array> {
  const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

scope.onmessage = async ({ data: request }) => {
  try {
    if (request.type === 'load') {
      const [model, vad] = await Promise.all([gunzip(request.model), gunzip(request.vad)]);
      recognizer = createRecognizer(request.wasm, model, vad);
      scope.postMessage({ type: 'ready', languages: recognizer.languages });
    } else {
      if (!recognizer) throw new Error('tinyasr is not loaded');
      scope.postMessage({ type: 'result', id: request.id, text: recognizer.transcribe(request.pcm, request.language) });
    }
  } catch (error) {
    scope.postMessage({
      type: 'error',
      ...(request.type === 'transcribe' ? { id: request.id } : {}),
      message: error instanceof Error ? error.message : String(error),
    });
  }
};
