// The timer for real cubes: a clock that starts and stops by touch, for one player or for several around one screen, and every time kept on this device.
// Times of one size are a list of [milliseconds, 0, when, scramble, where]: the second value held a competition penalty up to version 20 and is not used any more; where 0 is a real cube, 1 the cube on the screen (free play), 2 a round of several players: its second value is the list of all their times and the first one is the winner's.
const Times = {
  of: s => s[0],
  mean: l => l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0,
  average: (list, n) => list.length < n ? 0 : Times.mean(list.slice(-n).map(Times.of)), // the last n solves
  best: list => list.reduce((b, s) => Math.min(b, Times.of(s)), Infinity),
  day: ms => { const d = new Date(ms); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); },
  days(list) { // one entry for each day of practice, oldest first
    const m = new Map(); for (const s of list) { const k = Times.day(s[2]); m.has(k) ? m.get(k).push(s) : m.set(k, [s]); }
    return [...m].sort((a, b) => a[0] - b[0]).map(([day, l]) => { const t = l.map(Times.of); return { day, list: l, best: Math.min(...t), avg: Times.mean(t) }; });
  },
  streak(days, now) { // days in a row, up to today or yesterday
    const has = new Set(days.map(d => d.day)), d = new Date(Times.day(now)); if (!has.has(d.getTime())) d.setDate(d.getDate() - 1); let n = 0; while (has.has(d.getTime())) { n++; d.setDate(d.getDate() - 1); } return n;
  },
  text(ms, round) { // 12.34 or 1:02.34; a single time is cut off, an average is rounded, as in competitions
    if (!ms || ms === Infinity) return '–'; const c = round ? Math.round(ms / 10) : Math.floor(ms / 10), two = v => String(v).padStart(2, '0'), s = Math.floor(c / 100), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60;
    return (h ? h + ':' + two(m) + ':' + two(s % 60) : m ? m + ':' + two(s % 60) : s % 60) + '.' + two(c % 100);
  },
  KEEP: 5000,
  trim(list) { // the newest are kept, and the fastest of each kind for good
    if (list.length <= Times.KEEP) return list; const cut = list.length - Times.KEEP, old = list.slice(0, cut), top = [0, 1].map(k => old.filter(s => s[4] === k).sort((a, b) => Times.of(a) - Times.of(b))[0]).filter(Boolean); return [...top, ...list.slice(cut)];
  }
};

