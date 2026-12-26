# Recorded voice

Every spoken phrase in `text.js` is a short clip inside `vi.mp3` or `en.mp3`; `index.json` gives its start and length in seconds. The clips are computer voices made ahead of time, so they sound the same on every device.

- Vietnamese: [Supertonic 3](https://github.com/supertone-inc/supertonic), voice 4, run with sherpa-onnx.
- English: [Kokoro 82M v0.19](https://huggingface.co/hexgrad/Kokoro-82M) (Apache 2.0), voice af_bella, run with sherpa-onnx.

If a line in `text.js` changes and has no clip, the app falls back to the device's own voice for that line until new clips are made.
