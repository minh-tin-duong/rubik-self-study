// The App Store pictures: node ios/store/pictures.js RAW OUT
// RAW holds the plain screens from StoreTests.swift, named phone-en-01-guide.png (or .jpg); OUT gets the same names with a headline, a frame and the exact sizes Apple asks for.
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const [raw, out] = process.argv.slice(2), root = path.resolve(__dirname, '../..');
self = globalThis; eval(fs.readFileSync(path.join(root, 'ios/UnitTests/Screens/scenes.js'), 'utf8'));
const zh = process.env.ZH_FONT ? `@font-face{font-family:Z;src:url(data:font/woff2;base64,${fs.readFileSync(process.env.ZH_FONT).toString('base64')})}` : ''; // a bold Chinese font where the computer has none
// one colour of the cube for each picture, black plastic for the last
const SIDES = { guide: ['#2a6bf0', '#0b3aa6'], intro: ['#e23645', '#a5101f'], practice: ['#ffd84a', '#f5ab12', '#12151c'], solve: ['#ff8a2b', '#d9560a'], photo: ['#17a55c', '#07713a'], voice: ['#2a6bf0', '#0b3aa6'], free: ['#e23645', '#a5101f'], timer: ['#ffd84a', '#f5ab12', '#12151c'], progress: ['#ffffff', '#d5dce8', '#12151c'], cube: ['#3a4152', '#12151c'] };
const KINDS = { phone: { w: 1320, h: 2868, screen: 990, top: 580, radius: 144, edge: 22, font: 104 }, phone63: { w: 1206, h: 2622, screen: 904, top: 530, radius: 132, edge: 20, font: 95 }, ipad: { w: 2064, h: 2752, screen: 1470, top: 620, radius: 60, edge: 34, font: 128 },
  duoclosed: { w: 1398, h: 2034, screen: 1064, top: 412, radius: 120, edge: 24, font: 104 }, duoopen: { w: 2007, h: 2853, screen: 1510, top: 590, radius: 108, edge: 28, font: 134 } };
