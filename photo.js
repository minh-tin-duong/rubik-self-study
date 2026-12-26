// Reads a cube from photos, all on this device. Pictures are never sent or saved.
const Photo = {
  // --- colour ---
  lab([r, g, b]) {
    const f = v => (v /= 255) > .04045 ? ((v + .055) / 1.055) ** 2.4 : v / 12.92, h = v => v > .008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116; [r, g, b] = [r, g, b].map(f);
    const x = h((.4124 * r + .3576 * g + .1805 * b) / .9505), y = h(.2126 * r + .7152 * g + .0722 * b), z = h((.0193 * r + .1192 * g + .9505 * b) / 1.089); return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
  },
  // brightness changes most between photos, so it counts less than hue
  dist(p, q) { return Math.hypot((p[0] - q[0]) * .45, p[1] - q[1], p[2] - q[2]); },
  // --- find the 3x3 face: grow regions of even colour, then look for a grid of similar squares ---
  find({ data, width: w, height: h }) {
    const n = w * h, px = new Float32Array(n * 3), seen = new Uint8Array(n), blobs = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 3; c++) { let s = 0, k = 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const X = x + i, Y = y + j; if (X >= 0 && Y >= 0 && X < w && Y < h) { s += data[(Y * w + X) * 4 + c]; k++; } } px[(y * w + x) * 3 + c] = s / k; }
    const d = (a, r, g, b) => Math.abs(px[a] - r) + Math.abs(px[a + 1] - g) + Math.abs(px[a + 2] - b), stack = new Int32Array(n);
    for (let s = 0; s < n; s++) {
      if (seen[s]) continue; let top = 0, m = 0, sx = 0, sy = 0, xx = 0, yy = 0, xy = 0, R = 0, G = 0, B = 0; stack[top++] = s; seen[s] = 1;
      while (top) {
        const p = stack[--top], x = p % w, y = p / w | 0, a = p * 3; m++; sx += x; sy += y; xx += x * x; yy += y * y; xy += x * y; R += px[a]; G += px[a + 1]; B += px[a + 2];
        for (const q of [x ? p - 1 : -1, x < w - 1 ? p + 1 : -1, y ? p - w : -1, y < h - 1 ? p + w : -1]) if (q >= 0 && !seen[q] && d(q * 3, px[a], px[a + 1], px[a + 2]) < 20 && d(q * 3, R / m, G / m, B / m) < 95) { seen[q] = 1; stack[top++] = q; }
      }
      if (m < n * .003 || m > n * .11) continue;
      const cx = sx / m, cy = sy / m, vx = xx / m - cx * cx, vy = yy / m - cy * cy, vz = xy / m - cx * cy, fill = m / (6 * (vx + vy)), t = Math.sqrt((vx - vy) ** 2 + 4 * vz * vz), e = (vx + vy - t) / (vx + vy + t);
      if (fill > .72 && fill < 1.2 && e > .3) blobs.push({ x: cx, y: cy, m, s: Math.sqrt(m) });
    }
    let best = null;
    for (const c of blobs) {
      const near = blobs.filter(b => { if (b === c || b.m < c.m * .45 || b.m > c.m * 2.2) return false; const l = Math.hypot(b.x - c.x, b.y - c.y) / c.s; return l > .85 && l < 1.9; });
      for (const a of near) for (const b of near) {
        const u = [a.x - c.x, a.y - c.y], v = [b.x - c.x, b.y - c.y], lu = Math.hypot(...u), lv = Math.hypot(...v), cr = u[0] * v[1] - u[1] * v[0];
        if (cr < .7 * lu * lv || lu / lv > 1.5 || lv / lu > 1.5 || u[0] < Math.abs(u[1]) * .99) continue; // u points right, v points down
        const got = []; let err = 0;
        for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const X = c.x + i * u[0] + j * v[0], Y = c.y + i * u[1] + j * v[1]; let o = null, l = Math.min(lu, lv) * .34; for (const q of blobs) { if (q.m < c.m * .4 || q.m > c.m * 2.5) continue; const z = Math.hypot(q.x - X, q.y - Y); if (z < l) { l = z; o = q; } } if (o) { got.push([i, j, o]); err += l / lu; } }
        const score = got.length - err * .5 + Math.min(1, c.m * 9 / n) * .8; if (got.length > 4 && (!best || score > best.score)) best = { score, got };
      }
    }
    if (!best) return null;
    // least squares: centre + i*u + j*v + i*j*w fits a face seen at a slight angle
    const g = best.got, corners = g.length > 5, basis = ([i, j]) => corners ? [1, i, j, i * j] : [1, i, j], K = corners ? 4 : 3, solve = key => {
      const M = [...Array(K)].map(() => Array(K + 1).fill(0)); for (const q of g) { const f = basis(q); for (let r = 0; r < K; r++) { for (let c = 0; c < K; c++) M[r][c] += f[r] * f[c]; M[r][K] += f[r] * q[2][key]; } }
      for (let r = 0; r < K; r++) M[r][r] += 1e-6; for (let r = 0; r < K; r++) { for (let q = 0; q < K; q++) if (q !== r) { const z = M[q][r] / M[r][r]; for (let c = r; c <= K; c++) M[q][c] -= z * M[r][c]; } } return M.map((r, i) => r[K] / r[i]);
    };
    const X = solve('x'), Y = solve('y'), at = (i, j) => { const f = basis([i, j]); return [f.reduce((s, v, k) => s + v * X[k], 0) / w, f.reduce((s, v, k) => s + v * Y[k], 0) / h]; };
    return { quad: [at(-1.5, -1.5), at(1.5, -1.5), at(1.5, 1.5), at(-1.5, 1.5)], hits: g.length };
  },
  // nine colours inside a quad given in 0..1 picture coordinates (clockwise from top left)
  read({ data, width: w, height: h }, [a, b, c, d]) {
    const at = (s, t) => [0, 1].map(k => (a[k] * (1 - s) + b[k] * s) * (1 - t) + (d[k] * (1 - s) + c[k] * s) * t), out = [];
    for (let r = 0; r < 3; r++) for (let q = 0; q < 3; q++) { const ch = [[], [], []]; for (let i = -4; i < 5; i++) for (let j = -4; j < 5; j++) { const [X, Y] = at((q + .5 + i * .055) / 3, (r + .5 + j * .055) / 3), p = (Math.min(h - 1, Math.max(0, Y * h | 0)) * w + Math.min(w - 1, Math.max(0, X * w | 0))) * 4; ch.forEach((l, k) => l.push(data[p + k])); } out.push(ch.map(l => l.sort((x, y) => x - y)[40])); }
    return out;
  },
  // the same side photographed twice looks the same in one of four rotations
  same: (a, b) => [0, 1, 2, 3].some(k => { const t = Photo.turnGrid([0, 1, 2, 3, 4, 5, 6, 7, 8], k); return t.every((j, i) => Photo.dist(Photo.lab(a[i]), Photo.lab(b[j])) < 11); }),
  // --- from six readings to a cube ---
  cells: f => { const N = NORMAL[f], up = f === 'U' ? [0, 0, -1] : f === 'D' ? [0, 0, 1] : [0, 1, 0], rt = [up[1] * N[2] - up[2] * N[1], up[2] * N[0] - up[0] * N[2], up[0] * N[1] - up[1] * N[0]], o = []; for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) o.push(K3.idx[[0, 1, 2].map(k => 2 * (N[k] + rt[k] * (c - 1) + up[k] * (1 - r)) + 0) + f]); return o; },
  turnGrid: (g, k) => { for (; k > 0; k--) g = [6, 3, 0, 7, 4, 1, 8, 5, 2].map(i => g[i]); return g; },
  // which photo shows which side: match the middle squares to the cube's own colours
  sides(mids, want) {
    let best = null; const go = (i, used, cost, m) => { if (best && cost >= best.cost) return; if (i === mids.length) { best = { cost, m }; return; } for (const f of FACES) if (!used.includes(f)) go(i + 1, used + f, cost + Photo.dist(mids[i], want[f]), [...m, f]); };
    go(0, '', 0, []); return best.m;
  },
  // photos: six lists of nine [r,g,b]; col: colour of each side. Returns {raw: side letter per position, ok, doubt}
  cube(photos, col, quick) {
    const want = {}; for (const f of FACES) want[f] = Photo.lab([1, 3, 5].map(i => parseInt(PAINT[col[f]].slice(i, i + 2), 16)));
    const L = photos.map(p => p.map(Photo.lab)), face = Photo.sides(L.map(p => p[4]), want), ref = {}; face.forEach((f, i) => ref[f] = L[i][4]);
    const items = L.flatMap((p, i) => p.map((c, k) => ({ i, k, c }))).filter(o => o.k !== 4); let cost;
    for (let round = 0; round < 3; round++) { // nine of each colour, cheapest overall
      cost = items.map(o => Object.fromEntries([...FACES].map(f => [f, Photo.dist(o.c, ref[f])]))); const left = Object.fromEntries([...FACES].map(f => [f, 8]));
      items.forEach(o => o.f = null); const all = items.flatMap((o, n) => [...FACES].map(f => [cost[n][f], n, f])).sort((a, b) => a[0] - b[0]); for (const [, n, f] of all) if (!items[n].f && left[f]) { items[n].f = f; left[f]--; }
      for (let more = true; more;) { more = false; for (let a = 0; a < 48; a++) for (let b = 0; b < a; b++) { const p = items[a].f, q = items[b].f; if (p !== q && cost[a][q] + cost[b][p] < cost[a][p] + cost[b][q] - 1e-9) { items[a].f = q; items[b].f = p; more = true; } } }
      for (const f of FACES) { const g = items.filter(o => o.f === f).map(o => o.c).concat([L[face.indexOf(f)][4]]); ref[f] = [0, 1, 2].map(k => { const s = g.map(c => c[k]).sort((x, y) => x - y); return s[4]; }); }
    }
    const grids = () => { const g = photos.map((_, i) => { const a = Array(9); a[4] = face[i]; return a; }); items.forEach(o => g[o.i][o.k] = o.f); return g; };
    const first = grids();
    let ans = Photo.fit(first, face), done = first;
    if (!ans && !quick) { // one easily confused pair, such as red and orange, may be the wrong way round
      const s = []; for (let a = 0; a < 48; a++) for (let b = 0; b < a; b++) { const p = items[a].f, q = items[b].f; if (p !== q) s.push([cost[a][q] + cost[b][p] - cost[a][p] - cost[b][q], a, b]); }
      for (const [, a, b] of s.sort((x, y) => x[0] - y[0]).slice(0, 80)) { const p = items[a].f; items[a].f = items[b].f; items[b].f = p; ans = Photo.fit(done = grids(), face); if (ans) break; items[b].f = items[a].f; items[a].f = p; }
    }
    return { raw: ans || Photo.lay(first, face, [0, 0, 0, 0, 0, 0]), ok: !!ans, grids: ans ? done : first, face };
  },
  lay: (g, face, rot) => { const raw = Array(54); g.forEach((q, i) => { const t = Photo.turnGrid(q, rot[i]); Photo.cells(face[i]).forEach((p, k) => raw[p] = t[k]); }); return raw; },
  // photos may be taken any way round: try every rotation and keep the one that makes a real cube
  fit(grids, face) {
    const pos = Photo.slots ||= Object.values(K3.groups).filter(g => g.length > 1), homes = Photo.homes ||= Object.fromEntries(pos.map(g => [g.map(i => K3.pos[i].f).sort().join(''), 1])), opts = [];
    for (let n = 0; n < 4096; n++) opts.push([0, 1, 2, 3, 4, 5].map(i => n >> 2 * i & 3)); opts.sort((a, b) => a.filter(Boolean).length - b.filter(Boolean).length);
    const at = Photo.where ||= (() => { const m = {}; for (const f of FACES) Photo.cells(f).forEach((p, k) => m[p] = [f, k]); return m; })(), rot = [0, 1, 2, 3].map(k => Photo.turnGrid([0, 1, 2, 3, 4, 5, 6, 7, 8], k)), by = Object.fromEntries(face.map((f, i) => [f, i]));
    for (const o of opts) {
      const used = {}; let good = true;
      for (const g of pos) { const key = g.map(p => { const [f, k] = at[p], i = by[f]; return grids[i][rot[o[i]][k]]; }).sort().join(''); if (!homes[key] || used[key]) { good = false; break; } used[key] = 1; }
      if (good) { const raw = Photo.lay(grids, face, o); if (Photo.solvable(raw)) return raw; }
    }
    return null;
  },
  solvable(raw) { const st = Photo.pieces(raw); return st && solveAll(st) ? st : null; },
  pieces(raw) { // side letters -> real pieces, or null
    const out = [], used = new Set(), groups = Object.values(K3.groups);
    for (const g of groups) { const cs = g.map(i => raw[i]), key = [...cs].sort().join(''), home = groups.find(h => h.length === g.length && h.map(i => K3.pos[i].f).sort().join('') === key); if (!home || used.has(home)) return null; used.add(home); g.forEach((i, k) => out[i] = home.find(j => K3.pos[j].f === cs[k])); }
    return out;
  }
};
