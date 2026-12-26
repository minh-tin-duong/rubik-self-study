// Timed practice: a scramble, a clock that starts and stops by touch, and every time kept on this device.
// Times of one size are a list of [milliseconds, penalty, when, scramble, where]: penalty 1 is +2 seconds, 2 is DNF; where 0 is a real cube, 1 the cube on the screen.
const Times = {
  DNF: Infinity, of: s => s[1] === 2 ? Infinity : s[0] + (s[1] === 1 ? 2000 : 0),
  mean: l => l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0,
  average(list, n) { // the last n solves without the fastest and the slowest; one DNF counts as the slowest, two make the average a DNF
    if (list.length < n) return 0; const t = list.slice(-n).map(Times.of).sort((a, b) => a - b).slice(1, -1); return t.at(-1) === Infinity ? Infinity : Times.mean(t);
  },
  best: list => list.reduce((b, s) => Math.min(b, Times.of(s)), Infinity),
  day: ms => { const d = new Date(ms); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); },
  days(list) { // one entry for each day of practice, oldest first
    const m = new Map(); for (const s of list) { const k = Times.day(s[2]); m.has(k) ? m.get(k).push(s) : m.set(k, [s]); }
    return [...m].sort((a, b) => a[0] - b[0]).map(([day, l]) => { const ok = l.map(Times.of).filter(isFinite); return { day, list: l, best: ok.length ? Math.min(...ok) : Infinity, avg: ok.length ? Times.mean(ok) : Infinity }; });
  },
  streak(days, now) { // days in a row, up to today or yesterday
    const has = new Set(days.map(d => d.day)), d = new Date(Times.day(now)); if (!has.has(d.getTime())) d.setDate(d.getDate() - 1); let n = 0; while (has.has(d.getTime())) { n++; d.setDate(d.getDate() - 1); } return n;
  },
  text(ms, round) { // 12.34 or 1:02.34; a single time is cut off, an average is rounded, as in competitions
    if (ms === Infinity) return 'DNF'; if (!ms) return '–'; const c = round ? Math.round(ms / 10) : Math.floor(ms / 10), two = v => String(v).padStart(2, '0'), s = Math.floor(c / 100), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60;
    return (h ? h + ':' + two(m) + ':' + two(s % 60) : m ? m + ':' + two(s % 60) : s % 60) + '.' + two(c % 100);
  },
  KEEP: 5000,
  trim(list) { // the newest are kept, and the fastest of each kind for good
    if (list.length <= Times.KEEP) return list; const cut = list.length - Times.KEEP, old = list.slice(0, cut), top = [0, 1].map(k => old.filter(s => s[4] === k && s[1] !== 2).sort((a, b) => Times.of(a) - Times.of(b))[0]).filter(Boolean); return [...top, ...list.slice(cut)];
  }
};

