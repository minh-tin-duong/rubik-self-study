# Recorded voice

Every spoken phrase in `text.js` is a short clip inside `vi.mp3`, `en.mp3`, `zh.mp3` or `es.mp3`; `index.json` gives its start and length in seconds. The lines used only for 4x4, 5x5 and 6x6 are in `vi-big.mp3`, `en-big.mp3`, `zh-big.mp3`, `es-big.mp3` and `big.json`, loaded when such a cube is open. The clips are computer voices made ahead of time, so they sound the same on every device.

- Vietnamese: [Supertonic 3](https://github.com/supertone-inc/supertonic), voice 4, run with sherpa-onnx.
- Spanish: the same Supertonic 3 voice.
- Chinese (Mandarin): [Kokoro 82M v1.1-zh](https://huggingface.co/hexgrad/Kokoro-82M-v1.1-zh) (Apache 2.0), speaker 21, run with sherpa-onnx.
- English: [Kokoro 82M v0.19](https://huggingface.co/hexgrad/Kokoro-82M) (Apache 2.0), voice af_bella, run with sherpa-onnx.

Every clip has the same loudness, and was heard by two different speech recognisers per language before it went in.

If a line in `text.js` changes and has no clip, the app falls back to the device's own voice for that line until new clips are made.
