// Guide planner for 4x4 and 5x5: centres, then edges, then the same eight steps as the 3x3.
// Every centre is built with one trick (up, turn the top, back down) that only swaps pieces between the top and the
// front, and every edge with one trick (join, store on top, turn back) that leaves the centres as they were.
const Big = (() => {
  const rep = (t, k) => k === 3 ? [t + "'"] : Array(k).fill(t), twos = s => A(s).flatMap(t => t.endsWith('2') ? [t.slice(0, -1), t.slice(0, -1)] : [t]);
  const FLIP = ["R F' U R' F", "F' R U' F R'", "R U R' F R' F' R", "R' F R F' R U' R'"].map(A), STORE = [['U'], ["U'"], ['U', 'U']].flatMap(k => [['R', ...k, "R'"], ["F'", ...k, 'F']]);
  // Flips the front edge on top (on 5x5 and 6x6: swaps two of its outer pieces). d: how many layers turn together.
  const FIX = { 4: { 2: twos("Rw U2 x Rw U2 Rw U2 Rw' U2 Lw U2 Rw' U2 Rw U2 Rw' U2 Rw'") }, 5: { 2: twos("Rw U2 x Rw U2 Rw U2 3Rw' U2 Lw U2 Rw' U2 Rw U2 Rw' U2 Rw'") } };
  const roll = d => twos(`x' ${d}Rw2 U2 F2 ${d}Lw F2 ${d}Rw' F2 ${d}Rw F2 D2 ${d}Rw D2 ${d}Lw' U2 ${d}Rw2 x`); FIX[6] = { 2: roll(''), 3: roll(3) };
  const SWAP = { 4: twos("Rw2 F2 U2 Rw2 R2 U2 F2 Rw2"), 6: twos("3Rw2 F2 U2 3Rw2 R2 U2 F2 3Rw2") }; // swaps the front and back edges on top
  // every way to hold the cube, each with its fewest whole-cube turns
  const holds = K => { const out = [{ m: [], st: K.solved }], seen = new Set([K.solved.join()]); for (const h of out) for (const t of ['y', "y'", 'x', "x'", 'z', "z'"]) { const st = K.run(h.st, [t]), k = st.join(); if (!seen.has(k)) { seen.add(k); out.push({ m: [...h.m, t], st }); } } return out; };
  const kits = {}; // move tables, made once per size
  function kit(n) {
    if (kits[n]) return kits[n]; const K = Cube.of(n), C = K.solved.filter(i => K.pos[i].type === 'm'), E = K.solved.filter(i => K.pos[i].type === 'e'), F = [...FACES], e = n - 2;
    // where does each of these places get its sticker from?
    const from = (m, P) => { const st = K.run(K.solved, m), at = new Map(P.map((p, i) => [p, i])); return Uint8Array.from(P, p => at.get(st[p])); };
    // centres: one bit per square, seen from outside with columns left to right and rows bottom to top (top side: front to back, bottom side: back to front)
    const cell = p => { const [x, y, z] = p.c, h = { U: x, F: x, D: x, R: -z, L: z, B: -x }[p.f], r = { U: -z, D: z }[p.f] ?? y; return (h + e - 1) / 2 + e * (r + e - 1) / 2; }, bits = Object.fromEntries(F.map(f => [f, []])); C.forEach(i => bits[K.pos[i].f][cell(K.pos[i])] = i);
    const full = (1 << e * e) - 1, cw = new Uint16Array(full + 1); for (let m = 1; m <= full; m++) { const low = m & -m, i = 31 - Math.clz32(low), c = i % e, r = i / e | 0; cw[m] = m === low ? 1 << r + e * (e - 1 - c) : cw[m ^ low] | cw[low]; }
    const turn = [m => m, m => cw[m], m => cw[cw[m]], m => cw[cw[cw[m]]]], colsOf = l => { let m = 0; for (const c of l) for (let r = 0; r < e; r++) m |= 1 << c + e * r; return m; }, last = e - 1;
    const ups = [['Rw', [last]], ["Lw'", [0]], ...n === 5 ? [['3R', [1]]] : [], ...n > 4 ? [['3Rw', [last, last - 1]], ["3Lw'", [0, 1]]] : [], ...n > 5 ? [['3R', [last - 1]], ["3L'", [1]]] : []].map(([t, l]) => ({ t, X: colsOf(l) }));
    // the fine trick: eight turns that bring one single piece up from the front and leave the rest of the top alone
    const ones = [], lone = [['Rw', last], ["Lw'", 0], ...n > 4 ? [['3R', last - 1]] : [], ...n > 5 ? [["3L'", 1]] : []].map(x => x[0]), flatBits = F.flatMap(f => bits[f].map((i, b) => [i, f, b]));
    for (const v of lone) for (const w of lone) if (v !== w) for (const u of ['U', "U'"]) { const m = [v, u, w, Cube.invTok(u), Cube.invTok(v), u, Cube.invTok(w), Cube.invTok(u)], st = K.run(K.solved, m), moved = flatBits.filter(([i]) => st[i] !== i), up = moved.find(x => x[1] === 'U'), on = f => moved.filter(x => x[1] === f); if (moved.length !== 3 || on('F').length !== 2 || !up) continue; const src = flatBits.find(x => x[0] === st[up[0]]), out = moved.find(x => st[x[0]] === up[0]); if (src[1] === 'F' && out[1] === 'F') ones.push({ m, i: up[2], src: src[2], out: out[2] }); }
    // edges: links are neighbours on one edge that should show the same two colours
    const line = {}; E.forEach((p, i) => { const { c, f } = K.pos[p], a = c.findIndex(v => Math.abs(v) < n - 1), key = c.map((v, k) => k === a ? '*' : v); ((line[key] ||= {})[c[a]] ||= []).push([f, i]); });
    const links = [], slot = {}; for (const key in line) { const at = Object.keys(line[key]).map(Number).sort((a, b) => a - b); slot[key] = []; for (let k = 0; k + 1 < at.length; k++) { const s = g => line[key][g].sort((a, b) => a[0] < b[0] ? -1 : 1).map(x => x[1]), [a, b] = s(at[k]), [c, d] = s(at[k + 1]); slot[key].push(links.length); links.push([a, b, c, d]); } }
    const sets = [{ m: [], q: from([], E) }]; const T = A("U U' D D' R R' L L' F F' y y'");
    for (const s of sets) if (s.m.length < 3) for (const t of T) { const l = s.m.at(-1); if (l && (l === Cube.invTok(t) || l === t && (t.endsWith("'") || s.m.at(-2) === t))) continue; const m = [...s.m, t]; sets.push({ m, q: from(m, E) }); }
    const joins = ["Uw'", 'Uw', 'Dw', "Dw'", ...n > 5 ? ["3Uw'", '3Uw'] : []].map(j => ({ j, ltr: ["Uw'", 'Dw', "3Uw'"].includes(j), q: from([j], E), ends: [...STORE.map(x => ['save', x]), ...FLIP.map(x => ['flip', x])].map(([k, x]) => ({ k, x, q: from([...x, Cube.invTok(j)], E), all: from([j, ...x, Cube.invTok(j)], E), cost: x.length + 2 })) }));
    return kits[n] = { K, E, F, H: holds(K), bits, full, turn, ups, ones, links, sets, joins, front: slot[[n - 1, '*', n - 1]], fix: from(FIX[n][2], E) };
  }
  const go = (s, q) => { const o = new Uint8Array(s.length); for (let i = 0; i < o.length; i++) o[i] = s[q[i]]; return o; };

  /* ---------- centres ---------- */
  const qc = k => k === 3 ? 1 : k, count = m => { let c = 0; while (m) { m &= m - 1; c++; } return c; };
  // Only the colour being built matters: sides = [top, front, right, back, left, bottom], one bit mask each; -1 marks a finished centre that must stay whole.
  function build(k, starts, width) {
    const { full, turn, ups, ones } = k, need = count(full), rate = (s, cost) => cost + 8.5 * (need - count(s[0])) + 2 * (s[5] > 0 ? count(s[5]) : 0); let beam = starts.map(b => ({ ...b, path: null, cost: b.m.length, r: 0 })), best = null; const seen = new Map();
    for (let d = 0; d < 30 && beam.length; d++) {
      const next = new Map(); for (const b of beam) if (b.s[0] === full && (!best || b.cost < best.cost)) best = b;
      for (const b of beam) for (let y = 0; y < 4; y++) {
        const side = i => b.s[1 + (i + y) % 4], top = turn[y](b.s[0]), low = b.s[5] < 0 ? -1 : turn[(4 - y) % 4](b.s[5]), yc = qc(y); if (side(0) < 0) continue;
        for (let deep = 0; deep < 2; deep++) { // deep: the piece hides at the bottom, so first bring it to the front side
          const T0 = deep ? side(0) : top, F0 = deep ? low : side(0); if (F0 <= 0) continue;
          const put = (T9, F9, more, step) => { const cost = b.cost + yc + (deep ? 2 : 0) + more; if (best && cost >= best.cost) return; const s = deep ? [top, T9, side(1), side(2), side(3), F9] : [T9, F9, side(1), side(2), side(3), low], id = s.join(), old = seen.get(id); if (old <= cost) return; seen.set(id, cost); next.set(id, { m: b.m, s, path: [{ y, deep, ...step }, b.path], cost, r: rate(s, cost) }); };
          for (let a = 0; a < 4; a++) for (let q = 0; q < 4; q++) { const F1 = turn[a](F0), T1 = turn[q](T0); for (const o of ones) if (F1 >> o.src & 1 && !(T1 >> o.i & 1)) { const j = F1 >> o.out & 1; put(T1 | 1 << o.i, F1 & ~(1 << o.out) & ~(1 << o.src) | j << o.src, qc(a) + qc(q) + 8, { a, q, one: o.m }); } }
          for (let a = 0; a < 4; a++) { const F1 = turn[a](F0); for (const u of ups) { const X = u.X; if (!(F1 & X)) continue; for (let q = 0; q < 4; q++) { const T1 = turn[q](T0), T2 = T1 & ~X | F1 & X; for (let c = 1; c < 4; c++) {
            const T3 = turn[c](T2), F9 = F1 & ~X | T3 & X, T9 = T3 & ~X | T1 & X;
            put(T9, F9, qc(a) + qc(q) + qc(c) + 2, { a, q, u: u.t, c });
          } } } }
        }
      }
      beam = [...next.values()].sort((a, b) => a.r - b.r).slice(0, width);
    }
    if (!best) return null; const path = []; for (let p = best.path; p; p = p[1]) path.unshift(p[0]); return { ...best, path };
  }
  // st: the cube; col: the colour to build; done: colours that must stay whole; want(hold): may this hold's top side be the one?
  function centres(k, st, col, done, want, width = 40) {
    const K = k.K, tops = new Set(), starts = []; for (const h of k.H) { const f = topOf(k, h); if (tops.has(f) || !want(f)) continue; tops.add(f); const s = K.run(st, h.m), mask = f => { const c = k.bits[f].map(i => K.color(s, i)); return done.includes(c[0]) && c.every(x => x === c[0]) ? -1 : c.reduce((m, x, i) => x === col ? m | 1 << i : m, 0); }; starts.push({ m: h.m, s: [...'UFRBLD'].map(mask) }); }
    const r = build(k, starts, width); if (!r) return null; const plan = []; let now = st; const add = (kind, m, hero, g) => { if (m.length) { plan.push({ k: kind, m, hero, g, col }); now = K.run(now, m); } };
    add('hold', r.m, null, 'h');
    r.path.forEach((x, i) => { // the marked pieces: those this round takes from the front to the top
      const y = rep('y', x.y), p = [['aim', rep('F', x.a)], ['U', rep('U', x.q)], ...x.one ? [['one', x.one]] : [['up', [x.u]], ['keep', rep('U', x.c)], ['down', [Cube.invTok(x.u)]]]], before = K.run(now, x.deep ? [...y, 'x'] : y), after = K.run(before, flat(p.map(c => ({ m: c[1] })))), on = (s, f) => k.bits[f].filter(p => K.color(s, p) === col).map(p => s[p]), a = on(before, 'F'), hero = on(after, 'U').filter(id => a.includes(id));
      add('y', y, hero, i); if (x.deep) add('dig', ['x'], hero, i); p.forEach(([kind, m]) => add(kind === 'up' && !hero.length ? 'prep' : kind, m, hero, i)); if (x.deep) add('undig', ["x'"], hero, i);
    });
    return { plan, st: now, cost: r.cost };
  }
  const topOf = (k, h) => k.K.pos[h.st[k.bits.U[0]]].f; // which side does this hold bring to the top?

  /* ---------- edges ---------- */
  const linked = (k, s, l) => { const [a, b, c, d] = k.links[l]; return s[a] === s[c] && s[b] === s[d]; }, total = (k, s) => { let c = 0; for (let l = 0; l < k.links.length; l++) if (linked(k, s, l)) c++; return c; };
  function options(k, s, deep = 3, flip = false) { // every single round that brings more pieces together
    const base = total(k, s), out = [];
    for (const q of k.sets) { if (q.m.length > deep) break; const a = go(s, q.q);
      for (const j of k.joins) { const b = go(a, j.q); if (!flip && !(j.ltr && k.front.some(l => linked(k, b, l) && !linked(k, a, l)))) continue; // always one piece from the front left to its partner at the front right
        for (const e of j.ends) { if (flip && e.k !== 'flip') continue; const c = go(b, e.q), gain = total(k, c) - base; if (gain > 0) out.push({ p: [['set', q.m], ['join', [j.j]], [e.k, e.x], ['back', [Cube.invTok(j.j)]]], s: c, gain, cost: q.m.length + e.cost }); } }
    }
    return out;
  }
  const best = l => l.sort((a, b) => a.cost / a.gain - b.cost / b.gain || b.gain - a.gain);
  function parity(k, s, deep = 2) { const base = total(k, s), out = []; for (const q of k.sets) { if (q.m.length > deep) break; const c = go(go(s, q.q), k.fix); out.push({ p: [['set', q.m], ['par', FIX[k.K.n][2]]], s: c, gain: total(k, c) - base, cost: q.m.length + FIX[k.K.n][2].length }); } return out; }
  function blind(k, s) { // the last edges can need a round that gains nothing yet: look two rounds ahead
    const base = total(k, s), full = k.links.length; let hit = null; const seen = new Set();
    for (const q of k.sets) { if (q.m.length > 2) break; const a = go(s, q.q); for (const j of k.joins) for (const e of j.ends) { const c = go(a, e.all); if (total(k, c) < base) continue; const id = String.fromCharCode(...c); if (seen.has(id)) continue; seen.add(id); const o = best(options(k, c, 1))[0] || best(options(k, c, 1, true))[0]; if (!o) continue; const gain = total(k, o.s) - base, cost = q.m.length + e.cost + o.cost; if (gain > 0 && (!hit || cost / gain < hit.rate)) hit = { rate: cost / gain, list: [{ p: [['set', q.m], ['join', [j.j]], [e.k, e.x], ['back', [Cube.invTok(j.j)]]], s: c }, o] }; } }
    return hit?.list;
  }
  function edges(k, st) {
    const cs = s => Uint8Array.from(k.E, i => k.F.indexOf(k.K.color(s, i))); let s = cs(st), now = st; const plan = []; let g = 0;
    const add = o => { // the marked pieces: the two that meet at the front right, or the edge there that is flipped
      const has = x => o.p.some(p => p[0] === x), a = k.K.run(now, o.p[0][1]), b = has('par') ? a : k.K.run(a, o.p[1][1]), ca = cs(a), cb = cs(b), l = has('save') && o.gain > 0 ? k.front.find(l => linked(k, cb, l) && !linked(k, ca, l)) : undefined, ids = l !== undefined ? k.links[l] : has('flip') ? [...new Set(k.front.flatMap(l => k.links[l]))] : [], hero = ids.length ? ids.map(i => b[k.E[i]]) : null;
      for (const [name, m] of o.p) { const kind = name === 'par' || name === 'back' ? name : has('flip') ? name === 'flip' ? name : 'cut' : hero ? name : 'prep'; let run = []; const cut = () => { if (run.length) { const y = run[0][0] === 'y'; plan.push({ k: y ? 'y' : kind, m: run, hero, g }); now = k.K.run(now, run); run = []; } }; for (const t of m) { if (run.length && (run[0][0] === 'y') !== (t[0] === 'y') && (kind === 'set' || run[0][0] === 'y')) cut(); run.push(t); } cut(); } g++; s = o.s;
    };
    let lost = false; for (let guard = 0; total(k, s) < k.links.length; guard++) {
      if (guard > 40) return null; const o = best(options(k, s, 2))[0] || best(options(k, s, 3))[0] || best(options(k, s, 2, true))[0] || best(options(k, s, 3, true))[0]; if (o) { add(o); continue; }
      const p = parity(k, s).sort((a, b) => b.gain - a.gain || a.cost - b.cost), sure = best(p.filter(x => x.gain > 0))[0]; if (sure && !lost) { add(sure); continue; } lost = false;
      const two = blind(k, s); if (two) { two.forEach(add); continue; } // a swap that only makes the next round possible
const even = p.filter(x => x.gain === 0), more = (x, d) => options(k, x.s, d).length || options(k, x.s, d, true).length;
      const next = even.find(x => more(x, 1)) || even.slice(0, 30).find(x => more(x, 2)) || even.slice(0, 8).find(x => blind(k, x.s)); if (next) { add(next); continue; }
      add(p[(guard * 37 + 5) % p.length]); lost = true; // a different place each time, so it cannot go round in circles
    }
    const par = plan.filter(c => c.k === 'par'); if (k.K.n === 4 || par.length % 2 === 0) par.forEach(c => c.k = 'prep'); else par.slice(1).forEach(c => c.k = 'prep'); // two swapped pieces: said only when it is really so
    return { plan, st: now };
  }

  /* ---------- the last part, as on a 3x3 ---------- */
  function small(K, st) { // the 3x3 this cube has become: big centre, big edges, corners
    const m = K.n - 1, near = c => c.map(v => Math.abs(v) === 2 ? Math.sign(v) * m : v && 0), mid = (f, c) => { const e = K.n % 2 ? 0 : 1, big = near(c), a = c.findIndex((v, i) => !v && !NORMAL[f][i]); return K.idx[big.map(v => v || e * (Math.abs(v) === m ? 1 : 1)).map((v, i) => Math.abs(big[i]) === m ? big[i] : e) + f]; };
    const colour = K3.pos.map(p => K.color(st, mid(p.f, p.c))), out = Array(54);
    for (const g of Object.values(K3.groups)) { const have = g.map(i => colour[i]), key = [...have].sort().join(''), home = Object.values(K3.groups).find(h => h.length === g.length && h.map(i => K3.pos[i].f).sort().join('') === key); if (!home) return null; g.forEach((i, x) => out[i] = home.find(h => K3.pos[h].f === have[x])); }
    return out;
  }
  const swapped = st => { // an odd swap of corners against edges cannot happen on a 3x3
    const odd = len => { const gs = Object.values(K3.groups).filter(g => g.length === len), key = is => is.map(i => K3.pos[i].f).sort().join(''), at = gs.map(g => gs.findIndex(h => key(h) === key(g.map(i => st[i])))), seen = []; let o = 0; at.forEach((_, i) => { let l = 0; for (let j = i; !seen[j]; j = at[j]) { seen[j] = 1; l++; } if (l) o += l - 1; }); return o % 2; };
    const f = K3.solved.filter(i => K3.pos[i].type === 'm').map(i => st[i]), turned = K3.rots.find(r => r.every((id, i) => K3.pos[i].type !== 'm' || id === st[i])); return turned && (odd(1) + odd(2) + odd(3)) % 2 === 1;
  };
  function last(K, st) { // eight stages; each a list of chunks, with 3x3 sticker ids turned into this cube's own
    const out = []; let s3 = small(K, st), now = st; if (!s3) return null;
    for (let i = 0; i < 8; i++) {
      const plan = [], bad = !(K.n % 2) && (i === 4 ? yEdges(s3) % 2 : i === 5 && swapped(s3));
      if (bad) { // the two cases only a 4x4 has
        const fix = i === 4 ? FIX[K.n][K.n / 2] : SWAP[K.n], all = TURN.U.map(u => { const t = K.run(now, [...u, ...fix]), z = small(K, t), p = z && low(z) && planStage(i, z); return p && { u, t, z, n: u.length + flat(p).length }; }).filter(Boolean).sort((a, b) => a.n - b.n)[0]; if (!all) return null;
        plan.push(...chunks(['U', all.u], [i === 4 ? 'par' : 'swap', fix])); now = all.t; s3 = all.z;
      }
      const p = planStage(i, s3); if (!p) return null;
      for (const c of p) { const ids = c.hero && c.hero.map(id => { const f = K3.pos[id].f, key = K3.groups[K3.pos[id].c].map(x => K3.pos[x].f).sort().join(''); return K.solved.filter(x => K.pos[x].f === f && K.groups[K.pos[x].c].map(y => K.pos[y].f).sort().join('') === key); }).flat(); plan.push({ ...c, hero: ids && ids.length ? ids : null }); }
      const m = flat(p); s3 = K3.run(s3, m); now = K.run(now, m); out.push(plan);
    }
    return { plans: out, st: now };
  }

  // the whole way home: 12 stages
  function solve(n, st) {
    const k = kit(n), K = k.K, sideOf = (s, c) => k.F.find(f => k.bits[f].every(p => K.color(s, p) === c)), mid = f => k.bits[f][(n - 2) ** 2 >> 1], core = (s, c) => k.F.find(f => K.color(s, mid(f)) === c), fixed = n % 2, out = [], opp = { U: 'D', D: 'U', L: 'R', R: 'L', F: 'B', B: 'F' }; let s = st;
    const a = centres(k, s, 'D', [], f => !fixed || f === core(st, 'D')); if (!a) return null; out.push(a.plan); s = a.st;
    const b = centres(k, s, 'U', ['D'], f => f === opp[sideOf(s, 'D')]); if (!b) return null; out.push(b.plan); s = b.st;
    let pick = null; // four sides in a row, starting with the cheapest one, then going round either way
    const one = (s, c, done, f) => centres(k, s, c, done, f, 24), free = f => f !== sideOf(s, 'U') && f !== sideOf(s, 'D'), first = [...'FRBL'].map(c => ({ c, r: one(s, c, ['U', 'D'], fixed ? f => f === core(s, c) : free) })).filter(x => x.r).sort((x, y) => x.r.cost - y.r.cost).slice(0, 2);
    for (const { c, r } of first) for (const way of ['FRBL', 'LBRF']) {
      const i = way.indexOf(c), order = [...way.slice(i), ...way.slice(0, i)]; let p = r.plan.map(x => ({ ...x, g: '0-' + x.g })), t = r.st, cost = r.cost, ok = true;
      for (let j = 1; j < 4 && ok; j++) { const like = sides().find(h => ['U', 'D', c].every(x => sideOf(t, x) === h[x])), q = one(t, order[j], ['U', 'D', ...order.slice(0, j)], f => f === like[order[j]]); if (!q) { ok = false; break; } p.push(...q.plan.map(x => ({ ...x, g: j + '-' + x.g }))); t = q.st; cost += q.cost; }
      if (ok && (!pick || cost < pick.cost)) pick = { p, s: t, cost };
    }
    if (!pick) return null; out.push(pick.p); s = pick.s;
    const up = sideOf(s, 'U'), hold = k.H.find(h => topOf(k, h) === up).m; s = K.run(s, hold);
    const e = edges(k, s); if (!e) return null; out.push([...chunks(['stand', hold]).map(c => ({ ...c, g: 'h' })), ...e.plan]);
    const l = last(K, e.st); return l && [...out, ...l.plans];
  }
  let H3; const sides = () => H3 ||= K3.rots.map(r => Object.fromEntries(K3.solved.filter(i => K3.pos[i].type === 'm').map(i => [K3.pos[r[i]].f, K3.pos[i].f]))); // colour -> the side it is on
  const LEN = { 4: 40, 5: 60, 6: 80 };
  function make(n) { for (;;) { const K = Cube.of(n), way = K.scramble(LEN[n]), st0 = K.run(K.solved, way), plan = solve(n, st0); if (plan) return { n, way, st0, plan }; } } // a random cube with its whole way home
  return { solve, make, kit, FIX, SWAP, small };
})();