function Timer(e) { // e: the parts of the app that this screen uses
  const { $, $$, app, dlg, T, ic, store, show, still, label } = e, HOLD = 300, BOUNCE = 300, LOOK = 15000, FAST = '#1553d6', MEAN = '#7d8696';
  let kind = store.get('timeKind', 0) ? 1 : 0, look = store.get('timeLook', false), st = 'idle', t0 = 0, seen = 0, wait = 0, raf = 0, lock = null, scr = {}, last = null, gone = null, note = '', quiet = 0, beeps = 0;
  const key = n => 'times' + n, load = n => { const l = store.get(key(n), []); return Array.isArray(l) ? l : []; }, mine = () => load(e.size).filter(s => s[4] === kind);
  const best = () => { const l = mine(); return Math.min(Times.best(l), kind && l.length && store.get('best' + e.size, 0) || Infinity); }, same = (a, b) => a[2] === b[2] && a[0] === b[0] && a[4] === b[4];
  const add = (n, s) => { const l = load(n); l.push(s); l.sort((a, b) => a[2] - b[2]); store.set(key(n), Times.trim(l)); navigator.storage?.persist?.().catch(() => { }); }; // asks the browser not to clear the times
  const change = (n, s, f) => store.set(key(n), load(n).flatMap(x => same(x, s) ? f(x) : [x]));
  const record = (n, s, back) => { // free play shows its own best time: a deleted time must not stay the best, and one brought back counts again
    if (s[4] !== 1) return; const was = store.get('best' + n, 0), top = Times.best(load(n).filter(x => x[4] === 1)); if (back ? !was || s[0] < was : Math.floor(was / 10) * 10 === s[0]) store.set('best' + n, top === Infinity ? 0 : top);
  };
  const date = (d, long) => new Intl.DateTimeFormat(document.documentElement.lang, long ? { day: 'numeric', month: 'long', year: 'numeric' } : { day: 'numeric', month: 'short' }).format(d);
  const scramble = fresh => { const n = e.size; return fresh || !scr[n] ? scr[n] = Cube.of(n).scramble(e.full[n]) : scr[n]; };

  /* the clock */
  const pad = () => $('#tm-pad'), busy = () => st === 'look' || st === 'run';
  const awake = on => { if (!on) { lock?.release?.().catch(() => { }); lock = null; } else navigator.wakeLock?.request('screen').then(l => { if (busy()) lock = l; else l.release(); }).catch(() => { }); };
  const loop = () => { cancelAnimationFrame(raf); if (!busy() || !pad()) return; const now = Date.now();
    if (st === 'run') $('#tm-time').textContent = Times.text(Math.max(10, now - t0)).slice(0, -1);
    else { const left = LOOK - (now - seen); $('#tm-time').textContent = left > 0 ? Math.ceil(left / 1000) : left > -2000 ? '+2' : 'DNF'; const b = left <= 3000 ? 2 : left <= 7000 ? 1 : 0; if (b > beeps) { beeps = b; e.beep(...b > 1 ? [880, 880] : [880]); } }
    raf = requestAnimationFrame(loop);
  };
  const face = () => { // what the pad shows in each state
    const p = pad(); if (!p) return; const held = wait ? 'hold' : '', ready = wait === -1; p.dataset.st = ready ? 'ready' : held || st; document.body.classList.toggle('timing', busy()); if (busy() && !p.matches('.all')) p.parentNode.style.height = p.offsetHeight + 'px'; else if (!busy()) p.parentNode.style.height = ''; p.classList.toggle('all', busy()); // the page keeps its height, so nothing moves under the finger
    p.classList.remove('won'); $('#tm-x').hidden = st !== 'look';
    $('#tm-hint').textContent = ready ? T('tmReady') : note || (st === 'run' ? T('tmStop') : st === 'look' ? T('tmLook') : look ? T('tmInspGo') : T('tmHold')); const k = $('#tm-key'); k.hidden = busy() || !!wait || look && !note; k.classList.toggle('how', !!note); k.textContent = note ? T(look ? 'tmInspGo' : 'tmHold') : T('tmKey'); // under a message stands how to start again
    if (!busy()) { $('#tm-time').textContent = last ? Times.text(Times.of(last)) : '0.00'; } $('#tm-time').classList.toggle('long', $('#tm-time').textContent.length > 5);
    const a = $('#tm-after'); a.hidden = busy() || !(last || gone); a.innerHTML = gone ? `<button data-a="undo">${ic('back')}${T('tmUndo')}</button>` : last ? `<button data-a="1" aria-pressed="${last[1] === 1}">+2</button><button data-a="2" aria-pressed="${last[1] === 2}">DNF</button><button data-a="del">${ic('bin')}${T('tmDel')}</button>` : '';
    a.querySelectorAll('button').forEach(b => b.onclick = () => { const k = b.dataset.a, n = e.size; if (k === 'undo') { add(n, gone); last = gone; gone = null; note = ''; } else if (k === 'del') { change(n, last, () => []); gone = last; last = null; note = T('tmGone'); } else { const p = last[1] === +k ? 0 : +k; change(n, last, x => [[x[0], p, ...x.slice(2)]]); last = [last[0], p, ...last.slice(2)]; note = ''; } face(); figures(); });
  };
  const press = () => { // a finger or the space bar goes down
    if (st === 'run') { if (Date.now() - t0 >= BOUNCE) stop(); return; } if (Date.now() < quiet || wait) return; note = '';
    if (st === 'idle' && look) { wait = 1; return; } wait = setTimeout(() => { wait = -1; face(); }, HOLD); face();
  };
  const lift = () => { if (!wait) return; const w = wait; wait = 0; if (st === 'idle' && look) { st = 'look'; seen = Date.now(); beeps = 0; last = gone = null; awake(1); face(); return loop(); } if (w === -1) return begin(); clearTimeout(w); note = T('tmLonger'); face(); };
  const drop = () => { if (wait > 0) clearTimeout(wait); wait = 0; face(); };
  const begin = () => { const over = st === 'look' ? Date.now() - seen - LOOK : -1; begin.pen = over < 0 ? 0 : over < 2000 ? 1 : 2; st = 'run'; note = ''; last = gone = null; t0 = Date.now(); e.hush(); awake(1); face(); loop(); };
  const stop = () => {
    const now = Date.now(), ms = Math.floor((now - t0) / 10) * 10, n = e.size, was = best(), had = mine().length; st = 'idle'; quiet = now + 500; awake(0); cancelAnimationFrame(raf);
    last = [ms, begin.pen || 0, now, scramble().join(' '), 0]; add(n, last); scramble(1); const won = had && Times.of(last) < was; note = won ? T('record') : ''; face(); pad().classList.toggle('won', !!won); paper(); figures(); if (won) { e.beep(523, 659, 784, 1047); e.speak(T('great'), true); } else e.beep(660);
  };
  const leave = () => { if (wait > 0) clearTimeout(wait); cancelAnimationFrame(raf); awake(0); st = 'idle'; wait = 0; note = ''; last = gone = null; document.body.classList.remove('timing'); };
  document.addEventListener('visibilitychange', () => { if (!document.hidden && busy()) awake(1); }); // the clock goes by the time of day, so it stays right in the background
  const here = ev => pad() && !kind && !dlg.open && !ev.metaKey && !ev.ctrlKey && !ev.altKey;
  addEventListener('keydown', ev => { if (!here(ev)) return; if (st === 'run') { ev.preventDefault(); if (!ev.repeat) press(); } else if (ev.key === 'Escape' && st === 'look') quit(); else if (ev.key === ' ' && !ev.target.matches('button,summary')) { ev.preventDefault(); if (!ev.repeat) press(); } });
  addEventListener('keyup', ev => { if (pad() && ev.key === ' ' && wait) { ev.preventDefault(); lift(); } }); addEventListener('blur', () => { if (wait) drop(); });
  const quit = () => { leave(); face(); };

  /* the scramble for a real cube */
  const paper = () => { const n = e.size, K = Cube.of(n), s = scramble(), b = $('#tm-scr'); if (!b) return; b.innerHTML = s.map(t => `<span>${t}</span>`).join(' '); still($('#tm-cube'), { cube: K, st: K.run(K.solved, s) }); };
  const steps = () => { // the scramble as pictures, one turn at a time
    const n = e.size, K = Cube.of(n), s = scramble(); let i = 0;
    show(`<h2>${T('tmScr')} ${label(n)}</h2><div class="tm-film"><canvas data-w="230"></canvas><b id="tm-tok"></b><p id="tm-say" aria-live="polite"></p><small id="tm-pos"></small></div><div class="act two-up"><button id="tm-prev">${ic('back')}${T('back')}</button><button class="big" autofocus id="tm-next"></button></div>`);
    const draw = () => { const t = s[i], end = i === s.length; still($('.tm-film canvas'), { cube: K, st: K.run(K.solved, s.slice(0, i)), ...end ? {} : { arrow: K.parse(t), still: true, t: 0 } }, { zoom: .88 }); $('#tm-tok').textContent = end ? '' : t; $('#tm-say').textContent = end ? T('tmEnd') : e.move(t, n); $('#tm-pos').textContent = `${Math.min(i + 1, s.length)} / ${s.length}`; $('#tm-prev').setAttribute('aria-disabled', !i); $('#tm-next').textContent = T(end ? 'close' : 'tmNext'); };
    $('#tm-prev').onclick = () => { if (i) { i--; draw(); } }; $('#tm-next').onclick = () => { if (i === s.length) return dlg.close(); i++; draw(); }; draw();
  };

  /* the figures, the days and the list */
  const tile = (v, k) => `<div><b>${v}</b><small>${k}</small></div>`;
  function figures() {
    const l = mine(), n = l.length, box = $('#tm-fig'); if (!box) return; const b = best(), days = Times.days(l), now = Date.now(), today = days.at(-1)?.day === Times.day(now) ? days.at(-1) : null, before = days.filter(d => d.day < Times.day(now) && isFinite(d.avg)).at(-1), run = Times.streak(days, now);
    box.innerHTML = tile(b === Infinity ? '–' : Times.text(b), T('best')) + tile(Times.text(Times.average(l, 5), 1), T('tmAo', { n: 5 })) + tile(Times.text(Times.average(l, 12), 1), T('tmAo', { n: 12 })) + tile(n, T('tmCount'));
    const diff = today && before && isFinite(today.avg) ? before.avg - today.avg : 0, line = Math.abs(diff) >= 5 ? T(diff > 0 ? 'tmFaster' : 'tmSlower', { n: (Math.abs(diff) / 1000).toFixed(2), c: date(before.day) }) : '';
    $('#tm-days').innerHTML = `<h2>${T('tmProg')}</h2>${!n ? `<p>${T('tmFirst')}</p>` : `<div class="tm-today"><b>${T('tmToday')}</b>${run > 1 ? `<span>${T('tmStreak', { n: run })}</span>` : ''}</div>${today ? `<div class="stats">${tile(today.list.length, T('tmCount'))}${tile(Times.text(today.best), T('tmBestD'))}${tile(Times.text(today.avg, 1), T('tmAvg'))}</div>` : `<p>${T('tmNone')}</p>`}${line ? `<p>${line}</p>` : ''}<div id="tm-chart"></div>${n >= 5 ? `<p class="tm-fine">${T('tmAvgIs')}</p>` : ''}<button class="big up" id="tm-all">${ic('speed')}${T('tmAll')}</button>`}<p class="tm-fine">${T('tmPrivate')}</p>`;
    if (n) { chart(days.filter(d => isFinite(d.avg)).slice(-14)); $('#tm-all').onclick = list; }
  }
  function chart(days) { // fastest and average time of each day of practice, the last 14 of them
    const box = $('#tm-chart'); if (!box) return; if (days.length < 2) { box.innerHTML = `<p class="tm-fine">${T('tmMore')}</p>`; return; }
    const W = Math.max(240, box.clientWidth), H = 190, L = 44, R = 14, Y0 = 12, Y1 = H - 28, v = days.flatMap(d => [d.best, d.avg]).map(x => x / 1000), lo = Math.min(...v), hi = Math.max(...v), step = [.1, .2, .5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 1200, 3600].find(s => (Math.ceil(hi / s) - Math.floor(lo / s)) <= 4) || 7200, a = Math.floor(lo / step) * step, z = Math.max(a + step, Math.ceil(hi / step) * step);
    const x = i => L + 6 + (W - L - R - 12) * i / (days.length - 1), y = s => Y1 - (Y1 - Y0) * (s - a) / (z - a), tick = s => step < 1 ? s.toFixed(1) : s >= 60 ? Math.floor(s / 60) + ':' + String(Math.round(s % 60)).padStart(2, '0') : String(Math.round(s)), marks = []; for (let s = a; s <= z + step / 9; s += step) marks.push(s);
    const line = (k, c) => `<path d="${days.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(d[k] / 1000).toFixed(1)}`).join('')}" fill="none" stroke="${c}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>${days.map((d, i) => `<circle cx="${x(i).toFixed(1)}" cy="${y(d[k] / 1000).toFixed(1)}" r="4.5" fill="${c}" stroke="#fff" stroke-width="2"/>`).join('')}`;
    const every = Math.ceil(days.length / Math.max(2, Math.floor((W - L) / 72))), names = days.map((d, i) => (days.length - 1 - i) % every ? '' : `<text x="${x(i).toFixed(1)}" y="${H - 8}" text-anchor="${i === days.length - 1 ? 'end' : 'middle'}" ${i === days.length - 1 ? `dx="${R}"` : ''}>${date(d.day)}</text>`).join('');
    box.innerHTML = `<div class="tm-key"><span><i style="background:${MEAN}"></i>${T('tmAvg')}</span><span><i style="background:${FAST}"></i>${T('tmBestD')}</span></div><div class="tm-plot"><svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${T('tmProg')}">${marks.map(s => `<path d="M${L} ${y(s).toFixed(1)}H${W}" stroke="#e3e8f0"/><text x="${L - 8}" y="${(y(s) + 4).toFixed(1)}" text-anchor="end">${tick(s)}</text>`).join('')}${names}<path id="tm-cross" d="" stroke="#8b93a1"/>${line('avg', MEAN)}${line('best', FAST)}</svg><div class="tm-tip" hidden></div></div>`;
    const plot = $('.tm-plot'), tip = $('.tm-tip'), at = ev => { const px = ev.clientX - plot.getBoundingClientRect().left, i = Math.max(0, Math.min(days.length - 1, Math.round((px - L - 6) / (W - L - R - 12) * (days.length - 1)))), d = days[i]; $('#tm-cross').setAttribute('d', `M${x(i)} ${Y0}V${Y1}`); tip.hidden = false; tip.innerHTML = `<b>${date(d.day, 1)}</b><span><i style="background:${MEAN}"></i>${T('tmAvg')} <b>${Times.text(d.avg, 1)}</b></span><span><i style="background:${FAST}"></i>${T('tmBestD')} <b>${Times.text(d.best)}</b></span>`; tip.style.left = Math.max(0, Math.min(W - tip.offsetWidth, x(i) + (x(i) > W / 2 ? -tip.offsetWidth - 12 : 12))) + 'px'; }, off = () => { tip.hidden = true; $('#tm-cross')?.setAttribute('d', ''); };
    plot.onpointermove = plot.onpointerdown = at; plot.onpointerleave = off;
  }
  function list() { // every time, newest first, by day; each has its own delete button, and one tap opens a time to see its scramble or correct it
    const n = e.size, rows = []; let left = 300, any = false; show(`<h2>${T('tmAll')}</h2><p>${label(n)} · ${T(kind ? 'tmScreen' : 'tmReal')}</p>${kind ? '' : `<p>${T('tmPen')}</p>`}<div class="tm-list">${Times.days(mine()).reverse().map(d => { const rows = d.list.slice().reverse().slice(0, Math.max(0, left)); left -= rows.length; return `<h3><b>${date(d.day, 1)}</b><span data-day="${d.day}"></span></h3>${rows.map(s => `<div class="tm-row" data-at="${s[2]}" data-ms="${s[0]}"><details><summary></summary></details><button data-a="del"></button></div>`).join('')}`; }).join('')}</div>`);
    const redraw = () => { const m = new Map(Times.days(mine()).map(d => [d.day, d])); const top = best(); rows.forEach(f => f(top)); $$('.tm-list h3 span').forEach(h => { const d = m.get(+h.dataset.day); h.textContent = d ? `${T('tmBestD')} ${Times.text(d.best)} · ${T('tmAvg')} ${Times.text(d.avg, 1)}` : ''; }); };
    $$('.tm-row').forEach(r => { let s = mine().find(x => x[2] === +r.dataset.at && x[0] === +r.dataset.ms), off = false; const d = r.firstChild, del = r.lastChild;
      rows.push(top => { r.classList.toggle('off', off); del.innerHTML = off ? ic('back') + T('tmUndo') : ic('bin'); del.setAttribute('aria-label', `${T(off ? 'tmUndo' : 'tmDel')} ${Times.text(Times.of(s))}`);
        d.innerHTML = `<summary><b>${Times.text(Times.of(s))}${s[1] === 1 ? ' <small>+2</small>' : ''}</b>${!off && Times.of(s) === top ? `<em>${T('best')}</em>` : ''}<span>${off ? T('tmGone') : new Intl.DateTimeFormat(document.documentElement.lang, { hour: 'numeric', minute: '2-digit' }).format(s[2])}</span></summary>${s[3] ? `<p class="tm-letters">${s[3]}</p>` : ''}${off || kind ? '' : `<div class="tm-fix"><button data-a="1" aria-pressed="${s[1] === 1}">+2</button><button data-a="2" aria-pressed="${s[1] === 2}">DNF</button></div>`}`;
        d.querySelectorAll('.tm-fix button').forEach(b => b.onclick = () => { const k = +b.dataset.a, p = s[1] === k ? 0 : k; any = true; change(n, s, x => [[x[0], p, ...x.slice(2)]]); s = [s[0], p, ...s.slice(2)]; redraw(); }); });
      del.onclick = () => { any = true; if (off) { add(n, s); record(n, s, true); } else { change(n, s, () => []); record(n, s); d.open = false; } off = !off; redraw(); }; });
    redraw();
    dlg.addEventListener('close', () => { if (!any) return; if (last && !(last = mine().find(x => x[2] === last[2]) || null)) note = ''; face(); figures(); }, { once: true });
  }

  /* the screen */
  function screen() {
    leave(); const n = e.size, K = Cube.of(n); e.enter({ id: 'timer', K, st: K.solved });
    app.innerHTML = `${e.tabs()}<section class="tm${kind ? ' on-screen' : ''}"><div class="tm-main">
    <div class="tm-pick"><div class="tm-seg" role="group" aria-label="${T('pickSize')}">${[3, 4, 5, 6].map(k => `<button data-n="${k}" aria-pressed="${k === n}">${label(k)}</button>`).join('')}</div><div class="tm-seg" role="group" aria-label="${T('tmKind')}">${['tmReal', 'tmScreen'].map((k, i) => `<button data-k="${i}" aria-pressed="${i === kind}">${T(k)}</button>`).join('')}</div></div>
    ${kind ? `<div class="tm-card tm-go"><canvas id="tm-cube"></canvas><p>${T('tmPlayG')}</p><button class="big" id="tm-play">${ic('mix')}${T('tmPlay')}</button></div>`
      : `<div class="tm-card tm-paper${n > 3 ? ' long' : ''}"><p>${T('tmFrom')}</p><canvas id="tm-cube"></canvas><p class="tm-letters${n > 4 ? ' many' : ''}" id="tm-scr" translate="no"></p><div class="tm-acts"><button id="tm-steps">${ic('play')}${T('tmSteps')}</button><button id="tm-new">${ic('mix')}${T('tmNew')}</button></div></div>
    <div class="tm-spot"><div id="tm-pad" class="tm-pad" role="button" tabindex="0" aria-describedby="tm-hint"><button class="i" id="tm-x" hidden aria-label="${T('shut')}">${ic('x')}</button><b id="tm-time" role="timer">0.00</b><p id="tm-hint" aria-live="polite"></p><small id="tm-key">${T('tmKey')}</small></div></div>
    <div id="tm-after" class="tm-after" hidden></div>
    <button id="tm-look" class="tm-switch" role="switch" aria-checked="${look}"><span>${T('tmInsp')}</span><i></i></button>`}
    </div><div class="tm-side"><div class="stats four" id="tm-fig"></div><div class="tm-card" id="tm-days"></div></div></section>`;
    e.tabClicks(); $('.tm').addEventListener('click', ev => { if (ev.detail) document.activeElement?.blur(); }); // after a click the space bar belongs to the clock again
    $$('[data-n]', app).forEach(b => b.onclick = ev => { e.size = +b.dataset.n; screen(); if (!ev.detail) $(`.tm-seg [data-n="${e.size}"]`).focus({ preventScroll: true }); }); $$('[data-k]', app).forEach(b => b.onclick = ev => { kind = +b.dataset.k; store.set('timeKind', kind); screen(); if (!ev.detail) $(`.tm-seg [data-k="${kind}"]`).focus({ preventScroll: true }); });
    if (kind) { still($('#tm-cube'), { cube: K, st: K.run(K.solved, scramble()) }); $('#tm-play').onclick = () => e.play(); } else {
      const p = pad(); p.onpointerdown = ev => { if (ev.target.closest('#tm-x') || ev.button) return; ev.preventDefault(); document.activeElement?.blur(); try { p.setPointerCapture(ev.pointerId); } catch { } press(); }; p.onpointerup = lift; p.onpointercancel = drop; p.oncontextmenu = ev => ev.preventDefault();
      $('#tm-x').onclick = quit; $('#tm-steps').onclick = steps; $('#tm-new').onclick = () => { scramble(1); paper(); }; $('#tm-look').onclick = () => { look = !look; store.set('timeLook', look); $('#tm-look').setAttribute('aria-checked', look); note = ''; face(); }; paper(); face();
    }
    figures();
  }
  let wide = innerWidth; addEventListener('resize', () => { if (innerWidth === wide) return; wide = innerWidth; if (app.querySelector('.tm') && !busy() && !wait) { figures(); if (!kind) paper(); } });
  return { screen, leave, add: (n, ms) => add(n, [Math.floor(ms / 10) * 10, 0, Date.now(), '', 1]), show: () => { kind = 1; store.set('timeKind', 1); e.go('timer'); } };
}