function Timer(e) { // e: the parts of the app that this screen uses
  const { $, $$, app, dlg, T, ic, store, show, still, label } = e, BOUNCE = 300, LOOK = 15000, FAST = '#1553d6', MEAN = '#7d8696';
  let many = !!store.get('timeMany', false), kind = many ? 2 : 0, look = store.get('timePrep', true), mix = store.get('timeMix', false), st = 'idle', t0 = 0, seen = 0, wait = 0, raf = 0, lock = null, scr = {}, last = null, gone = [], note = '', quiet = 0, beeps = 0, taps = [], tapped = null, refresh = null;
  const key = n => 'times' + n, load = n => { const l = store.get(key(n), []); return Array.isArray(l) ? l : []; }, mine = () => load(e.size).filter(s => s[4] === kind);
  const best = () => { const l = mine(); return Math.min(Times.best(l), kind === 1 && l.length && store.get('best' + e.size, 0) || Infinity); };
  const add = (n, ...l) => { store.set(key(n), Times.trim([...load(n), ...l].sort((a, b) => a[2] - b[2]))); navigator.storage?.persist?.().catch(() => { }); }; // asks the browser not to clear the times
  const id = s => s[2] + '-' + s[0] + '-' + s[4];
  const record = (n, l, back) => { // free play shows its own best time: a deleted time must not stay the best, and one brought back counts again
    const top = Times.best(load(n).filter(x => x[4] === 1)); for (const s of l) { const was = store.get('best' + n, 0); if (s[4] === 1 && (back ? !was || s[0] < was : Math.floor(was / 10) * 10 === s[0])) store.set('best' + n, top === Infinity ? 0 : top); }
  };
  const drop = l => { // deletes these times; gone keeps every deletion that can still be taken back, the newest last
    const n = e.size, ids = new Set(l.map(id)); store.set(key(n), load(n).filter(x => !ids.has(id(x)))); record(n, l); gone.push(l); if (last && ids.has(id(last))) last = null; note = T('tmGoneN', { n: l.length }); face(); figures(); refresh?.();
  };
  const undo = () => { const l = gone.pop(); if (!l) return; add(e.size, ...l); record(e.size, l, true); if (!last && l.length === 1 && kind !== 1) last = l[0]; note = ''; face(); figures(); refresh?.(); };
  const date = (d, long) => new Intl.DateTimeFormat(document.documentElement.lang, long ? { day: 'numeric', month: 'long', year: 'numeric' } : { day: 'numeric', month: 'short' }).format(d);
  const scramble = fresh => { const n = e.size; return fresh || !scr[n] ? scr[n] = Cube.of(n).scramble(e.full[n]) : scr[n]; };

  const place = i => T('tmPlace', { n: document.documentElement.lang === 'en' ? i + (i % 100 > 10 && i % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][i % 10] || 'th') : i }), places = l => l.map((ms, i) => `<li><strong>${place(i + 1)}</strong>${Times.text(ms)}</li>`).join(''), crowd = n => n === 1 ? T('tm1') : T('tmPlayers', { n });

  /* the clock: a tap starts the 15 seconds to look, the next one starts the clock, the next one stops it. With several players every tap is the next place, until the round is finished */
  const pad = () => $('#tm-pad'), busy = () => st === 'look' || st === 'run';
  const awake = on => { if (!on) { lock?.release?.().catch(() => { }); lock = null; } else navigator.wakeLock?.request('screen').then(l => { if (busy()) lock = l; else l.release(); }).catch(() => { }); };
  const loop = () => { cancelAnimationFrame(raf); if (!busy() || !pad()) return; const now = Date.now();
    if (st === 'run') $('#tm-time').textContent = Times.text(Math.max(10, now - t0)).slice(0, -1);
    else { const left = LOOK - (now - seen); $('#tm-time').textContent = Math.max(0, Math.ceil(left / 1000)); if (left <= 0 && pad().dataset.st !== 'over') { pad().dataset.st = 'over'; $('#tm-hint').textContent = T('tmOver'); } const b = left <= 0 ? 3 : left <= 3000 ? 2 : left <= 7000 ? 1 : 0; if (b > beeps) { beeps = b; e.beep(...[[], [880], [880, 880], [1047, 1047, 1047]][b]); } }
    raf = requestAnimationFrame(loop);
  };
  const face = () => { // what the pad shows in each state
    const p = pad(); if (!p) return; p.dataset.st = st; document.body.classList.toggle('timing', busy()); if (busy() && !p.matches('.all')) p.parentNode.style.height = p.offsetHeight + 'px'; else if (!busy()) p.parentNode.style.height = ''; p.classList.toggle('all', busy()); // the page keeps its height, so nothing moves under the finger
    const round = many && st === 'run', how = T(look ? 'tmInspGo' : 'tmHold'); p.classList.remove('won'); $('#tm-x').hidden = st !== 'look';
    $('#tm-hint').textContent = note || (round ? T(taps.length ? 'tmTapNext' : 'tmTapFirst') : st === 'run' ? T('tmStop') : st === 'look' ? T('tmLook') : how); const k = $('#tm-key'); k.hidden = busy(); k.classList.toggle('how', !!note); k.textContent = note ? how : T('tmKey'); // under a message stands how to start again
    if (!busy()) $('#tm-time').textContent = last ? Times.text(last[0]) : '0.00'; $('#tm-time').classList.toggle('long', $('#tm-time').textContent.length > 5);
    const l = round ? taps : !busy() && many && last ? last[1] : []; $('#tm-places').innerHTML = places(l); $('#tm-places').hidden = !l.length; $('#tm-round').hidden = !round; $('#tm-back').hidden = !taps.length; $('#tm-end').textContent = T(taps.length ? 'tmEnd1' : 'tmCancel');
    const a = $('#tm-after'), back = gone.length; a.hidden = busy() || !(last || back); a.innerHTML = (back ? `<button data-a="undo">${ic('back')}${T('tmUndo')}</button>` : '') + (last && many && t0 ? `<button data-a="on">${ic('play')}${T('tmGoOn')}</button>` : '') + (last ? `<button data-a="del">${ic('bin')}${T('tmDel')}</button>` : '');
    a.querySelectorAll('button').forEach(b => b.onclick = () => ({ undo, on: goOn, del: () => drop([last]) })[b.dataset.a]());
  };
  const press = at => { // a finger or the space bar goes down
    const now = Date.now(); if (st === 'run') { if (now - t0 < BOUNCE) return; return many ? tap(now, at) : stop(now); } if (performance.now() < quiet || wait || st === 'look' && now - seen < BOUNCE) return; wait = 1;
  };
  const lift = () => { if (!wait) return; wait = 0; if (st === 'look' || !look) return begin(); st = 'look'; seen = Date.now(); beeps = 0; note = ''; last = null; gone = []; awake(1); face(); loop(); };
  const letGo = () => { wait = 0; };
  const begin = () => { st = 'run'; note = ''; last = null; gone = []; taps = []; tapped = null; t0 = Date.now(); e.hush(); awake(1); face(); loop(); if (look) e.beep(660); };
  const keepTime = (first, all, now, where) => { last = [first, all, now, mix ? scramble().join(' ') : '', where]; add(e.size, last); if (mix) scramble(1); };
  const stop = now => {
    const ms = Math.floor((now - t0) / 10) * 10, was = best(), had = mine().length; st = 'idle'; quiet = performance.now() + 500; awake(0); cancelAnimationFrame(raf);
    keepTime(ms, 0, now, 0); const won = had && ms < was; note = won ? T('record') : ''; face(); pad().classList.toggle('won', !!won); paper(); figures(); if (won) { e.beep(523, 659, 784, 1047); e.speak(T('great'), true); } else e.beep(660);
  };
  const tap = (now, at) => { // the next player is done. One finger that bounces is not two players, but two hands in different places are
    if (tapped && now - tapped.now < BOUNCE && Math.hypot(at.x - tapped.x, at.y - tapped.y) < 70) return; tapped = { now, ...at }; taps.push(Math.floor((now - t0) / 10) * 10); face(); e.beep(taps.length === 1 ? 784 : 660); const l = $('#tm-places'); l.scrollTop = l.scrollHeight; l.lastChild.classList.add('fresh');
  };
  const finish = () => { const now = Date.now(); if (st !== 'run') return; if (!taps.length) return quit(); st = 'idle'; quiet = performance.now() + 500; awake(0); cancelAnimationFrame(raf); keepTime(taps[0], taps, now, 2); taps = []; note = ''; face(); paper(); figures(); };
  const goOn = () => { const l = last, ids = id(l); store.set(key(e.size), load(e.size).filter(x => id(x) !== ids)); taps = [...l[1]]; last = null; gone = []; note = ''; st = 'run'; tapped = null; awake(1); figures(); face(); loop(); }; // finished too early: the clock never stopped
  const leave = () => { cancelAnimationFrame(raf); awake(0); st = 'idle'; wait = 0; t0 = 0; note = ''; last = null; gone = []; taps = []; refresh = null; kind = many ? 2 : 0; document.body.classList.remove('timing'); };
  document.addEventListener('visibilitychange', () => { if (!document.hidden && busy()) awake(1); }); // the clock goes by the time of day, so it stays right in the background
  const here = ev => pad() && !dlg.open && !ev.metaKey && !ev.ctrlKey && !ev.altKey, mid = { x: 0, y: 0 };
  addEventListener('keydown', ev => { if (!here(ev)) return; const on = ev.target.matches('button,summary'); if (ev.key === 'Escape' && (st === 'look' || many && st === 'run')) st === 'look' ? quit() : finish(); else if (st === 'run' && !many || ev.key === ' ' && !on) { ev.preventDefault(); if (!ev.repeat) press(mid); } });
  addEventListener('keyup', ev => { if (pad() && ev.key === ' ' && wait) { ev.preventDefault(); lift(); } }); addEventListener('blur', letGo);
  const quit = () => { leave(); face(); };

  /* the scramble for a real cube */
  const paper = () => { const n = e.size, K = Cube.of(n), s = scramble(), b = $('#tm-scr'); if (!b || !mix) return; b.innerHTML = s.map(t => `<span>${t}</span>`).join(' '); still($('#tm-cube'), { cube: K, st: K.run(K.solved, s) }); };
  const steps = () => { // the scramble as pictures, one turn at a time
    const n = e.size, K = Cube.of(n), s = scramble(); let i = 0;
    show(`<h2>${T('tmScr')} ${label(n)}</h2><div class="tm-film"><canvas data-w="230"></canvas><b id="tm-tok"></b><p id="tm-say" aria-live="polite"></p><small id="tm-pos"></small></div><div class="act two-up"><button id="tm-prev">${ic('back')}${T('back')}</button><button class="big" autofocus id="tm-next"></button></div>`);
    const draw = () => { const t = s[i], end = i === s.length; still($('.tm-film canvas'), { cube: K, st: K.run(K.solved, s.slice(0, i)), ...end ? {} : { arrow: K.parse(t), still: true, t: 0 } }, { zoom: .88 }); $('#tm-tok').textContent = end ? '' : t; $('#tm-say').textContent = end ? T('tmEnd') : e.move(t, n); $('#tm-pos').textContent = `${Math.min(i + 1, s.length)} / ${s.length}`; $('#tm-prev').setAttribute('aria-disabled', !i); $('#tm-next').textContent = T(end ? 'close' : 'tmNext'); };
    $('#tm-prev').onclick = () => { if (i) { i--; draw(); } }; $('#tm-next').onclick = () => { if (i === s.length) return dlg.close(); i++; draw(); }; draw();
  };

  /* the figures, the days and the list */
  const tile = (v, k) => `<div><b>${v}</b><small>${k}</small></div>`;
  const sums = (l, b) => tile(Times.text(b), T('best')) + [5, 12].filter(k => l.length >= k).map(k => tile(Times.text(Times.average(l, k), 1), T('tmAo', { n: k }))).join('') + tile(l.length, T('tmCount'));
  function figures() {
    if (many && $('#tm-days')) return rounds();
    const l = mine(), n = l.length, box = $('#tm-fig'); if (!box) return; const b = best(), days = Times.days(l), now = Date.now(), today = days.at(-1)?.day === Times.day(now) ? days.at(-1) : null, before = days.filter(d => d.day < Times.day(now)).at(-1), run = Times.streak(days, now);
    box.innerHTML = sums(l, b);
    const diff = today && before ? before.avg - today.avg : 0, line = Math.abs(diff) >= 5 ? T(diff > 0 ? 'tmFaster' : 'tmSlower', { n: (Math.abs(diff) / 1000).toFixed(2), c: date(before.day) }) : '';
    $('#tm-days').innerHTML = `<h2>${T('tmProg')}</h2>${!n ? `<p>${T('tmFirst')}</p>` : `<div class="tm-today"><b>${T('tmToday')}</b>${run > 1 ? `<span>${T('tmStreak', { n: run })}</span>` : ''}</div>${today ? `<div class="stats">${tile(today.list.length, T('tmCount'))}${tile(Times.text(today.best), T('tmBestD'))}${tile(Times.text(today.avg, 1), T('tmAvg'))}</div>` : `<p>${T('tmNone')}</p>`}${line ? `<p>${line}</p>` : ''}<div id="tm-chart"></div><button class="big up" id="tm-all">${ic('speed')}${T('tmAll')}</button>`}<p class="tm-fine">${T('tmPrivate')}</p>`;
    if (n) { chart(days.slice(-14)); $('#tm-all').onclick = list; }
  }
  function rounds() { // several players: the newest rounds with all their places
    const l = mine(); $('#tm-days').innerHTML = `<h2>${T('tmRounds')}</h2>${l.length ? `${l.slice(-3).reverse().map(s => `<div class="tm-one"><small>${date(s[2])} · ${crowd(s[1].length)}</small><ol class="tm-places">${places(s[1])}</ol></div>`).join('')}<button class="big up" id="tm-all">${ic('speed')}${T('tmAllR')}</button>` : `<p>${T('tmFirstR')}</p>`}<p class="tm-fine">${T('tmApart')}</p>`; if (l.length) $('#tm-all').onclick = list;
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
  function list() { // every time, newest first, by day. The bin deletes one; Select marks several or all of them; Undo takes the last deletion back
    let pick = null; show(`<h2>${T(kind === 2 ? 'tmAllR' : 'tmAll')}</h2><p>${label(e.size)} · ${T(['tmReal', 'tmScreen', 'tmN'][kind])}</p><p id="tm-how"></p>${kind === 1 ? '<div class="stats four" id="tm-sum"></div><div id="tm-chart"></div>' : ''}<div class="tm-list"></div><div class="act end tm-bar"></div>`);
    const hour = new Intl.DateTimeFormat(document.documentElement.lang, { hour: 'numeric', minute: '2-digit' });
    const bar = () => { // the buttons below the list, always in view
      const l = mine(), all = pick && pick.size === l.length, b = $('.tm-bar'), how = $('#tm-how'); how.textContent = !l.length ? T(['tmFirst', 'tmFirstS', 'tmFirstR'][kind]) : pick ? T('tmPick') : kind === 2 ? T('tmTapR') : l.some(s => s[3]) ? T('tmTap') : ''; how.hidden = !how.textContent;
      b.innerHTML = pick ? `<button data-b="all">${T(all ? 'tmSelNo' : 'tmSelAll')}</button><button data-b="no">${T('tmCancel')}</button>${pick.size ? `<button class="big" data-b="del">${ic('bin')}${T('tmDelN', { n: pick.size })}</button>` : ''}` : `${gone.length ? `<button data-b="undo">${ic('back')}${T('tmUndo')} · ${T('tmGoneN', { n: gone.at(-1).length })}</button>` : ''}${l.length ? `<button data-b="sel">${T('tmSel')}</button>` : ''}`; b.hidden = !b.innerHTML;
      const act = { all: () => { pick = new Set(all ? [] : l.map(id)); }, no: () => { pick = null; }, sel: () => { pick = new Set(); }, undo, del: () => { drop(l.filter(s => pick.has(id(s)))); pick = null; } }; b.querySelectorAll('button').forEach(x => x.onclick = () => { act[x.dataset.b](); draw(); });
    };
    const draw = () => { const all = mine(), top = best(), y = dlg.scrollTop; if (kind === 1) { $('#tm-sum').innerHTML = sums(all, top); $('#tm-sum').hidden = !all.length; const d = Times.days(all); $('#tm-chart').hidden = d.length < 2; if (d.length > 1) chart(d.slice(-14)); } let left = 300; // the newest 300 are shown; Select all takes the older ones too
      $('.tm-list').innerHTML = Times.days(all).reverse().map(d => { const rows = d.list.slice().reverse().slice(0, Math.max(0, left)); left -= rows.length; return !rows.length ? '' : `<h3><b>${date(d.day, 1)}</b>${kind === 2 ? '' : `<span>${T('tmBestD')} ${Times.text(d.best)} · ${T('tmAvg')} ${Times.text(d.avg, 1)}</span>`}</h3>${rows.map(s => { const k = id(s), t = Times.text(s[0]), more = (kind === 2 ? `<ol class="tm-places">${places(s[1])}</ol>` : '') + (s[3] ? `<p class="tm-letters">${s[3]}</p>` : ''), line = `<b>${t}</b>${kind === 2 ? `<em>${crowd(s[1].length)}</em>` : s[0] === top ? `<em>${T('best')}</em>` : ''}<span>${hour.format(s[2])}</span>`;
        return `<div class="tm-row" data-id="${k}">${pick ? `<button class="tm-line" role="checkbox" aria-checked="${pick.has(k)}"><i></i>${line}</button>` : `${more ? `<details><summary>${line}</summary>${more}</details>` : `<div class="tm-line">${line}</div>`}<button data-a="del" aria-label="${T('tmDel')} ${t}">${ic('bin')}</button>`}</div>`; }).join('')}`; }).join('');
      $$('.tm-row').forEach(r => { const k = r.dataset.id, b = r.lastChild; b.onclick = pick ? () => { pick.has(k) ? pick.delete(k) : pick.add(k); b.setAttribute('aria-checked', pick.has(k)); bar(); } : () => { drop(mine().filter(s => id(s) === k)); draw(); }; });
      bar(); dlg.scrollTop = y; dlg.dispatchEvent(new Event('scroll'));
    }; draw();
  }

  /* the screen */
  function screen() {
    leave(); const n = e.size, K = Cube.of(n); e.enter({ id: 'timer', K, st: K.solved });
    app.innerHTML = `${e.tabs()}<section class="tm"><div class="tm-main"><h1>${T('tmHead')}</h1><p class="tm-what">${T(many ? 'tmWhatN' : 'tmWhat')}</p>
    <div class="tm-pick"><div class="tm-seg" role="group" aria-label="${T('pickSize')}">${[3, 4, 5, 6].map(k => `<button data-n="${k}" aria-pressed="${k === n}">${label(k)}</button>`).join('')}</div><div class="tm-seg" role="group" aria-label="${T('tmWho')}">${['tm1', 'tmN'].map((k, i) => `<button data-k="${i}" aria-pressed="${!!i === many}">${T(k)}</button>`).join('')}</div></div>
    <div class="tm-spot"><div id="tm-pad" class="tm-pad" role="button" tabindex="0" aria-describedby="tm-hint"><button class="i" id="tm-x" hidden aria-label="${T('shut')}">${ic('x')}</button><b id="tm-time" role="timer">0.00</b><ol id="tm-places" class="tm-places" hidden></ol><p id="tm-hint" aria-live="polite"></p><small id="tm-key">${T('tmKey')}</small><div id="tm-round" hidden><button id="tm-back">${T('tmUndoTap')}</button><button id="tm-end"></button></div></div></div>
    <div id="tm-after" class="tm-after" hidden></div>
    <button id="tm-look" class="tm-switch" role="switch" aria-checked="${look}"><span>${T('tmInsp')}</span><i></i></button>
    <details class="tm-mix"${mix ? ' open' : ''}><summary>${T('tmMix')}</summary><div class="tm-paper${n > 3 ? ' long' : ''}"><p>${T('tmFrom')}</p><canvas id="tm-cube"></canvas><p class="tm-letters${n > 4 ? ' many' : ''}" id="tm-scr" translate="no"></p><div class="tm-acts"><button id="tm-steps">${ic('play')}${T('tmSteps')}</button><button id="tm-new">${ic('mix')}${T('tmNew')}</button></div></div></details>
    ${many ? '' : `<button class="new" id="tm-free">${T('tmNoCube')}${ic('next')}</button>`}
    </div><div class="tm-side">${many ? '' : '<div class="stats four" id="tm-fig"></div>'}<div class="tm-card" id="tm-days"></div></div></section>`;
    e.tabClicks(); $('.tm').addEventListener('click', ev => { if (ev.detail) document.activeElement?.blur(); }); // after a click the space bar belongs to the clock again
    $$('[data-n]', app).forEach(b => b.onclick = ev => { e.size = +b.dataset.n; screen(); if (!ev.detail) $(`.tm-seg [data-n="${e.size}"]`).focus({ preventScroll: true }); }); $$('[data-k]', app).forEach(b => b.onclick = ev => { many = b.dataset.k === '1'; store.set('timeMany', many); screen(); if (!ev.detail) $(`.tm-seg [data-k="${+many}"]`).focus({ preventScroll: true }); });
    const p = pad(); p.onpointerdown = ev => { if (ev.target.closest('button') || ev.button) return; ev.preventDefault(); document.activeElement?.blur(); try { p.setPointerCapture(ev.pointerId); } catch { } press({ x: ev.clientX, y: ev.clientY }); }; p.onpointerup = lift; p.onpointercancel = letGo; p.oncontextmenu = ev => ev.preventDefault();
    $('#tm-x').onclick = quit; $('#tm-end').onclick = finish; $('#tm-back').onclick = () => { taps.pop(); tapped = null; face(); }; $('#tm-steps').onclick = steps; $('#tm-new').onclick = () => { scramble(1); paper(); }; $('#tm-look').onclick = () => { look = !look; store.set('timePrep', look); $('#tm-look').setAttribute('aria-checked', look); note = ''; face(); };
    $('#tm-free')?.addEventListener('click', () => e.go('free')); $('.tm-mix').ontoggle = ev => { mix = ev.target.open; store.set('timeMix', mix); paper(); }; paper(); face(); figures();
  }
  let wide = innerWidth; addEventListener('resize', () => { if (innerWidth === wide) return; wide = innerWidth; if (app.querySelector('.tm') && !busy() && !wait) { figures(); paper(); } });
  return { screen, leave, add: (n, ms) => add(n, [Math.floor(ms / 10) * 10, 0, Date.now(), '', 1]), list: f => { kind = 1; refresh = f; list(); } }; // list: the times of the cube on the screen, for free play
}