const font = (n, f, range) => `@font-face{font-family:B;font-weight:700;src:url(data:font/woff2;base64,${fs.readFileSync(path.join(root, 'fonts', f)).toString('base64')});unicode-range:${range}}`;
const fonts = font('B', 'be-vietnam-pro-vietnamese-700.woff2', 'U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0323,U+1EA0-1EF9') + font('B', 'be-vietnam-pro-latin-700.woff2', 'U+0000-00FF,U+2000-206F');
// the clock, signal and battery that iOS draws above the page: the plain screens leave their strip empty.
// The iPhone Duo screens are photographed with them (simctl io screenshot); closed, the simulator forgets the black circle of the camera now and then.
const status = (kind, k, points) => {
  if (kind === 'duoopen') return '';
  if (kind === 'duoclosed') return `<i style="position:absolute;top:${k.edge + 143 / 1398 * k.screen}px;left:${k.edge + 1254 / 1398 * k.screen}px;width:${111 / 1398 * k.screen}px;aspect-ratio:1;transform:translate(-50%,-50%);border-radius:50%;background:#000"></i>`;
  const u = k.screen / points, [h, side, size] = kind === 'ipad' ? [24, 26, 12.5] : [points < 430 ? 59 : 62, 46, 17];
  const bars = [4, 6, 8.5, 11].map((b, i) => `<rect x="${i * 4.6}" y="${11.5 - b}" width="3" height="${b}" rx=".9"/>`).join('');
  const wifi = '<path d="M34 11.2 36 9a3 3 0 0 0-4 0z"/><path d="M29.7 6.7a6.2 6.2 0 0 1 8.6 0M27.4 4.3a9.5 9.5 0 0 1 13.2 0" fill="none" stroke="#12151c" stroke-width="1.7" stroke-linecap="round"/>';
  const battery = '<rect x="47.5" y=".7" width="22" height="10.6" rx="3.2" fill="none" stroke="#12151c" stroke-opacity=".4"/><rect x="49.2" y="2.4" width="18.6" height="7.2" rx="1.8"/><path d="M71 4.2v3.6c.8-.3 1.3-1 1.3-1.8s-.5-1.5-1.3-1.8z" opacity=".45"/>';
  return `<p style="position:absolute;top:${k.edge}px;left:${k.edge}px;right:${k.edge}px;height:${h * u}px;padding:0 ${side * u}px;display:flex;justify-content:space-between;align-items:center;font-size:${size * u}px;line-height:1;font-weight:700;color:#12151c"><span>9:41</span><svg viewBox="0 0 73 12" style="height:${size * .72 * u}px" fill="#12151c">${kind === 'ipad' ? '' : bars}${wifi}${battery}</svg></p>`;
};
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch(), files = fs.readdirSync(raw).filter(f => /^(phone|ipad|duoclosed|duoopen)-\w+-\d+-\w+\.(png|jpg)$/.test(f));
  const one = async ([f, kind]) => { // Apple wants the large and the medium iPhone: both are made from the same screens
    const [, lang, , name] = f.replace(/\.\w+$/, '').split('-'), k = { ...KINDS[kind] }, [a, b, ink = '#fff'] = SIDES[name], page = await browser.newPage({ viewport: { width: k.w, height: k.h } });
    const src = `data:image/${f.endsWith('jpg') ? 'jpeg' : 'png'};base64,${fs.readFileSync(path.join(raw, f)).toString('base64')}`, [w, h] = await page.evaluate(async s => { const i = new Image(); i.src = s; await i.decode(); return [i.naturalWidth, i.naturalHeight]; }, src);
    if (kind === 'ipad') k.screen = Math.min(k.screen, Math.round(1960 * w / h)); // an 11-inch iPad is narrower: the same height, the same space below
    await page.setContent(`<!DOCTYPE html><html lang="${lang === 'zh' ? 'zh-Hans' : lang}"><style>${fonts}${zh}*{margin:0;box-sizing:border-box}
      body{width:${k.w}px;height:${k.h}px;overflow:hidden;background:radial-gradient(120% 70% at 50% 8%,${a},${b});font-family:B,Z,"PingFang SC","Noto Sans CJK SC","WenQuanYi Zen Hei",sans-serif}
      h1{position:absolute;top:0;left:0;right:0;height:${k.top}px;display:grid;place-content:center;text-align:center;white-space:pre;color:${ink};font-size:${k.font}px;line-height:1.2;font-weight:700;letter-spacing:-.02em}
      div{position:absolute;top:${k.top}px;left:50%;width:${k.screen + 2 * k.edge}px;transform:translateX(-50%);padding:${k.edge}px;background:#0c0e13;border-radius:${k.radius + k.edge}px;box-shadow:0 0 0 4px rgba(255,255,255,.22),0 60px 140px rgba(8,12,24,.45)}
      img{display:block;width:100%;border-radius:${k.radius}px}</style><h1></h1><div><img src="${src}">${status(kind, k, w / (kind === 'ipad' ? 2 : 3))}</div>`);
    await page.evaluate(async t => { const h = document.querySelector('h1').appendChild(document.createElement('span')); h.textContent = t; await document.fonts.ready; for (let s = parseFloat(getComputedStyle(h).fontSize); h.offsetWidth > innerWidth - 110 && s > 40; s -= 2) h.style.fontSize = s + 'px'; }, SCENES.find(s => s.name === name).say[lang]);
    await page.screenshot({ path: path.join(out, f.replace(/^\w+/, kind).replace('.png', '.jpg')), type: 'jpeg', quality: 94 }); await page.close();
  };
  const jobs = files.flatMap(f => f.startsWith('phone') ? [[f, 'phone'], [f, 'phone63']] : [[f, f.split('-')[0]]]);
  for (let i = 0; i < jobs.length; i += 4) await Promise.all(jobs.slice(i, i + 4).map(one));
  await browser.close(); console.log(jobs.length, 'pictures');
})();
