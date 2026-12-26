// Reads a cube from photos, all on this device. Pictures are never sent or saved.
const PURE = { white: '#ffffff', yellow: '#ffd800', black: '#17181c', red: '#e3152d', orange: '#ff7a00', green: '#00a550', blue: '#0a5be0', pink: '#ff6fae', purple: '#7b35c9' }; // the reader was tuned and tested with these shades; they stay when the colours on the screen (PAINT) change
const Photo = {
  // --- colour ---
  lab([r, g, b]) {
    const f = v => (v /= 255) > .04045 ? ((v + .055) / 1.055) ** 2.4 : v / 12.92, h = v => v > .008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116; [r, g, b] = [r, g, b].map(f);
    const x = h((.4124 * r + .3576 * g + .1805 * b) / .9505), y = h(.2126 * r + .7152 * g + .0722 * b), z = h((.0193 * r + .1192 * g + .9505 * b) / 1.089); return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
  },
  // brightness changes most between photos, so it counts less than hue
  dist(p, q) { return Math.hypot((p[0] - q[0]) * .45, p[1] - q[1], p[2] - q[2]); },
  // --- find the 3x3 face ---
  // Regions of even colour that sit in a 3x3 pattern give a first outline; the outline is then moved until its
  // lines lie on the gaps between the squares, and kept only if the nine squares and their gaps are really there.
  smooth({ data, width: w, height: h }, size = 3) {
    const n = w * h, a = new Float32Array(n * 3), b = new Float32Array(n * 3), top = [0, 1, 2].map(c => { const s = new Uint32Array(256); for (let i = c; i < n * 4; i += 4) s[data[i]]++; let k = 255, m = 0; while (k > 40 && (m += s[k]) < n * .02) k--; return k; }), z = 235 / Math.max(...top); // a dark photo is stretched
    for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) a[i * 3 + c] = data[i * 4 + c] * z;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const p = (y * w + x) * 3, l = x ? -3 : 0, r = x < w - 1 ? 3 : 0; for (let c = 0; c < 3; c++) b[p + c] = (a[p + l + c] + a[p + c] + a[p + r + c]) / 3; }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const p = (y * w + x) * 3, l = y ? -w * 3 : 0, r = y < h - 1 ? w * 3 : 0; for (let c = 0; c < 3; c++) a[p + c] = (b[p + l + c] + b[p + c] + b[p + r + c]) / 3; }
    return { px: a, w, h, n: size };
  },
  blobs({ px, w, h }, step, least = .002, thin = .3) {
    const n = w * h, seen = new Uint8Array(n), out = [], d = (a, r, g, b) => Math.abs(px[a] - r) + Math.abs(px[a + 1] - g) + Math.abs(px[a + 2] - b), stack = new Int32Array(n);
    for (let s = 0; s < n; s++) {
      if (seen[s]) continue; let top = 0, m = 0, sx = 0, sy = 0, xx = 0, yy = 0, xy = 0, R = 0, G = 0, B = 0; stack[top++] = s; seen[s] = 1;
      while (top) {
        const p = stack[--top], x = p % w, y = p / w | 0, a = p * 3; m++; sx += x; sy += y; xx += x * x; yy += y * y; xy += x * y; R += px[a]; G += px[a + 1]; B += px[a + 2];
        for (let k = 0; k < 4; k++) { const q = k === 0 ? (x ? p - 1 : -1) : k === 1 ? (x < w - 1 ? p + 1 : -1) : k === 2 ? (y ? p - w : -1) : (y < h - 1 ? p + w : -1); if (q >= 0 && !seen[q] && d(q * 3, px[a], px[a + 1], px[a + 2]) < step && d(q * 3, R / m, G / m, B / m) < step * 5) { seen[q] = 1; stack[top++] = q; } }
      }
      if (m < n * least || m > n * .11) continue;
      const cx = sx / m, cy = sy / m, vx = xx / m - cx * cx, vy = yy / m - cy * cy, vz = xy / m - cx * cy, fill = m / (thin < .3 ? 12 * Math.sqrt(Math.max(1, vx * vy - vz * vz)) : 6 * (vx + vy)), t = Math.sqrt((vx - vy) ** 2 + 4 * vz * vz), e = (vx + vy - t) / (vx + vy + t);
      if (fill > .72 && fill < 1.2 && e > thin) out.push({ x: cx, y: cy, m, s: Math.sqrt(m) });
    }
    return out;
  },
  // a flat face seen by a camera: maps (0..1, 0..1) on the face to the picture
  warp([a, b, c, d]) {
    const x1 = b[0] - c[0], x2 = d[0] - c[0], x3 = a[0] - b[0] + c[0] - d[0], y1 = b[1] - c[1], y2 = d[1] - c[1], y3 = a[1] - b[1] + c[1] - d[1], z = x1 * y2 - x2 * y1 || 1e-9, g = (x3 * y2 - x2 * y3) / z, h = (x1 * y3 - x3 * y1) / z;
    const A = b[0] - a[0] + g * b[0], B = d[0] - a[0] + h * d[0], C = b[1] - a[1] + g * b[1], D = d[1] - a[1] + h * d[1]; return (u, v) => { const k = 1 / (1 + g * u + h * v); return [(A * u + B * v + a[0]) * k, (C * u + D * v + a[1]) * k]; };
  },
  // how well an outline (in pixels) fits: gaps where gaps should be, even colour inside the squares. About 0..1
  fits({ px, w, h, n = 3 }, quad) {
    const at = Photo.warp(quad), get = (u, v) => { const [x, y] = at(u, v), X = Math.round(x), Y = Math.round(y); return X < 0 || Y < 0 || X >= w || Y >= h ? -1 : (Y * w + X) * 3; }, dif = (p, q) => Math.abs(px[p] - px[q]) + Math.abs(px[p + 1] - px[q + 1]) + Math.abs(px[p + 2] - px[q + 2]);
    let gaps = 0, rough = 0, edge = 0, low = 9; const o = .084 / n;
    for (let way = 0; way < 2; way++) for (let l = 0; l <= n; l++) for (let j = 0; j < n; j++) {
      let s = 0; for (const e of [.2, .4, .6, .8]) { const t = (j + e) / n, L = l / n, g = d => way ? get(t, L + d) : get(L + d, t); let m = 0; if (l === 0 || l === n) { const i = g(l ? -o * 1.6 : o * 1.6), k = g(0), n = g(l ? o * .8 : -o * .8); if (i >= 0 && k >= 0) m = Math.max(dif(i, k), n >= 0 ? dif(i, n) : 0); } else { const a = g(-o * 1.6), b = g(o * 1.6), k = g(0); if (a >= 0 && b >= 0 && k >= 0) m = Math.max(dif(a, b), Math.min(dif(a, k), dif(b, k))); } s += Math.min(1, m / 60); }
      if (l === 0 || l === n) edge += s / 4; else gaps += s / 4;
    }
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) { let s = 0; const p = get((c + .5) / n, (r + .5) / n); for (const [i, j] of [[-.3, -.3], [.3, -.3], [.3, .3], [-.3, .3], [0, -.32], [0, .32], [-.32, 0], [.32, 0]]) { const q = get((c + .5 + i) / n, (r + .5 + j) / n), m = get((c + .5 + i / 2) / n, (r + .5 + j / 2) / n); s += p < 0 || q < 0 || m < 0 ? 2 : Math.min(1, dif(p, m) / 90) + Math.min(1, dif(q, m) / 90); } rough += s / 16; }
    return (gaps / (2 * n * (n - 1))) * .6 + (edge / (4 * n)) * .4 - rough / (n * n) * .7;
  },
  settle(S, quad, steps = [.05, .025, .012, .006]) { // slide the corners a little at a time while the fit improves
    let best = Photo.fits(S, quad), q = quad.map(p => [...p]); const size = Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]);
    const tryIt = f => { const t = q.map((p, i) => f(p, i)), v = Photo.fits(S, t); if (v > best + 1e-4) { best = v; q = t; return true; } return false; };
    for (const step of steps) for (let n = 0, more = true; more && n < 5; n++) {
      more = false; const d = size * step, cx = q.reduce((s, p) => s + p[0], 0) / 4, cy = q.reduce((s, p) => s + p[1], 0) / 4;
      for (const k of [1, -1]) { for (const a of [0, 1]) more = tryIt(p => p.map((v, i) => i === a ? v + k * d : v)) || more; more = tryIt(p => [cx + (p[0] - cx) * (1 + k * step), cy + (p[1] - cy) * (1 + k * step)]) || more; more = tryIt(p => [p[0] - (p[1] - cy) * k * step, p[1] + (p[0] - cx) * k * step]) || more; }
      for (let c = 0; c < 4; c++) for (const a of [0, 1]) for (const k of [1, -1]) more = tryIt((p, i) => i === c ? p.map((v, j) => j === a ? v + k * d : v) : p) || more;
    }
    return { quad: q, score: best };
  },
  find(im, guess, size = 3) { // guess: outline to try as well, such as the frame on the camera screen
    const S = Photo.smooth(im, size), { w, h } = S, n = w * h, tries = []; let spare = [];
    for (const step of [20, 11, 34]) {
      if (size > 3) tries.push(...Photo.lattice(S, Photo.blobs(S, step, .015 / size ** 2)));
      const blobs = size > 3 ? [] : Photo.blobs(S, step), cand = [];
      for (const c of blobs) {
        const near = blobs.filter(b => { if (b === c || b.m < c.m * .45 || b.m > c.m * 2.2) return false; const l = Math.hypot(b.x - c.x, b.y - c.y) / c.s; return l > .85 && l < 1.9; });
        for (const a of near) for (const b of near) {
          const u = [a.x - c.x, a.y - c.y], v = [b.x - c.x, b.y - c.y], lu = Math.hypot(...u), lv = Math.hypot(...v), cr = u[0] * v[1] - u[1] * v[0]; if (cr < .7 * lu * lv || lu / lv > 1.5 || lv / lu > 1.5 || u[0] < Math.abs(u[1]) * .99) continue; // u points right, v points down
          for (const [di, dj] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { // c may be the middle square or one beside it
            const got = []; let err = 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const X = c.x + (i - di) * u[0] + (j - dj) * v[0], Y = c.y + (i - di) * u[1] + (j - dj) * v[1]; let o = null, l = Math.min(lu, lv) * .34; for (const q of blobs) { if (q.m < c.m * .4 || q.m > c.m * 2.5) continue; const z = Math.hypot(q.x - X, q.y - Y); if (z < l) { l = z; o = q; } } if (o) { got.push([i, j, o]); err += l / lu; } }
            if (got.length > 3) cand.push({ got, val: got.length - err * .5 + Math.min(1, c.m * 9 / n) * .8, key: got.map(g => blobs.indexOf(g[2])).join() });
          }
        }
      }
      cand.sort((a, b) => b.val - a.val); const used = new Set(); for (const { got, key } of cand) { if (used.has(key)) continue; used.add(key); if (used.size > 6) break; const q = Photo.square(got); if (q) tries.push({ q, hits: got.length }); }
      for (const t of tries.splice(0)) { spare.push({ hits: t.hits, ...Photo.settle(S, t.q) }); if (spare.at(-1).score > .93) break; } spare.sort((a, b) => b.score - a.score); for (let n = 0, more = true; more && n < 3 && spare[0] && spare[0].score < .93; n++) { // one square off? look next door
        more = false; const at = Photo.warp(spare[0].quad), t = 1 / size; for (const [i, j] of [[t, 0], [-t, 0], [0, t], [0, -t]]) { const r = Photo.settle(S, [at(i, j), at(1 + i, j), at(1 + i, 1 + j), at(i, 1 + j)]); if (r.score > spare[0].score + .02) { spare.unshift({ hits: spare[0].hits, ...r }); more = true; break; } }
      }
      if (spare[0]?.score > .88) break;
    }
    if (guess) for (const z of [1, .86]) { const px = guess.map(p => [p[0] * w, p[1] * h]), cx = px.reduce((s, p) => s + p[0], 0) / 4, cy = px.reduce((s, p) => s + p[1], 0) / 4; spare.push({ hits: 0, ...Photo.settle(S, px.map(p => [cx + (p[0] - cx) * z, cy + (p[1] - cy) * z])) }); }
    spare.sort((a, b) => b.score - a.score); const top = spare[0]; if (!top) return null;
    return { quad: top.quad.map(p => [p[0] / w, p[1] / h]), hits: top.hits, score: top.score, sure: top.score > .86 };
  },
  // --- a corner view: three sides in one photo. A real cube is laid over the picture and moved until all three fit ---
  corners(f) { const N = NORMAL[f], up = f === 'U' ? [0, 0, -1] : f === 'D' ? [0, 0, 1] : [0, 1, 0], rt = [up[1] * N[2] - up[2] * N[1], up[2] * N[0] - up[0] * N[2], up[0] * N[1] - up[1] * N[0]]; return [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([a, b]) => N.map((v, k) => v + rt[k] * a + up[k] * b)); },
  // pose: r = three axes of the cube in camera space (x right, y down, z away), t = its middle, f = focal length in pixels
  sees(p, w, h) {
    const out = {}; for (const f of FACES) {
      const N = NORMAL[f], n = [0, 1, 2].map(k => N[0] * p.r[0][k] + N[1] * p.r[1][k] + N[2] * p.r[2][k]), m = n.map((v, k) => v + p.t[k]), len = Math.hypot(...m), face = -(n[0] * m[0] + n[1] * m[1] + n[2] * m[2]) / len; if (face < .12) continue;
      out[f] = { face, quad: Photo.corners(f).map(c => { const q = [0, 1, 2].map(k => c[0] * p.r[0][k] + c[1] * p.r[1][k] + c[2] * p.r[2][k] + p.t[k]); return [q[0] / q[2] * p.f + w / 2, q[1] / q[2] * p.f + h / 2]; }) };
    } return out;
  },
  stand(quad, f, w, h) { // the pose of a cube whose front is this outline
    const at = Photo.warp(quad), a = at(0, 0), dx = 1e-3, K = ([x, y]) => [(x - w / 2) / f, (y - h / 2) / f];
    // columns of the homography, from its values at four points
    const [x1, x2, x3, y1, y2, y3] = (() => { const [A, B, C, D] = quad.map(K), X1 = B[0] - C[0], X2 = D[0] - C[0], X3 = A[0] - B[0] + C[0] - D[0], Y1 = B[1] - C[1], Y2 = D[1] - C[1], Y3 = A[1] - B[1] + C[1] - D[1]; return [X1, X2, X3, Y1, Y2, Y3]; })(), z = x1 * y2 - x2 * y1 || 1e-9, g = (x3 * y2 - x2 * y3) / z, e = (x1 * y3 - x3 * y1) / z, [A, B, , D] = quad.map(K);
    const c1 = [B[0] - A[0] + g * B[0], B[1] - A[1] + g * B[1], g], c2 = [D[0] - A[0] + e * D[0], D[1] - A[1] + e * D[1], e], c3 = [A[0], A[1], 1], s = 2 / ((Math.hypot(...c1) + Math.hypot(...c2)) / 2), unit = v => { const l = Math.hypot(...v); return v.map(x => x / l); };
    let u = unit(c1), v = unit(c2); const skew = u[0] * v[0] + u[1] * v[1] + u[2] * v[2], sum = unit(u.map((x, k) => x + v[k])), dif = unit(u.map((x, k) => x - v[k])); u = sum.map((x, k) => (x + dif[k]) / Math.SQRT2); v = sum.map((x, k) => (x - dif[k]) / Math.SQRT2);
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], o = c3.map(x => x * s); // corner, then the middle one step along each axis
    return { r: [u, v.map(x => -x), n.map(x => -x)], t: o.map((x, k) => x + u[k] + v[k] + n[k]), f, skew: Math.abs(skew) };
  },
  poseFit(S, p) {
    const see = Photo.sees(p, S.w, S.h), l = Object.keys(see); if (p.t[2] < 2.2 || l.length < 2) return { v: -1 }; let v = 0, k = 0;
    for (const f of l) { const s = see[f].score = Photo.fits(S, see[f].quad), m = Math.min(1, see[f].face * 1.6); v += s * m; k += m; } return { v: v / k, see };
  },
  pose(S, p, steps = [.03, .015, .007, .003]) {
    let best = Photo.poseFit(S, p); const turn = (q, ax, a) => { const c = Math.cos(a), s = Math.sin(a), i = (ax + 1) % 3, j = (ax + 2) % 3; return { ...q, r: q.r.map(v => { const o = [...v]; o[i] = v[i] * c - v[j] * s; o[j] = v[i] * s + v[j] * c; return o; }) }; };
    for (const d of steps) for (let n = 0, more = true; more && n < 6; n++) {
      more = false; for (let k = 0; k < 8; k++) for (const g of [d, -d]) {
        const q = k < 3 ? turn(p, k, g) : k < 5 ? { ...p, t: p.t.map((v, i) => i === k - 3 ? v + g * 2 : v) } : k === 5 ? { ...p, t: p.t.map(v => v * (1 + g)) } : k === 6 ? { ...p, f: p.f * (1 + g) } : { ...p, f: p.f * (1 + 2 * g), t: [p.t[0], p.t[1], p.t[2] * (1 + 2 * g)] };
        const r = Photo.poseFit(S, q); if (r.v > best.v + 1e-4) { best = r; p = q; more = true; }
      }
    }
    return { ...best, p };
  },
  // the same outline seen the other way in: a tilted square with little perspective can lean either way
  lean(p) { const N = p.r[2], l = Math.hypot(...p.t.map((v, k) => v - N[k])), v = p.t.map((x, k) => (x - N[k]) / l), d = N[0] * v[0] + N[1] * v[1] + N[2] * v[2], n = N.map((x, k) => 2 * d * v[k] - x), m = N.map((x, k) => x + n[k]), q = m[0] * m[0] + m[1] * m[1] + m[2] * m[2]; if (q < 1e-6) return p;
    // the smallest turn that takes the old normal to the new one
    const c = N[0] * n[0] + N[1] * n[1] + N[2] * n[2], w = [N[1] * n[2] - N[2] * n[1], N[2] * n[0] - N[0] * n[2], N[0] * n[1] - N[1] * n[0]], go = a => { const x = [w[1] * a[2] - w[2] * a[1], w[2] * a[0] - w[0] * a[2], w[0] * a[1] - w[1] * a[0]], y = [w[1] * x[2] - w[2] * x[1], w[2] * x[0] - w[0] * x[2], w[0] * x[1] - w[1] * x[0]]; return a.map((v, k) => v + x[k] + y[k] / (1 + c)); };
    const r = p.r.map(go); return { ...p, r, t: p.t.map((x, k) => x - N[k] + r[2][k]) }; },
  nudge(p, d) { // small change of the seven numbers of a pose
    let r = p.r; for (let ax = 0; ax < 3; ax++) if (d[ax]) { const c = Math.cos(d[ax]), s = Math.sin(d[ax]), i = (ax + 1) % 3, j = (ax + 2) % 3; r = r.map(v => { const o = [...v]; o[i] = v[i] * c - v[j] * s; o[j] = v[i] * s + v[j] * c; return o; }); }
    const z = Math.exp(d[5]), g = Math.exp(d[6]); return { r, t: [p.t[0] + d[3], p.t[1] + d[4], p.t[2]].map((v, k) => k < 2 ? v * z : v * z * g), f: p.f * g };
  },
  // each side finds its own best outline, then the cube moves to meet all of them
  meet(S, p, rounds = 3, steps = [.04, .015]) {
    const { w, h } = S, big = Math.max(w, h); let best = Photo.poseFit(S, p); if (best.v < 0) return { ...best, p }; best.p = p;
    for (let n = 0; n < rounds; n++) {
      const see = Photo.sees(best.p, w, h), want = []; for (const f in see) { const s = Photo.settle(S, see[f].quad, steps), size = Math.sqrt(Math.abs(Photo.area(see[f].quad))); s.quad.forEach((q, i) => { if (Math.hypot(q[0] - see[f].quad[i][0], q[1] - see[f].quad[i][1]) < size * .3) want.push([f, i, q, Math.max(.05, s.score - .3)]); }); }
      if (want.length < 5) break; let q = best.p; const miss = q => { const s = Photo.sees(q, w, h), o = []; for (const [f, i, c, k] of want) { const e = s[f] ? s[f].quad[i] : null; for (let a = 0; a < 2; a++) o.push(e ? (e[a] - c[a]) / big * k : .1); } o.push(Math.log(q.f / big / .72) * .004); return o; };
      for (let it = 0; it < 5; it++) {
        const e = miss(q), eps = 1e-3, J = [...Array(7)].map((_, k) => { const d = [0, 0, 0, 0, 0, 0, 0]; d[k] = eps; return miss(Photo.nudge(q, d)).map((v, i) => (v - e[i]) / eps); }), A = J.map((a, i) => [...J.map((b, j) => a.reduce((s, v, k) => s + v * b[k], 0) + (i === j ? 1e-7 : 0)), -a.reduce((s, v, k) => s + v * e[k], 0)]);
        for (let i = 0; i < 7; i++) { let m = i; for (let j = i; j < 7; j++) if (Math.abs(A[j][i]) > Math.abs(A[m][i])) m = j; [A[i], A[m]] = [A[m], A[i]]; const d = A[i][i] || 1e-12; for (let j = 0; j < 7; j++) if (j !== i) { const g = A[j][i] / d; for (let k = i; k < 8; k++) A[j][k] -= g * A[i][k]; } }
        const d = A.map((a, i) => a[7] / (a[i] || 1e-12)), l = Math.max(...d.map(Math.abs)); if (!isFinite(l)) break; const z = Math.min(1, .3 / l); q = Photo.nudge(q, d.map(v => v * z)); if (l < 1e-3) break;
      }
      const r = Photo.poseFit(S, q); if (!(r.v > best.v)) break; const gain = r.v - best.v; best = { ...r, p: q }; if (gain < .004) break;
    }
    return best;
  },
  area: q => q.reduce((s, p, i) => s + p[0] * q[(i + 1) % 4][1] - p[1] * q[(i + 1) % 4][0], 0) / 2,
  corner(S, starts, most = 14) {
    const { w, h } = S, big = Math.max(w, h); let tries = [];
    const add = p => { if (p.t.every(isFinite) && p.t[2] > 2) { const s = Photo.poseFit(S, p); if (s.v > -1) tries.push({ v: s.v, p }); } };
    for (const q of starts) for (const F of [.72, 1.1]) { const p = Photo.stand(q, F * big, w, h); add(p); add(Photo.lean(p)); }
    const best = (l, n) => { l.sort((a, b) => b.v - a.v); const o = []; for (const t of l) { if (!o.some(x => Math.abs(x.v - t.v) < 1e-6)) o.push(t); if (o.length >= n) break; } return o; }, good = t => t.v > .72 && Object.values(t.see).every(s => s.score > .6), done = t => { let e = Photo.meet(S, t.p, 3, [.02, .01, .005]); if (!good(e)) e = Photo.pose(S, e.p, [.012, .006, .003]); return { ...e, ok: good(e) }; };
    const met = []; for (const t of best(tries, most)) { const m = Photo.meet(S, t.p, 3); if (m.v > .66) { const e = done(m); if (e.ok) return e; } met.push(m); }
    tries = []; for (const t of best(met, 2)) for (let a = 0; a < 3; a++) for (const d of [2 / S.n, -2 / S.n]) add({ ...t.p, t: t.p.t.map((v, k) => v + t.p.r[a][k] * d) }); // one square off? look next door
    for (const t of best(tries, 4)) { const m = Photo.meet(S, t.p, 3); if (m.v > .6) { const e = done(m); if (e.ok) return e; } met.push(m); }
    return best(met, 1)[0] || null;
  },
  shrink({ data, width: w, height: h }, max) { // average down to a smaller picture
    const z = Math.max(w, h) / max; if (z <= 1) return { data, width: w, height: h }; const W = Math.round(w / z), H = Math.round(h / z), o = new Uint8ClampedArray(W * H * 4);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const x0 = x * z, x1 = Math.min(w, x0 + z), y0 = y * z, y1 = Math.min(h, y0 + z); let r = 0, g = 0, b = 0, m = 0; for (let j = y0 | 0; j < y1; j++) { const v = Math.min(y1, j + 1) - Math.max(y0, j); for (let i = x0 | 0; i < x1; i++) { const u = v * (Math.min(x1, i + 1) - Math.max(x0, i)), p = (j * w + i) * 4; r += data[p] * u; g += data[p + 1] * u; b += data[p + 2] * u; m += u; } } const q = (y * W + x) * 4; o[q] = r / m; o[q + 1] = g / m; o[q + 2] = b / m; o[q + 3] = 255; }
    return { data: o, width: W, height: H };
  },
  // The side to read in a photo. Seen straight on, that is all there is. In a photo of a corner, with two or three sides,
  // it is the one that faces the camera most: the slanted ones mirror the room, and their colours cannot be trusted.
  side(im, guess, n = 3) {
    const { width: w, height: h } = im, one = Photo.find(Photo.shrink(im, n > 3 ? 480 : 300), guess, n); if (guess) return one; const px = q => q.map(p => [p[0] * w, p[1] * h]);
    if (one?.sure) { const q = px(one.quad), l = q.map((p, i) => Math.hypot(p[0] - q[(i + 1) % 4][0], p[1] - q[(i + 1) % 4][1])); if (Photo.area(q) > .16 * Math.min(w, h) ** 2 && Math.max(...l) < 1.3 * Math.min(...l)) return one; }
    const S = Photo.even(Photo.smooth(im, n)); let c = one?.sure ? Photo.corner(S, [px(one.quad)], 4) : null; if (!c?.ok) c = Photo.corner(S, Photo.slants(S).map(s => s.quad), 10); if (!c?.ok) return one;
    const see = Object.values(c.see), best = see.reduce((a, b) => b.face > a.face ? b : a), e = Photo.settle(S, best.quad, [.012, .006]);
    return { quad: e.quad.map(p => [p[0] / w, p[1] / h]), score: e.score, sure: best.face > .42, corner: best.face < .75 }; // too slanted: better to ask for another photo
  },
  // outlines of slanted sides: looser than find(), since the cube laid over them has the last word
  slants(S) {
    const { w, h } = S, n = w * h, out = [];
    for (const step of [20, 34, 11]) {
      if (S.n > 3) { for (const t of Photo.lattice(S, Photo.blobs(S, step, .0054 / S.n ** 2, .08), true).slice(0, 9)) out.push(Photo.settle(S, t.q)); continue; }
      const blobs = Photo.blobs(S, step, .0006, .08), cand = [];
      for (const c of blobs) {
        const near = blobs.filter(b => { if (b === c || b.m < c.m * .4 || b.m > c.m * 2.5) return false; const l = Math.hypot(b.x - c.x, b.y - c.y) / c.s; return l > .6 && l < 2.6; });
        for (const a of near) for (const b of near) {
          const u = [a.x - c.x, a.y - c.y], v = [b.x - c.x, b.y - c.y], lu = Math.hypot(...u), lv = Math.hypot(...v), cr = u[0] * v[1] - u[1] * v[0]; if (cr < .35 * lu * lv || lu / lv > 2.6 || lv / lu > 2.6 || u[0] < 0 || cr < c.m * .8 || cr > c.m * 2.6) continue;
          const got = []; let err = 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const X = c.x + i * u[0] + j * v[0], Y = c.y + i * u[1] + j * v[1]; let o = null, l = Math.min(lu, lv) * .34; for (const q of blobs) { if (q.m < c.m * .35 || q.m > c.m * 2.8) continue; const z = Math.hypot(q.x - X, q.y - Y); if (z < l) { l = z; o = q; } } if (o) { got.push([i, j, o]); err += l / Math.min(lu, lv); } }
          if (got.length > 4) cand.push({ got, val: got.length - err * .5, key: got.map(g => blobs.indexOf(g[2])).sort().join() });
        }
      }
      cand.sort((a, b) => b.val - a.val); const used = new Set(); for (const { got, key } of cand) { if (used.has(key)) continue; used.add(key); if (used.size > 8) break; const q = Photo.square(got); if (q) out.push(Photo.settle(S, q)); }
    }
    out.sort((a, b) => b.score - a.score); const mid = q => [0, 1].map(k => q.reduce((s, p) => s + p[k], 0) / 4), kept = []; for (const o of out) { const c = mid(o.quad); if (o.score > .4 && !kept.some(k => Math.hypot(k.c[0] - c[0], k.c[1] - c[1]) < Math.max(w, h) * .02)) kept.push({ c, ...o }); if (kept.length > 5) break; } return kept;
  },
  even(S) { // the same picture with dark corners lifted, for finding edges only
    const { px, w, h } = S, d = Math.max(4, Math.max(w, h) >> 5), W = Math.ceil(w / d), H = Math.ceil(h / d), m = new Float32Array(W * H), k = new Float32Array(W * H);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 3, j = (y / d | 0) * W + (x / d | 0); m[j] += Math.max(px[i], px[i + 1], px[i + 2]); k[j]++; }
    for (let i = 0; i < m.length; i++) m[i] /= k[i]; const R = 2, b = new Float32Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let s = 0, c = 0; for (let j = Math.max(0, y - R); j <= Math.min(H - 1, y + R); j++) for (let i = Math.max(0, x - R); i <= Math.min(W - 1, x + R); i++) { s += m[j * W + i]; c++; } b[y * W + x] = 130 / (s / c + 12); }
    const o = new Float32Array(px.length); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const X = Math.min(W - 1.001, Math.max(0, x / d - .5)), Y = Math.min(H - 1.001, Math.max(0, y / d - .5)), i = X | 0, j = Y | 0, u = X - i, v = Y - j, i1 = Math.min(W - 1, i + 1), j1 = Math.min(H - 1, j + 1), g = Math.max(.7, Math.min(5, (b[j * W + i] * (1 - u) + b[j * W + i1] * u) * (1 - v) + (b[j1 * W + i] * (1 - u) + b[j1 * W + i1] * u) * v)), p = (y * w + x) * 3; for (let c = 0; c < 3; c++) o[p + c] = px[p + c] * g; }
    return { px: o, w, h, n: S.n };
  },
  // Outlines for a side of four or more squares a row: squares that lie next to each other are followed from one to the
  // next, which gives each a place in a pattern; every window of the right size over that pattern is a possible side
  lattice(S, blobs, loose = false) {
    const { n } = S, out = [], used = new Set(), runs = [], [a, b, c, d] = loose ? [.6, 2.6, .35, 2.6] : [.85, 1.9, .7, 1.5];
    for (const c0 of [...blobs].sort((x, y) => y.m - x.m)) {
      const near = blobs.filter(q => { if (q === c0 || q.m < c0.m * .4 || q.m > c0.m * 2.5) return false; const l = Math.hypot(q.x - c0.x, q.y - c0.y) / c0.s; return l > a && l < b; }); let best = null, most = 0;
      for (const p of near) for (const q of near) {
        const u = [p.x - c0.x, p.y - c0.y], v = [q.x - c0.x, q.y - c0.y], lu = Math.hypot(...u), lv = Math.hypot(...v), cr = u[0] * v[1] - u[1] * v[0]; if (cr < c * lu * lv || lu / lv > d || lv / lu > d || u[0] < (loose ? 0 : Math.abs(u[1]) * .99) || cr > c0.m * 2.6) continue;
        const at = new Map([['0,0', c0]]), took = new Set([c0]), queue = [[0, 0, c0, u, v]]; for (let k = 0; k < queue.length; k++) { const [i, j, o, U, V] = queue[k]; for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const key = (i + x) + ',' + (j + y); if (at.has(key) || Math.abs(i + x) >= n || Math.abs(j + y) >= n) continue; const X = o.x + x * U[0] + y * V[0], Y = o.y + x * U[1] + y * V[1]; let t = null, l = Math.min(Math.hypot(...U), Math.hypot(...V)) * .3; for (const z of blobs) { if (took.has(z) || z.m < o.m * .5 || z.m > o.m * 2) continue; const e = Math.hypot(z.x - X, z.y - Y); if (e < l) { l = e; t = z; } } if (!t) continue; at.set(key, t); took.add(t); const s = x + y, step = [(t.x - o.x) * s, (t.y - o.y) * s]; queue.push([i + x, j + y, t, x ? step.map((w, k) => (w + U[k]) / 2) : U, y ? step.map((w, k) => (w + V[k]) / 2) : V]); } }
        const good = at.size + 3 * cr / lu / lv - Math.abs(Math.log(lu / lv)); if (good > most) { most = good; best = at; } // of two patterns with as many squares, the one with the straighter corners
      }
      if (!best || best.size < n) continue; const key = [...best.values()].map(q => blobs.indexOf(q)).sort((x, y) => x - y).join(); if (used.has(key)) continue; used.add(key); runs.push([...best].map(([k, q]) => [...k.split(',').map(Number), q])); if (runs.length > 12 || runs.length > 3 && runs[0].length > n * n * .8) break;
    }
    for (const got of runs.sort((x, y) => y.length - x.length).slice(0, 4)) {
      const at = Photo.plane(got); if (!at) continue; const X = got.map(g => g[0]), Y = got.map(g => g[1]), wins = l => { const lo = Math.min(...l), hi = Math.max(...l), o = []; for (let s = Math.min(lo, hi - n + 1); s <= Math.max(lo, hi - n + 1); s++) o.push(s); return o; };
      for (const x of wins(X)) for (const y of wins(Y)) { const hits = got.filter(g => g[0] >= x && g[0] < x + n && g[1] >= y && g[1] < y + n).length, q = [at(x - .5, y - .5), at(x + n - .5, y - .5), at(x + n - .5, y + n - .5), at(x - .5, y + n - .5)]; if (hits > n && q.flat().every(isFinite)) out.push({ q, hits, v: Photo.fits(S, q) + hits / n / n * .3 }); }
    }
    out.sort((x, y) => y.v - x.v); return out.filter(o => o.v > out[0].v - .35).slice(0, 4);
  },
  plane(got) { // the flat picture of a pattern, from the middles of its squares: least squares with perspective
    const mx = got.reduce((s, g) => s + g[2].x, 0) / got.length, my = got.reduce((s, g) => s + g[2].y, 0) / got.length, z = got[0][2].s, K = got.length > 7 ? 8 : 6, M = [...Array(K)].map(() => Array(K + 1).fill(0));
    for (const [i, j, q] of got) { const x = (q.x - mx) / z, y = (q.y - my) / z; for (const [f, t] of [[[i, j, 1, 0, 0, 0, -i * x, -j * x], x], [[0, 0, 0, i, j, 1, -i * y, -j * y], y]]) for (let r = 0; r < K; r++) { for (let c = 0; c < K; c++) M[r][c] += f[r] * f[c]; M[r][K] += f[r] * t; } }
    for (let r = 0; r < K; r++) M[r][r] += 1e-7; for (let r = 0; r < K; r++) { let m = r; for (let q = r; q < K; q++) if (Math.abs(M[q][r]) > Math.abs(M[m][r])) m = q; [M[r], M[m]] = [M[m], M[r]]; if (Math.abs(M[r][r]) < 1e-9) return null; for (let q = 0; q < K; q++) if (q !== r) { const g = M[q][r] / M[r][r]; for (let c = r; c <= K; c++) M[q][c] -= g * M[r][c]; } }
    const [a, b, c, d, e, f, g = 0, h = 0] = M.map((r, i) => r[K] / r[i]); return (i, j) => { const w = 1 + g * i + h * j; return [(a * i + b * j + c) / w * z + mx, (d * i + e * j + f) / w * z + my]; };
  },
  // corners from the squares found: least squares, with perspective when there are enough of them
  square(got) {
    const bend = got.length > 5, basis = ([i, j]) => bend ? [1, i, j, i * j] : [1, i, j], K = bend ? 4 : 3, solve = key => {
      const M = [...Array(K)].map(() => Array(K + 1).fill(0)); for (const q of got) { const f = basis(q); for (let r = 0; r < K; r++) { for (let c = 0; c < K; c++) M[r][c] += f[r] * f[c]; M[r][K] += f[r] * q[2][key]; } }
      for (let r = 0; r < K; r++) M[r][r] += 1e-6; for (let r = 0; r < K; r++) { for (let q = 0; q < K; q++) if (q !== r) { const z = M[q][r] / M[r][r]; for (let c = r; c <= K; c++) M[q][c] -= z * M[r][c]; } } return M.map((r, i) => r[K] / r[i]);
    };
    const X = solve('x'), Y = solve('y'), at = (i, j) => { const f = basis([i, j]); return [f.reduce((s, v, k) => s + v * X[k], 0), f.reduce((s, v, k) => s + v * Y[k], 0)]; }, q = [at(-1.5, -1.5), at(1.5, -1.5), at(1.5, 1.5), at(-1.5, 1.5)];
    return q.flat().every(isFinite) ? q : null;
  },
  // the colours inside an outline given in 0..1 picture coordinates (clockwise from top left)
  read({ data, width: w, height: h }, quad, n = 3) {
    const at = Photo.warp(quad), out = [], mid = l => l.sort((x, y) => x - y)[l.length >> 1];
    for (let r = 0; r < n; r++) for (let q = 0; q < n; q++) {
      const own = r * 2 === n - 1 && q === r, px = [];
      for (let i = -5; i < 6; i++) for (let j = -5; j < 6; j++) { if (own && Math.max(Math.abs(i), Math.abs(j)) < 4) continue; const [X, Y] = at((q + .5 + i * .056) / n, (r + .5 + j * .056) / n), p = (Math.min(h - 1, Math.max(0, Y * h | 0)) * w + Math.min(w - 1, Math.max(0, X * w | 0))) * 4; px.push([data[p], data[p + 1], data[p + 2]]); } // a maker's mark sits in the middle of the middle square
      const vivid = c => Math.max(...c) - Math.min(...c), by = [...px].sort((a, b) => vivid(b) - vivid(a)), best = by.slice(0, px.length * .3 | 0), all = [0, 1, 2].map(k => mid(px.map(c => c[k]))), clear = [0, 1, 2].map(k => mid(best.map(c => c[k])));
      out.push(!own && Math.max(...all) > 200 && vivid(clear) > vivid(all) + 30 ? clear : all); // a shiny patch washes colour out: trust the part without it
    }
    return out;
  },
  // the same side photographed twice looks the same in one of four rotations, once the change of light is taken out
  // near 0: the same side; past 1: another side
  apart(a, b) {
    const lin = c => c.map(v => (v /= 255) > .04045 ? ((v + .055) / 1.055) ** 2.4 : v / 12.92), back = v => Photo.lab(v.map(x => 255 * (x <= .0031308 ? 12.92 * x : 1.055 * Math.min(1, x) ** (1 / 2.4) - .055))), A = a.map(lin), B = b.map(lin), L = a.map(Photo.lab), all = a.length, plain = L.every(c => Photo.dist(c, L[all >> 1]) < 20); // one colour all over: red in one light can pass for orange in another
    return Math.min(...[0, 1, 2, 3].map(k => {
      const t = Photo.turnGrid([...a.keys()], k), g = [0, 1, 2].map(c => A.map((x, i) => Math.log((x[c] + .004) / (B[t[i]][c] + .004))).sort((x, y) => x - y)[all >> 1]); const tint = (Math.max(...g) - Math.min(...g)) / (plain ? .23 : .5);
      const far = t.map((j, i) => Photo.dist(back(A[i].map((v, c) => v * Math.exp(-g[c] / 2))), back(B[j].map((v, c) => v * Math.exp(g[c] / 2))))); return Math.max(tint, [...far].sort((x, y) => y - x)[all / 12 | 0] / 20, far.reduce((s, v) => s + v) / all / 12);
    }));
  },
  same: (a, b) => Photo.apart(a, b) < 1.5,
  // --- from six readings to a cube ---
  cells: (f, n = 3) => { const m = n - 1, N = NORMAL[f], up = f === 'U' ? [0, 0, -1] : f === 'D' ? [0, 0, 1] : [0, 1, 0], rt = [up[1] * N[2] - up[2] * N[1], up[2] * N[0] - up[0] * N[2], up[0] * N[1] - up[1] * N[0]], o = []; for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) o.push(Cube.of(n).idx[[0, 1, 2].map(k => N[k] * m + rt[k] * (2 * c - m) + up[k] * (m - 2 * r) + 0) + f]); return o; },
  turnGrid: (g, k) => { const n = Math.sqrt(g.length); for (; k > 0; k--) g = g.map((_, i) => g[(n - 1 - i % n) * n + (i / n | 0)]); return g; },
  // Every rotation of the six photos and every state a real cube can reach is searched, and the state that
  // agrees best with the colours is returned, with how far behind the next best state is.
  shape() {
    if (Photo._shape) return Photo._shape;
    const at = {}; [...FACES].forEach((f, n) => Photo.cells(f).forEach((p, k) => at[p] = [n, k])); const edge = [], corner = [], F = p => K3.pos[p].f, rank = p => 'UD'.includes(F(p)) ? 0 : 'FB'.includes(F(p)) ? 1 : 2;
    for (const g of Object.values(K3.groups)) {
      if (g.length === 1) continue; const s = [...g].sort((a, b) => rank(a) - rank(b));
      if (s.length === 3) { const [a, b, c] = s.map(p => NORMAL[F(p)]); if (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]) < 0) s.reverse().unshift(s.pop()); } // same way round for every corner
      (s.length === 2 ? edge : corner).push({ p: s, w: s.map(p => at[p]), c: s.map(p => FACES.indexOf(F(p))) });
    }
    const rot = [0, 1, 2, 3].map(k => Photo.turnGrid([0, 1, 2, 3, 4, 5, 6, 7, 8], k)), ones = Uint8Array.from({ length: 4096 }, (_, m) => { let c = 0; for (; m; m &= m - 1) c++; return c; });
    return Photo._shape = { edge, corner, rot, ones };
  },
  // cheapest way to put n pieces in n places, for each (permutation parity, twist): the exact optimum
  place(tab, n, m) {
    const { ones } = Photo.shape(), S = 2 * m, N = 1 << n, best = new Float64Array(N * S).fill(1e9), from = new Int16Array(N * S); best[0] = 0;
    for (let k = 0; k < N - 1; k++) { const t = tab[ones[k]]; for (let q = 0; q < n; q++) { if (k >> q & 1) continue; const odd = ones[k >> q] & 1, to = (k | 1 << q) * S; for (let o = 0; o < m; o++) { const c = t[q * m + o]; if (c >= 1e8) continue; for (let s = 0; s < S; s++) { const v = best[k * S + s] + c, z = to + (s >= m ^ odd ? m : 0) + (s % m + o) % m; if (v < best[z]) { best[z] = v; from[z] = (q * m + o) * S + s; } } } } }
    const way = par => { let k = N - 1, s = par * m; const out = Array(n); if (best[k * S + s] >= 1e8) return null; for (let i = n - 1; i >= 0; i--) { const f = from[k * S + s], a = f / S | 0; out[i] = a; k ^= 1 << (a / m | 0); s = f % S; } return out; };
    return { cost: [best[(N - 1) * S], best[(N - 1) * S + m]], way };
  },
  // six photos cannot always tell two cubes apart: a side that is turned round may fit as well. Same photos, same look
  look(raw) { const { rot } = Photo.shape(); return [...FACES].map(f => { const g = Photo.cells(f).map(p => raw[p]); return rot.map(q => q.map(k => g[k]).join('')).sort()[0]; }).join(); },
  // C[side][square][colour]: cost of calling that square that colour. gap: how far to look for a rival
  decode(C, gap = 0, most = 600) {
    const { edge, corner, rot } = Photo.shape();
    const table = (g, m) => g.map(s => { const all = []; for (let r = 0; r < 4 ** m; r++) { const t = new Float64Array(g.length * m), c = s.w.map(([f, k], j) => C[f][rot[r >> 2 * j & 3][k]]); let min = 1e9; g.forEach((h, q) => { for (let o = 0; o < m; o++) { let v = 0; for (let j = 0; j < m; j++) v += c[j][h.c[(j + o) % m]]; t[q * m + o] = v; if (v < min) min = v; } }); all.push({ t, min }); } return all; });
    const E = table(edge, 2), Q = table(corner, 3), pick = (g, T, m, r) => g.map((s, i) => T[i][s.w.reduce((a, [f], j) => a | (r >> 2 * f & 3) << 2 * j, 0)]);
    const low = []; for (let r = 0; r < 4096; r++) { let v = 0; edge.forEach((s, i) => v += E[i][(r >> 2 * s.w[0][0] & 3) | (r >> 2 * s.w[1][0] & 3) << 2].min); corner.forEach((s, i) => v += Q[i][(r >> 2 * s.w[0][0] & 3) | (r >> 2 * s.w[1][0] & 3) << 2 | (r >> 2 * s.w[2][0] & 3) << 4].min); low.push([v, r]); }
    // a side that clearly looks the same turned round needs trying once
    low.sort((a, b) => a[0] - b[0]); const seen = new Map(), looks = new Set(), like = C.map(g => { const l = g.map(c => c.indexOf(Math.min(...c))); const plain = g.every(c => { const [p, q] = [...c].sort((x, y) => x - y); return q - p > 6; }); return rot.map((q, r) => q.map(k => l[k]).join('') + (plain ? '' : r)); }); let best = 1e9, tries = 0;
    const lay = (e, c) => { const raw = Array(54); K3.pos.forEach((p, i) => { if (p.type === 'm') raw[i] = p.f; }); [[edge, e, 2], [corner, c, 3]].forEach(([g, w, m]) => w.forEach((a, i) => { for (let j = 0; j < m; j++) raw[g[i].p[j]] = FACES[g[a / m | 0].c[(j + a % m) % m]]; })); return raw; };
    for (const [v, r] of low) {
      if (v > best + gap) break; const look = like.map((l, f) => l[r >> 2 * f & 3]).join(); if (looks.has(look)) continue; looks.add(look); if (++tries > most) break; const te = pick(edge, E, 2, r).map(x => x.t), tc = pick(corner, Q, 3, r).map(x => x.t), e = Photo.place(te, 12, 2), c = Photo.place(tc, 8, 3);
      const par = e.cost[0] + c.cost[0] <= e.cost[1] + c.cost[1] ? 0 : 1, cost = e.cost[par] + c.cost[par]; if (cost > best + gap) continue; best = Math.min(best, cost); const we = e.way(par), wc = c.way(par), raw = lay(we, wc), key = raw.join('');
      if (!seen.has(key) || seen.get(key).cost > cost) seen.set(key, { cost, raw, r, te, tc, e, c, we, wc });
    }
    const list = [...seen.values()].sort((a, b) => a.cost - b.cost), top = list[0]; if (!top) return null; const own = Photo.look(top.raw), other = list.find(x => Photo.look(x.raw) !== own); let next = other ? other.cost : 1e9, rival = other?.raw;
    if (gap) { // the best state that differs in at least one piece, same rotation
      top.we.forEach((a, i) => { const t = top.te.map((x, j) => j === i ? x.slice() : x); t[i][a] = 1e9; const e = Photo.place(t, 12, 2); for (const p of [0, 1]) { const v = e.cost[p] + top.c.cost[p]; if (v < next) { next = v; rival = lay(e.way(p), top.c.way(p)); } } });
      top.wc.forEach((a, i) => { const t = top.tc.map((x, j) => j === i ? x.slice() : x); t[i][a] = 1e9; const c = Photo.place(t, 8, 3); for (const p of [0, 1]) { const v = top.e.cost[p] + c.cost[p]; if (v < next) { next = v; rival = lay(top.e.way(p), c.way(p)); } } });
    }
    const turns = [0, 1, 2, 3, 4, 5].map(f => top.r >> 2 * f & 3);
    return { raw: top.raw, cost: top.cost, gap: tries > most ? 0 : next - top.cost, rival, ties: list.filter(x => x.cost < top.cost + 1 && Photo.look(x.raw) === own).map(x => x.raw), turns, tries };
  },
  // which photo shows which side: the middle squares against the cube's own colours, best guesses first
  sides(mids, want) {
    const all = [], go = (i, used, cost, m) => { if (i === mids.length) { all.push({ cost, m }); return; } for (const f of FACES) if (!used.includes(f)) go(i + 1, used + f, cost + Photo.dist(mids[i], want[f]), [...m, f]); };
    go(0, '', 0, []); return all.sort((a, b) => a.cost - b.cost);
  },
  // photos: six lists of nine [r,g,b]; col: colour of each side. The light of each photo and the exact shade of each
  // colour are worked out together with the cube. Several starting points must agree, or gap comes out small.
  cube(photos, col, SURE = 30) {
    const want = Object.fromEntries([...FACES].map(f => [f, Photo.lab([1, 3, 5].map(i => parseInt(PURE[col[f]].slice(i, i + 2), 16)))]));
    const lin = v => (v /= 255) > .04045 ? ((v + .055) / 1.055) ** 2.4 : v / 12.92, out = v => 255 * (v <= .0031308 ? 12.92 * v : 1.055 * Math.min(1, v) ** (1 / 2.4) - .055), log = c => c.slice(0, 3).map(v => Math.log(lin(v) + .003)), back = v => Photo.lab(v.map(x => out(Math.max(0, Math.exp(x) - .003))));
    const LG = photos.map(p => p.map(log)), med = l => { l = [...l].sort((a, b) => a - b); const h = l.length >> 1; return l.length & 1 ? l[h] : (l[h - 1] + l[h]) / 2; }, rgb = [0, 1, 2];
    const names = Photo.sides(photos.map(p => Photo.lab(p[4])), want), found = []; let best = 1e9;
    // Naming the middles is a guess too (white can look yellow in lamp light), so every likely way is worked through
    // as a rival. Turning the whole cube changes names but not the cube: one of those 24 is enough.
    const holds = Photo.holds ||= K3.rots.map(st => { const m = {}; K3.pos.forEach((p, i) => { if (p.type === 'm') m[K3.color(st, i)] = p.f; }); return m; }), kinds = new Set();
    const paint = Object.fromEntries([...FACES].map(f => [f, log([1, 3, 5].map(i => parseInt(PURE[col[f]].slice(i, i + 2), 16)))])), tone = Object.fromEntries([...FACES].map(f => [f, back(paint[f])]));
    const call = ref => holds.map(m => { const off = rgb.map(k => med(ref.map((v, i) => paint[m[FACES[i]]][k] - v[k]))); return [ref.reduce((s, v, i) => s + Photo.dist(back(v.map((x, k) => x + off[k])), tone[m[FACES[i]]]), 0), m]; }).sort((a, b) => a[0] - b[0]); // the six shades against the colour names, under one light
    const run = (face, way, rival) => {
      const by = [...FACES].map(f => face.indexOf(f)), last = 4; let ref = by.map(i => LG[i][4]), gain = by.map(() => [0, 0, 0]), W = [.45 ** 2 / 81, 0, 0, 1 / 81, 0, 1 / 81], r, D; // W: how much each kind of difference counts, learnt from this cube
      if (way === 1) { const w = [...FACES].map(f => log([1, 3, 5].map(i => parseInt(PURE[col[f]].slice(i, i + 2), 16)))), off = rgb.map(k => med(ref.map((v, f) => v[k] - w[f][k]))); ref = ref.map((v, f) => v.map((x, k) => (x + w[f][k] + off[k]) / 2)); }
      const apart = d => W[0] * d[0] * d[0] + W[3] * d[1] * d[1] + W[5] * d[2] * d[2] + 2 * (W[1] * d[0] * d[1] + W[2] * d[0] * d[2] + W[4] * d[1] * d[2]);
      for (let n = 0; n <= last; n++) {
        const R = ref.map(back); D = by.map((i, f) => LG[i].map(v => { const c = back(v.map((x, k) => x - gain[f][k])); return R.map(q => apart(rgb.map(k => c[k] - q[k]))); }));
        r = Photo.decode(D.map((g, f) => g.map((d, k) => d.map((x, c) => k === 4 ? (c === f ? 0 : 60) : Math.min(20, x / 2)))), n === last && !rival ? SURE : 0, n === last && !rival ? 300 : 40); if (!r || n === last || n && r.cost > best * 2 + 40 || rival && r.cost > best + (n ? 60 : 200)) break;
        const lab = by.map((_, f) => { const c = Photo.cells(FACES[f]), rot = Photo.shape().rot[r.turns[f]], a = Array(9); c.forEach((p, k) => a[rot[k]] = FACES.indexOf(r.raw[p])); return a; });
        const shade = () => { ref = ref.map((_, c) => rgb.map(k => med(lab.flatMap((a, f) => a.flatMap((x, j) => x === c ? [LG[by[f]][j][k] - gain[f][k]] : []))))); };
        shade(); if (n > (way === 2 ? 2 : 0)) for (let z = 0; z < 3; z++) { gain = gain.map((_, f) => rgb.map(k => .85 * med(lab[f].map((c, j) => LG[by[f]][j][k] - ref[c][k])))); const mean = rgb.map(k => gain.reduce((s, g) => s + g[k], 0) / 6); gain = gain.map(g => g.map((v, k) => v - mean[k])); shade(); }
        const R2 = ref.map(back), S = [0, 0, 0, 0, 0, 0], own = 12; let m = 0;
        lab.forEach((a, f) => a.forEach((c, j) => { const p = back(LG[by[f]][j].map((x, k) => x - gain[f][k])), d = p.map((x, k) => x - R2[c][k]), w = 1 / Math.max(1, apart(d) / 9); [[0, 0], [0, 1], [0, 2], [1, 1], [1, 2], [2, 2]].forEach(([x, y], k) => S[k] += w * d[x] * d[y]); m++; }));
        [120, 0, 0, 16, 0, 16].forEach((p, k) => S[k] = (S[k] * 1.3 + own * p) / (m + own)); const [a, b, c, d, e, f] = S, A = d * f - e * e, B = c * e - b * f, G = b * e - c * d, det = a * A + b * B + c * G;
        W = [A, B, G, a * f - c * c, b * c - a * e, a * d - b * b].map(v => v / det);
      }
      if (!r) return; best = Math.min(best, r.cost); const names = call(ref); found.push({ ...r, total: r.cost + names[0][0] * .4, face, by, D, names, rough: rival });
    };
    for (const { cost: far, m } of names) {
      if (kinds.size > 5 || far > names[0].cost + (best < 70 ? 45 : 110)) break; const key = holds.map(h => m.map(f => h[f]).join('')).sort()[0]; if (kinds.has(key)) continue; kinds.add(key);
      for (const way of kinds.size > 1 ? [0] : [0, 1, 2]) run(m, way, kinds.size > 1);
    }
    if (!found.length) return null; const order = () => found.sort((a, b) => a.total - b.total), id = r => r.face.join('') + Photo.look(r.raw), limit = () => { const top = order()[0], next = found.find(r => id(r) !== id(top)); if (next && next.total - top.total < top.gap) { top.gap = next.total - top.total; top.rival = next.face === top.face ? next.raw : null; } return top; };
    let top = limit(); if (top.rough) { found.splice(found.indexOf(top), 1); const { gap, face } = top; for (const way of [0, 1, 2]) run(face, way); top = limit(); top.gap = Math.min(gap, top.gap); } // a rival won: look at it as closely as the others
    // now name the colours by all nine squares of each, not by the middle one
    const clear = top.names[1][0] - top.names[0][0], m = top.names[0][1];
    if ([...FACES].some(f => m[f] !== f)) { const gap = top.gap, face = top.face.map(f => m[f]); found.length = 0; best = 1e9; for (const way of [0, 1, 2]) run(face, way); if (!found.length) return null; top = limit(); top.gap = Math.min(gap, top.gap); }
    if (clear < 20) top.gap = Math.min(top.gap, clear / 2);
    // squares that do not clearly show, on their own, the colour the cube's rules gave them
    top.doubt = top.by.flatMap((_, f) => { const rot = Photo.shape().rot[top.turns[f]]; return Photo.cells(FACES[f]).flatMap((q, k) => { if (rot[k] === 4) return []; const d = top.D[f][rot[k]].map(x => Math.min(20, x / 2)), own = FACES.indexOf(top.raw[q]); return [Math.min(...d.filter((_, j) => j !== own)) - d[own]]; }); }).filter(v => v < 1).length;
    // the photo to take again: where the runner-up differs, and where colours fit badly
    const bad = top.by.map((i, f) => { const p = Photo.cells(FACES[f]), rot = Photo.shape().rot[top.turns[f]]; let s = 0; p.forEach((q, k) => { s += Math.min(20, top.D[f][rot[k]][FACES.indexOf(top.raw[q])] / 2); if (top.rival && top.rival[q] !== top.raw[q]) s += 12; }); return s; });
    top.blame = bad.map((s, f) => [s, top.by[f]]).sort((a, b) => b[0] - a[0]).map(x => x[1]); top.weak = top.blame[0]; return top; // the most doubtful photo first
  },
  lay: (g, face, rot) => { const raw = Array(54); g.forEach((q, i) => { const t = Photo.turnGrid(q, rot[i]); Photo.cells(face[i]).forEach((p, k) => raw[p] = t[k]); }); return raw; },
  // which set of six colours the middle squares show; the first of equals wins
  schemes(photos, list) { const mids = photos.map(p => Photo.lab(p[4])); let best = null; for (const col of list) { const want = Object.fromEntries([...FACES].map(f => [f, Photo.lab([1, 3, 5].map(i => parseInt(PURE[col[f]].slice(i, i + 2), 16)))])), far = Photo.sides(mids, want)[0].cost; if (!best || far < best.far - 1) best = { far, col }; } return best.col; },
  // sure: the next best cube fits the photos far worse, and every square is plain to see (or a shiny few are, with room to spare)
  sure: r => (r.gap >= 16 && !r.doubt || r.gap >= 28 && r.doubt < 4) && r.cost < 130,
  // is the plastic black or white? The seams between the squares are darker than nearly every square, or lighter
  body(list, n = 3) {
    const lum = (s, p) => { const { data, width: w, height: h } = s.small, i = (Math.min(h - 1, Math.max(0, p[1] * h | 0)) * w + Math.min(w - 1, Math.max(0, p[0] * w | 0))) * 4; return .3 * data[i] + .6 * data[i + 1] + .1 * data[i + 2]; }; let light = 0, all = 0;
    for (const s of list) {
      const at = Photo.warp(s.quad), seam = []; for (let i = 1; i < n; i++) for (let t = .18 / n; t < 1; t += .12 / n) { const l = i / n; if (Math.abs(t * n % 1) < .12 || t * n % 1 > .88) continue; seam.push(lum(s, at(l, t)), lum(s, at(t, l))); }
      const m = seam.sort((a, b) => a - b)[seam.length >> 1]; for (let k = 0; k < n * n; k++) { all++; if (lum(s, at((k % n + .5) / n, ((k / n | 0) + .3) / n)) < m - 12) light++; }
    }
    return light > all * .5 ? 'white' : 'black';
  },
  // stickers and coloured plastic as a camera sees them in plain light; the paints on the screen are brighter
  INK: { white: [236, 237, 239], yellow: [242, 209, 26], black: [28, 28, 31], red: [194, 23, 38], orange: [242, 105, 20], green: [13, 155, 76], blue: [17, 81, 186], pink: [245, 117, 171], purple: [115, 51, 178] },
  // the names that fit the six shades best, and by how much they beat the names in use: yellow, white or black (two of the three),
  // red, orange, green and blue, with pink or purple in place of one of them if need be. The right pieces can come with wrong names when a cube has its colours in an order, or in shades, that are not
  // in the list. One light falls on all six, so a set of names is judged after taking out one tint; a strong tint, and
  // the rare pink and purple, need a clearly better fit
  naming(r, got, col, grids = Photo.grids(r)) {
    const F = [...FACES], mid = l => l.sort((a, b) => a - b)[l.length >> 1], m = F.map(f => { const l = grids.flatMap((g, i) => g.flatMap((x, k) => x === f ? [Photo.logs(got[i][k])] : [])); return [0, 1, 2].map(k => mid(l.map(v => v[k]))); });
    const all = Object.keys(Photo.INK), rgb = Object.values(Photo.INK), ink = rgb.map(Photo.logs), lab = rgb.map(Photo.lab), rare = all.map(c => c === 'pink' || c === 'purple' ? 40 : 0);
    const light = m.map(v => v[0] * .3 + v[1] * .6 + v[2] * .1), dark = light.map((l, i) => l < mid(light.filter((_, k) => k !== i))); // a black side is darker than most of the others, a white one lighter, in any light
    const cost = (set, stop) => { // set: six paints. The best way to give them to the six sides
      const off = [0, 1, 2].map(k => F.reduce((s, _, i) => s + m[i][k] - ink[set[i]][k], 0) / 6), avg = (off[0] + off[1] + off[2]) / 3, tint = off.reduce((s, v) => s + Math.abs(v - avg), 0) * 12, far = m.map((v, i) => { const c = Photo.lab(Photo.unlog(v.map((x, k) => x - off[k]))); return set.map(j => Photo.dist(c, lab[j]) + rare[j] + (all[j] === 'white' && dark[i] || all[j] === 'black' && !dark[i] ? 60 : 0)); });
      let best = stop, way = null; const go = (l, c) => { if (c >= best) return; if (l.length === 6) { best = c; way = l.map(i => set[i]); return; } for (let j = 0; j < 6; j++) if (!l.includes(j)) go([...l, j], c + far[l.length][j]); }; go([], tint); return { best, way, now: tint + far.reduce((s, v, i) => s + v[i], 0) };
    };
    const now = cost(F.map(f => all.indexOf(col[f])), 1e9).now; let best = 1e9, way; const use = F.map(f => all.indexOf(col[f])), id = c => all.indexOf(c), four = ['red', 'orange', 'green', 'blue'].map(id), sets = [use, ...[['yellow', 'white'], ['yellow', 'black'], ['white', 'black']].map(p => [...p.map(id), ...four])];
    for (const set of sets.slice(1)) for (const c of ['pink', 'purple'].map(id)) for (const u of set) sets.push(set.map(v => v === u ? c : v)); // any of the first, with one rare name in it
    for (const set of sets) { const c = cost(set, best); if (c.way) ({ best, way } = c); }
    return { by: now - best, col: Object.fromEntries(F.map((f, i) => [f, all[way[i]]])) };
  },
  // the same six colours can sit on a cube in 30 ways. The costs of a first try show which of them could be this cube
  others(r, col) {
    const names = [...FACES].map(f => col[f]), out = [], done = new Set([Photo.lap(col)]);
    const go = (left, face) => { if (!left.length) { const c = Object.fromEntries([...FACES].map((f, i) => [f, face[i]])), k = Photo.lap(c); if (done.has(k)) return; done.add(k); const at = [...FACES].map(f => names.indexOf(c[f])), C = at.map((o, f) => r.D[o].map((d, k) => at.map((p, j) => k === 4 ? (j === f ? 0 : 60) : Math.min(20, d[p] / 2)))), x = Photo.decode(C, 0, 4); if (x) out.push({ col: c, cost: x.cost }); return; } left.forEach((c, i) => go(left.filter((_, j) => j !== i), [...face, c])); };
    go(names, []); return out.sort((a, b) => a.cost - b.cost);
  },
  lap: col => Photo.held().map(m => [...FACES].map(f => col[m[f]]).join()).sort()[0], // the arrangement, whichever way the cube is held
  held: () => Photo._held ||= K3.rots.map(st => { const m = {}; K3.pos.forEach((p, i) => { if (p.type === 'm') m[p.f] = K3.color(st, i); }); return m; }),
  logs: c => c.slice(0, 3).map(v => Math.log(((v /= 255) > .04045 ? ((v + .055) / 1.055) ** 2.4 : v / 12.92) + .003)),
  unlog: v => v.map(x => { const y = Math.max(0, Math.exp(x) - .003); return 255 * (y <= .0031308 ? 12.92 * y : 1.055 * Math.min(1, y) ** (1 / 2.4) - .055); }),
  // groups: six sides, each with one or more readings of it, the newest first. Extra photos are used twice: another
  // mix is tried when the first one is not sure, and a sure cube must not be contradicted by any other mix.
  async cubes(groups, col, rest = () => {}, any = false, most = 6) {
    const named = (r, c) => { const n = Photo.naming(r, r.use.map((u, i) => groups[i][u]), c); return { ...r, col: n.by > 8 ? n.col : c }; };
    let use = groups.map(() => 0), first = null, win = null; const end = performance.now() + 8000, late = () => !win && performance.now() > end, tried = new Set(), extra = groups.some(g => g.length > 1), alike = (a, b) => a.ties.some(x => b.ties.some(y => x.join() === y.join()));
    for (let n = 0; n < most; n++) {
      tried.add(use.join()); const r = Photo.cube(groups.map((g, i) => g[use[i]]), col); if (r) { r.use = use; first ||= r; }
      if (r && Photo.sure(r)) { if (win && !alike(win, r)) return { ...first, gap: 0 }; const again = !!win; win ||= r; if (again) return named(win, col); }
      if (!extra) break; const w = (r || first)?.weak ?? 0, step = i => use.map((u, k) => k === i ? (u + 1) % groups[k].length : u); // next mix: every second photo, then the doubtful side, then any side
      const go = [groups.map(g => Math.min(1, g.length - 1)), step(w), ...groups.map((_, i) => step(i))].find(u => !tried.has(u.join())); if (!go || win && n > 1 || late()) break; use = go; await rest(); // photos that fit no cube: ask again after a few seconds rather than try every mix
    }
    if (!win && any && first && !late()) { // not this arrangement of colours? See if exactly one other fits for certain
      const base = first.cost, fit = []; for (const o of Photo.others(first, col).slice(0, 3)) { if (o.cost > base * .7) break; await rest(); const r = Photo.cube(groups.map(g => g[0]), o.col); if (r && Photo.sure(r)) fit.push(named({ ...r, use: groups.map(() => 0) }, o.col)); } const lap = r => Photo.lap(r.col) + Photo.grids(r).map(g => g.map(f => r.col[f]).join()).join(); if (fit.length && fit.every(r => lap(r) === lap(fit[0]))) return fit[0];
    }
    return win ? named(win, col) : first;
  },
  // colours of the sides not seen yet; only those that hold for every likely way to name the ones we have
  missing(photos, list) {
    const mids = photos.map(p => Photo.lab(p[4])), ways = list.flatMap(col => { const want = Photo.wants(col); return Photo.sides(mids, Object.fromEntries([...FACES].map(f => [f, Photo.lab(want[f])]))).slice(0, 40).map(w => ({ cost: w.cost, gone: [...FACES].filter(f => !w.m.includes(f)).map(f => col[f]) })); }).sort((a, b) => a.cost - b.cost);
    return ways[0].gone.filter(c => ways.every(w => w.cost > ways[0].cost + 30 || w.gone.includes(c)));
  },
  wants: col => Object.fromEntries([...FACES].map(f => [f, [1, 3, 5].map(i => parseInt(PURE[col[f]].slice(i, i + 2), 16))])),
  // six grids of side letters, after a square was put right by hand: a real cube, or null
  check(grids, face) {
    const r = Photo.decode([...FACES].map(f => grids[face.indexOf(f)].map(c => [...FACES].map(x => x === c ? 0 : 9))), 1); return r && r.cost === 0 ? r : null;
  },
  // the letters of each photo, square by square as photographed
  grids: r => r.by.map((_, i) => { const f = r.by.indexOf(i), rot = Photo.shape().rot[r.turns[f]], a = Array(9); Photo.cells(FACES[f]).forEach((p, k) => a[rot[k]] = r.raw[p]); return a; }),
  // Read square by square, does this look like a whole set of real pieces that no turning could ever bring home?
  // Then the cube was put together wrongly: a corner was twisted, or two pieces swapped
  broken(r) {
    const raw = Array(54); [...FACES].forEach((f, i) => { const rot = Photo.shape().rot[r.turns[i]]; Photo.cells(f).forEach((p, k) => { const d = r.D[i][rot[k]]; raw[p] = rot[k] === 4 ? f : FACES[d.indexOf(Math.min(...d))]; }); });
    const st = Photo.pieces(raw); return !!st && !Photo.solvable(raw);
  },
  // too little or too much light in a photo, judged by its nine colours
  light(nine) { const top = nine.map(c => Math.max(...c)), pale = nine.filter(c => Math.min(...c) > 215).length; return top.sort((a, b) => a - b)[nine.length >> 1] < 85 ? 'dark' : pale > nine.length / 3 && nine.filter(c => Math.max(...c) > 247).length > nine.length * .6 ? 'bright' : ''; },
  solvable(raw) { const st = Photo.pieces(raw); return st && solveAll(st) ? st : null; },
  pieces(raw) { // side letters -> real pieces, or null
    const out = [], used = new Set(), groups = Object.values(K3.groups);
    for (const g of groups) { const cs = g.map(i => raw[i]), key = [...cs].sort().join(''), home = groups.find(h => h.length === g.length && h.map(i => K3.pos[i].f).sort().join('') === key); if (!home || used.has(home)) return null; used.add(home); g.forEach((i, k) => out[i] = home.find(j => K3.pos[j].f === cs[k])); }
    return out;
  }
};
