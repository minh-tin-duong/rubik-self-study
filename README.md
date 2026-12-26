# Rubik Self Study

A bilingual (Vietnamese and English) web app that teaches young children to solve the 3x3 cube. A 3D cube plays each turn, big arrows show the way, and the cube's colours can be matched to a real one.

Ứng dụng song ngữ Việt và Anh giúp bé học giải Rubik 3x3: khối 3D xoay mẫu từng bước, mũi tên lớn chỉ đường, chọn được màu giống khối thật.

Plain HTML, CSS and JavaScript with no build step. Serve this folder with any static server and open `index.html`.

| File | What it does |
| --- | --- |
| `cube.js` | Cube model and move notation, for any size |
| `solver.js` | Beginner solver that plans each stage |
| `view.js` | Canvas 3D drawing |
| `text.js` | All wording, Vietnamese and English |
| `photo.js` | Reads the colours of a real cube from six photos, on the device |
| `voice/` | Recorded lines in both languages, with sources and licences |
| `app.js` | Screens, player, voice and saving |
