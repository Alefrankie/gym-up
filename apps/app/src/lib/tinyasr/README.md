# tinyasr (vendored)

On-device speech recognition by Telegram: a Rust library with no dependencies, built to WebAssembly.
Apache License 2.0 (`LICENSE`, copied from the source repository).

| What | Where it comes from |
|---|---|
| `tinyasr.wasm`, `tinyasr-relaxed.wasm` | https://github.com/dkaraush/tinyasr, `web/` at commit `c2e03f26442ab2e4b9e14c3919a85eede2f86d84` (2026-12-29). One thread; the relaxed build needs Relaxed SIMD and is faster where the browser has it. |
| Model `en-es-it-pt.tzf.gz` and `silero_vad.onnx.gz` | https://huggingface.co/TelegramMessenger/TinyASR at revision `0b8ad96c026b90e3d47e20fa2b3d7b0c87a68239`. Downloaded on first use and kept on the device; not in the repository nor the APK. |

SHA-256 of the binaries:

```
feaf674f85b66ff80243397f3c10f103d5eef92ffae277490601ea45af2eb0e7  tinyasr.wasm
02f5b68c069a71596817992adfdfeb1657e979b39fdb9463c48ecbef7acf1e1d  tinyasr-relaxed.wasm
```

The model files are checked against the sizes and hashes in `engine.ts` before they are stored.

## Updating

The library and its model files share a format version (`tinyasr_version`, 10 here), so they move together:

1. Copy `web/tinyasr.wasm` and `web/tinyasr-relaxed.wasm` from the new commit and update the hashes above.
2. Point `REVISION` in `engine.ts` at the matching Hugging Face revision and update each file's size and hash.
3. Check the exports `recognizer.ts` calls against `include/tinyasr.h` and `web/wasm/src/lib.rs` of that commit.

The module only imports `env.now` (a clock): it cannot reach the network, the page or the device.
`recognizer.test.ts` fails if a new build imports anything else.
