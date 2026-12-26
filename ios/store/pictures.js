// The App Store pictures: node ios/store/pictures.js RAW OUT
// RAW holds the plain screens from StoreTests.swift, named phone-en-1-guide.png; OUT gets the same names with a headline, a frame and the exact sizes Apple asks for.
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const [raw, out] = process.argv.slice(2), root = path.resolve(__dirname, '../..');
self = globalThis; eval(fs.readFileSync(path.join(root, 'ios/UnitTests/Screens/scenes.js'), 'utf8'));
const zh = process.env.ZH_FONT ? `@font-face{font-family:Z;src:url(data:font/woff2;base64,${fs.readFileSync(process.env.ZH_FONT).toString('base64')})}` : ''; // a bold Chinese font where the computer has none
// one side of the cube for each picture
const SIDES = { guide: ['#2a6bf0', '#0b3aa6'], photo: ['#17a55c', '#07713a'], sizes: ['#ff8a2b', '#d9560a'], free: ['#e23645', '#a5101f'], colours: ['#ffd84a', '#f5ab12', '#12151c'], languages: ['#ffffff', '#d5dce8', '#12151c'] };
const KINDS = { phone: { w: 1320, h: 2868, screen: 990, top: 580, radius: 144, edge: 22, font: 104 }, ipad: { w: 2064, h: 2752, screen: 1470, top: 620, radius: 60, edge: 34, font: 128 } };
const font = (n, f, range) => `@font-face{font-family:B;font-weight:700;src:url(data:font/woff2;base64,${fs.readFileSync(path.join(root, 'fonts', f)).toString('base64')});unicode-range:${range}}`;
const fonts = font('B', 'be-vietnam-pro-vietnamese-700.woff2', 'U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0323,U+1EA0-1EF9') + font('B', 'be-vietnam-pro-latin-700.woff2', 'U+0000-00FF,U+2000-206F');
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch(), files = fs.readdirSync(raw).filter(f => /^(phone|ipad)-\w+-\d-\w+\.png$/.test(f));
  const one = async f => {
    const [kind, lang, , name] = f.replace('.png', '').split('-'), k = KINDS[kind], [a, b, ink = '#fff'] = SIDES[name], page = await browser.newPage({ viewport: { width: k.w, height: k.h } });
    await page.setContent(`<!DOCTYPE html><html lang="${lang === 'zh' ? 'zh-Hans' : lang}"><style>${fonts}${zh}*{margin:0;box-sizing:border-box}
      body{width:${k.w}px;height:${k.h}px;overflow:hidden;background:radial-gradient(120% 70% at 50% 8%,${a},${b});font-family:B,Z,"PingFang SC","Noto Sans CJK SC","WenQuanYi Zen Hei",sans-serif}
      h1{position:absolute;top:0;left:0;right:0;height:${k.top}px;display:grid;place-content:center;text-align:center;white-space:pre;color:${ink};font-size:${k.font}px;line-height:1.2;font-weight:700;letter-spacing:-.02em}
      div{position:absolute;top:${k.top}px;left:50%;width:${k.screen + 2 * k.edge}px;transform:translateX(-50%);padding:${k.edge}px;background:#0c0e13;border-radius:${k.radius + k.edge}px;box-shadow:0 0 0 4px rgba(255,255,255,.22),0 60px 140px rgba(8,12,24,.45)}
      img{display:block;width:100%;border-radius:${k.radius}px}</style><h1></h1><div><img src="data:image/png;base64,${fs.readFileSync(path.join(raw, f)).toString('base64')}"></div>`);
    await page.evaluate(async t => { const h = document.querySelector('h1').appendChild(document.createElement('span')); h.textContent = t; await document.fonts.ready; for (let s = parseFloat(getComputedStyle(h).fontSize); h.offsetWidth > innerWidth - 110 && s > 40; s -= 2) h.style.fontSize = s + 'px'; }, SCENES.find(s => s.name === name).say[lang]);
    await page.screenshot({ path: path.join(out, f.replace('.png', '.jpg')), type: 'jpeg', quality: 94 }); await page.close();
  };
  for (let i = 0; i < files.length; i += 4) await Promise.all(files.slice(i, i + 4).map(one));
  await browser.close(); console.log(files.length, 'pictures');
})();
