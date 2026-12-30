// Draws the header of the App Store page, without words, so one picture serves all languages.
// Needs Playwright: node ios/store/header.js OUT.png   (from the root of the repository)
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '../..'), W = 3840, H = 1646;
// size of the cube, middle (part of the width and height), scale, one layer turned?
const CUBES = [[3, .215, .5, .89, { a: 1, layers: [2], ang: .42 }], [4, .405, .5, .89], [5, .595, .5, .89], [6, .785, .5, .89]]; // the App Store cuts about 8 % off each side on an iPhone
(async () => {
  const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: W, height: H } });
  await page.setContent('<style>*{margin:0}body{width:3840px;height:1646px;overflow:hidden;background:radial-gradient(90% 150% at 38% 0%,#4a90ff 0%,#1f5fe0 46%,#0c318f 100%)}canvas{position:absolute}</style>');
  for (const f of ['cube.js', 'view.js']) await page.addScriptTag({ content: fs.readFileSync(path.join(root, f), 'utf8') });
  await page.evaluate(() => Object.assign(PLASTIC.black, { seam: '#08090a', tile: '#1d1f23' })); // darker than in the app: no black sticker here, and clear gaps when it is small
  await page.evaluate(([CUBES, W, H]) => {
    const col = { U: 'yellow', D: 'white', F: 'red', B: 'orange', R: 'green', L: 'blue' };
    for (const [n, x, y, k, turn] of CUBES) {
      const c = document.createElement('canvas'), s = 1000 * k, K = Cube.of(n);
      c.style.cssText = `width:${s}px;height:${s}px;left:${W * x - s / 2}px;top:${H * y - s / 2}px`; document.body.append(c);
      new View(c, { yaw: -.72, pitch: .5, zoom: .92 }).draw({ cube: K, st: K.solved, col, body: 'black', still: true, turn });
    }
  }, [CUBES, W, H]);
  await page.screenshot({ path: process.argv[2] || 'header.png', type: 'png' });
  await browser.close();
})();
