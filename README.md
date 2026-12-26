# Rubik Self Study

A bilingual (Vietnamese and English) web app that teaches the basic way to solve a 3x3, 4x4, 5x5 or 6x6 cube, one step at a time. Start with a random cube on the screen, or with photos of a real 3x3, and follow the arrows and the voice. The cube on the screen takes the colours and the black or white body of the photographed cube. A separate kids tab has simple colour and turning games.

Ứng dụng song ngữ Việt và Anh dạy cách giải Rubik 3x3, 4x4, 5x5 và 6x6 cơ bản, từng bước một. Bắt đầu bằng một khối xáo ngẫu nhiên trên màn hình hoặc hình chụp khối 3x3 thật, rồi làm theo mũi tên và giọng đọc. Khối trên màn hình theo đúng màu và nền đen hoặc trắng của khối trong hình. Tab "Cho bé" có các trò tìm màu và tập xoay.

Plain HTML, CSS and JavaScript with no build step. Serve this folder with any static server and open `index.html`.

| File | What it does |
| --- | --- |
| `cube.js` | Cube model and move notation, for any size |
| `solver.js` | Beginner solver that plans each stage |
| `big.js` | Planner for 4x4, 5x5 and 6x6: centres, edges, then the 3x3 steps, with the parity cases |
| `worker.js` | Runs that planner in the background |
| `view.js` | Canvas 3D drawing |
| `text.js` | All wording, Vietnamese and English |
| `photo.js` | Reads the colours of a real cube from photos, on the device |
| `fonts/` | Be Vietnam Pro and Baloo 2, served from here (SIL Open Font License) |
| `voice/` | Recorded lines in both languages, with sources and licences |
| `sw.js` | Keeps a copy so the app opens without a connection |
| `app.js` | Screens, player, voice and saving |

When you change a script, the style or the voice, raise the number after `?v=` in `index.html`, so browsers never mix old and new files.
