# Rubik Self Study

A web app in four languages (Vietnamese, English, Simplified Chinese and Spanish) that teaches the basic way to solve a 3x3, 4x4, 5x5 or 6x6 cube, one step at a time. Start with a random cube on the screen, or with photos of your own cube, and follow the arrows and the voice. On the first visit the app asks what your own cube looks like (its colors, and a black body, a white body or no stickers), and every screen follows it. Photos of a cube set its colors too. A practice tab has five short lessons for newcomers. Or just play: the cube on the screen turns by finger in every size, with a mix button, undo, a clock and a way home from any position. Or practice against the clock, with a real cube or the one on the screen: the app keeps every time and shows your best, your averages and your progress day by day.

Ứng dụng bốn ngôn ngữ (Việt, Anh, Trung, Tây Ban Nha) dạy cách giải Rubik 3x3, 4x4, 5x5 và 6x6 cơ bản, từng bước một. Bắt đầu bằng một khối xáo ngẫu nhiên trên màn hình hoặc hình chụp khối thật của bạn, rồi làm theo mũi tên và giọng đọc. Khối trên màn hình theo đúng màu và nền đen hoặc trắng của khối trong hình. Tab "Luyện tập" có năm bài ngắn để làm quen với khối Rubik.

四种语言（越南语、英语、简体中文、西班牙语）的网页应用，一步一步教你用基础方法还原三阶、四阶、五阶和六阶魔方。可以从屏幕上随机打乱的魔方开始，也可以拍下自己的魔方，然后跟着箭头和语音做。

Una aplicación web en cuatro idiomas (vietnamita, inglés, chino simplificado y español) que enseña paso a paso el método básico para resolver un cubo 3x3, 4x4, 5x5 o 6x6. Empieza con un cubo al azar en la pantalla o con fotos de tu propio cubo, y sigue las flechas y la voz.

Web app: https://minh-tin-duong.github.io/rubik-self-study/ · iPhone, iPad, Mac and Apple Vision Pro: https://apps.apple.com/app/id6852514866

Plain HTML, CSS and JavaScript with no build step. Serve this folder with any static server and open `index.html`.

| File | What it does |
| --- | --- |
| `cube.js` | Cube model and move notation, for any size |
| `solver.js` | Beginner solver that plans each stage |
| `big.js` | Planner for 4x4, 5x5 and 6x6: centres, edges, then the 3x3 steps, with the parity cases |
| `worker.js` | Runs that planner in the background |
| `view.js` | Canvas 3D drawing |
| `text.js` | All wording in the four languages, always in the order Vietnamese, English, Chinese, Spanish |
| `photo.js` | Finds the sides of a real cube in photos and reads their colors, on the device; puts a 3x3 together |
| `photobig.js` | Puts the six sides of a 4x4, 5x5 or 6x6 together, and accepts only a cube that fits clearly better than any other |
| `fonts/` | Be Vietnam Pro and Baloo 2, served from here (SIL Open Font License) |
| `voice/` | Recorded lines in the four languages, with sources and licences |
| `sw.js` | Keeps a copy so the app opens without a connection, with the voice of the language in use |
| `timer.js`, `timer.css` | Timed practice: scramble, clock, best time, averages and progress by day, kept on the device |
| `app.js` | Screens, player, voice and saving |
| `privacy.html` | Privacy and help page |
| `ios/` | The iPhone and iPad app around these files, see its own README |

When you change a script, the style or the voice, raise the number after `?v=` in `index.html`, so browsers never mix old and new files.
