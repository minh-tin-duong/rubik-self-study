// Six photos of a 4x4, 5x5 or 6x6 to one exact cube. Photo (photo.js) finds and reads each side; this file puts the sides together.
// A cube with an even number of layers has no fixed middle square, so which photo is which side, and which way up it is,
// comes from the pieces: every corner and every edge piece exists once. All ways are searched, and the best cube is
// returned with how far behind the next best one is.
const Sides = {
  kit(n) { // places on the cube, seen as squares of six photos
    if ((Sides.kits ||= {})[n]) return Sides.kits[n];
    const K = Cube.of(n), q = n * n, cells = [...FACES].map(f => Photo.cells(f, n)), at = []; cells.forEach((l, f) => l.forEach((p, k) => at[p] = [f, k]));
    const plain = [...Array(q).keys()], rot = [0, 1, 2, 3].map(k => Photo.turnGrid(plain, k)), kind = Array(q).fill(-1); let kinds = 0; plain.forEach(k => { if (kind[k] < 0) { rot.forEach(r => kind[r[k]] = kinds); kinds++; } }); // squares that a turn of the photo can swap
    const nook = [0, n - 1, q - 1, q - n], side = [1, 2 * n - 1, q - 2, q - 2 * n], line = [0, 1, 2, 3].map(e => [...Array(n - 2)].map((_, i) => [i + 1, (i + 1) * n + n - 1, q - 2 - i, (n - 2 - i) * n][e])), who = Array(q).fill(-1); line.forEach((l, e) => l.forEach(k => who[k] = e)); // corners and sides of a photo, clockwise
    const nookFrom = rot.map(r => nook.map(k => nook.indexOf(r[k]))), sideFrom = rot.map(r => side.map(k => who[r[k]]));
    const S = Photo.shape(), corner = S.corner.map(c => { const g = Object.values(K.groups).find(g => g.length === 3 && [...g].map(p => K.pos[p].f).sort().join() === c.p.map(p => K3.pos[p].f).sort().join()); const p = c.p.map(x => g.find(y => K.pos[y].f === K3.pos[x].f)); return { p, w: p.map(x => at[x]), c: c.c }; });
    const wing = new Map(), mid = [], joint = []; for (const g of Object.values(K.groups)) { if (g.length !== 2) continue; let s = [...g]; const w = s.map(p => at[p]), kinds2 = w.map(([, k]) => kind[k]);
      if (kinds2[0] === kinds2[1]) { const c = S.edge.find(e => [...e.p].map(p => K3.pos[p].f).sort().join() === s.map(p => K.pos[p].f).sort().join()); s = c.p.map(x => s.find(y => K.pos[y].f === K3.pos[x].f)); mid.push({ p: s, w: s.map(p => at[p]), c: c.c }); } // the middle piece of a 5x5 edge can sit both ways round
      else { if (kinds2[0] > kinds2[1]) { s.reverse(); w.reverse(); } const key = Math.min(...kinds2); if (!wing.has(key)) wing.set(key, []); wing.get(key).push({ p: s, w, c: s.map(p => FACES.indexOf(K.pos[p].f)) }); } // the others only one way
      const [a, b] = s.map(p => at[p]), j = [a[0], who[a[1]], b[0], who[b[1]]]; if (!joint.some(x => x[0] === j[0] && x[1] === j[1] || x[2] === j[0] && x[3] === j[1])) joint.push(j); }
    const lone = [...Array(kinds).keys()].filter(t => { const k = kind.indexOf(t); return !nook.includes(k) && who[k] < 0; }); // kinds of middle squares: all alike within a colour
    // the 30 ways to put six colours on a cube, each as colour number of every side
    const laps = [], seen = new Set(), held = Photo.held().map(m => [...FACES].map(f => FACES.indexOf(m[f]))), go = (l, r) => { if (!r.length) { const k = held.map(h => h.map(i => l[i]).join('')).sort()[0]; if (!seen.has(k)) { seen.add(k); laps.push(l); } return; } r.forEach((x, i) => go([...l, x], r.filter((_, j) => j !== i))); }; go([], [0, 1, 2, 3, 4, 5]);
    // sides are laid down one after another; every corner and edge is looked at as soon as it is complete
    const order = [0, 1, 2, 4, 5, 3], when = l => Math.max(...l.map(f => order.indexOf(f))), steps = order.map((_, i) => ({ c: corner.filter(c => when(c.w.map(x => x[0])) === i).map(c => c.w.map(([f, k]) => [f, nook.indexOf(k)])), e: joint.filter(j => when([j[0], j[2]]) === i) }));
    return Sides.kits[n] = { n, K, q, cells, at, rot, kind, kinds, nook, line, nookFrom, sideFrom, corner, wing: [...wing.values()], mid, lone, laps, order, steps, turned: K.rots };
  },
  // squares of one kind: the same number of each colour. The cheapest way, and how much dearer the next one is
  share(D, list, each) {
    const own = new Map(), inn = [0, 1, 2, 3, 4, 5].map(() => []), step = () => inn.map((l, a) => inn.map((_, b) => { let v = 1e9, s = -1; if (a !== b) for (const x of l) { const w = D[x][b] - D[x][a]; if (w < v) { v = w; s = x; } } return [v, s]; }));
    for (const s of list) { // put one more square in; others may move on to make room
      const w = step(), far = [...D[s]], by = Array(6).fill(-1); for (let n = 0; n < 6; n++) for (let a = 0; a < 6; a++) for (let b = 0; b < 6; b++) if (far[a] + w[a][b][0] < far[b] - 1e-9) { far[b] = far[a] + w[a][b][0]; by[b] = a; }
      let t = -1; for (let c = 0; c < 6; c++) if (inn[c].length < each && (t < 0 || far[c] < far[t])) t = c; for (let n = 0; by[t] >= 0 && n < 7; n++) { const a = by[t], x = w[a][t][1]; inn[a].splice(inn[a].indexOf(x), 1); inn[t].push(x); own.set(x, t); t = a; } inn[t].push(s); own.set(s, t);
    }
    let cost = 0; own.forEach((c, s) => cost += D[s][c]); return { own, cost, next: Sides.ring(step().map(r => r.map(x => x[0]))) };
  },
  ring(w) { // the cheapest way round in a circle: what the smallest exchange costs
    const n = w.length, d = w.map(r => [...r]); let v = 1e9; for (let k = 0; k < n; k++) for (let a = 0; a < n; a++) if (d[a][k] < 1e8) for (let b = 0; b < n; b++) { const x = d[a][k] + d[k][b]; if (x < d[a][b]) d[a][b] = x; if (a === b && x < v) v = x; } return Math.max(0, v);
  },
  match(C) { // n places, n pieces, each once: the cheapest way (Hungarian method)
    const n = C.length, u = Array(n + 1).fill(0), v = Array(n + 1).fill(0), p = Array(n + 1).fill(0), way = Array(n + 1).fill(0);
    for (let i = 1; i <= n; i++) { p[0] = i; let j0 = 0; const low = Array(n + 1).fill(1e18), used = Array(n + 1).fill(false); do { used[j0] = true; const i0 = p[j0]; let d = 1e18, j1 = 0; for (let j = 1; j <= n; j++) if (!used[j]) { const c = C[i0 - 1][j - 1] - u[i0] - v[j]; if (c < low[j]) { low[j] = c; way[j] = j0; } if (low[j] < d) { d = low[j]; j1 = j; } } for (let j = 0; j <= n; j++) if (used[j]) { u[p[j]] += d; v[j] -= d; } else low[j] -= d; j0 = j1; } while (p[j0]); do { const j = way[j0]; p[j0] = p[j]; j0 = j; } while (j0); }
    const own = Array(n); for (let j = 1; j <= n; j++) own[p[j] - 1] = j - 1; return { own, cost: own.reduce((s, j, i) => s + C[i][j], 0) };
  },
  // D[square of the six photos][colour number]: what it costs to call that square that colour. gap: how far to look for a rival
  decode(n, all, gap = 0, hint = null) {
    const low = all.map(d => Math.min(...d)), base = low.reduce((s, v) => s + v, 0), D = all.map((d, s) => d.map(v => v - low[s])); // count only what a square costs above its own best colour
    const k = Sides.kit(n), { q } = k, odd = n % 2, mid = q >> 1, found = []; let full = 0, best = 1e9, over = false;
    for (const t of k.lone) { const l = []; for (let i = 0; i < 6; i++) for (let c = 0; c < q; c++) if (k.kind[c] === t) l.push(i * q + c); full += Sides.share(D, l, l.length / 6).cost; } // the middle squares do not depend on how the sides are laid
    const laps = hint ? [hint] : k.laps, tabs = new Map(), table = lap => { // cheapest piece for every meeting of three photo corners, or of two photo sides
      if (tabs.has(lap)) return tabs.get(lap); const T = new Float32Array(13824), E = new Float32Array(576), nk = [], ln = []; for (let i = 0; i < 6; i++) for (let e = 0; e < 4; e++) { nk.push(D[i * q + k.nook[e]]); ln.push(k.line[e].map(c => D[i * q + c])); }
      const tri = k.corner.flatMap(g => [0, 1, 2].map(o => [0, 1, 2].map(j => lap[g.c[(j + o) % 3]]))), two = []; for (let a = 0; a < 6; a++) for (let b = 0; b < 6; b++) if (a !== b && (a + 3) % 6 !== b) two.push([lap[a], lap[b]]); // sides opposite each other never meet
      for (let a = 0; a < 24; a++) for (let b = 0; b < 24; b++) { if ((a >> 2) === (b >> 2)) continue; for (let c = 0; c < 24; c++) { if ((c >> 2) === (a >> 2) || (c >> 2) === (b >> 2)) continue; let v = 1e9; for (const [x, y, z] of tri) { const w = nk[a][x] + nk[b][y] + nk[c][z]; if (w < v) v = w; } T[(a * 24 + b) * 24 + c] = v; } let s = 0; for (let i = 0; i < n - 2; i++) { const A = ln[a][i], B = ln[b][n - 3 - i]; let v = 1e9; for (const [x, y] of two) if (A[x] + B[y] < v) v = A[x] + B[y]; s += v; } E[a * 24 + b] = s; }
      const r = { T, E }; tabs.set(lap, r); return r;
    };
    const twin = [0, 1, 2, 3, 4, 5].map(i => { const l = D.slice(i * q, i * q + q), c = l.map(d => d.indexOf(Math.min(...d))), plain = l.every(d => { const [a, b] = [...d].sort((x, y) => x - y); return b - a > 6; }), looks = k.rot.map(r => r.map(j => c[j]).join('')); return looks.map((x, r) => plain && looks.indexOf(x) < r); }); // a side that plainly looks the same turned round needs trying once
    const leaves = limit => { // every way to lay the six photos whose lower bound is within the limit
      const out = []; for (const lap of laps) {
        const { T, E } = table(lap), who = Array(6), way = Array(6); let used = 0;
        const go = (d, v) => { if (out.length > 2500) return; if (d === 6) { out.push({ v, lap, who: [...who], way: [...way] }); return; } const f = k.order[d], s = k.steps[d];
          for (let i = 0; i < 6; i++) { if (used >> i & 1 || !odd && !d && i) continue; const m = odd ? D[i * q + mid][lap[f]] : 0; if (v + m > limit) continue; used |= 1 << i; who[f] = i;
            for (let r = 0; r < 4; r++) { if (!odd && !d && r) break; if (twin[i][r]) continue; way[f] = r; let w = v + m; for (const c of s.c) { let x = 0; for (const [g, e] of c) x = x * 24 + who[g] * 4 + k.nookFrom[way[g]][e]; w += T[x]; } if (w > limit) continue; for (const [a, b, c, e] of s.e) w += E[(who[a] * 4 + k.sideFrom[way[a]][b]) * 24 + who[c] * 4 + k.sideFrom[way[c]][e]]; if (w <= limit) go(d + 1, w); }
            used &= ~(1 << i); } };
        go(0, full); if (out.length > 2500) { over = true; break; }
      } return out.sort((a, b) => a.v - b.v);
    };
    const exact = l => { // the best cube with the photos laid this way
      const S = ([f, c]) => l.who[f] * q + k.rot[l.way[f]][c], cost = (g, m) => g.map(s => { const c = s.w.map(x => D[S(x)]), t = new Float64Array(g.length * m); g.forEach((h, i) => { for (let o = 0; o < m; o++) { let v = 0; for (let j = 0; j < m; j++) v += c[j][l.lap[h.c[(j + o) % m]]]; t[i * m + o] = v; } }); return t; });
      const tc = cost(k.corner, 3), c = Photo.place(tc, 8, 3), tw = k.wing.map(g => g.map(s => { const a = D[S(s.w[0])], b = D[S(s.w[1])]; return g.map(h => a[l.lap[h.c[0]]] + b[l.lap[h.c[1]]]); })), w = tw.map(Sides.match), te = odd ? cost(k.mid, 2) : null;
      if (odd) { let v = full + Math.min(...c.cost); w.forEach(x => v += x.cost); for (let f = 0; f < 6; f++) v += D[l.who[f] * q + mid][l.lap[f]]; for (let i = 0; i < 12; i++) v += Math.min(...te.slice(i * 24, i * 24 + 24)); if (v > best + gap) return null; } // already too dear
      const e = odd ? Photo.place(te, 12, 2) : null, pick = (c, e) => { const s = [0, 1].map(p => c.cost[p] + (e ? e.cost[p] : 0)), p = s[1] < s[0] ? 1 : 0; return [s[p], p]; };
      let [v, par] = pick(c, e); v += full; if (odd) for (let f = 0; f < 6; f++) v += D[l.who[f] * q + mid][l.lap[f]]; w.forEach(x => v += x.cost);
      return { ...l, cost: v, tc, c, te, e, par, tw, w, S, pick };
    };
    const paint = x => { // colour number of every square of the photos
      const lab = Array(6 * q), put = (g, own, m) => own.forEach((a, i) => { for (let j = 0; j < m; j++) lab[x.S(g[i].w[j])] = x.lap[g[a / m | 0].c[(j + a % m) % m]]; }); put(k.corner, x.wc || (x.wc = x.c.way(x.par)), 3); if (odd) { put(k.mid, x.we || (x.we = x.e.way(x.par)), 2); for (let f = 0; f < 6; f++) lab[x.who[f] * q + mid] = x.lap[f]; }
      x.w.forEach((w, i) => w.own.forEach((a, s) => { const g = k.wing[i]; for (let j = 0; j < 2; j++) lab[x.S(g[s].w[j])] = x.lap[g[a].c[j]]; })); for (const [s, c] of x.mids) lab[s] = c; return lab;
    };
    const mids = []; let next = 1e9; for (const t of k.lone) { if (odd && t === k.kind[mid]) continue; const l = []; for (let i = 0; i < 6; i++) for (let c = 0; c < q; c++) if (k.kind[c] === t) l.push(i * q + c); const s = Sides.share(D, l, 4); mids.push(...s.own); next = Math.min(next, s.next); }
    if (odd) { const l = [0, 1, 2, 3, 4, 5].map(i => i * q + mid); full -= Sides.share(D, l, 1).cost; }
    let limit = full, list = []; for (let t = 0; t < 14 && !list.length; t++) { limit = full + 8 * 1.4 ** t; list = leaves(limit); } if (!list.length) return null; // a little further each time, until a way is found
    const done = new Set(), work = l => { for (const x of l) { if (x.v > best + gap) break; const id = x.lap + '|' + x.who + '|' + x.way; if (done.has(id)) continue; if (done.size > 300) { over = true; break; } done.add(id); const r = exact(x); if (!r) continue; best = Math.min(best, r.cost); if (r.cost <= best + Math.max(gap, 1)) found.push(r); } };
    work(list); if (!over && best + gap > limit) work(leaves(best + gap));
    found.sort((a, b) => a.cost - b.cost); found.forEach(x => x.mids = mids); const top = found[0], lab = paint(top), own = lab.join(''), ties = [top], shape = x => { const l = paint(x), p = Array(6 * q); k.cells.forEach((c, f) => c.forEach((y, j) => p[y] = l[x.S([f, j])])); return k.turned.map(r => r.map(i => p[i]).join('')).sort()[0]; }; let rival = null, seen = null;
    for (const x of found.slice(1, 200)) { if (x.cost - top.cost > Math.min(next, gap || 1)) break; const l = paint(x); if (l.join('') !== own) { if (x.cost - top.cost < next) { next = x.cost - top.cost; rival = l; } } else if (x.cost < top.cost + 1) { seen ||= new Set([shape(top)]); const s = shape(x); if (!seen.has(s)) { seen.add(s); ties.push(x); } } }
    if (gap) { // one or two pieces changed, the photos laid the same way
      const far = top.cost - top.pick(top.c, top.e)[0], alt = (c, e) => { const [v] = top.pick(c, e); next = Math.min(next, v + far - top.cost); };
      top.wc.forEach((a, i) => { const t = top.tc.map((x, j) => j === i ? x.slice() : x); t[i][a] = 1e9; alt(Photo.place(t, 8, 3), top.e); }); if (odd) top.we.forEach((a, i) => { const t = top.te.map((x, j) => j === i ? x.slice() : x); t[i][a] = 1e9; alt(top.c, Photo.place(t, 12, 2)); });
      top.w.forEach((w, z) => { const C = top.tw[z]; next = Math.min(next, Sides.ring(C.map((r, i) => C.map((_, j) => i === j ? 1e9 : r[w.own[j]] - r[w.own[i]])))); });
    }
    return { n, lab, cost: top.cost + base, gap: over ? 0 : next, rival, ties: ties.map(({ who, way, lap }) => ({ who, way, lap })), over };
  },
  // photos: six lists of colours [r,g,b]; sets: likely sets of six colour names. The light of each photo and the exact
  // shade of each colour are worked out together with the cube, from several starting points that must agree
  cube(n, photos, sets, SURE = 30) {
    const k = Sides.kit(n), { q } = k, rgb = [0, 1, 2], LG = photos.map(p => p.map(Photo.logs)), all = LG.flat(), back = v => Photo.lab(Photo.unlog(v)), med = l => { if (!l.length) return 0; l.sort((a, b) => a - b); const h = l.length >> 1; return l.length & 1 ? l[h] : (l[h - 1] + l[h]) / 2; };
    const groups = [...Array(k.kinds).keys()].map(t => { const l = []; for (let i = 0; i < 6; i++) for (let c = 0; c < q; c++) if (k.kind[c] === t) l.push(i * q + c); return l; }), mean = rgb.map(c => med(all.map(v => v[c]))), own = photos.map((_, i) => rgb.map(c => med(LG[i].map(v => v[c])) - mean[c]));
    // m.gain: the light of each photo. m.haze: white light on top of a square, where a lamp or a window is mirrored
    const seen = (m, s) => { const g = m.gain[s / q | 0], h = m.haze[s]; return rgb.map(x => Math.log(Math.max(.003, Math.exp(all[s][x] - g[x]) - h))); }, near = [...Array(q)].map((_, a) => [...Array(q)].map((_, b) => Math.exp(-((a % n - b % n) ** 2 + ((a / n | 0) - (b / n | 0)) ** 2) / 2.4)));
    const mist = (m, lab) => { const F = m.ref.map(v => v.map(Math.exp)), dull = F.map(f => [0, 1, 2].sort((a, b) => f[a] - f[b])); // the darkest parts of a known colour show best how much white light lies on it; it changes slowly over a side
      photos.forEach((_, i) => { const e = lab.slice(i * q, i * q + q).map((c, j) => { const x = dull[c][0], y = dull[c][1], g = m.gain[i], o = k => Math.exp(LG[i][j][k] - g[k]) - F[c][k]; return [o(x), F[c][x] < .1 ? 1 : .15, F[c][y] < .15 ? o(y) : null]; }).map(([a, w, b]) => [b === null ? a : (a + b) / 2, w]);
        for (let j = 0; j < q; j++) { const l = e.map(([v, w], z) => [v, w * near[j][z]]).sort((a, b) => a[0] - b[0]); let half = l.reduce((s, x) => s + x[1], 0) / 2, v = 0; for (const x of l) if ((half -= x[1]) <= 0) { v = x[0]; break; } m.haze[i * q + j] = Math.max(0, Math.min(.8, v - .004)); } }); };
    const costs = m => { const R = m.ref.map(back), W = m.W; return all.map((v, s) => { const c = back(seen(m, s)); return R.map(r => { const a = c[0] - r[0], b = c[1] - r[1], d = c[2] - r[2]; return Math.min(20, (W[0] * a * a + W[3] * b * b + W[5] * d * d + 2 * (W[1] * a * b + W[2] * a * d + W[4] * b * d)) / 2); }); }); };
    const learn = (m, lab, light = true) => { // new shades, light and spread from squares with known colours
      let now = all.map((_, s) => seen(m, s)); const shade = () => { m.ref = m.ref.map((_, c) => rgb.map(x => med(all.flatMap((v, s) => lab[s] === c ? [now[s][x]] : [])))); }; shade();
      if (light) for (let z = 0; z < 3; z++) { m.gain = m.gain.map((_, i) => rgb.map(x => .9 * med(LG[i].map((_, c) => now[i * q + c][x] + m.gain[i][x] - m.ref[lab[i * q + c]][x])))); const avg = rgb.map(x => m.gain.reduce((s, g) => s + g[x], 0) / 6); m.gain = m.gain.map(g => g.map((v, x) => v - avg[x])); mist(m, lab); now = all.map((_, s) => seen(m, s)); shade(); }
      const R = m.ref.map(back), S = [0, 0, 0, 0, 0, 0], base = 12, W = m.W; all.forEach((v, s) => { const p = back(now[s]), d = p.map((x, j) => x - R[lab[s]][j]), far = W[0] * d[0] * d[0] + W[3] * d[1] * d[1] + W[5] * d[2] * d[2] + 2 * (W[1] * d[0] * d[1] + W[2] * d[0] * d[2] + W[4] * d[1] * d[2]), w = 1 / Math.max(1, far / 9); [[0, 0], [0, 1], [0, 2], [1, 1], [1, 2], [2, 2]].forEach(([x, y], j) => S[j] += w * d[x] * d[y]); });
      [120, 0, 0, 16, 0, 16].forEach((p, j) => S[j] = (S[j] * 1.3 + base * p) / (all.length + base)); const [a, b, c, d, e, f] = S, A = d * f - e * e, B = c * e - b * f, G = b * e - c * d, det = a * A + b * B + c * G; m.W = [A, B, G, a * f - c * c, b * c - a * e, a * d - b * b].map(v => v / det);
    };
    const share = D => { const lab = Array(6 * q); let cost = 0; for (const l of groups) { const r = Sides.share(D, l, l.length / 6); cost += r.cost; r.own.forEach((c, s) => lab[s] = c); } return { lab, cost }; };
    const starts = []; for (const set of sets) for (const [lit, fog] of [[0, 0], [.8, 0], [0, 1]]) {
      const m = { haze: Array(6 * q).fill(0), gain: own.map(g => g.map(v => v * lit)), W: [.45 ** 2 / 81, 0, 0, 1 / 81, 0, 1 / 81] }, ink = set.map(c => Photo.logs(Photo.INK[c])), off = rgb.map(c => med(all.map((v, s) => v[c] - m.gain[s / q | 0][c])) - med(ink.map(v => v[c]))); m.ref = ink.map(v => v.map((x, c) => x + off[c]));
      if (fog) photos.forEach((_, i) => { const low = LG[i].map(v => Math.min(...v.map((x, c) => Math.exp(x - m.gain[i][c])))); for (let j = 0; j < q; j++) { const l = low.map((v, z) => [v, near[j][z]]).filter(x => x[1] > .3).sort((a, b) => a[0] - b[0]); m.haze[i * q + j] = Math.max(0, l[Math.floor(l.length * .3)][0] - .02) * .9; } });
      let r; for (let z = 0; z < 7; z++) { const next = share(costs(m)), same = r && next.lab.every((c, s) => c === r.lab[s]); r = next; if (same && z > 3) break; learn(m, r.lab, z > 0); } const order = []; r.lab.forEach(c => order.includes(c) || order.push(c)); starts.push({ m, cost: share(costs(m)).cost, id: r.lab.map(c => order.indexOf(c)).join('') });
    }
    starts.sort((a, b) => a.cost - b.cost); const tried = new Set(), found = []; for (const { m, cost, id } of starts) {
      if (tried.has(id) || tried.size > 2 || found.length && cost > found[0].cost + 60) continue; tried.add(id); let r = null; for (let z = 0; z < 3; z++) { const o = Sides.decode(n, costs(m)); if (!o || o.over && !z) break; const same = r && o.lab.every((c, s) => c === r.lab[s]); r = o; if (same) break; learn(m, r.lab); } if (!r) continue; const D = costs(m); r = Sides.decode(n, D, SURE); if (r) found.push({ ...r, D }); found.sort((a, b) => a.cost - b.cost);
    }
    if (!found.length) { // no cube comes near: say which photo is hardest to read
      const { m } = starts[0], D = costs(m), { lab } = share(D), bad = photos.map((_, i) => [lab.slice(i * q, i * q + q).reduce((s, c, j) => s + D[i * q + j][c], 0), i]).sort((a, b) => b[0] - a[0]).map(x => x[1]); return { n, lab, D, cost: 1e4, gap: 0, doubt: 99, ties: [], blame: bad, weak: bad[0] }; }
    const name = r => { const o = []; return r.lab.map(c => { if (!o.includes(c)) o.push(c); return o.indexOf(c); }).join(''); }, top = found[0], other = found.find(r => name(r) !== name(top)); if (other && other.cost - top.cost < top.gap) { top.gap = other.cost - top.cost; top.rival = null; }
    const room = top.lab.map((c, s) => Math.min(...top.D[s].filter((_, j) => j !== c)) - top.D[s][c]); top.doubt = room.filter(v => v < 1).length; // squares that do not show on their own the colour that the pieces gave them
    const bad = photos.map((_, i) => { let s = 0; for (let c = i * q; c < i * q + q; c++) s += top.D[c][top.lab[c]] + (top.rival && top.rival[c] !== top.lab[c] ? 12 : 0) + (room[c] < 1 ? 6 : 0); return s; }); top.blame = bad.map((s, i) => [s, i]).sort((a, b) => b[0] - a[0]).map(x => x[1]); top.weak = top.blame[0]; return top;
  },
  // letters of the sides on every place of the cube, for one way of laying the photos
  lay(n, lab, t) { const k = Sides.kit(n), raw = Array(6 * k.q); k.cells.forEach((l, f) => l.forEach((p, j) => raw[p] = FACES[t.lap.indexOf(lab[t.who[f] * k.q + k.rot[t.way[f]][j]])])); return raw; },
  // side letters -> real pieces. Middle squares of one colour are all alike, so any of that colour will do
  pieces(n, raw) {
    const k = Sides.kit(n), { K } = k, st = Array(raw.length), name = p => FACES.indexOf(raw[p]), set = (g, m) => g.every(s => { for (const h of g) for (let o = 0; o < m; o++) if (s.p.every((p, j) => name(p) === h.c[(j + o) % s.p.length])) { s.p.forEach((p, j) => st[p] = h.p[(j + o) % s.p.length]); return true; } return false; });
    if (![[k.corner, 3], ...k.wing.map(w => [w, 1]), [k.mid, 2]].every(([g, m]) => set(g, m))) return null;
    for (const t of new Set(k.kind)) { const c = k.kind.indexOf(t); if (k.nook.includes(c) || k.line.some(l => l.includes(c))) continue; const l = k.cells.flatMap(x => x.filter((_, j) => k.kind[j] === t)), left = Object.fromEntries([...FACES].map(f => [f, l.filter(p => K.pos[p].f === f)])); for (const p of l) { const id = left[raw[p]].shift(); if (id === undefined) return null; st[p] = id; } }
    return new Set(st).size === st.length ? st : null;
  },
  // the same cube held so that a person can find it: middle squares on their own sides, or, with no fixed middle, one known corner in its place at the front, top right
  hold(n, raw) { const k = Sides.kit(n), { K } = k, key = n % 2 ? [...'URF'].map(f => k.cells[FACES.indexOf(f)][k.q >> 1]) : k.corner.find(c => c.p.every(p => 'URF'.includes(K.pos[p].f))).p; for (const r of k.turned) { const o = Array(raw.length); r.forEach((from, to) => o[to] = raw[from]); if (key.every(p => o[p] === K.pos[p].f)) return o; } return raw; },
  // everything the screen needs. col: the colours in use; they are kept when the photographed cube has the same ones
  finish(n, r, got, col, likes) {
    const k = Sides.kit(n), { q } = k, t = r.ties[0], letters = lab => lab.map(c => FACES[t.lap.indexOf(c)]), grids = got.map((_, i) => letters(r.lab.slice(i * q, i * q + q))), names = Photo.naming({}, got, col, grids).col; let best = null;
    for (const [i, like] of [col, ...likes].entries()) for (const h of Photo.held()) { const c = Object.fromEntries([...FACES].map(f => [h[f], names[f]])), v = [...FACES].filter(f => c[f] !== like[f]).length + i * .01; if (!best || v < best.v) best = { v, h, c }; }
    const to = f => best.h[f], raws = r.ties.map(x => Sides.hold(n, Sides.lay(n, r.lab, x).map(f => to(FACES[t.lap.indexOf(x.lap[FACES.indexOf(f)])])))); return { ...r, places: t, raw: raws[0], ties: raws, col: best.c, grids: grids.map(g => g.map(to)), face: grids.map(g => n % 2 ? to(g[q >> 1]) : null) };
  },
  // groups: six sides, each with one or more readings of it. Extra photos are used twice: another mix is tried when the
  // first is not sure, and a sure cube must not be contradicted by any other mix
  async read(n, groups, col, likes, rest = () => {}, most = 6) {
    const sets = [], add = c => { const s = [...FACES].map(f => c[f]); if (!sets.some(x => [...x].sort().join() === [...s].sort().join())) sets.push(s); }; [col, ...likes].forEach(add); let use = groups.map(() => 0), first = null, win = null; const tried = new Set(), extra = groups.some(g => g.length > 1), pic = r => groups.map((g, i) => g[r.use[i]]), end = r => r.ties.length ? Sides.finish(n, r, pic(r), col, likes) : r;
    for (let z = 0; z < most; z++) {
      tried.add(use.join()); const r = Sides.cube(n, groups.map((g, i) => g[use[i]]), sets); r.use = use; if (!first || r.cost < first.cost) first = r;
      if (Sides.sure(r)) { const e = end(r), look = x => x.ties.map(t => t.map(f => x.col[f]).join()); if (win && !look(e).some(x => look(win).includes(x))) return { ...end(first), gap: 0 }; if (win || !extra) return win || e; win = e; }
      if (!extra) break; const step = i => use.map((u, j) => j === i ? (u + 1) % groups[j].length : u), go = [groups.map(g => Math.min(1, g.length - 1)), step(r.weak), ...groups.map((_, i) => step(i))].find(u => !tried.has(u.join())); if (!go || win && z > 1) break; use = go; await rest();
    }
    return win || end(first);
  },
  // six grids of side letters, after a square was put right by hand: a real cube, or null
  check(n, grids) { const r = Sides.decode(n, grids.flat().map(c => [...FACES].map(f => f === c ? 0 : 9)), 1, [0, 1, 2, 3, 4, 5]); return r && r.cost === 0 ? { ...r, ties: r.ties.map(t => Sides.hold(n, Sides.lay(n, r.lab, t))) } : null; },
  // every piece is there, but no turning could bring this cube home: it was put together wrongly
  broken(n, r) {
    if (!r.places) return false; const k = Sides.kit(n), lab = r.D.map(d => d.indexOf(Math.min(...d))), raw = Sides.lay(n, lab, r.places); if (!Sides.pieces(n, raw)) return false;
    const c = Sides.decode(n, lab.map(x => [0, 1, 2, 3, 4, 5].map(y => x === y ? 0 : 9)), 0, r.places.lap); return !c || c.cost > 0;
  },
  sure: r => (r.gap >= 16 && !r.doubt || r.gap >= 28 && r.doubt < 4) && r.cost < 2.4 * r.lab.length,
};
