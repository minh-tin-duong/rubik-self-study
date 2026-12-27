{
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const app = $('#app'), dlg = $('#dlg'), calm = matchMedia('(prefers-reduced-motion:reduce)');
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('rubik-kids-' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('rubik-kids-' + k, JSON.stringify(v)); } catch { } } };
const STD = { U: 'yellow', D: 'white', F: 'green', B: 'blue', R: 'orange', L: 'red' };
const firstLang = () => { try { if (Object.keys(localStorage).some(k => k.startsWith('rubik-kids-'))) return 0; } catch { } for (const l of navigator.languages || [navigator.language || '']) { const i = LANGS.findIndex(x => l.toLowerCase().split(/[-_]/)[0] === x.code); if (i >= 0) return i; } return 1; }; // the first visit follows the device, English when it speaks none of the four; earlier users who never chose keep Vietnamese, the language the app used to open in
let lang = store.get('lang', null) ?? firstLang(), sound = store.get('sound', true), col = store.get('col', STD), done = store.get('done', {}), speed = store.get('speed', 1), size = store.get('size', 3); if (![3, 4, 5, 6].includes(size)) size = 3; setBody(store.get('body', 'black')); store.set('lang', lang);
const an = s => s.replace(/\ba (?=orange\b)/g, 'an ');
if (!LANGS[lang]) lang = 1; const code = () => LANGS[lang].code, sp = () => lang === 2 ? '' : ' '; // Chinese has no space between sentences
const L = a => a[lang], name = f => NAMES[col[f]][lang], fem = (w, e) => e ? w.replace(/o\b/g, 'a') + (e === 'as' ? /l$/.test(w) ? 'es' : 's' : '') : w, // Spanish colours agree with their noun: {Da} blanca, {Das} blancas
  fill = s => an(s.replace(/\{([UDFBLR])(as?)?\}/g, (_, f, e) => fem(name(f), e))), T = (k, v = {}) => fill(L(UI[k]).replace(/\{([ncrt])(as?)?\}/g, (_, x, e) => fem(String(v[x]), e)));
const steps = n => n > 3 ? [...BIG, ...STAGES] : STAGES, label = n => lang === 2 ? '三四五六'[n - 3] + '阶' : `${n}x${n}`, kub = () => G?.K || K3, slot = n => n > 3 ? 'solve' + n : 'solve'; // each size keeps its own cube

/* ---------- voice and sound ---------- */
let voices = [], cloud = null, ac = null, said = null, queued = null, ends = 0;
const loadVoices = () => voices = self.speechSynthesis?.getVoices() || []; loadVoices(); self.speechSynthesis?.addEventListener?.('voiceschanged', loadVoices);
self.claude?.use?.('tts').then(t => cloud = t).catch(() => { });
let touched = false; const touch = () => { touched = true; if (sound) try { audio(); bankFor(code()); } catch { } }; for (const e of ['pointerup', 'keydown', 'click']) addEventListener(e, touch, true);
const voiceFor = code => { const list = voices.filter(v => v.lang.toLowerCase().startsWith(code) && !/hk|hant|yue/i.test(v.lang)), rank = v => (/^zh.tw/i.test(v.lang) ? 3 : 0) + (/premium|enhanced|natural|neural|siri/i.test(v.name + v.voiceURI) ? 0 : v.localService ? 1 : 2); return list.sort((a, b) => rank(a) - rank(b))[0]; };
// Text is read phrase by phrase, one utterance each, so pauses fall only where the punctuation is.
// A phrase that has started is allowed to finish: cutting it off for the next one sounds jerky.
// Only the newest waiting text is kept. A long text, or anything urgent, gives way after a short breath.
const phrases = s => [...s.replace(/[“”]/g, '').matchAll(/([^.,!?:¡¿。，！？：、]+)([.,!?:。，！？：、]*)/g)].map(m => [m[1].trim(), /[.!?。！？]/.test(m[2]) ? 380 : 190]).filter(p => p[0]);
const audio = () => { if (!ac) { try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { } ac = new (self.AudioContext || self.webkitAudioContext)(); } ac.resume(); return ac; };
const beat = () => lang === 2 ? 210 : 62; // roughly how long one letter takes to say
const banks = {}; // recorded clips: one sound file per language and an index of where each phrase sits
const V = document.currentScript?.src.split('?')[1] || '', raw = {}, load = code => raw[code] ||= Promise.all([fetch(`voice/${code[2] ? 'big' : 'index'}.json?${V}`).then(r => r.json()), fetch(`voice/${code}.mp3?${V}`).then(r => r.ok ? r.arrayBuffer() : Promise.reject())]); // fetched ahead, so the first line is not late
const bank = code => banks[code] ||= load(code).then(([i, b]) => new Promise((ok, no) => audio().decodeAudioData(b, ok, no)).then(buf => ({ at: i[code], buf }))).catch(() => { delete raw[code]; setTimeout(() => delete banks[code], 5000); return null; });
const bankFor = code => Promise.all([bank(code), kub().n > 3 ? bank(code + '-big') : null]); // the lines for bigger cubes are in a file of their own
const stopSound = () => { const c = said?.clip; if (c) { c.onended = null; try { c.stop(); } catch { } } self.speechSynthesis?.cancel(); cloud?.stop?.(); };
function speak(text, long, now) {
  const wait = () => ends = performance.now() + (long ? Math.min(6500, 700 + text.length * beat()) : 0);
  if (!sound || !touched) return void wait();
  if (said) { queued = [text, long]; if ((said.long || now) && !said.cut) { said.cut = true; stopSound(); setTimeout(next, 160, said); } return; }
  const at = code(), me = said = { long }, parts = phrases(text);
  const live = () => said === me && !me.cut, timeout = new Promise(r => setTimeout(r, 4500, null));
  Promise.race([bankFor(at), timeout]).then(all => {
    const find = t => all?.find(b => b?.at[t.toLowerCase()]);
    if (!live()) return; const v = voiceFor(at), clips = parts.every(([t]) => find(t));
    if (!clips && !v) { if (!cloud) { said = null; return void wait(); } me.cap = setTimeout(next, 4000 + text.length * beat() * 2.1, me); return void cloud.speak(text, { language: at }).catch(() => { }).then(() => me.cut || next(me)); }
    (function part(k) {
      if (!live()) return; if (k >= parts.length) return next(me);
      let over = false; const [t, gap] = parts[k], end = () => { if (over) return; over = true; clearTimeout(me.cap); setTimeout(part, k + 1 < parts.length ? gap : 0, k + 1); };
      if (clips) { const b = find(t), [at, len] = b.at[t.toLowerCase()], c = me.clip = audio().createBufferSource(); c.buffer = b.buf; c.connect(ac.destination); c.onended = end; me.cap = setTimeout(end, len * 1000 + 700); c.start(0, at, len + .05); return; }
      const u = me.u = new SpeechSynthesisUtterance(t); u.voice = v; u.lang = v.lang; u.rate = .95; u.onend = u.onerror = end; me.cap = setTimeout(end, 2500 + t.length * beat() * 2.1); // some browsers never report the end
      speechSynthesis.speak(u);
    })(0);
  });
}
function next(me) { if (said !== me) return; clearTimeout(me.cap); said = null; const q = queued; queued = null; if (q) speak(...q); }
const quiet = () => !said && performance.now() >= ends;
const hush = () => { queued = null; ends = 0; stopSound(); if (said) { clearTimeout(said.cap); said = null; } };
function beep(...notes) { if (!sound || !touched) return; try { audio(); notes.forEach((f, i) => { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i * .11; o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(.16, t); g.gain.exponentialRampToValueAtTime(.001, t + .2); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + .22); }); } catch { } }

