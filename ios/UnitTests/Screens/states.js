// Runs inside the page: every screen, panel and message the app can show, in every state, and an audit of each one.
self.RUN = (() => {
const q = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], w = ms => new Promise(r => setTimeout(r, ms)), G = () => __t.G, D = () => q('#dlg');
const until = async (f, ms = 45000) => { const t = Date.now(); while (!f()) { if (Date.now() - t > ms) throw Error('waited too long: ' + f); await w(60); } await w(120); };
const hash = async h => { if (location.hash === '#' + h) location.hash = 'x'; await w(60); location.hash = h; await w(260); };
const photo = async () => { await hash('photo'); q('#n-redo')?.click(); await w(120); }; // photos are kept: start again
const shut = async () => { if (D().open) D().close(); await w(60); };
const put = (i, kind, g = G()) => localStorage['rubik-kids-solve'] = JSON.stringify({ st0: g.st0, tl: g.tl, i, kind });
const seek = async i => { const s = q('#b-scrub'); s.value = i; s.dispatchEvent(new Event('input')); s.dispatchEvent(new Event('change')); await w(200); };
const guide = async (kind, i = 0) => { await hash('solve'); put(i, kind); await hash('home'); await hash('solve'); };
const HEX = { white: '#e9e9e6', yellow: '#e8cf1d', red: '#b3202a', orange: '#ee7420', green: '#129a4c', blue: '#1b4fae', black: '#24262b' }, NM = { U: 'yellow', D: 'black', F: 'green', B: 'blue', R: 'orange', L: 'red' };
const pic = async (cells, o = {}) => { const c = document.createElement('canvas'); c.width = 900; c.height = o.h || 1200; const x = c.getContext('2d'); x.fillStyle = '#b9ab98'; x.fillRect(0, 0, 900, c.height); if (cells) { x.translate(450, c.height / 2); x.rotate(.05); x.fillStyle = '#111'; x.beginPath(); x.roundRect(-300, -300, 600, 600, 26); x.fill(); const n = Math.sqrt(cells.length), z = 588 / n; cells.forEach((k, i) => { x.fillStyle = HEX[NM[k]]; x.beginPath(); x.roundRect(-294 + (i % n) * z + 6, -294 + Math.floor(i / n) * z + 6, z - 12, z - 12, 66 / n); x.fill(); }); } return new File([await new Promise(r => c.toBlob(r, 'image/jpeg', .92))], 'p.jpg', { type: 'image/jpeg' }); };
const sides = st => [...FACES].map(f => Photo.cells(f).map(i => K3.color(st, i)));
const upload = async l => { const d = new DataTransfer(); l.forEach(f => d.items.add(f)); const n = q('#n-file'); n.files = d.files; n.dispatchEvent(new Event('change', { bubbles: true })); await w(250); await until(() => !q('.busy'), 40000); await w(150); };
const FREE = { 'f-start': async () => { for (const k of ['played', 'free3', 'free4', 'free5', 'free6', 'best3', 'best4', 'best5', 'best6']) localStorage.removeItem('rubik-kids-' + k); await hash('home'); await hash('free'); }, 'f-turned': async () => { G().turn("U'"); await w(300); }, 'f-back': async () => { q('#f-back').click(); await w(200); q('#f-back').click(); await w(200); }, 'f-none': async () => { q('#f-next').click(); await w(200); q('#f-next').click(); await w(200); },
 'f-help-solved': async () => { q('#f-new').click(); await w(150); q('#f-help').click(); await w(100); }, 'f-easy': async () => { q('[data-m=easy]').click(); await until(() => !G().busy); }, 'f-mid': async () => { q('[data-m=mid]').click(); await until(() => !G().busy); }, 'f-full': async () => { q('[data-m=full]').click(); await until(() => !G().busy); }, 'f-behind': async () => { q('#f-flip').click(); await w(300); },
 'f-long': async () => { q('#f-flip').click(); G().ms = 4983000; for (let i = 0; i < 13; i++) { G().turn('RUFLD'[i % 5]); G().flush(); } G().past = [...Array(1204)].map((_, i) => 'RUFLD'[i % 5]).concat('R'); G().turn("U"); await w(500); }, 'f-drop': async () => { q('[data-m=easy]').click(); await w(250); }, 'f-kept': async () => { await shut(); await hash('home'); await hash('free'); if (G().past.length !== 1206) throw Error('free game lost ' + G().past.length); },
 'f-win': async () => { G().st = G().K.turn(G().K.solved, G().K.parse("R'")); G().turn('R'); await until(() => D().open, 5000); }, 'f-record': async () => { await shut(); G().level = 'full'; G().past = ["R'"]; G().ms = 61000; G().st = G().K.turn(G().K.solved, G().K.parse("R'")); G().turn('R'); await until(() => D().open, 5000); }, 'f-after': async () => { await shut(); await w(150); },
 'f-half': async () => { q('[data-m=full]').click(); await until(() => !G().busy); q('#f-help').click(); await until(() => G().id === 'solve', 20000); await seek(9); await hash('free'); q('#f-help').click(); await until(() => D().open); },
 'f-guide': async () => { q('#d-new').click(); await until(() => G().id === 'solve', 20000); const g = G(); if (!g.K.isSolved(g.K.run(g.st0, g.tl.map(x => x.t)))) throw Error('guide does not solve'); await w(200); } };
const foreign = (t, l) => { const o = [], has = (r, n) => { const m = t.match(r); if (m) o.push(n + ' in ' + l + ': ' + m[0].trim()); }; // words of another language left on the screen
  if (l !== 'zh') has(/.{0,12}[\u3000-\u9fff\uff00-\uffef].{0,12}/, 'Chinese'); else { has(/.{0,12}[a-z]{2,}.{0,12}/i, 'Latin words'); has(/[\u4e00-\u9fff][,.!?:;]|[，。！？：] /, 'Western punctuation'); }
  if (l !== 'vi') has(/.{0,12}[ạảãàầấẩẫăắằặẳẵọỏõôộổỗồốơờớợởỡẻẹẽêếềệểễụủũưựữừứịỉĩỳỷỵỹđ].{0,12}/i, 'Vietnamese');
  if (l !== 'en') has(/\b(the|your|turn|back|photo|side|again|close|done|solve|cube|hint|home)\b/i, 'English'); if (l !== 'es') has(/[¡¿ñ]|\b(el|los|las|cubo|giros?|capa|cara|para)\b/i, 'Spanish'); return o; };
const audit = () => { // what is wrong on the screen right now
  const o = [], dlg = D().open ? D() : null, root = dlg || document.body, W = innerWidth, H = innerHeight, vis = e => { const r = e.getBoundingClientRect(), c = getComputedStyle(e); return r.width > 0 && r.height > 0 && c.visibility !== 'hidden' && !e.closest('details:not([open]) > :not(summary)'); }, nm = e => (e.id ? '#' + e.id : e.tagName.toLowerCase() + '.' + e.className) + ' "' + (e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 24) + '"';
  if (document.documentElement.scrollWidth > W + 1) o.push('page wider than the screen'); const play = q('.play'); if (play && !dlg) { const p = q('.pan'); if (p && p.scrollHeight > p.clientHeight + 2) o.push('panel hides ' + (p.scrollHeight - p.clientHeight) + ' px'); if (document.documentElement.scrollHeight > H + 2) o.push('page scrolls ' + (document.documentElement.scrollHeight - H)); const cv = q('.play .cv').getBoundingClientRect(); if (cv.height < 170) o.push('cube area only ' + Math.round(cv.height) + ' high'); }
  if (dlg) { const r = dlg.getBoundingClientRect(); if (r.top < 0 || r.bottom > H || r.left < 0 || r.right > W) o.push('panel off the screen'); if (!q('#dlg .x')) o.push('panel without close'); if (dlg.scrollWidth > dlg.clientWidth + 1) o.push('panel scrolls sideways'); }
  const bs = [...root.querySelectorAll('button,summary,input:not([type=file])')].filter(vis), tx = [...root.querySelectorAll('p,h1,h2,h3,li,b,small,figcaption,span,button')].filter(e => vis(e) && e.textContent.trim());
  for (const b of bs) { const r = b.getBoundingClientRect(); if (r.height < (b.matches('.side') ? 32 : b.type === 'range' ? 36 : 40) && !b.closest('.path') || r.width < (b.closest('.path') ? 28 : 34)) o.push('small target ' + Math.round(r.width) + 'x' + Math.round(r.height) + ' ' + nm(b)); if (!(b.textContent.trim() || b.getAttribute('aria-label') || b.type === 'range')) o.push('no name ' + nm(b)); if (play && !dlg && (r.bottom > H + 1 || r.right > W + 1 && !b.closest('.strip') || r.left < -1)) o.push('off the screen ' + nm(b)); if (b.disabled && !b.closest('.shots')) o.push('grey button ' + nm(b)); }
  for (const e of tx) { if (e.matches('.side')) continue; const c = getComputedStyle(e); if (c.visibility !== 'hidden' && e.scrollWidth > e.clientWidth + 1 && c.display !== 'inline' && e.clientWidth) o.push('text cut ' + nm(e)); if (/^(BUTTON|P)$/.test(e.tagName) && e.scrollHeight > e.clientHeight + 3 && c.display !== 'inline') o.push('text cut below ' + nm(e)); if ([...e.childNodes].some(n => n.nodeType === 3 && n.data.trim()) && parseFloat(c.fontSize) < 12) o.push('tiny text ' + c.fontSize + ' ' + nm(e)); }
  for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) { const a = bs[i].getBoundingClientRect(), b = bs[j].getBoundingClientRect(); if (bs[i].contains(bs[j]) || bs[i].closest('.act.end') !== bs[j].closest('.act.end') || bs[i].closest('#top') && document.querySelector('.tm-pad.all') || bs[i].matches('.x') || bs[i].closest('.strip')) continue; if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2) o.push('overlap ' + nm(bs[i]) + ' and ' + nm(bs[j])); }
  for (const b of root.querySelectorAll('.say')) { if (!vis(b)) continue; const a = (b.closest('.pan') || b).getBoundingClientRect(); for (const e of b.querySelectorAll('p,h2,small')) { const g = document.createRange(); g.selectNodeContents(e); for (const r of g.getClientRects()) if (r.height && (r.top < a.top - 3 || r.bottom > a.bottom + 3)) { o.push('text out of its card ' + nm(e)); break; } } }
  if (q('.hero') && !dlg && q('details')) { const l = [...document.querySelectorAll('.hero .big')].at(-1).getBoundingClientRect(), d = q('details').getBoundingClientRect(); if (d.top - l.bottom < 8) o.push('no room under the last button ' + (d.top - l.bottom | 0)); }
  const X = q('#dlg .x'); if (dlg && X) { const a = X.getBoundingClientRect(); for (const e of dlg.querySelectorAll('h2,p,h3')) { const g = document.createRange(); g.selectNodeContents(e); for (const b of g.getClientRects()) if (dlg.scrollTop < 5 && Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0) { o.push('close button over ' + nm(e)); break; } } }
  const lum = s => { const m = s.match(/[\d.]+/g).map(Number), f = v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; return [.2126 * f(m[0]) + .7152 * f(m[1]) + .0722 * f(m[2]), m[3] ?? 1]; };
  for (const e of tx) { if (![...e.childNodes].some(n => n.nodeType === 3 && n.data.trim())) continue; const c = getComputedStyle(e); let p = e, bg = null, op = 1; for (let n = e; n; n = n.parentElement) op *= +getComputedStyle(n).opacity; while (p && !bg) { const s = getComputedStyle(p); if (s.backgroundImage !== 'none' && s.backgroundImage.includes('gradient')) { bg = s.backgroundImage.match(/rgba?\([^)]+\)/g); break; } const [, a] = lum(s.backgroundColor); if (a > .9) bg = [s.backgroundColor]; p = p.parentElement; } if (!bg) continue; const t = lum(c.color)[0], k = Math.min(...bg.map(b => { const l = lum(b)[0]; return (Math.max(t, l) + .05) / (Math.min(t, l) + .05); })), big = parseFloat(c.fontSize) >= 18.5 && +c.fontWeight >= 700 || parseFloat(c.fontSize) >= 24; if (k < (big ? 3 : 4.5)) o.push('weak contrast ' + k.toFixed(1) + ' ' + nm(e)); if (op < .5 && !e.closest('[aria-disabled=true],.shots,.busy')) o.push('faded text ' + nm(e)); }
  for (const c of root.querySelectorAll('canvas')) { if (!vis(c) || c.id === 'ph' || c.closest('.shots') || !c.width) continue; const x = c.getContext('2d'), a = c.width, b = c.height, d = x.getImageData(0, 0, a, b).data; let m = 0; const at = (i, j) => d[(j * a + i) * 4 + 3]; for (let i = 0; i < a; i++) m = Math.max(m, at(i, 0), at(i, b - 1)); for (let j = 0; j < b; j++) m = Math.max(m, at(0, j), at(a - 1, j)); if (m > 130) o.push('picture cut off ' + (c.id || c.parentElement.className) + ' ' + c.offsetWidth); }
  const t = root.innerText; if (/\{[a-zA-Z]\}|undefined|NaN|\[object|null/.test(t)) o.push('broken text ' + t.match(/.{0,20}(\{[a-zA-Z]\}|undefined|NaN|\[object|null).{0,20}/)[0]); o.push(...foreign(t.replace(/Tiếng Việt|English|简体中文|Español|Rubik Self Study|中文|DNF|\b\d?[RLUDFB]w[2’'′]?/g, ''), document.documentElement.lang.slice(0, 2)));
  return [...new Set(o)];
};
const S = {
 'home-new': async () => { localStorage.removeItem('rubik-kids-solve'); await hash('home'); },
 'home-saved': async () => { await guide('photo', 30); await hash('home'); },
 'home-fold': async () => { await hash('home'); q('.map summary').click(); await w(150); q('.map').scrollIntoView(); await w(150); },
 'home-fold2': async () => { q('.lets').scrollIntoView(); await w(150); },
 'home-fold3': async () => { scrollTo(0, 1e6); await w(150); },
 'drop': async () => { await guide('photo', 30); await hash('home'); q('#m-scr').click(); await w(300); },
 'colours': async () => { await hash('home'); q('#t-col').click(); await w(300); },
 'lang': async () => { await shut(); q('#t-lang').click(); await w(250); }, 'colours2': async () => { await shut(); q('#t-col').click(); await w(200); },
 'colours-end': async () => { D().scrollTop = 1e5; await w(150); },
 'colours-white': async () => { q('[data-b=white]').click(); await w(200); D().scrollTop = 0; await w(100); },
 'colours-back': async () => { q('[data-b=black]').click(); await w(150); await shut(); },
 'kids': async () => { await hash('kids'); }, 'kids-fold': async () => { q('.map summary').click(); await w(150); scrollTo(0, 1e6); await w(150); },
 'colors': async () => { await hash('colors'); await w(200); },
 'colors-wrong': async () => { const h = __t.view.hits.find(h => NAMES[COL()[K3.color(G().st, h.i)]][LANG()] !== q('#p-word').textContent.trim()); G().tap(h); await w(200); },
 'colors-wrong2': async () => { await w(1300); const h = __t.view.hits.find(h => NAMES[COL()[K3.color(G().st, h.i)]][LANG()] !== q('#p-word').textContent.trim()); G().tap(h); await w(1500); },
 'colors-right': async () => { const h = __t.view.hits.find(h => NAMES[COL()[K3.color(G().st, h.i)]][LANG()] === q('#p-word').textContent.trim()); G().tap(h); await w(200); },
 'colors-win': async () => { await w(2200); G().n = 7; const h = __t.view.hits.find(h => NAMES[COL()[K3.color(G().st, h.i)]][LANG()] === q('#p-word').textContent.trim()); G().tap(h); await until(() => D().open, 5000); },
 'colors-after': async () => { await shut(); await w(200); }, 'colors-replay': async () => { q('#c-say').click(); await w(300); if (G().n) throw Error('the game did not start again'); },
};
for (const g of ['turns', 'h1', 'h2', 'h3']) Object.assign(S, {
 [g]: async () => { await hash(g); await until(() => !G().mixing && !__t.anim, 6000); },
 [g + '-win']: async () => { await seek(G().tl.length - 1); if (!G().arrow) q('#b-go').click(); await w(150); q('#b-go').click(); await until(() => D().open, 6000); },
 [g + '-after']: async () => { await shut(); await w(150); },
});
Object.assign(S, {
 'h2-hint': async () => { await hash('h2'); await until(() => !G().mixing, 6000); q('#b-go').click(); await w(250); },
 'scr0': async () => { localStorage.removeItem('rubik-kids-solve'); await hash('solve'); await until(() => !G().mixing, 8000); },
 'photo0': async () => { await guide('photo', 0); }, 'photo0-lost': async () => { q('#b-lost').click(); await w(300); }, 'photo0-first': async () => { await shut(); q('#b-back').click(); await w(150); },
 'photo-mid-lost': async () => { await guide('photo', 40); q('#b-lost').click(); await w(300); },
 'photo-last-lost': async () => { await shut(); await seek(G().tl.length - 1); q('#b-lost').click(); await w(300); },
});
for (let s = 0; s < 8; s++) S['stage' + (s + 1)] = async () => { if (s === 0) for (let k = 0; k < 20; k++) { await shut(); await hash('home'); localStorage.removeItem('rubik-kids-solve'); await guide('scr', 0); if (new Set(G().tl.map(x => x.s)).size === 8) break; } let i = G().tl.findIndex(x => x.s === s); if (i < 0) i = 0; await seek(i + Math.min(3, G().tl.filter(x => x.s === s).length - 1)); };
Object.assign(S, {
 'stage-done': async () => { const i = G().tl.findIndex((x, k) => x.s === 2 && G().tl[k + 1]?.s === 3) ; await seek(i < 0 ? 5 : i); q('#b-go').click(); await until(() => !__t.anim, 4000); await w(150); },
 'double': async () => { const i = G().tl.findIndex((x, k) => k && G().tl[k + 1]?.t === x.t && G().tl[k + 1]?.c === x.c); await seek(i < 0 ? 5 : i); },
 'whole': async () => { const i = G().tl.findIndex(x => /[xyz]/.test(x.t)); await seek(i < 0 ? 0 : i); },
 'arrow-off': async () => { await seek(12); q('#b-arrow').click(); await w(200); }, 'arrow-off-hint': async () => { q('#b-go').click(); await w(200); }, 'arrow-on': async () => { q('#b-arrow').click(); await w(150); },
 'film': async () => { q('#b-film').click(); await w(500); }, 'film-off': async () => { q('#b-film').click(); await w(500); },
 'speed': async () => { q('#b-speed').click(); await w(150); }, 'speed2': async () => { q('#b-speed').click(); await w(150); }, 'speed3': async () => { q('#b-speed').click(); await w(100); },
 'last': async () => { await seek(G().tl.length - 1); }, 'win-scr': async () => { q('#b-go').click(); await until(() => D().open, 6000); }, 'after-scr': async () => { await shut(); await w(150); },
 'end-lost': async () => { await guide('photo', 40); await seek(G().tl.length); q('#b-lost').click(); await w(300); },
 'win-photo': async () => { await shut(); await guide('photo', 40); await seek(G().tl.length - 1); q('#b-go').click(); await until(() => D().open, 6000); }, 'after-photo': async () => { await shut(); await w(150); },
 'p-start': async () => { await photo(); },
 'p-nocam': async () => { G().P.say = 'noCam'; __t.photoScreen(G().P); await w(150); },
 'p-one': async () => { await photo(); self.ST = K3.run(K3.solved, "R U F' L2 D B' R U2 L F D' R2 B U' L' F".split(' ').flatMap(m => m.endsWith('2') ? [m[0], m[0]] : [m])); self.SD = sides(ST); await upload([await pic(SD[2])]); },
 'p-miss': async () => { await upload([await pic(null)]); },
 'p-four': async () => { await photo(); await upload(await Promise.all([2, 0, 1, 3].map(i => pic(SD[i])))); },
 'p-left': async () => { G().P.say = 'photoLeft'; __t.photoScreen(G().P); await w(150); },
 'p-left-tip': async () => { G().P.tip = 'photoOne'; G().P.say = 'photoNeed'; G().P.gone ||= ['red', 'blue']; __t.photoScreen(G().P); await w(150); },
 'p-busy': async () => { G().P.say = 'photoBusy'; G().P.tip = ''; __t.photoScreen(G().P); await w(150); },
 'p-ready': async () => { await photo(); await upload(await Promise.all([2, 0, 1, 3, 4, 5].map(i => pic(SD[i])))); await until(() => q('#n-go'), 30000); await w(300); },
 'p-side': async () => { q('#n-side').click(); await w(800); }, 'p-flip': async () => { q('#n-flip').click(); await w(800); },
 'p-fix': async () => { q('.shots button').click(); await w(300); },
 'p-fix-cell': async () => { G().P.cell = 1; __t.photoScreen(G().P); await w(200); },
 'p-fix-wrong': async () => { const b = $$('.pal button').find(b => b.dataset.f !== G().P.res.grids[G().P.k][1]); b.click(); await w(250); },
 'p-bad': async () => { q('#n-ok').click(); await w(300); },
 'p-corners': async () => { await photo(); for (let k = 0; k < 3; k++) await upload([await pic(null)]); },
 'p-again': async () => { await photo(); await upload(await Promise.all([2, 0, 1, 3, 4, 5].map(i => pic(SD[i])))); await until(() => q('#n-go'), 30000); const P = G().P; Object.assign(P, { res: null, redo: 2, mid: 'orange', say: 'photoAgain', tip: 'tipbright' }); __t.photoScreen(P); await w(200); },
 'p-again-dark': async () => { Object.assign(G().P, { tip: 'tipdark' }); __t.photoScreen(G().P); await w(150); },
 'p-other': async () => { Object.assign(G().P, { say: 'photoOther', tip: '' }); __t.photoScreen(G().P); await w(150); },
 'p-stuck': async () => { __t.photoScreen({ list: [], mode: 'take', say: 'photoStuck' }); await w(150); }, 'p-broken': async () => { __t.photoScreen({ list: [], mode: 'take', say: 'photoBroken' }); await w(150); }, 'p-more': async () => { __t.photoScreen({ list: [], mode: 'take', say: 'photoMore' }); await w(150); },
 'p-pick': async () => { await photo(); const s = sides(K3.run(K3.solved, ['R', 'L', "R'"])); await upload(await Promise.all(s.map(x => pic(x)))); await until(() => q('.which') || q('#n-go') || G().P.say, 30000); await w(200); },
 'p-solved': async () => { await photo(); await upload(await Promise.all(sides(K3.solved).map(x => pic(x)))); await until(() => q('#n-rnd'), 30000); },
 'p-kept': async () => { await photo(); await upload(await Promise.all([2, 0, 1].map(i => pic(SD[i])))); await hash('home'); await hash('photo'); if (!/thiếu|missing|left to|还差|还缺|falta/i.test(q('#p-say').textContent)) throw Error('photos not kept'); },
 'p-live': async () => { await photo(); if (!navigator.mediaDevices?.getUserMedia || !self.CAMERA) return; q('#n-cam').click(); await until(() => q('#vid')?.videoWidth, 8000); await w(300); },
});
Object.assign(S, FREE);
const COL = () => __t.col, LANG = () => ['vi', 'en', 'zh', 'es'].indexOf(document.documentElement.lang.slice(0, 2));
const still = () => Promise.race([w(1500), Promise.all(document.getAnimations().filter(a => a.effect?.getTiming().iterations !== Infinity).map(a => a.finished.catch(() => 0)))]); // nothing is judged while it fades in
return { FREE, pic, upload, S, audit, until, w, hash, shut, seek, names: Object.keys(S), go: async k => { try { await S[k](); await still(); return { k, bad: audit() }; } catch (e) { return { k, bad: ['STATE FAILED ' + e.message.slice(0, 160)] }; } } };
})();

// the timer
(() => { const q = s => document.querySelector(s), { w, hash, shut, until } = RUN, pad = t => q('#tm-pad').dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, pointerId: 1 }));
const set = (n, days, kind = 0) => { const l = [], now = new Date(); for (let d = days - 1; d >= 0; d--) for (let i = 0; i < 4 + d % 4; i++) l.push([(n === 3 ? 30000 : 300000) + d * 1500 * (n - 2) + (i * 7919 + d * 104729) % 9000 * (n - 2), i === 2 && d === 1 ? 2 : i === 1 ? 1 : 0, new Date(now.getFullYear(), now.getMonth(), now.getDate() - d, 0, i + 1).getTime(), Cube.of(n).scramble(n * 9).join(' '), kind]); localStorage['rubik-kids-times' + n] = JSON.stringify(l); };
const open = async (n, kind = 0) => { await shut(); await hash('home'); await hash('timer'); if (q('.tm-seg [data-k="' + kind + '"]').getAttribute('aria-pressed') === 'false') q('.tm-seg [data-k="' + kind + '"]').click(); q('.tm-seg [data-n="' + n + '"]').click(); await w(150); }, hold = async (ms = 360) => { pad('pointerdown'); await w(ms); };
const TM = { 'tm-first': async () => { for (const n of [3, 4, 5, 6]) localStorage.removeItem('rubik-kids-times' + n); await open(3); }, 'tm-hold': async () => { await hold(60); }, 'tm-ready': async () => { await w(320); }, 'tm-run': async () => { pad('pointerup'); await w(1700); }, 'tm-one': async () => { pad('pointerdown'); pad('pointerup'); await w(650); }, 'tm-gone': async () => { q('[data-a=del]').click(); await w(100); }, 'tm-short': async () => { await hold(100); pad('pointerup'); await w(100); },
 'tm-look': async () => { q('#tm-look').click(); await hold(50); pad('pointerup'); await w(150); }, 'tm-look-off': async () => { q('#tm-x').click(); await w(100); }, 'tm-record': async () => { q('#tm-look').click(); set(3, 12); await open(3); await hold(); pad('pointerup'); await w(1600); pad('pointerdown'); await w(150); }, 'tm-days': async () => { set(3, 12); await open(3); }, 'tm-tip': async () => { q('.tm-plot').scrollIntoView({ block: 'center' }); const r = q('.tm-plot').getBoundingClientRect(); q('.tm-plot').dispatchEvent(new PointerEvent('pointermove', { clientX: r.left + r.width * .4, clientY: r.top + 40 })); await w(100); },
 'tm-list': async () => { q('#tm-all').click(); await w(150); q('.tm-list summary').click(); await w(100); }, 'tm-list-off': async () => { q('.tm-list [data-a=del]').click(); await w(100); }, 'tm-steps': async () => { await shut(); q('#tm-steps').click(); await w(100); }, 'tm-steps-end': async () => { for (let i = 0; i < 25; i++) q('#tm-next').click(); await w(100); }, 'tm-4': async () => { await open(4); }, 'tm-5': async () => { await open(5); }, 'tm-6': async () => { set(6, 9); await open(6); }, 'tm-6-steps': async () => { q('#tm-steps').click(); await w(80); }, 'tm-6-list': async () => { await shut(); q('#tm-all').click(); await w(80); q('.tm-list summary').click(); await w(80); }, 'tm-screen': async () => { await open(3, 1); }, 'tm-screen-days': async () => { set(3, 5, 1); await open(3, 1); },
 'tm-win': async () => { q('#tm-play').click(); await until(() => G().id === 'free' && !G().busy && G().level === 'full'); const g = G(); g.on = true; g.ms = 1234560; g.st = g.K.turn(g.K.solved, g.K.parse("R'")); g.turn('R'); await until(() => q('#dlg').open, 5000); }, 'tm-back': async () => { q('#w-all').click(); await w(250); } };
const G = () => __t.G; for (const k in TM) RUN.names.push(k); Object.assign(RUN.S, TM); })();
