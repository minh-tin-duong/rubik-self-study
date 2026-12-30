// Draws the app icon (light, dark, tinted), the cube of the launch screen and the web icons with the app's own cube.
// Needs Playwright: node ios/store/icon.js   (from the root of the repository)
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '../..'), assets = path.join(root, 'ios/RubikSelfStudy/Assets.xcassets'), app = `${assets}/AppIcon.appiconset`;
const CUBE = { col: { U: 'yellow', D: 'white', F: 'red', B: 'orange', R: 'green', L: 'blue' }, body: 'black', still: true, turn: { a: 1, layers: [2], ang: .42 } };
const BLUE = 'radial-gradient(120% 120% at 34% 8%, #4a90ff 0%, #1f5fe0 48%, #0c318f 100%)';
const NIGHT = 'radial-gradient(120% 120% at 34% 8%, #333d57 0%, #1a2032 50%, #0b0e17 100%)';
// file, size in pixels, background, part of the side that the cube fills, filter, another colour for the front
const OUT = [
  [`${app}/icon-1024.png`, 1024, BLUE, .8, 'drop-shadow(0 46px 44px rgba(3,14,52,.5))'],
  [`${app}/icon-dark-1024.png`, 1024, NIGHT, .8, 'drop-shadow(0 46px 44px rgba(0,0,0,.55))'],
  [`${app}/icon-tinted-1024.png`, 1024, '#000', .8, 'grayscale(1) brightness(1.4)', 'orange'], // red would be too dark without its colour
  [`${root}/icon-512.png`, 512, BLUE, .8, 'drop-shadow(0 23px 22px rgba(3,14,52,.5))'],
  [`${root}/icon-192.png`, 192, BLUE, .82, 'drop-shadow(0 8px 8px rgba(3,14,52,.5))'],
  [`${root}/icon-180.png`, 180, BLUE, .82, 'drop-shadow(0 8px 8px rgba(3,14,52,.5))'],
  ...[1, 2, 3].map(k => [`${assets}/LaunchCube.imageset/cube@${k}x.png`, 120 * k, null, 1, 'none']),
];
(async () => {
  const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 1024, height: 1024 } });
  await page.setContent('<style>*{margin:0}body{background:none}div{position:absolute;left:0;top:0;display:grid;place-items:center;overflow:hidden}</style><div><canvas></canvas></div>');
  for (const f of ['cube.js', 'view.js']) await page.addScriptTag({ content: fs.readFileSync(path.join(root, f), 'utf8') });
  await page.evaluate(() => Object.assign(PLASTIC.black, { seam: '#08090a', tile: '#1d1f23' })); // darker than in the app: no black sticker here, and clear gaps when it is small
  for (const [file, size, back, part, filter, front] of OUT) {
    await page.evaluate(([cube, size, back, part, filter]) => {
      // draw it large, cut away the empty border, then make it small in one step from there
      const big = document.createElement('canvas'), K = Cube.of(3); big.style.cssText = 'position:fixed;left:0;top:0;width:2048px;height:2048px'; document.body.append(big);
      new View(big, { yaw: -.72, pitch: .56, zoom: .95, flat: true }).draw({ cube: K, st: K.solved, ...cube }); big.remove();
      const w = big.width, h = big.height, px = big.getContext('2d').getImageData(0, 0, w, h).data; let l = w, t = h, r = 0, b = 0;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (px[(y * w + x) * 4 + 3] > 8) { l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y); }
      const box = document.querySelector('div'), c = document.querySelector('canvas'), k = size * part / Math.max(r - l + 1, b - t + 1), x = c.getContext('2d');
      box.style.cssText = `width:${size}px;height:${size}px;background:${back || 'none'}`; c.style.filter = filter;
      c.width = Math.round((r - l + 1) * k); c.height = Math.round((b - t + 1) * k); x.imageSmoothingQuality = 'high'; x.drawImage(big, l, t, r - l + 1, b - t + 1, 0, 0, c.width, c.height);
    }, [front ? { ...CUBE, col: { ...CUBE.col, F: front } } : CUBE, size, back, part, filter]);
    await page.screenshot({ path: file, clip: { x: 0, y: 0, width: size, height: size }, omitBackground: !back });
  }
  await browser.close();
})();