/* ---------- small pictures ---------- */
const IC = { grow: '<path d="M14 4h6v6M20 4l-6.5 6.5M10 20H4v-6M4 20l6.5-6.5"/>', shrink: '<path d="M20 10h-6V4M14 10l6.5-6.5M4 14h6v6M10 14l-6.5 6.5"/>', left: '<path d="M15 5l-7 7 7 7"/>', gear: '<g stroke-width="2.1"><circle cx="12" cy="12" r="3.1"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-2.82 1.18V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 7.18 19.73l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0-1.18-2.81H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.27 7.180l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 10 3.090V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 2.820 1.180l.06-.06a2 2 0 0 1 2.830 2.830l-.06.06A1.65 1.65 0 0 0 20.910 10H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.510 1z"/></g>', bin: '<path d="M4.5 7h15M9.5 7V4.5h5V7M6.500 7l.9 12.5h9.2L17.5 7M10.3 10.5V16M13.7 10.5V16"/>', next: '<path d="M9 5l7 7-7 7"/>', hand: '<path d="M9 11V5a1.6 1.6 0 0 1 3.2 0v5M12.2 10V8.6a1.6 1.6 0 0 1 3.2 0V11M15.4 10.4a1.6 1.6 0 0 1 3.2 0V15c0 3.6-2.2 6-5.6 6-2.6 0-4-1-5.3-3L4.9 13.700a1.600 1.600 0 0 1 2.700-1.700L9 14" stroke-width="2.200"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>', tick: '<path d="M5 13l5 5L20 7"/>', globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3q-8 9 0 18M12 3q8 9 0 18"/>', mix: '<path d="M3 7h4c5 0 5 10 10 10h4M18 14l3 3-3 3M3 17h4c1.5 0 2.5-1 3.3-2.3M13.5 9.5C14.4 8 15.5 7 17 7h4M18 4l3 3-3 3"/>', cam: '<path d="M4 8h4l1.5-3h5L16 8h4v11H4z"/><circle cx="12" cy="13" r="3.3"/>', up: '<path d="M12 16V5M7 10l5-5 5 5M4 19h16"/>', home: '<path d="M3 12 12 4l9 8M6 10v10h12V10"/>', on: '<path d="M4 9v6h4l5 4V5L8 9zM16 9q2 3 0 6M19 6q4 6 0 12"/>', off: '<path d="M4 9v6h4l5 4V5L8 9zM17 9l5 6M22 9l-5 6"/>', back: '<path d="M10 5 3 12l7 7M4 12h17"/>', again: '<path d="M19 12a7 7 0 1 1-2-5M18 2v6h-6"/>', play: '<path d="M7 4v16l13-8z" fill="currentColor"/>', pause: '<path d="M8 5v14M16 5v14" stroke-width="5"/>', speed: '<path d="M4 17a9 9 0 1 1 16 0M12 15l4-6"/>', arrow: '<path d="M4 18Q5 7 18 7M13 2l6 5-6 5"/>', bulb: '<path d="M9 18h6M10 21h4M8 14a6 6 0 1 1 8 0l-1 2H9z"/>' };
const ic = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[k]}</svg>`;
function pictBig(t, cls, n) { // the same picture for more layers
  const m = Cube.of(n).parse(t), z = 51 / n, whole = m.layers.length === n, on = (r, c) => m.a === 2 || m.layers.includes(m.a ? n - 1 - r : c), at = 4.5 + ((m.layers[0] + m.layers.at(-1) + 1) / 2) * z, pos = m.a === 2 || whole ? 30 : m.a ? 60 - at : at, k = m.a === 2 ? m.q > 0 ? 'F' : "F'" : '';
  let g = ''; for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) g += `<rect x="${(5 + c * z).toFixed(1)}" y="${(5 + r * z).toFixed(1)}" width="${(z - 1.4).toFixed(1)}" height="${(z - 1.4).toFixed(1)}" rx="${n > 4 ? 2 : 3}" fill="${on(r, c) ? '#f0246f' : '#ccd2db'}"/>`;
  const up = m.q > 0, d = k ? up ? 'M15 40A18 18 0 1 1 45 40' : 'M45 40A18 18 0 1 0 15 40' : m.a ? up ? `M50 ${pos}H14` : `M10 ${pos}h36` : up ? `M${pos} 50V14` : `M${pos} 10v36`, [hx, hy, a] = k ? up ? [44, 41, 125] : [16, 41, 55] : m.a ? up ? [12, pos, 180] : [48, pos, 0] : up ? [pos, 12, -90] : [pos, 48, 90];
  return `<svg class="${cls}" viewBox="0 0 60 60" role="img" aria-label="${L(moveText(t, n))}"><rect width="60" height="60" rx="12" fill="#12151c"/>${g}<path d="${d}" fill="none" stroke="#12151c" stroke-width="8" stroke-linecap="round" opacity=".35"/><path d="${d}" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/><path d="M8 0-5-9v18z" fill="#fff" transform="translate(${hx} ${hy}) rotate(${a})"/></svg>`;
}
function pict(t, cls = '', n = 3) { // front view of the cube with the turning part coloured
  if (n > 3) return pictBig(t, cls, n);
  const k = t[0], p = t.endsWith("'"), on = (r, c) => k === 'R' ? c === 2 : k === 'L' ? c === 0 : k === 'U' ? r === 0 : k === 'D' ? r === 2 : true;
  let g = ''; for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) g += `<rect x="${5 + c * 17}" y="${5 + r * 17}" width="16" height="16" rx="4" fill="${on(r, c) ? '#f0246f' : '#ccd2db'}"/>`;
  const line = { R: 'M47 50V14', "R'": 'M47 10v36', L: 'M13 10v36', "L'": 'M13 50V14', U: 'M50 13H14', "U'": 'M10 13h36', D: 'M10 47h36', "D'": 'M50 47H14', y: 'M50 30H14', "y'": 'M10 30h36', F: 'M15 40A18 18 0 1 1 45 40', "F'": 'M45 40A18 18 0 1 0 15 40', B: 'M45 40A18 18 0 1 0 15 40', "B'": 'M15 40A18 18 0 1 1 45 40' }[t];
  const [hx, hy, a] = { R: [47, 12, -90], "R'": [47, 48, 90], L: [13, 48, 90], "L'": [13, 12, -90], U: [12, 13, 180], "U'": [48, 13, 0], D: [48, 47, 0], "D'": [12, 47, 180], y: [12, 30, 180], "y'": [48, 30, 0], F: [44, 41, 125], "F'": [16, 41, 55], B: [16, 41, 55], "B'": [44, 41, 125] }[t];
  return `<svg class="${cls}" viewBox="0 0 60 60" role="img" aria-label="${L(MOVES[t])}"><rect width="60" height="60" rx="12" fill="#12151c"/>${g}<path d="${line}" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/><path d="M8 0-5-9v18z" fill="#fff" transform="translate(${hx} ${hy}) rotate(${a})"/></svg>`;
}
const rel = (s, id, K = kub(), lit) => { // the pieces a step is about; the others are drawn grey
  const { f, type: ty, c } = K.pos[id]; if (K.n > 3) { if (s < 4) return ty === 'm' && (s === 2 && lit ? lit.includes(f) : s > 1 || f === 'D' || s === 1 && f === 'U') || ty === 'e' && s === 3; s -= 4; }
  const g = K.groups[c], has = f => g.some(i => K.pos[i].f === f); return ty === 'm' || s > 3 || (ty === 'e' && has('D')) || (s > 1 && ty === 'c' && has('D')) || (s > 2 && ty === 'e' && !has('U'));
};
const TOP = [...FIN, ...FIN, 'U', ...FIN, ...FIN, ...FIN, ...FIN, "U'"], PIC = [A('F F R R B B L L'), [], [], [], [...CYCLE, ...TOP, ...SUNE], CYCLE, TOP, []]; // how the cube looks when each step begins or ends
const still = (cv, o, v = {}) => { const w = new View(cv, { flat: true, zoom: 1.12, ...v }); w.draw({ cube: K3, st: K3.solved, col, ...o }); return w; };
const BACK = { yaw: Math.PI - .52, pitch: -.5, dy: .02 }; // straight from behind: the three sides the first picture does not show
const show = html => { dlg.innerHTML = `<button class="x" aria-label="${T('shut')}">${ic('x')}</button>${html}`; $('.x').onclick = () => dlg.close(); if (!dlg.open) dlg.showModal(); under(); }; // every panel can be closed
const under = () => $('.act.end', dlg)?.classList.toggle('more', dlg.scrollHeight - dlg.clientHeight - dlg.scrollTop > 30); // something lies under the button: a small arrow says so
const picStage = (cv, i, K = K3) => { const j = K.n > 3 ? i - 4 : i; still(cv, { cube: K, st: K.run(K.solved, PIC[j] || (i ? [] : ['x', 'x'])), rel: id => rel(i, id, K) }, j > 0 && j < 3 ? { pitch: -.5, dy: .02 } : {}); };

/* ---------- the stage: one live cube ---------- */
let G = null, view = null, anim = null, raf = 0, bits = [];
const ease = k => k < .5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2;
function frame(t) {
  raf = 0; if (!view?.cv.isConnected) { view = null; return; }
  let turn = null;
  if (anim) { const k = Math.min(1, (t - anim.t0) / anim.ms); turn = { a: anim.a, layers: anim.layers, ang: anim.from + (anim.to - anim.from) * ease(k) }; if (k >= 1) { const f = anim.end; anim = null; turn = null; f(); if (anim) turn = { a: anim.a, layers: anim.layers, ang: anim.from }; } }
  else if (G?.drag?.live) turn = { a: G.drag.a, layers: G.drag.layers, ang: G.drag.ang };
  if (view.goal) for (const k of ['yaw', 'pitch']) { const d = view.goal[k] - view[k]; view[k] += calm.matches ? d : d * .18; if (Math.abs(d) < .004) view[k] = view.goal[k]; }
  if (G?.idle && !calm.matches) view.yaw = -.5 + Math.sin(t / 1900) * .28;
  if (view) view.draw({ cube: kub(), st: G.st, col, turn, t, still: calm.matches, ...(G.look ? G.look(!!turn) : {}) });
  if (bits.length && view) { const x = view.x; bits = bits.filter(b => b.y < view.h + 20); for (const b of bits) { b.x += b.vx; b.y += b.vy; b.vy += .12; b.r += b.w; x.save(); x.globalAlpha = Math.max(0, Math.min(1, Math.min(b.x, view.w - b.x, view.h - b.y) / 24)); x.translate(b.x, b.y); x.rotate(b.r); x.fillStyle = b.c; x.fillRect(-7, -7, 14, 14); x.restore(); } }
  raf = requestAnimationFrame(frame);
}
const wake = () => { if (!raf) raf = requestAnimationFrame(frame); };
const party = () => { if (calm.matches || !view) return; const c = ['U', 'D', 'F', 'R', 'L', 'B'].map(f => PAINT[col[f]]); for (let i = 0; i < 90; i++) bits.push({ x: view.w * Math.random(), y: -20 - Math.random() * view.h * .5, vx: Math.random() * 2 - 1, vy: 1 + Math.random() * 3, r: 0, w: Math.random() * .3 - .15, c: pick(c) }); };
function animate(tok, ms, from, end) { const m = kub().parse(tok); anim = { a: m.a, layers: m.layers, from, to: m.q * Math.PI / 2, ms: calm.matches ? 1 : ms, t0: performance.now(), end }; }

/* ---------- a game or a guide is a timeline of turns ---------- */
// tl item: {t: token, s: stage or -1, k: chunk kind, c: chunk number, hero}
const SPEED = [[1300, 1000], [750, 520], [380, 160]], CAP = [9000, 3000, 500]; // CAP: how long a film waits for the voice
const GAMES = ['colors', 'turns', 'h1', 'h2', 'h3']; // the lessons of the Practice tab
let cno = 0;
const toItems = (plan, s) => plan.flatMap(c => { cno++; return c.m.map(t => ({ t, s, k: c.k, c: cno, hero: c.hero, ...c.lift && { lift: 1 }, ...c.g !== undefined && { g: c.g }, ...c.col && { col: c.col } })); });
function build(id, kind) {
  const g = { id, i: 0, arrow: true, st0: K3.solved, tl: [] }; const n = +id[1];
  if (id === 'turns') g.tl = ['R', "R'", 'L', "L'", 'U', "U'", 'D', "D'", 'F', "F'", 'y', "y'"].map(t => ({ t, s: -1, c: ++cno }));
  else if (id[0] === 'h') { const m = mix(n, n < 2 ? 'RLUF' : 'RLUDF'); g.st0 = K3.run(K3.solved, m); g.tl = K3.inv(m).map(t => ({ t, s: -1, c: 0 })); g.arrow = false; }
  else { // the guide: the whole way home for one cube, in eight steps
    const way = kind.st ? null : mix(20), st = kind.st || K3.run(K3.solved, way); g.st0 = st; g.way = way; g.kind = kind.k; g.stages = true;
    solveAll(st).forEach((p, i) => g.tl.push(...toItems(p, i)));
  }
  return g;
}
function bigGuide({ st0, way, plan, kind = 'scr' }) { const g = { id: 'solve', i: 0, arrow: true, st0, way, kind, stages: true, tl: [] }; plan.forEach((p, i) => g.tl.push(...toItems(p, i))); return g; }
const stateAt = i => kub().run(G.st0, G.tl.slice(0, i).map(x => x.t));
const cur = () => G.tl[G.i];
const litUp = c => { const l = G.order ||= [...new Set(G.tl.filter(x => x.s === 2 && x.col).map(x => x.col))]; return ['U', 'D', ...l.slice(0, l.indexOf(c) + 1)]; }; // the side centres that are done, and the one being built
function look(moving) {
  const m = cur(), o = {}; if (!m || G.mixing) return o;
  if (m.s >= 0 && (G.i || moving || G.kind !== 'photo' || kub().n < 4)) { const lit = m.s === 2 && m.col && litUp(m.col); o.rel = id => rel(m.s, id, kub(), lit); }
  if (m.hero) { o.hero = m.hero; if (!moving && m.s > G.off && !m.lift) o.home = homeOf(m.hero); }
  if (!moving && (G.arrow || G.peek)) o.arrow = kub().parse(m.t);
  return o;
}
function homeOf(ids) {
  const K = kub(); if (K.n > 3) { const on = f => K.pos[K.solved.find(i => K.pos[i].type === 'm' && K.color(G.st, i) === f)].f, sides = new Set(ids.map(id => on(K.pos[id].f))), key = [...sides].sort().join(''); return K.solved.filter(i => K.groups[K.pos[i].c].map(j => K.pos[j].f).sort().join('') === key); }
  const dirs = ids.map(id => 'URFDLB'.split('').find(f => centre(G.st, f) === K3.pos[id].f)), c = [0, 0, 0]; dirs.forEach(f => NORMAL[f].forEach((v, k) => c[k] += v * 2)); return dirs.map(f => K3.idx[c + f]); }
const stage = s => steps(kub().n)[s], lineOf = m => { const S = stage(m.s); return fill(L(m.k === 'y' ? FACEIT : m.s === G.off && m.k === 'alg' && m.t[0] === 'U' ? ROOM : S[m.k] || S.alg || S.g).replace('{C}', () => name(m.col))); };
function sentence() {
  const m = cur(); if (!m) return ''; if (G.note) return G.note; if (!G.i && G.kind === 'photo') return T(kub().n % 2 ? 'hold' : 'holdB');
  if (m.s < 0) return T(G.id === 'turns' ? 'turnsG' : 'homeG');
  return lineOf(m);
}
function announce() { // called whenever the marker reaches a new turn
  const m = cur(), p = G.tl[G.i - 1]; if (!m) return;
  const fresh = !p || p.c !== m.c, first = !p || p.s !== m.s, shown = G.arrow || G.playing || G.peek, word = shown ? L(moveText(m.t, kub().n)) : '';
  const real = !G.i && G.kind === 'photo', line = m.s < 0 ? '' : lineOf(m), same = line === G.told;
  if (line && m.k !== 'y') G.told = line; const old = fresh && m.s < G.off && ((G.heard ||= {})[line] = (G.heard[line] || 0) + 1) > 3; // a round of the same trick comes back many times: after three times only the turns are read out
  const say = real ? sentence() : m.s < 0 ? (G.i ? '' : sentence()) : first ? fill(L(stage(m.s).g)) + sp() + sentence() : fresh && !same && !old ? sentence() : '';
  const w = G.playing && speed > 1 ? '' : word; if ((say || w) && !(G.playing && speed > 1 && !quiet())) speak((say ? say + sp() : '') + w, !!say); panel();
}
function advance(from = 0, ms) { // play the turn under the marker
  if (anim || !cur()) return; const m = cur(); G.note = ''; G.peek = false; beep(330);
  animate(m.t, ms || SPEED[speed][0], from, () => { G.st = kub().turn(G.st, kub().parse(m.t)); G.i++; save(); arrive(m); });
}
function arrive(m) {
  const n = cur();
  if (!n) return finish();
  if (G.stages && n.s !== m.s) { beep(523, 659, 784); if (m.s >= 0) { G.note = fill(L(stage(m.s).win)) + (n.s > m.s + 1 ? sp() + T('skip') : ''); speak(G.note, true); panel(); const g = G, ms = n.s > m.s + 1 ? 3600 : 1900; if (G.playing) return filmNext(ms); setTimeout(() => { if (G === g && G.note && !G.playing) { G.note = ''; announce(); } }, ms); return; } }
  if (!G.playing) return announce();
  panel(); const g = G; clearTimeout(timer); const t0 = performance.now(); (function wait() { if (G !== g || !G.playing) return; if (!quiet() && performance.now() - t0 < CAP[speed]) return void (timer = setTimeout(wait, 60)); announce(); filmNext(); })();
}
let timer = 0;
function filmNext(wait) { // the turn starts with its own name, but after any longer sentence
  clearTimeout(timer); const g = G, t0 = performance.now(); timer = setTimeout(function go() {
    if (G !== g || !G.playing) return; if (!quiet() && (wait || !said || said.long) && performance.now() - t0 < CAP[speed]) return void (timer = setTimeout(go, 60));
    if (G.note && wait) { G.note = ''; announce(); return filmNext(); } advance();
  }, wait || SPEED[speed][1]);
}
function play(on) { if (!G?.tl) return; settle(); G.playing = on; clearTimeout(timer); if (on) { if (!cur()) seek(0); if (!said || !G.i && !G.told) announce(); else panel(); filmNext(); } else hush(); panel(); }
function seek(i) { G.mixing = false; anim = null; clearTimeout(timer); G.note = ''; G.i = Math.max(0, Math.min(i, G.tl.length)); G.st = stateAt(G.i); G.won = !cur(); save(); panel(); }
function back() { settle(); if (anim) return; if (!G.i) { play(false); const g = G, n = G.note = T('first'); setTimeout(() => { if (G === g && G.note === n) { G.note = ''; panel(); } }, 2600); return panel(); } play(false); const p = G.tl[G.i - 1], t = Cube.invTok(p.t); animate(t, 420, 0, () => { G.i--; G.st = stateAt(G.i); save(); announce(); }); }
function again() { settle(); if (anim) return; if (!G.i) return announce(); play(false); G.i--; G.st = stateAt(G.i); announce(); setTimeout(() => advance(0, SPEED[0][0]), 500); }
function finish() {
  G.won = false;
  const film = G.playing, guide = G.stages, kind = G.kind, none = guide && !G.tl.length, g0 = () => none ? T('already') : fill(L(STAGES[7].win)); play(false); beep(523, 659, 784, 1047); party(); if (guide) { const n = kub().n, f = G.from && store.get('free' + n, null); if (f?.st?.join() === G.from?.k && f) store.set('free' + n, { st: kub().solved, past: [], next: [], ms: 0, level: '', on: false }); store.set(slot(n), null); } else { done[G.id] = 1; store.set('done', done); }
  const msg = guide ? g0() : T('great'); speak(msg, true); panel();
  const g = G; setTimeout(() => { if (G !== g || cur()) return; const nx = GAMES[GAMES.indexOf(G.id) + 1], b = (id, k, big, i) => `<button ${big ? 'class="big" autofocus ' : ''}id="${id}">${ic(i)}${T(k)}</button>`;
    g.won = true; panel(); show(`<div class="win"><canvas data-w="170"></canvas><h2>${T(guide ? 'solved' : 'great')}</h2>${guide ? `<p>${none ? T('already') : T(g.tl.length === 1 ? 'solvedN1' : 'solvedN', { n: g.tl.length, c: steps(kub().n).length })}</p>` : ''}<div class="act">${guide ? (none ? '' : b('w-again', 'again', 0, 'again')) + (kind === 'photo' ? b('w-photo', 'photoMoreC', 0, 'cam') : '') + (g.from ? b('w-own', 'playMore', 1, 'mix') : b('w-scr', 'scrMore', 1, 'mix')) : b('w-again', 'replay', 0, 'again') + (nx ? b('w-next', 'next', 1, 'arrow') : b('w-home', 'toSolve', 1, 'play'))}</div>${guide && !none ? `<button class="new" id="w-time">${T('tmHead')}${ic('next')}</button>` : ''}</div>`); // the way on: lessons, then the whole cube, then against the clock
    still($('.win canvas'), { cube: kub(), st: kub().solved }); const on = (id, f) => $('#' + id)?.addEventListener('click', () => { dlg.close(); f(); });
    on('w-again', () => { if (!guide) return start(g.id); if (g.from) { g.from = null; playScreen(); } seek(0); announce(); }); on('w-photo', () => go('photo')); on('w-scr', scramble); on('w-own', () => { backFull = !!g.from.full; if (g.pushed) history.back(); else go('free'); }); on('w-next', () => go(nx)); on('w-home', () => go('home')); on('w-time', () => go('timer')); }, film ? 1500 : 1300);
}
// a fresh random cube, straight into the guide; no real cube needed
// Big cubes are prepared ahead in the background, so that a new one is there at once
const shelf = {}; let maker = null;
function prepare(n) {
  return shelf[n] ||= new Promise(ok => {
    let late = 0; const here = () => setTimeout(() => ok(Big.make(n)), 30); // no worker, or no answer: do it on the page
    try { maker ||= new Worker('worker.js' + (V && '?' + V)); const w = maker, hear = e => { if (e.data.n !== n || e.data.own) return; end(); ok(e.data); }, fail = () => { end(); if (maker === w) maker = null; w.terminate(); here(); }, end = () => { clearTimeout(late); w.removeEventListener('message', hear); w.removeEventListener('error', fail); }; w.addEventListener('message', hear); w.addEventListener('error', fail); w.postMessage(n); late = setTimeout(fail, 45000); } catch { here(); }
  });
}
const atWork = new Set(); // keeps a worker until it has answered: one that nothing holds can be cleaned away with its answer
const planFor = (n, st0) => new Promise(ok => { // the way home for one given cube, such as a photographed one
  let w = null, late = 0; const end = () => { clearTimeout(late); w?.terminate(); atWork.delete(w); }, here = () => { end(); setTimeout(() => ok({ n, st0, plan: Big.solve(n, st0) }), 30); };
  try { w = new Worker('worker.js' + (V && '?' + V)); atWork.add(w); w.onmessage = e => { end(); ok(e.data); }; w.onerror = here; w.postMessage({ n, st: st0 }); late = setTimeout(here, 20000); } catch { here(); }
});
let wanted = 0;
async function newCube(n) { // straight away for a 3x3; for the others as soon as the way home is known
  if (n < 4) { fresh = true; store.set('solve', null); return go('solve'); }
  const me = ++wanted, at = location.hash; let known = false; shelf[n] && shelf[n].then(() => known = true); await 0; await 0; if (!known) { document.body.classList.add('mixing'); $$('#m-scr,#b-scr,#b-go.new').forEach(b => { b.dataset.was = b.innerHTML; b.innerHTML = ic('mix') + T('busy'); }); }
  const cube = await prepare(n); if (me !== wanted) return; document.body.classList.remove('mixing'); $$('[data-was]').forEach(b => { b.innerHTML = b.dataset.was; delete b.dataset.was; }); if (location.hash !== at) return; // the person went somewhere else meanwhile
  delete shelf[n]; fresh = cube; store.set(slot(n), null); go(slot(n));
}
function scramble() { // ask first when a cube is well under way
  const n = G?.stages ? kub().n : size, old = saved(n), yes = () => newCube(n); if (!old || old.i < 12) return yes();
  show(`<h2>${T('dropT')}</h2><p>${T('dropA', { n: `${old.i} / ${old.tl.length}` })}</p><div class="act"><button id="d-new">${T('scrMore')}</button><button class="big" autofocus id="d-on">${T('resume')}</button></div>`);
  $('#d-new').onclick = () => { dlg.close(); yes(); }; $('#d-on').onclick = () => { dlg.close(); if (!G.stages) go(slot(n)); };
}
let fresh = false;
const save = () => { if (G?.id === 'solve' && G.tl) store.set(slot(kub().n), { st0: G.st0, tl: G.tl, i: G.i, kind: G.kind, from: G.from }); };

/* ---------- play screen ---------- */
function playScreen() {
  app.innerHTML = `<div class="play${G.stages ? '' : ' mini'}"><div class="cv"><canvas id="cv" tabindex="0" role="img" aria-label="${T('cubeA', { n: label(kub().n) })}"></canvas></div>${G.stages ? `<div class="steps"><b id="p-step"></b>${G.kind === 'photo' ? `<button class="side" id="b-lost">${T('lost')}</button>` : G.from ? `<button class="side own" id="b-own">${G.from.full ? ic('grow') : ''}${T('own')}</button>` : `<button class="side" id="b-scr">${T('scrMore')}</button>`}<div class="path" id="p-path"></div></div>` : `<div class="path" aria-hidden="true">${'<i></i>'.repeat(G.tl.length)}</div>`}<div class="pan run"><div class="say${G.id[0] === 'h' ? '' : ' plain'}">${G.id[0] === 'h' ? '<canvas id="p-goal" data-w="62"></canvas>' : ''}<div><p id="p-say" aria-live="polite"></p><h2 id="p-word"></h2>${G.stages ? '<small id="p-why"></small>' : ''}</div></div><div class="strip" id="p-strip"></div><div class="ctl">
  <button class="go" id="b-go"></button><button class="film" id="b-film"></button><button id="b-back">${ic('back')}<span>${T('back')}</span></button><button id="b-again">${ic('again')}<span>${T('again')}</span></button><button id="b-speed"></button><button id="b-arrow"></button>
  <label class="scrub"><input type="range" id="b-scrub" min="0"><span id="p-pos"></span></label></div></div></div>`;
  $('#b-go').onclick = nextTurn; $('#b-film').onclick = () => play(!G.playing); $('#b-back').onclick = back; $('#b-again').onclick = again;
  $('#b-speed').onclick = () => { speed = (speed + 1) % 3; store.set('speed', speed); panel(); };
  $('#b-arrow').onclick = () => { G.arrow = !G.arrow; G.peek = false; G.arrow ? announce() : panel(); };
  $('#b-scrub').oninput = e => { G.playing = false; hush(); seek(+e.target.value); }; if ($('#p-goal')) still($('#p-goal'), {}); $('#b-scrub').onchange = () => announce(); $('#b-scr')?.addEventListener('click', scramble); $('#b-own')?.addEventListener('click', ownAgain); $('#b-lost')?.addEventListener('click', lostDialog);
  mount(); panel();
}
let backFull = false; // back to full screen, where the help was asked for
function ownAgain() { // back to Free play, to go on alone from here
  settle(); play(false); if (anim) { const f = anim.end; anim = null; f?.(); } if (!cur()) return; hush(); save(); backFull = !!G.from.full; if (G.pushed) return history.back(); history.replaceState(null, '', '#free'); route();
}
function handBack(n) { // Free play goes on where its own guide was left: the turns of the guide are added to the player's, so they can be taken back too
  const s = saved(n), old = store.get('free' + n, null); if (!s?.from || old?.st?.join() !== s.from.k) return; store.set(slot(n), null); if (!s.i) return;
  const K = Cube.of(n), hold = ['', 'x', 'x2', "x'", 'z', "z'"].flatMap(a => ['', 'y', 'y2', "y'"].map(b => [a, b].filter(Boolean))).find(w => K.run(old.st, w).join() === s.st0.join()) || [], way = s.tl.slice(0, s.i).map(x => x.t);
  store.set('free' + n, { ...old, st: K.run(s.st0, way), past: [...old.past, ...hold, ...way].slice(-1500), next: [], helped: true });
}
function lostDialog() { // a wrong turn on the real cube: step back to where both agree, or read the cube again as it is now
  settle(); if (anim) { const f = anim.end; anim = null; f(); } play(false); const at = f => NAMES[col[mids(f)]][lang], mids = f => kub().color(G.st, kub().pos.findIndex(p => p.f === f && p.c.filter(v => v).length === 1)), k = kub(), nook = f => NAMES[col[k.color(G.st, k.idx[[k.n - 1, k.n - 1, k.n - 1] + f])]][lang], steps = [k.n % 2 ? T('lostH', { n: at('U'), c: at('F') }) : T('lostN', { n: nook('U'), c: nook('F'), r: nook('R') }), T('lostA'), ...(G.i ? [T('lostD')] : []), T('lostB')];
  show(`<h2>${T('lostT')}</h2><div class="duo"><div class="both">${['lostF', 'lostK'].map(k => `<figure><canvas data-w="150"></canvas><figcaption>${T(k)}</figcaption></figure>`).join('')}</div><ul>${steps.map(t => `<li>${t}</li>`).join('')}</ul></div><div class="act end col"><button class="big" autofocus id="l-ok">${T('lostOk')}</button><div>${G.i ? `<button id="l-back">${ic('back')}${T('stay')}</button>` : ''}<button id="l-new">${ic('cam')}${T('lostC')}</button></div></div>`);
  $$('.both canvas').forEach((c, i) => still(c, { cube: kub(), st: G.st }, i ? BACK : {})); $('#l-ok').onclick = () => { dlg.close(); announce(); }; $('#l-new').onclick = () => { dlg.close(); go('photo'); }; if ($('#l-back')) $('#l-back').onclick = () => { dlg.close(); back(); };
}
const hurry = () => { if (!anim || G.drag?.live || performance.now() - anim.t0 < anim.ms * .5) return; const f = anim.end; anim = null; f(); }; // a tap in the second half of a turn finishes it; an early one is a double tap
function nextTurn() { settle(); hurry(); if (anim) return; if (!cur()) return G.won && (G.stages ? scramble() : start(G.id)); if (G.playing) play(false); if (!G.arrow && !G.peek) { G.peek = true; return announce(); } advance(); }
// The bars at the top, one for each step. A big cube has two parts, and the part you are not in is a single bar: [first step, last step]
const bars = s => { const n = steps(kub().n).length, one = (a, b) => Array.from({ length: b - a }, (_, i) => [a + i, a + i]); return n === 8 ? one(0, 8) : s < 4 ? [...one(0, 4), [4, 11]] : [[0, 3], ...one(4, 12)]; };
function drawPath(s) {
  const el = $('#p-path'); if (!el) return; const list = bars(s), key = lang + list.join(), S = steps(kub().n); if (el.dataset.key !== key) {
    el.dataset.key = key; el.innerHTML = list.map(([a, b]) => `<button data-s="${a}" ${a < b ? 'class="part"' : ''} aria-label="${a < b ? T(a ? 'part3' : 'partBig') : T('step', { n: a + 1, c: S.length }) + ': ' + L(S[a].n)}"><i></i></button>`).join('');
    $$('button', el).forEach(b => b.onclick = () => { const i = G.tl.findIndex(x => x.s >= +b.dataset.s); play(false); G.told = ''; seek(i < 0 ? G.tl.length : i); announce(); }); // any step can be opened or repeated
  }
  $$('button', el).forEach((b, i) => { const [x, y] = list[i], mine = t => t.s >= x && t.s <= y; b.setAttribute('aria-current', x === y && x === s); const a = G.tl.filter(mine).length, d = G.tl.slice(0, G.i).filter(mine).length, passed = !G.tl.slice(G.i).some(t => t.s <= y) && G.tl.some(t => t.s > y); $('i', b).style.setProperty('--p', (a ? d / a : passed || !cur() ? 1 : 0) * 100 + '%'); });
}
function panel() {
  if (!$('#b-go') || !G?.tl) return; const m = cur(), show = G.arrow || G.peek || G.playing;
  const opens = G.stages && m && m.s >= 0 && !G.note && G.tl[G.i - 1]?.s !== m.s && (G.i || G.kind !== 'photo'); // a step opens with what is to be done in it, as the voice does
  $('#p-say').textContent = opens ? fill(L(stage(m.s).g).replace('{C}', () => name(m.col))) + (G.i ? '' : sp() + T('begin')) : m ? sentence() : T(G.stages ? 'solved' : 'great'); if (G.stages) { const S = steps(kub().n), s = m ? m.s : S.length - 1; $('#p-step').innerHTML = `<small>${T('step', { n: s + 1, c: S.length })}</small> ${L(S[s].n)}`; drawPath(s); } else $$('.path i').forEach((e, i) => e.style.setProperty('--p', i < G.i ? '100%' : '0%')); const run = m ? G.tl.map((x, i) => i).filter(i => G.tl[i].c === m.c && G.tl[i].t === m.t && G.tl.slice(Math.min(i, G.i), Math.max(i, G.i)).every(x => x.t === m.t && x.c === m.c)) : [];
  $('#p-word').innerHTML = m && show && !G.note ? L(moveText(m.t, kub().n)) + (run.length > 1 ? ` <small>${run.indexOf(G.i) + 1}/${run.length}</small>` : '') : ''; if (G.stages) $('#p-why').textContent = opens ? sentence() : m && (G.i || G.kind !== 'photo') ? fill(L(kub().n % 2 && stage(m.s).odd || stage(m.s).why)) : '';
  let grp = m && show ? G.tl.map((x, i) => [x, i]).filter(([x]) => m.g !== undefined ? x.s === m.s && x.g === m.g : x.c === m.c) : []; const total = grp.length, no = grp.findIndex(([, i]) => i === G.i); if (total > 8) grp = grp.slice(...(a => [a, a + 6])(Math.max(0, Math.min(no - 2, total - 6)))); // a long sequence is shown six turns at a time
  $('#p-strip').classList.toggle('many', grp.length > 6); $('.pan').classList.toggle('hold', G.kind === 'photo' && !G.i); $('#p-strip').innerHTML = grp.map(([x, i]) => pict(x.t, i < G.i ? 'ok' : i === G.i ? 'on' : '', kub().n)).join('') + (total > 8 ? `<small>${no + 1} / ${total}</small>` : '');
  const on = $('#p-strip .on'); if (on) { const s = $('#p-strip'); s.scrollLeft = on.getBoundingClientRect().left - s.getBoundingClientRect().left + s.scrollLeft - 60; }
  $('#b-go').innerHTML = !m && G.won ? (G.stages ? ic('mix') + T('scrMore') : ic('again') + T('replay')) : show || !m ? ic('arrow') + T('turn') : ic('bulb') + T('hint'); $('#b-go').disabled = !m && !G.won; $('#b-go').classList.toggle('new', !m); $('#b-back').setAttribute('aria-disabled', !G.i); $('#b-film').innerHTML = ic(G.playing ? 'pause' : 'play') + T(G.playing ? 'pause' : 'film');
  $('#b-speed').innerHTML = ic('speed') + `<span>${T('speed')}${sp()}<i>${T(['slow', 'normal', 'fast'][speed])}</i></span>`; $('#b-arrow').innerHTML = ic('arrow') + `<span>${T(G.arrow ? 'arrowOn' : 'arrowOff').replace(/[:：] ?/, m => m + '<i>')}</i></span>`; $('#b-arrow').setAttribute('aria-pressed', G.arrow);
  const r = $('#b-scrub'); r.max = G.tl.length; r.value = G.i; r.setAttribute('aria-label', T('pos')); $('#p-pos').textContent = `${G.i} / ${G.tl.length}`;
  head();
}
function mount(o = {}) {
  view = new View($('#cv'), o); wake(); const cv = $('#cv');
  cv.onpointerdown = e => { cv.setPointerCapture(e.pointerId); if (G.id === 'home') G.idle = false; if (G.free && anim) { G.flush(); view.draw({ cube: kub(), st: G.st, col, still: calm.matches }); } const b = cv.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top; G.drag = { id: e.pointerId, x, y, hit: view.hit(x, y), yaw: view.yaw, pitch: view.pitch, t: performance.now() }; view.goal = null; };
  cv.onpointermove = e => {
    const d = G.drag; if (!d) return; const b = cv.getBoundingClientRect(), dx = e.clientX - b.left - d.x, dy = e.clientY - b.top - d.y; if (!d.on && Math.hypot(dx, dy) < 9) return;
    if (!d.on) { d.on = true; if (G.free) { G.flush(); grabFree(d, dx, dy); } else if (G.tl && !G.mixing && !anim && !G.playing && cur()) grab(d, dx, dy); }
    if (d.track) { const { q } = d.track, X = e.clientX - b.left, Y = e.clientY - b.top; let k = d.track.now ?? d.track.k; for (let i = Math.max(0, k - 5); i <= Math.min(30, k + 8); i++) if (Math.hypot(q[i][0] - X, q[i][1] - Y) < Math.hypot(q[k][0] - X, q[k][1] - Y)) k = i; d.track.now = k; const s = Math.sign(d.track.s), line = s * (dx * d.v[0] + dy * d.v[1]) / (d.v[0] ** 2 + d.v[1] ** 2); d.ang = s * Math.max(0, Math.min(1.7, Math.max((k - d.track.k) * d.track.s * s, line))); } // along the arrow, or straight its way
    else if (d.live) d.ang = Math.max(-1.7, Math.min(1.7, (dx * d.v[0] + dy * d.v[1]) / (d.v[0] ** 2 + d.v[1] ** 2)));
    else { view.yaw = d.yaw + dx * .009; view.pitch = Math.max(-1.2, Math.min(1.2, d.pitch + dy * .009)); }
  };
  cv.onpointercancel = () => G.drag = null;
  cv.onpointerup = e => { cv.onpointermove(e); const d = G.drag; G.drag = null; if (!d) return; if (!d.on) return d.hit ? G.tap?.(d.hit) : null; if (d.live) return G.free ? dropFree(d) : drop(d); if (!G.keep) view.goal = { yaw: -.52, pitch: .5 }; };
}
function follow(p, at, dx, dy) { // the way round that fits a finger best: along the squares of the side, or along the path that the square itself takes
  let best = null; const A = view.pt(at);
  for (const a of [0, 1, 2]) if (a !== p.a) for (const flat of [true, false]) { const B = view.pt(spin(at, a, .05).map((x, k) => flat && k === p.a ? at[k] : x)), v = [(B[0] - A[0]) / .05, (B[1] - A[1]) / .05], f = Math.abs(dx * v[0] + dy * v[1]) / Math.hypot(...v) * (flat ? 1 : .985); if (!best || f > best.f) best = { a, v, f }; }
  return best;
}
function grab(d, dx, dy) { // which layer follows this finger? While an arrow is shown, a drag that goes its way is meant for it
  if (G.arrow || G.peek) {
    const m = kub().parse(cur().t), s = Math.sign(m.q), len = Math.hypot(dx, dy), fits = v => { const l = Math.hypot(...v); return l > 8 && s * (dx * v[0] + dy * v[1]) / l / len > .45; }, take = v => Object.assign(d, { live: true, a: m.a, v, layers: m.layers, ang: 0, whole: m.layers.length === kub().n, sure: true });
    const p = d.hit?.p, on = p && m.layers.includes(p.L[m.a]), q = view.path; if (q) { let k = 0; q.forEach((p, i) => { if (Math.hypot(p[0] - d.x, p[1] - d.y) < Math.hypot(q[k][0] - d.x, q[k][1] - d.y)) k = i; }); if (Math.hypot(q[k][0] - d.x, q[k][1] - d.y) < 30 && !(on && k > 17)) { const i = Math.min(k, 27), per = 30 / 3 / view.arc * s, v = [(q[i + 3][0] - q[i][0]) * per, (q[i + 3][1] - q[i][1]) * per]; if (fits(v)) { take(v); d.track = { q, k, s: s * view.arc / 30 }; return; } } }
    if (on) { const at = p.c.map((v, k) => (k === p.a ? Math.sign(v) * kub().n : v) / kub().n), A = view.pt(at), way = [.05, .4, .8, 1.2].map(t => view.pt(spin(at, m.a, s * t)).map((x, k) => (x - A[k]) / t * s)), go = v => s * (dx * v[0] + dy * v[1]) / Math.hypot(...v), v = way.sort((a, b) => go(b) - go(a))[0]; if (fits(v)) return take(v); } // a sticker close to an edge goes round it, so any part of its way counts
  }
  if (!d.hit) return;
  const n = kub().n, p = d.hit.p, at = p.c.map((v, k) => (k === p.a ? Math.sign(v) * n : v) / n), best = follow(p, at, dx, dy);
  const layer = p.L[best.a], now = kub().parse(cur().t), whole = (G.arrow || G.peek) && now.layers.length === n && best.a === now.a; if (n === 3 && layer === 1 && !whole) return;
  const all = [...Array(n).keys()], mid = n % 2 && layer === n >> 1, layers = whole ? all : mid ? [layer] : layer < n / 2 ? all.slice(0, layer + 1) : all.slice(layer); // a layer further in takes the ones outside it along
  Object.assign(d, { live: true, a: best.a, v: best.v, layers, ang: 0, whole });
}
function drop(d) {
  const sg = Math.abs(d.ang) > (d.sure ? .2 : .42) ? Math.sign(d.ang) : 0, n = kub().n, k = d.layers.length, low = d.layers[0] === 0, f = d.whole ? 'xyz'[d.a] : k === 1 && d.layers[0] === n >> 1 && n % 2 ? (n > 3 ? n + 1 >> 1 : '') + 'RUF'[d.a] : (k > 2 ? k : '') + [['L', 'R'], ['D', 'U'], ['B', 'F']][d.a][+!low] + (k > 1 ? 'w' : ''), plus = d.whole || !/[LDB]/.test(f), m = cur().t, tok = d.sure ? sg === Math.sign(kub().parse(m).q) ? m : Cube.invTok(m) : f + (sg > 0 === plus ? '' : "'");
  const settle = to => { anim = { a: d.a, layers: d.layers, from: d.ang, to: 0, ms: 200, t0: performance.now(), end() { } }; to?.(); };
  if (!sg) return settle();
  if (tok === cur().t) return advance(d.ang, 260);
  if (G.arrow || G.peek) return settle(() => { const g = G, n = G.note = T('wrong'); speak(n); beep(220, 180); panel(); setTimeout(() => { if (G === g && G.note === n) { G.note = ''; panel(); } }, 1800); });
  // free turning: the way back is simply added to the timeline
  G.tl.splice(G.i, 0, { ...cur(), t: tok, hero: null }, { ...cur(), t: Cube.invTok(tok), hero: null });
  beep(330); if (G.stages) { G.note = T('off'); speak(G.note, true); }
  animate(tok, 260, d.ang, () => { G.st = kub().turn(G.st, kub().parse(tok)); G.i++; if (G.tl.slice(G.i).length && G.tl.every(x => x.s < 0) && K3.isSolved(G.st)) { G.tl.length = G.i; return finish(); } save(); panel(); });
}
function start(id, kind = {}) { stopCam(); hush(); anim = null; bits = []; clearTimeout(timer); G = kind.saved || (kind.cube ? bigGuide(kind.cube) : build(id, kind)); if (kind.from) G.from = kind.from; G.K = Cube.of(G.st0.length === 54 ? 3 : Math.sqrt(G.st0.length / 6)); if (G.from && store.get('free' + G.K.n, null)?.st?.join() !== G.from.k) G.from = null; /* Free play has gone on with another cube since */ G.off = G.K.n > 3 ? 4 : 0; G.look = look; G.tap = () => { if (G.arrow || G.peek) nextTurn(); }; G.st = stateAt(G.i); G.won = !cur(); playScreen(); if (G.stages && !G.tl.length) return finish(); G.way && !calm.matches ? shuffle(G.way.slice(-12)) : announce(); }
function shuffle(way) { // a quick show of the last turns that mixed this cube
  const g = G; g.mixing = true; G.st = kub().run(G.st0, kub().inv(way)); (function one(k) { if (G !== g || !g.mixing) return; if (k === way.length) { g.mixing = false; return announce(); } animate(way[k], 105, 0, () => { G.st = kub().turn(G.st, kub().parse(way[k])); one(k + 1); }); })(0); panel();
}
function settle() { if (!G?.mixing) return; G.mixing = false; anim = null; G.st = stateAt(G.i); }

/* ---------- free play ---------- */
// Free play: a cube on the screen that turns like a real one, in every size. Any layer follows the finger, by itself.
// The cube, the moves, the time and the best time of each size are kept on the device.
const MIXES = [['easy', 3], ['mid', 8], ['full', 0]], FULL = { 3: 25, 4: 40, 5: 60, 6: 80 };
const clock = ms => { const s = Math.floor(ms / 1000), h = Math.floor(s / 3600), two = v => String(v).padStart(2, '0'); return (h ? h + ':' + two(Math.floor(s / 60) % 60) : Math.floor(s / 60)) + ':' + two(s % 60); };
const layerName = (n, a, l) => { const top = l >= n / 2, d = top ? n - l : l + 1; return (d > 1 ? d : '') + [['L', 'R'], ['D', 'U'], ['B', 'F']][a][+top]; }; // one layer alone: R, 2R ... counted from the nearer side
function tick() { // the click of a layer that falls into place
  navigator.vibrate?.(7); if (!sound || !touched) return; try { const a = audio(), b = a.createBuffer(1, a.sampleRate * .035, a.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / d.length * 9); const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); s.buffer = b; f.type = 'bandpass'; f.frequency.value = 1700; f.Q.value = .8; g.gain.value = .5; s.connect(f).connect(g).connect(a.destination); s.start(); } catch { }
}
// Full screen: the cube takes the whole page, with only the time and the buttons for a game around it. The browser's own bars go too where that works well.
const FS = document.documentElement, isFull = () => document.body.classList.contains('full'), inFull = () => document.fullscreenElement || document.webkitFullscreenElement;
const ownBars = /Mac|iPhone|iPad|iPod/.test(navigator.platform) && navigator.maxTouchPoints > 1; // iPhones have no full screen for pages, and an iPad leaves it at a swipe down, which is also how a layer is turned: there the page alone makes the room
function setFull(on) {
  if (on !== isFull()) { zooms[+!on] = zoom; document.body.classList.toggle('full', on); setZoom(zooms[+on]); } const b = $('#f-full'); if (b) { b.innerHTML = ic(on ? 'shrink' : 'grow') + `<span>${T(on ? 'fullOff' : 'fullOn')}</span>`; b.setAttribute('aria-label', T(on ? 'fullOffA' : 'fullOn')); }
  if (view) view.wide = on ? 1.15 : 1; // from the side a cube is never as wide as it can be high, so a narrow screen has room for more
  try { if (on && !ownBars && !inFull()) (FS.requestFullscreen || FS.webkitRequestFullscreen)?.call(FS)?.catch?.(() => { }); else if (!on && inFull()) (document.exitFullscreen || document.webkitExitFullscreen).call(document)?.catch?.(() => { }); } catch { }
}
for (const e of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(e, () => { if (!inFull() && isFull()) setFull(false); }); // left with Esc or the browser's own button
let zoom = 1; const ZOOM = [.6, 2.5], zooms = [1, 1]; // how large the player wants the cube, on this visit: on the page and in full screen, each its own
function setZoom(z) {
  zoom = Math.abs(z - 1) < .03 ? 1 : Math.max(ZOOM[0], Math.min(ZOOM[1], z)); if (!G?.free || !$('#f-size')) return; view.zoom = zoom; const b = $('#f-size'), p = Math.round(zoom * 100) + '%'; b.textContent = p; b.setAttribute('aria-label', p + ', ' + T('zoomSame')); b.parentNode.classList.toggle('same', zoom === 1);
  $('#f-less').setAttribute('aria-disabled', zoom <= ZOOM[0]); $('#f-more').setAttribute('aria-disabled', zoom >= ZOOM[1]);
}
function zooming(cv) { // two fingers make the cube larger or smaller and turn it to look around; a mouse wheel or a trackpad does the same
  const on = new Map(); let two = null, mute = 0; const pair = () => { const [a, b] = [...on.values()]; return { l: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 }; };
  const catches = (e, f, el = cv) => el.addEventListener(e, f, { capture: true, passive: false }), all = (e, f) => catches(e, f, cv.closest('.play')); // a finger that comes down on a button over the cube is one of the two as well
  all('pointerdown', e => {
    if (e.isPrimary) { on.clear(); two = null; mute = 0; } // no other finger is down
    on.set(e.pointerId, [e.clientX, e.clientY]); if (two || on.size > 2) return e.stopImmediatePropagation(); if (on.size < 2) return;
    const d = G.drag; if (d?.live && Math.abs(d.ang) > .35) { G.drag = null; on.delete(d.id); return dropFree(d); } // the other hand begins while a layer is well on its way: that turn is made, this is the next one
    e.stopImmediatePropagation(); G.drag = null; if (d?.live) anim = { a: d.a, layers: d.layers, from: d.ang, to: 0, ms: 120, t0: performance.now(), end() { } }; view.goal = null; two = { ...pair(), zoom, yaw: view.yaw, pitch: view.pitch };
  });
  all('pointermove', e => {
    if (on.has(e.pointerId)) on.set(e.pointerId, [e.clientX, e.clientY]); else if (e.buttons) return e.stopImmediatePropagation(); if (!two) return; e.stopImmediatePropagation(); if (on.size < 2) return;
    const p = pair(); if (Math.abs(p.l - two.l) + Math.hypot(p.x - two.x, p.y - two.y) > 8) two.moved = true; if (!two.moved) return; setZoom(two.zoom * p.l / two.l); view.yaw = two.yaw + (p.x - two.x) * .009; view.pitch = Math.max(-1.2, Math.min(1.2, two.pitch + (p.y - two.y) * .009));
  });
  for (const k of ['pointerup', 'pointercancel']) all(k, e => { const mine = on.delete(e.pointerId); if (two?.moved) mute = performance.now() + 400; if (two || !mine) e.stopImmediatePropagation(); if (!on.size) two = null; }); // the finger that stays longer turns nothing
  all('click', e => { if (performance.now() < mute && e.detail) { e.preventDefault(); e.stopImmediatePropagation(); } }); // nor does it press the button it came down on
  catches('wheel', e => { e.preventDefault(); setZoom(zoom * Math.exp(-Math.max(-60, Math.min(60, e.deltaY * (e.deltaMode ? 16 : 1))) * (e.ctrlKey ? .01 : .002))); });
  if (!navigator.maxTouchPoints) { let from = 1; catches('gesturestart', e => { e.preventDefault(); from = zoom; }); catches('gesturechange', e => { e.preventDefault(); setZoom(from * e.scale); }); } // a trackpad in Safari on a Mac
  $('#f-less').onclick = () => setZoom(zoom / 1.2); $('#f-more').onclick = () => setZoom(zoom * 1.2); $('#f-size').onclick = () => setZoom(1); setZoom(zoom);
}
function freePlay() {
  stopCam(); hush(); anim = null; bits = []; clearTimeout(timer); const n = size, K = Cube.of(n); handBack(n); const old = store.get('free' + n, null), ok = old?.st?.length === 6 * n * n, best = () => store.get('best' + n, 0);
  const g = G = { id: 'free', keep: true, K, st: ok ? old.st : K.solved, past: ok ? old.past : [], next: ok ? old.next : [], ms: ok ? old.ms : 0, level: ok ? old.level : '', on: ok && old.on, helped: ok && old.helped, free: true }, live = () => G === g && $('#f-time'), keep = () => store.set('free' + n, { st: g.st, past: g.past.slice(-1500), next: g.next, ms: Math.round(g.ms), level: g.level, on: g.on, helped: g.helped }), turns = () => g.past.filter(t => !/^[xyz]/.test(t)).length;
  g.look = moving => !moving && !g.level && !store.get('played', 0) ? { arrow: K.parse('U') } : {}; // shows what a turn is, until the first one, and never on a scrambled cube, where it would look like the way to solve it
  app.innerHTML = `<div class="play fp"><div class="cv"><canvas id="cv" tabindex="0" role="img" aria-label="${T('cubeA', { n: label(n) })}"></canvas><i class="field"></i></div><div class="pan free"><div class="fa">
  <div class="stats"><div><b id="f-time">0:00</b><small>${T('time')}</small></div><div><b id="f-n">0</b><small>${T('moves')}</small></div><div><b id="f-best"></b><small>${T('best')}</small></div><button class="f-all" id="f-all">${ic('speed')}<small>${T('tmAll')}</small></button></div>
  <div class="say plain"><p id="p-say" aria-live="polite"></p></div>
  <div class="ctl"><button id="f-back">${ic('back')}<span>${T('back')}</span></button><button id="f-next">${ic('back')}<span>${T('redoT')}</span></button><button id="f-flip">${ic('again')}<span>${T('behind')}</span></button><button id="f-new">${ic('x')}<span>${T('reset')}</span></button></div></div>
  <div class="fb"><button id="f-full"></button><div class="zoom" role="group" aria-label="${T('zoomA')}"><button id="f-less" aria-label="${T('zoomLess')}">−</button><button id="f-size"></button><button id="f-more" aria-label="${T('zoomMore')}">+</button></div>
  <div class="mixes" role="group" aria-label="${T('mixIt')}">${MIXES.map(([k]) => `<button data-m="${k}">${ic('mix')}${T(k)}</button>`).join('')}</div>
  <button class="big" id="f-help">${ic('bulb')}${T('wayHome')}</button></div></div></div>`;
  const say = k => { const p = $('#p-say'), tell = ['mixFirst', 'first', 'noNext'].includes(k); p.textContent = T(k); clearTimeout(g.told); p.parentNode.classList.toggle('tell', tell); if (tell) g.told = setTimeout(() => p.parentNode.classList.remove('tell'), 2600); },  draw = () => { if (!live()) return; $('#f-time').textContent = clock(g.ms); $('#f-n').textContent = turns(); $('#f-best').textContent = best() ? clock(best()) : '–'; $('#f-back').setAttribute('aria-disabled', !g.past.length); $('#f-next').setAttribute('aria-disabled', !g.next.length); };
  $('#f-all').onclick = () => timing.list(draw);
  const flush = () => { for (let i = 0; anim && i < 3; i++) { const f = anim.end; anim = null; f?.(); } }; // a new turn never waits for the one before
  let last = performance.now(); const count = () => { const t = performance.now(), d = Math.min(1000, t - last), on = g.on && !document.hidden && !dlg.open; last = t; if (on) g.ms += d; return on; }; // the clock rests while the app is out of sight or a panel is open
  const turn = (tok, from = 0, ms = 170, how = '') => {
    flush(); if (g.busy) return; animate(tok, ms, from, () => {
      g.st = K.turn(g.st, K.parse(tok)); if (how === 'back') g.next.push(g.past.pop()); else { if (how === 'next') g.next.pop(); else g.next = []; g.past.push(tok); if (g.level && !g.on) { g.on = true; last = performance.now(); } } tick(); if (!store.get('played', 0)) store.set('played', 1); if (g.level) say('goOn');
      keep(); draw(); if (g.level && K.isSolved(g.st)) win();
    });
  };
  const win = () => {
    count(); const full = g.level === 'full' && !g.helped, aided = g.helped, was = best(), record = full && (!was || g.ms < was), t = full ? Times.text(g.ms) : clock(g.ms), moves = turns(), again = g.level; if (record) store.set('best' + n, Math.round(g.ms)); if (full) timing.add(n, Math.round(g.ms)); g.on = g.helped = false; g.level = ''; g.past = []; g.next = []; keep(); g.ms = 0; draw(); say('freeG'); beep(523, 659, 784, 1047); party(); speak(T('great'), true);
    setTimeout(() => { if (G !== g) return; show(`<div class="win"><canvas data-w="170"></canvas><h2>${T(record && was ? 'record' : 'solved')}</h2><p>${T(moves === 1 ? 'freeWon1' : 'freeWon', { n: t, c: moves })}${aided && again === 'full' ? sp() + T('aided') : ''}</p><div class="act">${full ? `<button id="w-all">${ic('speed')}${T('tmMine')}</button>` : `<button id="w-home">${ic('home')}${T('home')}</button>`}<button class="big" autofocus id="w-more">${ic('mix')}${T('playMore')}</button></div></div>`); still($('.win canvas'), { cube: K, st: K.solved }); $('#w-home')?.addEventListener('click', () => { dlg.close(); go('home'); }); $('#w-all')?.addEventListener('click', () => { dlg.close(); timing.list(draw); }); $('#w-more').onclick = () => { dlg.close(); mixUp(again); }; }, 1100);
  };
  const mixUp = level => {
    flush(); if (g.busy) return; const k = MIXES.find(m => m[0] === level)[1], way = k ? shortMix(n, k) : K.scramble(FULL[n]), show2 = calm.matches ? [] : way.slice(-18); g.busy = true; g.ms = 0; g.on = g.helped = false; g.level = level; g.past = []; g.next = []; g.st = K.run(K.solved, way.slice(0, way.length - show2.length)); view.goal = { yaw: -.52, pitch: .5 }; say('mixing'); draw();
    const end = () => { g.busy = false; keep(); draw(); say(k ? 'ready' + (k > 3 ? 2 : 1) : 'readyF'); }; (function one(i) { if (G !== g) return; if (i >= show2.length) return end(); animate(show2[i], k ? 260 : 75, 0, () => { g.st = K.turn(g.st, K.parse(show2[i])); tick(); one(i + 1); }); })(0);
  };
  const ask = (yes, k) => { if (!g.level || g.past.length < 12) return yes(); show(`<h2>${T('dropT')}</h2><p>${T('dropA', { n: turns() })}</p><div class="act"><button id="d-new">${T(k)}</button><button class="big" autofocus id="d-on">${T('playOn')}</button></div>`); $('#d-new').onclick = () => { dlg.close(); yes(); }; $('#d-on').onclick = () => dlg.close(); };
  $$('.mixes button').forEach(b => b.onclick = () => ask(() => mixUp(b.dataset.m), 'mixIt')); $('#f-new').onclick = () => ask(() => { flush(); if (g.busy) return; Object.assign(g, { st: K.solved, past: [], next: [], ms: 0, level: '', on: false, helped: false }); view.goal = { yaw: -.52, pitch: .5 }; keep(); draw(); say('freeG'); }, 'reset');
  $('#f-back').onclick = () => { flush(); if (g.past.length) turn(Cube.invTok(g.past.at(-1)), 0, 170, 'back'); else say('first'); }; $('#f-next').onclick = () => { flush(); if (g.next.length) turn(g.next.at(-1), 0, 170, 'next'); else say('noNext'); };
  $('#f-flip').onclick = () => { const v = view.goal || view, behind = v.pitch < 0; view.goal = { yaw: behind ? -.52 : Math.PI - .52, pitch: behind ? .5 : -.5 }; };
  const help = () => { // a guide that is half way is not thrown away without asking
    flush(); const o = !g.busy && !K.isSolved(g.st) && saved(n); if (!o?.i) return home(); show(`<h2>${T('dropT')}</h2><p>${T('dropA', { n: `${o.i} / ${o.tl.length}` })}</p><div class="act"><button id="d-new">${T('wayHome')}</button><button class="big" autofocus id="d-on">${T('resume')}</button></div>`);
    $('#d-new').onclick = () => { dlg.close(); home(); }; $('#d-on').onclick = () => { dlg.close(); go(slot(n)); };
  }; $('#f-help').onclick = help;
  const home = async () => { // the guide takes over from the cube as it is
    flush(); if (g.busy) return; if (K.isSolved(g.st)) return say('mixFirst'); g.busy = true; keep(); const b = $('#f-help'); b.innerHTML = ic('mix') + T('plan'); const mids = r => [...FACES].every(f => { const p = K.pos.findIndex(x => x.f === f && x.c.filter(v => v).length === 1); return p < 0 || K.color(r, p) === f; }), st = K.rots.map(r => r.map(i => g.st[i])).find(mids) || g.st; // middle squares on their own sides
    let cube = null; if (n > 3) { document.body.classList.add('mixing'); cube = await planFor(n, st); document.body.classList.remove('mixing'); g.busy = false; if (G !== g) return; if (!cube.plan) { b.innerHTML = ic('bulb') + T('wayHome'); return; } }
    const from = { k: g.st.join(), full: isFull() }; if (from.full) setFull(false); start('solve', cube ? { cube, from } : { k: 'scr', st, from }); G.pushed = true; save(); here = slot(n); history.pushState(null, '', '#' + here); head();
  };
  mount({ field: $('.field') }); zooming($('#cv')); setFull(isFull() || backFull); backFull = false; $('#f-full').onclick = () => setFull(!isFull()); view.free = true; draw(); say(g.level ? 'goOn' : 'freeG'); const run = setInterval(() => { if (!live()) return clearInterval(run); const s = Math.floor(g.ms / 1000); if (count()) { if (Math.floor(g.ms / 1000) !== s) { draw(); if (s % 5 === 0) keep(); } } }, 200);
  g.turn = turn; g.flush = flush;
}
const shortMix = (n, k) => { const o = []; let last = ''; while (o.length < k) { const f = pick([...'RLUDF']), d = n > 3 && Math.random() < .35 ? '2' : ''; if (f === last || 'RLR'.includes(last + f) && last || 'UDU'.includes(last + f) && last) continue; last = f; o.push(d + f + pick(['', "'"])); } return o; }; // a few turns only, never two that cancel out
function grabFree(d, dx, dy) { // the layer under the finger, turned the way the finger goes
  if (!d.hit || G.busy) return; const n = G.K.n, p = d.hit.p, at = p.c.map((v, k) => (k === p.a ? Math.sign(v) * n : v) / n), best = follow(p, at, dx, dy);
  Object.assign(d, { live: true, a: best.a, v: best.v, layers: [p.L[best.a]], ang: 0 });
}
function dropFree(d) { // far enough, or a quick flick: the turn is made; otherwise the layer goes back
  const n = G.K.n, quick = performance.now() - d.t < 320, sg = Math.abs(d.ang) > (quick ? .16 : .5) ? Math.sign(d.ang) : 0, f = layerName(n, d.a, d.layers[0]), plus = 'RUF'.includes(f.at(-1));
  if (sg) return G.turn(f + (sg > 0 === plus ? '' : "'"), d.ang, 140); anim = { a: d.a, layers: d.layers, from: d.ang, to: 0, ms: 160, t0: performance.now(), end() { } };
}
let shutAt = -1e4; new MutationObserver(() => { if (!dlg.open) shutAt = performance.now(); }).observe(dlg, { attributeFilter: ['open'] }); // on a Mac the app gets one press of Escape twice: the one that closes a panel must not leave full screen too. The close event would come too late
addEventListener('keydown', e => { // R L U D F B turn a side, with Shift the other way; Backspace takes a turn back
  if (e.key === 'Escape' && dlg.open) shutAt = performance.now();
  if (!G?.free || dlg.open || e.metaKey || e.ctrlKey || e.altKey) return; const k = e.key.toUpperCase(); if ('RLUDFB'.includes(k) && k.length === 1) { e.preventDefault(); if (!e.repeat) G.turn(k + (e.shiftKey ? "'" : '')); } else if (e.key === 'Backspace') { e.preventDefault(); $('#f-back').click(); } else if (e.key === 'Escape' && isFull()) { if (performance.now() - shutAt > 400) setFull(false); } else if (G.id === 'free' && '+=-0'.includes(k)) { e.preventDefault(); setZoom(k === '0' ? 1 : k === '-' ? zoom / 1.2 : zoom * 1.2); }
});

/* ---------- colour game ---------- */
function colorGame(n = 0) {
  G = { id: 'colors', keep: true, st: K3.run(K3.solved, mix(20)), n }; let want, miss = 0; G.look = () => G.glow ? { rel: id => K3.pos[id].f === G.glow, hero: G.hit ? [G.hit] : [] } : { hero: G.hit ? [G.hit] : [] };
  const ask = () => { const seen = [...new Set(view.hits.map(h => K3.color(G.st, h.i)))].filter(f => f !== want); want = pick(seen.length ? seen : ['U']); say(T('tapcolor', { c: name(want) }), name(want)); speak(T('tapcolor', { c: name(want) })); };
  const say = (a, b) => { $('#p-say').textContent = a; $('#p-word').textContent = b; $('#p-dot').style.background = tone(col[want]); };
  app.innerHTML = `<div class="play find"><div class="cv"><canvas id="cv" role="img" aria-label="${T('cubeA', { n: label(3) })}"></canvas></div><div class="path">${'<i></i>'.repeat(8)}</div><div class="pan"><div class="say"><i id="p-dot" style="border-color:${PLASTIC[BODY].seam}"></i><div><p id="p-say" aria-live="polite"></p><h2 id="p-word"></h2></div></div><div class="ctl"><button class="film" id="c-say" style="grid-column:1/-1">${ic('on')}${T('hear')}</button></div></div></div>`;
  $$('.path i').slice(0, n).forEach(e => e.style.setProperty('--p', '100%')); mount({ pitch: .55 }); view.draw({ cube: K3, st: G.st, col });
  $('#c-say').onclick = () => { if (!sound) { sound = true; store.set('sound', true); touch(); head(); } speak(T('tapcolor', { c: name(want) })); }; // asking to hear it turns the sound on
  G.tap = h => { if (G.lock) return; const f = K3.color(G.st, h.i); G.lock = true; G.hit = G.st[h.i]; if (f === want) { miss = 0; G.glow = want; G.n++; $$('.path i')[G.n - 1].style.setProperty('--p', '100%'); beep(523, 784); say(T('yes'), ''); speak(T('yes'), false, true); } else { miss++; beep(240); say(T('retry'), name(want)); speak(T('retry'), false, true); }
    const g = G; setTimeout(() => { if (G !== g) return; G.lock = false; G.hit = null; G.glow = f !== want && miss > 1 ? want : ''; if (G.n >= 8) return win(); if (f === want) animate(pick(['U', 'R', 'F', "U'", "R'"]), 500, 0, function () { }), Object.assign(anim, { end: (t => () => { G.st = K3.turn(G.st, { a: t.a, layers: t.layers, q: Math.round(t.to / (Math.PI / 2)) }); setTimeout(ask, 60); })(anim) }); else say(T('tapcolor', { c: name(want) }), name(want)); }, 1300); };
  const win = () => { G.playing = false; done.colors = 1; store.set('done', done); party(); beep(523, 659, 784, 1047); speak(T('great')); G.tap = null; $('#p-say').textContent = T('great'); $('#p-word').textContent = ''; $('#p-dot').hidden = true; $('#c-say').innerHTML = ic('again') + T('replay'); $('#c-say').onclick = () => colorGame();
    show(`<div class="win"><canvas data-w="170"></canvas><h2>${T('great')}</h2><div class="act"><button id="w-again">${ic('again')}${T('replay')}</button><button class="big" autofocus id="w-next">${ic('arrow')}${T('next')}</button></div></div>`); still($('.win canvas'), {}); $('#w-again').onclick = () => { dlg.close(); colorGame(); }; $('#w-next').onclick = () => { dlg.close(); go('turns'); }; };
  ask();
}

/* ---------- a real mixed cube, read from six photos on this device ---------- */
// The photos stay on this device for two hours, or until the guide starts: phones often reload a page after the camera was open
const opened = im => Promise.race([im.decode(), new Promise((_, no) => setTimeout(no, 20000, Error('photo')))]); // a photo that the device never opens must not hold up the others
const album = {
  now: null, ready: false, busy: null, late: false,
  open: () => album.db ||= new Promise((ok, no) => { const q = indexedDB.open('rubik-self-study', 1); q.onupgradeneeded = () => q.result.createObjectStore('photos'); q.onsuccess = () => ok(q.result); q.onerror = q.onblocked = () => no(q.error); }),
  async run(mode, f) { const t = (await album.open()).transaction('photos', mode), out = f(t.objectStore('photos')); await new Promise((ok, no) => { t.oncomplete = ok; t.onerror = t.onabort = () => no(t.error); }); return out; },
  keep(P) { // called at every change; one write at a time, the last one wins
    album.now = P?.list.length ? P : null; if (!album.ready) return; if (album.busy) { album.late = true; return; }
    album.busy = album.write(album.now).catch(() => { }).then(() => { album.busy = null; if (album.late) { album.late = false; album.keep(album.now); } });
  },
  async write(P) {
    if (!P) return album.run('readwrite', s => s.clear()); const all = P.list.flatMap(s => [s, ...s.more || []]), slim = s => ({ id: s.id, quad: s.quad, sure: s.sure }), R = P.res;
    const fresh = await Promise.all(all.filter(s => !s.id).map(async s => { const b = await new Promise(ok => s.big.toBlob(ok, 'image/jpeg', .88)); return [s, { jpg: await b.arrayBuffer(), data: s.small.data, width: s.small.width, height: s.small.height }]; }));
    fresh.forEach(([s]) => s.id = Date.now().toString(36) + Math.random().toString(36).slice(2, 8)); const ids = new Set(all.map(s => s.id));
    const page = { at: Date.now(), n: P.n, list: P.list.map(s => ({ ...slim(s), more: (s.more || []).map(slim) })), redo: P.redo, mid: P.mid, tip: P.tip, gone: P.gone, res: R && { raw: R.raw, grids: R.grids, face: R.face, ok: R.ok, pick: R.pick } };
    await album.run('readwrite', s => { fresh.forEach(([o, v]) => s.put(v, o.id)); s.put(page, 'page'); s.getAllKeys().onsuccess = e => e.target.result.forEach(k => { if (k !== 'page' && !ids.has(k)) s.delete(k); }); });
  },
  async load() {
    const page = (await album.run('readonly', s => s.get('page'))).result; if (!page) return null; if (Date.now() - page.at > 72e5) { await album.write(null); return null; }
    page.n ||= 3; const back = async o => { const v = (await album.run('readonly', s => s.get(o.id))).result, im = new Image(), u = URL.createObjectURL(new Blob([v.jpg], { type: 'image/jpeg' })), big = document.createElement('canvas'); im.src = u; await opened(im); big.width = im.naturalWidth; big.height = im.naturalHeight; big.getContext('2d').drawImage(im, 0, 0); URL.revokeObjectURL(u); return { ...o, big, small: new ImageData(new Uint8ClampedArray(v.data), v.width, v.height) }; };
    return { ...page, list: await Promise.all(page.list.map(async s => ({ ...await back(s), more: await Promise.all(s.more.map(back)) }))) };
  },
};
function photos() { // the photo screen, with the photos taken before when there are any
  const P = album.now; if (!P || P.n !== size) return photoScreen(); const bad = P.list.findIndex(s => !s.sure), n = P.list.length;
  Object.assign(P, { mode: bad < 0 ? 'take' : 'fix', k: bad < 0 ? P.k : bad, cam: false, cell: null, moved: false, back: true, say: bad >= 0 || P.res ? '' : P.redo >= 0 ? 'photoAgain' : n < 6 ? P.gone?.length === 6 - n && P.n === 3 ? 'photoNeed' : 'photoLeft' : '', go: bad < 0 && n === 6 && !P.res && !(P.redo >= 0) }); photoScreen(P);
}
album.load().then(P => { album.ready = true; if (P && !album.now) { album.now = P; if (G?.id === 'photo' && G.P.mode === 'take' && P.n === size) photos(); } else album.keep(album.now); }).catch(() => { }); // no storage: the photos live as long as the page
let stream = null; const stopCam = () => { stream?.getTracks().forEach(t => t.stop()); stream = null; }, camLive = () => !!stream?.getVideoTracks().some(t => t.readyState === 'live'), openCam = async () => navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } } });
const hasCam = () => !!navigator.mediaDevices?.getUserMedia; // the iPad app on a Mac has no camera at all: only photos taken elsewhere
function lens(P, fresh) { // the picture on the camera screen. One stream serves all six photos: opening it anew is slow, and some phones ask for permission each time
  const show = () => { const v = $('#vid'); if (!v) return; if (v.srcObject !== stream) v.srcObject = stream; v.play()?.catch(() => { }); }; if (camLive() && !fresh) return show();
  stopCam(); openCam().then(s => { if (G?.P !== P || !$('#vid')) return s.getTracks().forEach(t => t.stop()); stopCam(); stream = s; show(); }).catch(() => { if (G?.P === P && P.mode === 'live') photoScreen(Object.assign(P, { mode: 'take', cam: false, say: 'noCam' })); });
}
document.addEventListener('visibilitychange', () => { // a locked phone or another app stops the camera: bring the picture back
  const P = G?.P; if (document.hidden || P?.mode !== 'live') return; lens(P); setTimeout(() => { if (!document.hidden && G?.P === P && P.mode === 'live' && stream?.getVideoTracks().some(t => t.muted)) lens(P, true); }, 1200);
});
function photoScreen(P = { list: [], mode: 'take', n: size }) {
  const n = P.n ||= size, K = Cube.of(n), big = n > 3, q = n * n, heart = n % 2 ? q >> 1 : -1; // heart: the middle square, if there is one
  const calm = G?.id === 'photo' && $('.play') ? ' calm' : ''; if (P.mode !== 'live' && !(P.cam && P.say === 'photoBusy')) stopCam(); album.keep(P); const mid = f => K.pos.findIndex(p => p.f === f && p.type === 'm'), R = P.res, full = P.list.length === 6;
  G = { id: 'photo', keep: true, P, K, st: R ? R.raw.map(mid) : K.solved.map(i => K.pos[i].c.filter(v => v).length === 1 ? i : null) }; const again = o => photoScreen(Object.assign(P, o));
  const fix = P.mode === 'fix', live = P.mode === 'live', shot = P.list[P.k], again1 = P.redo >= 0, ready = full && R && !fix && !live && !again1, labels = fix && R, pick = ready && R.pick, done6 = ready && R.ok && R.raw.every((c, i) => c === K.pos[i].f); // already solved: nothing to guide
  const msg = P.say || (fix ? labels ? 'photoCell' : 'photoFix' : ready ? pick ? 'photoPick' : done6 ? 'already' : R.ok ? 'photoOk' : 'photoBad' : 'photoG'), line = T(msg, { n: L(COUNT[6 - P.list.length] || COUNT[0]), c: msg === 'photoNeed' ? P.gone.map(c => NAMES[c][lang]).join([', màu ', ', ', '、', ', '][lang]) : P.mid ? NAMES[P.mid][lang] : '' }) + (P.tip ? sp() + T(P.tip) : ''), cam = hasCam();
  G.line = line; // what the voice says; the screen says it a little differently where there is no camera
  app.innerHTML = `<div class="play${calm}"><div class="cv">${fix ? '<canvas id="ph"></canvas>' : live ? '<video id="vid" playsinline muted autoplay></video><div class="guide"' + (big ? ` style="grid-template-columns:repeat(${n},1fr)"` : '') + '>' + '<i></i>'.repeat(q) + '</div>' : `<canvas id="cv" role="img" aria-label="${T('cubeA', { n: label(n) })}"></canvas>`}</div><div class="path" hidden></div><div class="pan${P.say === 'photoBusy' ? ' busy' : ''}"><div class="say plain"><p id="p-say" aria-live="polite">${msg === 'photoG' && !cam ? T('photoUp') : line}</p></div><div class="load wait"><i></i></div>
  <div class="shots">${[0, 1, 2, 3, 4, 5].map(i => `<button data-k="${i}" ${P.list[i] ? '' : 'disabled'} aria-label="${i + 1} / 6" aria-pressed="${fix && P.k === i || again1 && P.redo === i}">${P.list[i] ? '<canvas></canvas>' : i + 1}</button>`).join('')}</div>
  ${labels ? `<div class="pal">${[...'UDFBRL'].map(f => `<button data-f="${f}" aria-label="${name(f)}" style="background:${PAINT[col[f]]}"></button>`).join('')}</div>` : ''}
  ${pick ? `<div class="which">${R.pick.map((_, i) => `<button data-w="${i}" aria-label="${i + 1}"><canvas data-w="96"></canvas><canvas data-w="96"></canvas></button>`).join('')}</div>` : ''}
  <div class="two">${fix ? `<button id="n-drop">${T('drop')}</button><button id="n-col">${T('myColors')}</button>` : ready && !pick ? `<button id="n-side">${T('side')}</button><button id="n-flip">${T('flip')}</button><button id="n-redo">${T('redo')}</button><button id="n-col">${T('myColors')}</button>` : ''}</div>
  ${fix ? `<button class="big" id="n-ok">${T(labels ? 'done1' : 'fits')}</button>` : pick ? `<button class="big up" id="n-redo">${T('redo')}</button>` : done6 ? `<button class="big" id="n-rnd">${ic('mix')}${T('scr')}</button>` : ready ? R.ok ? `<button class="big" id="n-go">${T('go')}</button>` : `<button class="big" id="n-mend">${T('mend')}</button>` : `${cam ? `<button class="big" id="n-cam">${ic('cam')}${T(live ? 'snap' : 'cam')}</button>` : ''}<button class="big${!cam ? '' : live && !P.list.length ? ' up' : ' up half'}" id="n-up">${ic('up')}${T('upload')}</button>${live && !P.list.length ? '' : `<button class="big up${cam ? ' half' : ''}" ${P.list.length ? `id="n-redo">${ic('again')}${T('redo')}` : `id="n-rnd">${ic('mix')}${T('scr')}`}</button>`}`}
  <small>${T('private')}</small><input type="file" id="n-file" accept="image/*" multiple hidden></div></div>`;
  $$('.shots canvas').forEach((c, i) => thumb(c, P.list[i], R && R.grids[i])); $$('.shots button').forEach(b => b.onclick = () => { P.say = ''; again({ mode: 'fix', k: +b.dataset.k, cell: null }); });
  const next = (o = {}) => { if (big && o.say === 'photoAgain') o.say = 'photoAgainB'; again({ mode: P.cam ? 'live' : 'take', res: null, ...o }); speak(G.line, true); };
  const read = () => { // all six are in: work out the cube, and go on only when no other cube fits the photos
    if (P.list.length < 6) return again({ mode: P.cam ? 'live' : 'take', res: null }); const bad = P.list.findIndex(s => !s.sure); if (bad >= 0) return again({ mode: 'fix', k: bad, res: null, say: '' });
    again({ mode: 'take', res: null, redo: -1, tip: '', say: 'photoBusy' }); setTimeout(async () => {
      await Promise.race([album.busy, new Promise(ok => setTimeout(ok, 1500))]); // the photos are safe before the long work starts
      if (G?.P !== P) return; const all = P.list.map(s => [s, ...s.more || []]), sets = all.map(l => l.map(s => Photo.read(s.small, s.quad, n))), rest = () => new Promise(ok => setTimeout(ok)); let fits = big ? col : Photo.schemes(sets.map(l => l[0]), [col, ...PRE]); const r = big ? await Sides.read(n, sets, col, PRE, rest) : await Photo.cubes(sets, fits, rest, true); if (G?.P !== P) return; if (r.col) fits = r.col;
      const got = r.use.map((u, i) => sets[i][u]), sure = big ? Sides.sure(r) : Photo.sure(r), many = r.ties.length; if (sure) P.list = r.use.map((u, i) => ({ ...all[i][u], more: all[i].filter((_, k) => k !== u) }));
      if (sure && many < 7) { col = fits; store.set('col', col); if (BODY !== 'none') setBody(Photo.body(P.list, n)); store.set('body', BODY); head(); const res = { ...r, ok: many === 1, pick: many > 1 ? r.ties : null, grids: big ? r.grids : Photo.grids(r) }; again({ res, say: '' }); speak(G.line, true); if (res.ok) beep(523, 659, 784); return; }
      if (sure) { P.list = []; return next({ say: 'photoMore' }); } // hardly mixed: many cubes look the same in six photos
      const odd = big ? Sides.broken(n, r) : Photo.broken(r); P.fails = (P.fails || 0) + 1; if (odd || P.over || P.fails > 2 && r.cost > (big ? 1.7 * r.lab.length : 90) || P.fails > 4) { P.over = false; P.list = []; P.fails = 0; return next({ say: odd ? 'photoBroken' : 'photoStuck', redo: -1, tip: '' }); }
      const weak = r.blame.find(i => !P.list[i].firm) ?? r.weak, l = Photo.light(got[weak]); next({ redo: weak, mid: big ? null : fits[r.face[weak]], say: 'photoAgain', tip: l && 'tip' + l });
    }, 60);
  };
  const add = (src, w, h, quad, lot) => { // src: anything drawable. Says what became of it: in, other (a side we have), miss (no cube seen)
    const k = Math.min(1, 1100 / Math.max(w, h)), big = document.createElement('canvas'), s = document.createElement('canvas'), z = Math.min(1, (n > 3 ? 640 : 480) / Math.max(w, h)); big.width = w * k; big.height = h * k; big.getContext('2d').drawImage(src, 0, 0, big.width, big.height); s.width = Math.max(1, w * z | 0); s.height = Math.max(1, h * z | 0); const x = s.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(big, 0, 0, s.width, s.height);
    const small = x.getImageData(0, 0, s.width, s.height), f = Photo.side(small, quad, n), sure = !!f?.sure, a = Math.min(w, h) * .32, box = quad || [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [.5 + i * a / w, .5 + j * a / h]);
    if (!sure && (lot || (P.miss = (P.miss || 0) + 1) < 3)) return 'miss'; P.miss = 0; // after three tries the corners can be set by hand
    if (f?.corner) P.corner = true; const it = { big, small, quad: sure ? f.quad : box, sure }, mine = Photo.read(small, it.quad, n), twin = P.list.findIndex(o => o.sure && sure && Photo.same(mine, Photo.read(o.small, o.quad, n)));
    const join = (i, a = P.list[i]) => { it.more = [a, ...a.more || []].filter(o => o.sure).slice(0, 3); P.list[i] = it; }; // keep the other photos of a side: they help when one is unclear
    if (P.redo >= 0) { if (twin >= 0 && twin !== P.redo) { P.list[twin].more = [it, ...P.list[twin].more || []].slice(0, 3); P.odd = (P.odd || 0) + 1; if (P.odd < 2) return 'other'; P.odd = 0; return 'in'; } P.odd = 0; it.firm = twin === P.redo; join(P.redo); return 'in'; } // firm: a new photo of this side showed the same, so the fault is elsewhere. odd: twice running a side we have, so perhaps we asked for the wrong one: read them all again
    // the same answer four times running: the person means another side that looks alike
    P.again = twin >= 0 && twin === P.last ? (P.again || 0) + 1 : 0; P.last = twin; if (twin >= 0 && (lot || P.again < 3)) join(twin); else P.list.push(it); if (P.list.length > 6) { P.over = true; // one side too many: the two most alike are one side in different light
      const g = P.list.map(o => Photo.read(o.small, o.quad, n)); let low = 1e9, drop = 0, pal = 1; g.forEach((x, i) => g.forEach((y, j) => { if (i < j) { const d = Photo.apart(x, y); if (d < low) { low = d; drop = i; pal = j; } } })); const [old] = P.list.splice(drop, 1), to = P.list[pal - 1]; to.more = [...to.more || [], old, ...old.more || []].slice(0, 3); }
    return 'in';
  };
  const after = (how, lot) => { // how: what became of each photo just added
    const corner = P.corner; P.corner = false; const lost = how.filter(x => x === 'miss').length, bad = P.list.findIndex(s => !s.sure); if (bad >= 0) return again({ mode: 'fix', k: bad, say: '', tip: '' });
    if (how.includes('in') && P.list.length === 6) return read(); // one photo to redo is in, or the set is full
    if (lot && P.list.length && !(P.redo >= 0)) { const gone = big ? [] : Photo.missing(P.list.map(s => Photo.read(s.small, s.quad)), [col, ...PRE]), left = 6 - P.list.length, tip = corner ? 'photoOne' : ''; if (left) return next(gone.length === left ? { say: 'photoNeed', gone, tip } : { say: 'photoLeft', tip }); }
    if (lost && !(lot && how.includes('in'))) return next({ say: 'photoMiss', tip: '' }); if (how.includes('other')) return next({ say: 'photoOther', tip: '' }); next({ say: corner ? 'photoOne' : P.list.length ? 'photoN' : '', tip: '' });
  };
  $('#n-up')?.addEventListener('click', () => $('#n-file').click()); $('#n-rnd')?.addEventListener('click', scramble); $('#n-mend')?.addEventListener('click', () => again({ mode: 'fix', k: P.k ?? 0, cell: null, say: '' }));
  $('#n-file').onchange = async e => {
    const files = [...e.target.files].slice(0, 40), lot = files.length > 1; if (!files.length) return; if (P.back && files.length > 5 && !(P.redo >= 0)) P.list = []; P.back = false; album.now ||= P; let done = 0; // a whole new set after a break: a new cube; photos of before that come back only now must not replace it
     const tell = () => { $('.pan').classList.add('busy'); $('#p-say').textContent = T('photoBusy') + (lot ? ` ${++done} / ${files.length}` : ''); if (lot) { $('.load').classList.remove('wait'); $('.load').style.setProperty('--p', done / files.length * 100 + '%'); } };
    const how = []; for (const f of files) { tell(); await new Promise(r => setTimeout(r)); const u = URL.createObjectURL(f), im = new Image(); im.src = u; try { await opened(im); if (G?.P !== P) return; how.push(add(im, im.naturalWidth, im.naturalHeight, null, lot)); album.keep(P); } catch { how.push('miss'); } URL.revokeObjectURL(u); }
    P.cam = false; after(how, lot);
  };
  $('#n-cam')?.addEventListener('click', async () => {
    if (live) { const v = $('#vid'); if (!v.videoWidth) return; const b = v.getBoundingClientRect(), g = $('.guide').getBoundingClientRect(), z = Math.max(b.width / v.videoWidth, b.height / v.videoHeight), m = g.width * .16, W = (g.width + 2 * m) / z, X = v.videoWidth / 2 - W / 2, Y = v.videoHeight / 2 + ((g.top + g.height / 2) - (b.top + b.height / 2)) / z - W / 2, c = document.createElement('canvas'); c.width = c.height = Math.min(1000, W | 0); c.getContext('2d').drawImage(v, X, Y, W, W, 0, 0, c.width, c.width); const q = m / z / W, how = add(c, c.width, c.height, [[q, q], [1 - q, q], [1 - q, 1 - q], [q, 1 - q]]); if (how === 'in') beep(660, 880); return after([how]); }
    try { const s = await openCam(); if (G?.P !== P || P.mode === 'live') return s.getTracks().forEach(t => t.stop()); stopCam(); stream = s; again({ mode: 'live', cam: true, say: again1 ? P.say : '' }); if (!again1) speak(T('photoG'), true); } catch { $('#p-say').textContent = T('noCam'); }
  });
  if (live) lens(P);
  $('#n-drop')?.addEventListener('click', () => { P.list.splice(P.k, 1); again({ mode: P.cam ? 'live' : 'take', res: null, redo: -1, tip: '', say: '' }); }); $('#n-redo')?.addEventListener('click', () => photoScreen()); $('#n-col')?.addEventListener('click', colorDialog);
  $('#n-ok')?.addEventListener('click', () => { P.say = ''; if (labels && !P.moved) return again({ mode: 'take' }); shot.sure = true; P.moved = false; read(); });
  $$('.pal button').forEach(b => b.onclick = () => { // set one square by hand
    if (P.cell == null) return; const f = b.dataset.f, g = R.grids[P.k]; speak(T('colour', { c: name(f) }), false, true);
    if (P.cell === heart) { const o = R.face.indexOf(f), was = g[heart]; if (o !== P.k) { R.grids[o][heart] = was; R.face[o] = was; g[heart] = f; R.face[P.k] = f; } } else g[P.cell] = f;
    const r = big ? Sides.check(n, R.grids) : Photo.check(R.grids, R.face), many = r ? r.ties.length : 0; R.ok = many === 1; R.pick = many > 1 && many < 7 ? r.ties : null; if (r) R.raw = big ? r.ties[0] : r.raw; else if (!big) R.raw = Photo.lay(R.grids, R.face, [0, 0, 0, 0, 0, 0]); again({ cell: null, say: '' });
  });
  $('#n-go')?.addEventListener('click', async e => {
    let cube = null; if (big) { const b = e.currentTarget; if (b.dataset.on) return; b.dataset.on = 1; b.innerHTML = ic('mix') + T('plan'); document.body.classList.add('mixing'); cube = await planFor(n, Sides.pieces(n, R.raw)); document.body.classList.remove('mixing'); if (G?.P !== P || P.res !== R) return; if (!cube.plan) return next({ say: 'photoStuck', list: [], redo: -1 }); cube.kind = 'photo'; }
    album.keep(null); start('solve', big ? { cube } : { k: 'photo', st: Photo.pieces(R.raw) }); save(); here = slot(n); history.replaceState(null, '', '#' + here); head();
  }); // a reload comes back to this cube
  $$('.which button').forEach((b, i) => { const st = R.pick[i].map(mid); [...b.children].forEach((c, k) => still(c, { cube: K, st }, k ? BACK : {})); b.onclick = () => { R.raw = R.pick[i]; R.ok = true; R.pick = null; again({ say: '' }); beep(523, 659, 784); }; });
  if ($('#cv')) { mount(); view.goal = { yaw: -.52, pitch: .5 }; if (P.say === 'photoBusy') G.idle = true; }
  if (ready) {
    G.tap = h => { const side = K.pos[h.i].f, now = Photo.cells(side, n).map(p => R.raw[p]).join(), k = big ? Math.max(0, R.grids.findIndex(g => [0, 1, 2, 3].some(t => Photo.turnGrid(g, t).join() === now))) : R.face.indexOf(side); again({ mode: 'fix', k, cell: null, say: '' }); };
    if (!pick) $('#n-side').onclick = () => { const y = (view.goal || view).yaw; view.goal = { yaw: Math.round((y + .52) / (Math.PI / 2)) * Math.PI / 2 - .52 - Math.PI / 2, pitch: (view.goal || view).pitch < 0 ? -.5 : .5 }; };
    if (!pick) $('#n-flip').onclick = () => { const v = view.goal || view; view.goal = { yaw: v.yaw, pitch: v.pitch < 0 ? .5 : -.5 }; };
  }
  if (fix) adjust($('#ph'), shot, P, labels ? R.grids[P.k] : null);
  if (P.go) { P.go = false; read(); }
}
const inQuad = (q, s, t) => Photo.warp(q)(s, t);
function thumb(c, s, grid) { // the read colours, or the photo itself until they are known
  c.width = c.height = 120; const x = c.getContext('2d'); if (!grid) { const w = s.big.width, h = s.big.height, X = s.quad.map(q => q[0] * w), Y = s.quad.map(q => q[1] * h), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y), z = Math.min(w, h, Math.max(x1 - x0, y1 - y0) * 1.12), at = (a, b, m) => Math.max(0, Math.min(m - z, (a + b - z) / 2)); return x.drawImage(s.big, at(x0, x1, w), at(y0, y1, h), z, z, 0, 0, 120, 120); }
  x.fillStyle = PLASTIC[BODY].tile; x.fillRect(0, 0, 120, 120); const n = Math.sqrt(grid.length), z = 114 / n, e = 12 / n; grid.forEach((f, k) => { x.fillStyle = tone(col[f]); x.fillRect(3 + e / 2 + k % n * z, 3 + e / 2 + (k / n | 0) * z, z - e, z - e); });
}
function adjust(cv, s, P, grid) { // the photo with the grid on it: drag corners, or tap a square once colours are known
  let box, hold = -1; const n = P.n, X = s.quad.map(q => q[0]), Y = s.quad.map(q => q[1]), cut = (l, lo = Math.min(...l), hi = Math.max(...l), m = grid ? (hi - lo) * .22 : 1) => [Math.max(0, lo - m), Math.min(1, hi + m)], [x0, x1] = cut(X), [y0, y1] = cut(Y); // close up once the cube is found
  const x = cv.getContext('2d'), draw = () => {
    const r = cv.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2), w = s.big.width, h = s.big.height, W = w * (x1 - x0), H = h * (y1 - y0), z = Math.min((r.width - 24) / W, (r.height - 24) / H), left = (r.width - W * z) / 2, top = (r.height - H * z) / 2; cv.width = r.width * d; cv.height = r.height * d; x.setTransform(d, 0, 0, d, 0, 0); box = [left - x0 * w * z, top - y0 * h * z, w * z, h * z]; x.save(); x.beginPath(); x.rect(left, top, W * z, H * z); x.clip(); x.drawImage(s.big, ...box); x.restore();
    const P2 = (a, b) => { const q = inQuad(s.quad, a, b); return [box[0] + q[0] * box[2], box[1] + q[1] * box[3]]; };
    for (const [c, l] of [['#12151c', 7], ['#fff', 3]]) { x.strokeStyle = c; x.lineWidth = l; x.beginPath(); for (let i = 0; i <= n; i++) { x.moveTo(...P2(i / n, 0)); x.lineTo(...P2(i / n, 1)); x.moveTo(...P2(0, i / n)); x.lineTo(...P2(1, i / n)); } x.stroke(); }
    if (grid) grid.forEach((f, k) => { const c = P2((k % n + .5) / n, ((k / n | 0) + .5) / n), e = P2((k % n + 1) / n, ((k / n | 0) + .5) / n), a = Math.hypot(e[0] - c[0], e[1] - c[1]) * .55; x.beginPath(); x.arc(...c, a, 0, 7); x.fillStyle = PAINT[col[f]]; x.fill(); x.lineWidth = P.cell === k ? 8 : 3; x.strokeStyle = P.cell === k ? '#fff' : '#12151c'; x.stroke(); if (P.cell === k) { x.lineWidth = 4; x.strokeStyle = '#1553d6'; x.stroke(); } });
    for (let i = 0; i < 4; i++) { const c = P2(...[[0, 0], [1, 0], [1, 1], [0, 1]][i]); x.beginPath(); x.arc(...c, grid && n > 3 ? 8 : 15, 0, 7); x.fillStyle = '#1553d6'; x.fill(); x.lineWidth = grid && n > 3 ? 2 : 4; x.strokeStyle = '#fff'; x.stroke(); }
  };
  const spot = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left - box[0]) / box[2], (e.clientY - r.top - box[1]) / box[3]]; }, far = (a, b) => Math.hypot((a[0] - b[0]) * box[2], (a[1] - b[1]) * box[3]);
  cv.onpointerdown = e => { cv.setPointerCapture(e.pointerId); const p = spot(e); hold = s.quad.findIndex(q => far(q, p) < 34); if (grid) { let b = 1e9, k = 0; for (let i = 0; i < n * n; i++) { const l = far(inQuad(s.quad, (i % n + .5) / n, ((i / n | 0) + .5) / n), p); if (l < b) { b = l; k = i; } } if (b < far(s.quad[0], s.quad[1]) * .75 / n && (hold < 0 || b < far(s.quad[hold], p))) { hold = -1; P.cell = k; draw(); } } };
  cv.onpointermove = e => { if (hold < 0) return; s.quad = s.quad.map((q, i) => i === hold ? spot(e).map(v => Math.max(0, Math.min(1, v))) : q); P.moved = true; draw(); }; cv.onpointerup = cv.onpointercancel = () => hold = -1;
  draw(); new ResizeObserver(() => cv.isConnected && draw()).observe(cv);
}

const BY = '<p class="by" translate="no">© 2026 Minh Tin Duong</p>'; // who made the app: under the introduction and in the settings
/* ---------- colours of the cube ---------- */
const PRE = [['yellow', 'white', 'orange', 'red'], ['yellow', 'black', 'orange', 'red'], ['white', 'black', 'red', 'orange'], ['white', 'yellow', 'red', 'orange']].map(([U, D, R, L]) => ({ U, D, F: 'green', B: 'blue', R, L }));
function colorDialog() { // the settings: only the choice. What the colours mean is said once, in the introduction
  let face = 'U', more = false; const same = (a, b) => [...FACES].every(f => a[f] === b[f]);
  const set = c => { col = c; store.set('col', col); draw(); refresh(); };
  const draw = () => {
    const at = dlg.open && dlg.contains(document.activeElement) ? document.activeElement : null, focus = at?.id ? '#' + at.id : ['b', 'f', 'c'].filter(k => at?.dataset[k]).map(k => `button[data-${k}="${at.dataset[k]}"]`)[0], y = dlg.scrollTop;
    show(`<h2>${T('setT')}</h2><p>${T('colT')}</p><h3>${T('topbot')}</h3><div class="pre">${PRE.map((p, i) => `<button id="k-${i}" aria-pressed="${same(p, col)}"><canvas data-w="78"></canvas><span class="sw"><i style="background:${PAINT[p.U]}"></i><i style="background:${PAINT[p.D]}"></i></span><span><b>${NAMES[p.U][lang]} /</b> <b>${NAMES[p.D][lang]}</b></span></button>`).join('')}</div>
    <h3>${T('body')}</h3><div class="pre three">${['black', 'white', 'none'].map(b => `<button data-b="${b}" aria-pressed="${b === BODY}"><canvas data-w="78"></canvas>${T({ black: 'bodyB', white: 'bodyW', none: 'bodyN' }[b])}</button>`).join('')}</div>
    <details class="each"${more ? ' open' : ''}><summary>${T('eachT')}</summary><p>${T('each')}</p><div class="both mark">${['lostF', 'lostK'].map(k => `<figure><canvas data-w="150" aria-hidden="true"></canvas><figcaption>${T(k)}</figcaption></figure>`).join('')}</div><div class="six">${[...'UDFBLR'].map(f => `<button data-f="${f}" aria-pressed="${f === face}"><i style="background:${PAINT[col[f]]}"></i>${L(UI.sides[f])}</button>`).join('')}</div><div class="pal nine">${Object.keys(PAINT).map(c => `<button data-c="${c}" aria-label="${NAMES[c][lang]}" aria-pressed="${c === col[face]}" style="background:${PAINT[c]}"></button>`).join('')}</div><button id="k-swap">${T('swap')}</button></details>${BY.replace('</p>', () => ` <span aria-hidden="true">·</span> <a class="new" id="c-priv" href="privacy.html#${LANGS[lang].code}" target="_blank" rel="noopener">${T('priv')}</a></p>`)}<div class="act end"><button class="big" id="k-ok">${T('close')}</button></div>`);
    const K = ['home', 'free'].includes(G?.id) || G?.stages ? kub() : K3; $$('.pre canvas').forEach((c, i) => still(c, { cube: K, st: K.solved, ...PRE[i] ? { col: PRE[i] } : { body: c.parentNode.dataset.b } })); $$('[data-b]').forEach(b => b.onclick = () => { setBody(b.dataset.b); store.set('body', BODY); set(col); }); PRE.forEach((p, i) => $('#k-' + i).onclick = () => set({ ...p }));
    $$('.mark canvas').forEach((c, i) => { // tap a side right on the cube
      const w = still(c, { cube: K, st: K.solved }, i ? BACK : {}), N = NORMAL[face], a = N.findIndex(v => v), edge = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(p => { const v = [...p]; v.splice(a, 0, N[a]); return w.pt(v); });
      if (w.hits.some(h => h.p.f === face)) for (const [k, s] of [[8, '#fff'], [4, '#1553d6']]) { w.poly(edge); w.x.lineJoin = 'round'; w.x.lineWidth = k; w.x.strokeStyle = s; w.x.stroke(); }
      c.onclick = e => { const h = w.hit(e.offsetX, e.offsetY); if (h) pick(h.p.f); };
    });
    $('.each').ontoggle = e => { more = e.target.open; under(); }; $('#k-swap').onclick = () => set({ ...col, U: col.D, D: col.U, R: col.L, L: col.R });
    $$('.six button').forEach(b => b.onclick = () => pick(b.dataset.f));
    $$('.nine button').forEach(b => b.onclick = () => { const c = { ...col }, o = [...FACES].find(f => c[f] === b.dataset.c); if (o) c[o] = c[face]; c[face] = b.dataset.c; set(c); });
    $('#k-ok').onclick = () => { store.set('col', col); dlg.close(); }; if (focus) $(focus, dlg)?.focus({ preventScroll: true }); dlg.scrollTop = y; under();
  };
  const pick = f => { face = f; draw(); $('.nine').scrollIntoView({ block: 'nearest', behavior: calm.matches ? 'auto' : 'smooth' }); }; // the colours to choose from come into view
  draw();
}

/* ---------- home and frame ---------- */
const TABS = [['intro', 'tabIntro'], ['practice', 'tabPrac'], ['home', 'tabSolve'], ['timer', 'tmTab']]; // in the order a newcomer needs them
const tabs = id => `<nav class="tabs">${TABS.map(([k, t]) => `<button data-t="${k}" aria-current="${k === id}">${T(t)}</button>`).join('')}</nav>`;
const tabClicks = () => $$('.tabs button').forEach(b => b.onclick = () => go(b.dataset.t));
const saved = (n = size) => { const s = store.get(slot(n), null); return s?.tl?.length && s.st0?.length === 6 * n * n && s.i < s.tl.length && s.kind !== 'sync' ? s : null; };
const grid = n => { const z = 28 / n; return `<svg viewBox="0 0 30 30" aria-hidden="true"><rect width="30" height="30" rx="5" fill="${PLASTIC[BODY].tile}"/>${Array.from({ length: n * n }, (_, i) => `<rect x="${(1 + i % n * z + .7).toFixed(2)}" y="${(1 + (i / n | 0) * z + .7).toFixed(2)}" width="${(z - 1.4).toFixed(2)}" height="${(z - 1.4).toFixed(2)}" rx="1.2" fill="${tone(col['URFLDB'[(i * 5 + (i / n | 0) * 2) % 6]])}"/>`).join('')}</svg>`; };
const BUSY = "R U F' L D B' Rw U Lw' Fw R";
const way = (id, i, name, line, main) => `<button class="big way${main ? '' : ' up'}" id="${id}">${ic(i)}<span><b>${name}</b>${line ? `<small>${line}</small>` : ''}</span></button>`; // one way to begin: its name, and what happens then
const toy = {}; // the cube on the Solve page, as it was left on this visit
function homeScreen() { // for everyone: pick a size, take a random cube or your own, then one guide
  const n = size, K = Cube.of(n), old = saved();
  const g = G = { id: 'home', idle: true, keep: true, free: true, K, st: toy[n] ||= K.run(K.solved, n > 3 ? BUSY : "R U F' L D B'") }; anim = null; // a cube to touch: it turns under the finger as in free play, without clock, times or a place in the guide
  g.flush = () => { for (let i = 0; anim && i < 3; i++) { const f = anim.end; anim = null; f?.(); } }; g.turn = (tok, from = 0, ms = 170) => { g.flush(); g.idle = false; animate(tok, ms, from, () => { g.st = toy[n] = K.turn(g.st, K.parse(tok)); tick(); if (K.isSolved(g.st)) { beep(523, 659, 784, 1047); party(); } }); };
  app.innerHTML = `${tabs('home')}<section class="hero"><div class="lead"><div><h1>${T('lead')}</h1><p>${T('intro')}</p></div></div><div><div class="sizes" role="group" aria-label="${T('pickSize')}">${[3, 4, 5, 6].map(k => `<button data-n="${k}" aria-pressed="${k === n}">${grid(k)}${label(k)}</button>`).join('')}</div><div class="ways">${old ? `<div class="begun">${way('m-old', 'play', T('resume'), `${old.i} / ${old.tl.length}`, 1)}${way('m-scr', 'mix', T('scrMore'), '')}</div>` : way('m-scr', 'mix', T('learn'), T('learnS'), 1)}${way('m-photo', 'cam', T('mine'), T('mineS'))}${way('m-free', 'hand', T('free'), T('freeS'))}</div><div class="links"><button class="new" id="m-how">${T('seeSteps', { n: steps(n).length })}${ic('next')}</button><button class="new" id="m-time">${T('tmHead')}${ic('next')}</button></div></div><div class="cv"><canvas id="cv" role="img" aria-label="${T('cubeA', { n: label(n) })}"></canvas><small>${T('toy')}</small></div></section>`;
  mount({ zoom: .97, dy: 0 }); view.free = true; tabClicks(); $('#m-old')?.addEventListener('click', () => go(slot(n))); $('#m-scr').onclick = scramble; $('#m-photo').onclick = () => go('photo'); $('#m-free').onclick = () => go('free'); $('#m-how').onclick = () => stepsDialog(n); $('#m-time').onclick = () => go('timer');
  $$('.sizes button').forEach(b => b.onclick = () => { size = +b.dataset.n; store.set('size', size); wanted++; document.body.classList.remove('mixing'); homeScreen(); $(`.sizes [data-n="${size}"]`).focus({ preventScroll: true }); });
  if (n > 3) setTimeout(() => { if (G?.id === 'home' && size === n) prepare(n); }, 500);
}
function stepsDialog(n) { // the whole way at a glance
  const K = Cube.of(n), S = steps(n), first = s => fill(L(s.g)).match(/^[^.。]+[.。]/)[0];
  show(`<h2>${T('steps', { n: S.length })}</h2><p>${label(n)}</p><ol class="how">${S.map((s, i) => `<li><canvas data-w="72"></canvas><span><b>${i + 1}. ${L(s.n)}</b><small>${first(s)}</small></span></li>`).join('')}</ol><ul class="notes">${UI.notes.map(t => `<li>${fill(L(t)).replace('{n}', TURNS[n])}</li>`).join('')}</ul><div class="act end"><button id="i-toturns">${T('seeTurns')}</button><button class="big" id="i-ok">${T('close')}</button></div>`);
  $$('.how canvas').forEach((c, i) => picStage(c, i, K)); $('#i-toturns').onclick = () => turnsDialog(n); $('#i-ok').onclick = () => dlg.close(); dlg.scrollTop = 0;
}
function turnsDialog(n) { // every turn with its letter
  const turns = n > 3 ? [...new Set(['R', 'Rw', ...n === 5 ? ['3R'] : [], ...n > 4 ? ['3Rw'] : [], ...n > 5 ? ['3R'] : [], 'L', 'Lw', 'U', 'Uw', 'D', 'F', 'x', 'y', 'z'])] : Object.keys(MOVES).filter(k => k[0] !== 'B');
  show(`<h2>${T('letters')}</h2><p>${T('lettersS')}</p><div class="lets">${turns.map(k => `<div>${pict(k, '', n)}<span><b>${k}</b><br>${L(moveText(k, n))}</span></div>`).join('')}</div><div class="act end"><button class="big" id="i-ok">${T('close')}</button></div>`); $('#i-ok').onclick = () => dlg.close(); dlg.scrollTop = 0;
}
const LEFT = ['yellow', 'green', 'red']; // so white, blue and orange stand below each other, whichever side is up
const pairs = () => `<div class="opp">${['UD', 'FB', 'LR'].map(s => [...s].sort((a, b) => LEFT.includes(col[b]) - LEFT.includes(col[a]))).map(p => `<span>${p.map(f => `<i style="background:${PAINT[col[f]]}"></i><b>${NAMES[col[f]][lang]}</b>`).join('<em>↔</em>')}</span>`).join('')}</div>`; // the colours on opposite sides
function introScreen() { // what a newcomer needs before the first turn: pieces, colours, turns, the way to solve
  G = { id: 'intro', idle: true, st: K3.solved };
  const card = (pic, t, line, id, link) => `<div class="card"><div class="pic">${pic}</div><div class="txt"><b>${T(t)}</b><p>${T(line)}</p>${t === 'inCol' ? pairs() : ''}${id ? `<button class="new" id="${id}">${T(link, { n: steps(3).length })}${ic('next')}</button>` : ''}</div></div>`, cv = '<canvas data-w="150"></canvas>';
  app.innerHTML = `${tabs('intro')}<section class="map practice intro"><div class="lead"><div><h1>${T('inT')}</h1><p>${T('inG')}</p></div></div><div class="cards">${card(`<div class="kinds">${['inC', 'inE', 'inK'].map((k, i) => `<figure><canvas data-w="110"></canvas><figcaption><b>${T(k)}</b> ${L(UI.inHas[i])}</figcaption></figure>`).join('')}</div>`, 'inPart', 'inPartS')}${card(cv + cv, 'inCol', 'inColS', 'i-cube', 'inColB')}${card(cv, 'inTurn', 'inTurnS', 'i-turns', 'seeTurns')}${card(cv, 'inWay', 'inWayS', 'i-steps', 'seeSteps')}</div><button class="big" id="i-go">${T('inGo')}${ic('next')}</button>${BY}</section>`;
  tabClicks(); const c = $$('.intro canvas'), only = at => ({ rel: id => K3.pos[id].c.join() === at }); // one piece in colour, the others gray
  still(c[0], only('0,0,2')); still(c[1], only('0,2,2')); still(c[2], only('2,2,2')); still(c[3], {}); still(c[4], {}, BACK); still(c[5], { arrow: K3.parse('R'), still: true, t: 0 }, { zoom: 1 }); picStage(c[6], 4);
  $('#i-cube').onclick = colorDialog; $('#i-turns').onclick = () => turnsDialog(3); $('#i-steps').onclick = () => stepsDialog(3); $('#i-go').onclick = () => go('practice');
}
function practiceScreen() { // five short lessons, from the first colour to three turns
  const nx = GAMES.find(id => !done[id]), n = GAMES.filter(id => done[id]).length; G = { id: 'practice', idle: true, st: K3.solved };
  app.innerHTML = `${tabs('practice')}<section class="map practice"><div class="lead"><div><h1>${T('pracB')}</h1><p>${T('pracG')}</p></div><div class="score"><b>${n} / ${GAMES.length}</b><div class="path" aria-hidden="true">${GAMES.map(id => `<i style="--p:${done[id] ? 100 : 0}%"></i>`).join('')}</div></div></div><div class="lessons">${GAMES.map((id, i) => `<button class="lesson${id === nx ? ' nx' : ''}" data-go="${id}"><span class="pic"><canvas data-w="120"></canvas></span><span class="txt"><b>${i + 1}. ${T(id)}</b><small>${T(id[0] === 'h' ? 'homeS' : id + 'S')}</small></span><span class="mk${done[id] ? ' ok' : ''}"${done[id] ? ` role="img" aria-label="${T('close')}"` : ''}>${ic(done[id] ? 'tick' : 'next')}</span></button>`).join('')}</div>
  <details><summary>${T('tipsT')}</summary><ul>${UI.tips.map(t => `<li>${fill(L(t))}</li>`).join('')}</ul></details><button class="big" id="i-go">${T('toSolve')}${ic('next')}</button></section>`;
  $('#i-go').onclick = () => go('home'); tabClicks(); const cv = $$('.lesson canvas'); still(cv[0], { st: K3.run(K3.solved, "R U F' L D B' R") }); still(cv[1], { arrow: K3.parse('R'), still: true, t: 0 }, { zoom: 1 }); [["U'"], ["R'", 'U'], ['F', "R'", 'U']].forEach((m, i) => still(cv[2 + i], { st: K3.run(K3.solved, m) }));
  $$('[data-go]').forEach(b => b.onclick = () => go(b.dataset.go));
}
function head() {
  document.documentElement.lang = LANGS[lang].tag; const at = G?.id || 'home', home = TABS.some(t => t[0] === at);
  const t = home ? '' : at === 'solve' ? T('solveN', { n: label(kub().n) }) : at === 'photo' ? T('photoS', { n: label(G.P.n) }) : at === 'free' ? T('freeN', { n: label(kub().n) }) : T(at);
  const h = `${home ? '' : `<button class="i" id="t-home" aria-label="${T('backTo', { t: T(GAMES.includes(at) ? 'tabPrac' : 'tabSolve') })}">${ic('left').replace('<svg', '<svg width="26"')}</button>`}<b${home ? ' class="brand"' : ''}>${home ? `${grid(3)}<span>${T('title')}</span>` : t}</b><button class="col" id="t-col" aria-haspopup="dialog" aria-label="${T('set')}">${ic('gear')}<span>${T('set')}</span></button><button class="i" id="t-snd" aria-label="${T('sound')}" aria-pressed="${sound}">${ic(sound ? 'on' : 'off').replace('<svg', '<svg width="26"')}</button><button id="t-lang" aria-haspopup="dialog" aria-label="${T('lang')}${lang === 2 ? '：' : ': '}${LANGS[lang].name}">${ic('globe')}<span>${LANGS[lang].short}</span></button>`;
  if (head.last === h) return; head.last = h; $('#top').innerHTML = h;
  $('#t-home')?.addEventListener('click', () => go(GAMES.includes(G?.id) ? 'practice' : 'home')); $('#t-col').onclick = colorDialog; $('#t-snd').onclick = () => { sound = !sound; store.set('sound', sound); if (!sound) hush(); head(); };
  $('#t-lang').onclick = langDialog;
}
function langDialog() { // each language under its own name, so everyone finds theirs
  show(`<h2>${T('lang')}</h2><div class="langs">${LANGS.map((l, i) => `<button id="t-${l.code}" lang="${l.tag}" aria-label="${l.name}" aria-pressed="${i === lang}"><b>${l.name}</b>${i === lang ? ic('tick') : ''}</button>`).join('')}</div>`);
  LANGS.forEach((l, i) => $('#t-' + l.code).onclick = () => { dlg.close(); if (lang === i) return; hush(); lang = i; store.set('lang', i); keepVoice(); refresh(); if (G.tl) announce(); });
}
const timing = Timer({ $, $$, app, dlg, T, ic, store, show, label, beep, speak, hush, go, tabClicks, tabs: () => tabs('timer'), enter: g => { stopCam(); hush(); anim = null; bits = []; clearTimeout(timer); G = g; view = null; },
  get size() { return size; }, set size(n) { size = n; store.set('size', n); wanted++; document.body.classList.remove('mixing'); } });
const keepVoice = () => navigator.serviceWorker?.controller?.postMessage({ voice: code() }); // the language in use also works without a connection
function refresh() { // same place, new language or colours
  const id = G?.id; if (G?.tl) { const v = { yaw: view.yaw, pitch: view.pitch }; G.playing = false; clearTimeout(timer); G.note = ''; playScreen(); Object.assign(view, v); } else ({ intro: introScreen, home: homeScreen, practice: practiceScreen, photo: () => photoScreen(G.P), free: freePlay, timer: timing.screen, colors: () => colorGame(G.n % 8) })[id]?.(); head();
}
function go(id) { if (isFull()) setFull(false); if (location.hash.slice(1) === id) route(); else location.hash = id; }
let here = ''; // the browser's back button closes an open panel first and stays on this screen
function place() { // the plain address: the introduction the first time, afterwards the tab used last. The tab gets its own address, so the back button returns to it
  const id = TABS.find(t => t[0] === store.get('tab', ''))?.[0] || 'intro'; try { history.replaceState(null, '', '#' + id); } catch { } return id;
}
function route() {
  if (dlg.open && here) { dlg.close(); history.pushState(null, '', '#' + here); return; }
  if (isFull()) { setFull(false); if (here === 'free' && location.hash !== '#free') { history.pushState(null, '', '#free'); return; } } // back leaves full screen first
  stopCam(); timing.leave(); const id = location.hash.slice(1) || place(); hush(); clearTimeout(timer); anim = null; bits = []; if (dlg.open) dlg.close(); scrollTo(0, 0);
  if (/^solve[456]?$/.test(id)) {
    const n = +id[5] || 3, cube = fresh, old = cube ? null : saved(n); fresh = false; if (size !== n) store.set('size', size = n);
    if (n > 3 && !old && !cube?.plan) { homeScreen(); head(); here = 'home'; return void newCube(n); } // opened by its address: the cube is still being made
    start('solve', old ? { saved: { id: 'solve', arrow: true, stages: true, ...old } } : { k: 'scr', cube: cube?.plan && cube }); if (n > 3) setTimeout(() => prepare(n), 4000);
  }
  else if (id === 'photo') { photos(); speak(G.line, true); } else if (id === 'free') freePlay(); else if (id === 'timer') timing.screen(); else if (id === 'colors') colorGame(); else if (GAMES.includes(id)) start(id); else if (id === 'practice' || id === 'kids') practiceScreen(); else if (id === 'intro') introScreen(); else homeScreen(); head(); here = G.id === 'solve' ? slot(kub().n) : G.id; if (TABS.some(t => t[0] === G.id)) store.set('tab', G.id);
}
addEventListener('hashchange', route);
addEventListener('keydown', e => { if (!G?.tl || dlg.open || e.target.matches('input') || e.metaKey || e.ctrlKey || e.altKey) return; const once = f => { e.preventDefault(); if (!e.repeat) f(); }; /* a key held down counts once */ if (e.key === 'ArrowRight') once(nextTurn); if (e.key === ' ' && !e.target.matches('button')) once(() => play(!G.playing)); if (e.key === 'ArrowLeft') once(back); });
if (/^https/.test(location.protocol) || location.search === '?sw') { navigator.serviceWorker?.register('sw.js').catch(() => { }); navigator.serviceWorker?.addEventListener('controllerchange', keepVoice); keepVoice(); } // opens without a connection after the first visit
dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); if (e.target.matches('.more')) dlg.scrollTo({ top: dlg.scrollTop + dlg.clientHeight * .6, behavior: calm.matches ? 'auto' : 'smooth' }); });
dlg.addEventListener('scroll', under, { passive: true }); addEventListener('resize', under);
let wide = 0; new ResizeObserver(([e]) => { // WebKit, the engine of every iPhone and iPad, keeps row heights of an in-between width when the screen is turned: a new width gets a second, fresh layout
  const w = Math.round(e.contentRect.width), turned = wide && w && w !== wide; wide = w || wide;
  if (turned) requestAnimationFrame(() => { document.body.classList.add('afresh'); document.body.offsetHeight; document.body.classList.remove('afresh'); under(); });
}).observe(app);
if (sound) setTimeout(() => { load(code()).catch(() => { }); if (size > 3) load(code() + '-big').catch(() => { }); }, 900);
self.__t = { get G() { return G; }, get anim() { return anim; }, start, advance, cur, photoScreen, get view() { return view; }, get col() { return col; } };
route();
}
