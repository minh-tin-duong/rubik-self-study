// Plays the app like a person. Two parts:
// PLAYER.guide / PLAYER.free press the page's own buttons and drag on the cube, from start to end (UnitTests/PlayerTests.swift).
// PLAYER.finger tells UITests/PlayerUITests.swift where a real finger has to go next, and counts turns that came out wrong.
self.PLAYER = (() => {
  const q = s => document.querySelector(s), w = ms => new Promise(r => setTimeout(r, ms)), G = () => __t.G;
  const until = async (f, ms = 30000) => { const end = performance.now() + ms; while (!f()) { if (performance.now() > end) throw Error('waited too long: ' + f); await w(8); } };
  const units = (K, t) => { const m = K.parse(t), o = []; for (const l of m.layers) for (let k = 0; k < Math.abs(m.q); k++) o.push([m.a, l, Math.sign(m.q)]); return o; };
  const solved = () => { const { K, st } = G(), first = {}; return K.pos.every((p, k) => { const c = K.color(st, k); return (first[p.f] ??= c) === c; }); };
  const home = async (n, sel) => { location.hash = 'home'; await w(150); q(`.sizes [data-n="${n}"]`).click(); await w(60); q(sel).click(); await w(150); if (q('#dlg').open) { q('#d-new')?.click(); await w(150); } };

  // the way home of a full mix, one layer and one quarter at a time
  let way = null; const P = Object.getPrototypeOf(Cube.of(3)), mix = P.scramble; P.scramble = function (l) { return way = mix.call(this, l); };
  const back = K => [...way].reverse().flatMap(t => units(K, t).map(([a, l, s]) => [a, l, -s]));
  // where to put the finger on the page to turn that layer, and how far to pull
  const drag = ([a, l, s]) => {
    G().flush(); __t.view.draw({ cube: G().K, st: G().st, col: __t.col, still: true }); const v = __t.view, n = G().K.n, b = q('#cv').getBoundingClientRect(), box = q('.pan').getBoundingClientRect();
    const all = [...v.hits].filter(h => h.p.a !== a && h.p.L[a] === l).map(({ p }) => { const at = p.c.map((x, k) => (k === p.a ? Math.sign(x) * n : x) / n), A = v.pt(at), B = v.pt(spin(at, a, s * .05).map((x, k) => k === p.a ? at[k] : x)); return { x: b.left + A[0], y: b.top + A[1], u: (B[0] - A[0]) * 18, v: (B[1] - A[1]) * 18 }; });
    return all.sort((x, y) => Math.hypot(y.u, y.v) - Math.hypot(x.u, x.v))[0];
  };

  // a careless person with a random cube: Turn, now and then Back, Again, the arrow off, the film, another language
  async function guide(n, seed, most = 1e9) {
    const errors = []; let x = seed * 7919 + n, taps = 0; const rnd = () => (x = x * 16807 % 2147483647) / 2147483647, calm = () => until(() => !__t.anim, 45000), go = async () => { if (__t.cur() && !q('#b-go').disabled) q('#b-go').click(); await w(4); await calm(); };
    if (G()?.id !== 'solve' || G().K.n !== n || most === 1e9) { await home(n, '#m-scr'); await until(() => G()?.K?.n === n && G().tl?.length && !G().mixing, 60000); }
    const length = G().tl.length, right = () => G().st.join() === G().K.run(G().st0, G().tl.slice(0, G().i).map(t => t.t)).join();
    while (!q('#dlg').open && taps < most && taps < length * 2 + 200) {
      const r = rnd(); taps++;
      if (r < .03 && G().i) { q('#b-back').click(); await w(4); await calm(); }
      else if (r < .045) { q('#b-again').click(); await w(560); await calm(); }
      else if (r < .06) { q('#b-arrow').click(); await go(); await go(); q('#b-arrow').click(); }
      else if (r < .068 && G().i < length - 6) { q('#b-film').click(); await w(700); if (q('#dlg').open) break; q('#b-film').click(); await calm(); }
      else if (r < .075) { q('#t-lang').click(); await w(60); q('#t-' + ['vi', 'en', 'zh', 'es'][Math.floor(rnd() * 4)]).click(); await w(60); }
      else await go();
      if (!right()) errors.push('wrong cube at turn ' + G().i);
      if (G().i >= length) await until(() => q('#dlg').open, 45000);
    }
    const open = q('#dlg').open; if (open && !solved()) errors.push('the end came but the cube is not solved'); if (!open && taps >= length * 2 + 200) errors.push('never came to the end');
    return { n, turns: length, at: G().i, taps, open, errors };
  }

  // a full mix of the free cube, then every turn home with a drag on the picture
  async function free(n) {
    const errors = []; await home(n, '#m-free'); way = null; q('[data-m=full]').click(); await until(() => !G().busy && way, 20000); await w(700);
    const { K } = G(), todo = back(K), total = todo.length, c = q('#cv'), touch = (type, x, y) => c.dispatchEvent(new PointerEvent(type, { pointerId: 1, pointerType: 'touch', isPrimary: true, clientX: x, clientY: y, bubbles: true, cancelable: true, buttons: 1 }));
    c.setPointerCapture = () => {};
    for (let k = 0; k < total; k++) {
      const want = K.turn(G().st, { a: todo[k][0], layers: [todo[k][1]], q: todo[k][2] }).join(), d = drag(todo[k]); if (!d) { errors.push('no square to pull at ' + k); break; }
      touch('pointerdown', d.x, d.y); for (let i = 1; i <= 4; i++) { touch('pointermove', d.x + d.u * i / 4, d.y + d.v * i / 4); await w(8); } touch('pointerup', d.x + d.u, d.y + d.v); G().flush();
      if (k < total - 1 && G().st.join() !== want) { errors.push(`turn ${k} of ${total} went wrong`); break; }
      if (k % 40 === 20 && k < total - 1) { q('#f-back').click(); await w(30); q('#f-next').click(); await w(30); G().flush(); }
    }
    await until(() => q('#dlg').open, 45000).catch(e => errors.push(e.message)); return { n, turns: total, open: q('#dlg').open, errors };
  }

  // for a real finger: sends the next place to touch whenever something has changed
  function finger(send) {
    let todo = [], seen = 0, g = null, missed = 0, last = '', count = 0, mine = null; const errors = []; addEventListener('error', e => errors.push(e.message));
    setInterval(() => {
      const now = __t.G, dlg = q('#dlg').open; let m = { open: dlg, id: now?.id || '', at: now?.i ?? 0, turns: now?.tl?.length ?? 0, errors: errors.length, busy: !!(__t.anim || now?.busy || now?.mixing) };
      if (now?.free && now.past) { // free play; the cube on the Solve page can be turned too, but keeps no list
        if (now !== g) { g = now; way = mine = null; todo = []; }
        if (way && way !== mine && !now.busy) { mine = way; todo = back(now.K); seen = 0; missed = 0; }
        for (; seen < now.past.length; seen++) for (const [a, l, s] of units(now.K, now.past[seen])) { const t = todo[0]; if (t && t[0] === a && t[1] === l && t[2] === s) todo.shift(); else { missed++; todo.unshift([a, l, -s]); } }
        m = { ...m, left: todo.length, missed }; if (todo.length && !m.busy && !dlg) Object.assign(m, drag(todo[0]));
      }
      const text = JSON.stringify(m, (k, v) => typeof v === 'number' ? Math.round(v) : v); if (text !== last) { last = text; send(JSON.stringify({ step: ++count, ...m }, (k, v) => typeof v === 'number' ? Math.round(v) : v)); }
    }, 60);
  }
  return { guide, free, finger };
})();
