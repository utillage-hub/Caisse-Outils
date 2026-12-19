/* Appli-numerisation 0.1.0 : recadrer, redresser, nettoyer des documents, en faire un PDF. Produit par outils/construire.py : ne pas modifier ici. */
var Numerisation = (function () {
  'use strict';
  const Numerisation = { VERSION: '0.1.0' };
  /* Traitement d'image, sans écran : mêmes fonctions dans le téléphone, la démo et les essais.
     Une image = { w, h, d } avec d en RVBA. Un cadre = quatre coins [x, y] : haut gauche, haut droit, bas droit, bas gauche.
     Parti de l'éditeur photo de Mes comptes (detectQuad, warp, seuil de Bradley), revu pour les fonds clairs et les ombres. */
  const Image2 = (w, h) => ({ w, h, d: new Uint8ClampedArray(w * h * 4) });
  const borne = (v, a, b) => v < a ? a : v > b ? b : v;

  function reduire(im, max) {   // moyenne par blocs : gomme le grain, qui ferait de faux bords
    const k = Math.min(1, max / Math.max(im.w, im.h)), w = Math.max(8, Math.round(im.w * k)), h = Math.max(8, Math.round(im.h * k)), r = new Float32Array(w * h * 3), d = im.d;
    const pas = Math.max(1, Math.floor(1 / k / 3));   // trois relevés par bloc et par sens suffisent
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const x0 = Math.floor(x * im.w / w), x1 = Math.max(x0 + 1, Math.floor((x + 1) * im.w / w)), y0 = Math.floor(y * im.h / h), y1 = Math.max(y0 + 1, Math.floor((y + 1) * im.h / h));
      let a = 0, b = 0, c = 0, n = 0; for (let j = y0; j < y1; j += pas) for (let i = x0; i < x1; i += pas) { const p = (j * im.w + i) * 4; a += d[p]; b += d[p + 1]; c += d[p + 2]; n++; }
      const q = (y * w + x) * 3; r[q] = a / n; r[q + 1] = b / n; r[q + 2] = c / n;
    }
    return { w, h, d: r, k: w / im.w };
  }
  function flouBoite(s, w, h, r) {   // deux passages en somme glissante
    const t = new Float32Array(s.length), o = new Float32Array(s.length);
    for (let y = 0; y < h; y++) { let a = 0, n = 0; const l = y * w; for (let x = -r; x < w; x++) { if (x + r < w) { a += s[l + x + r]; n++; } if (x - r - 1 >= 0) { a -= s[l + x - r - 1]; n--; } if (x >= 0) t[l + x] = a / n; } }
    for (let x = 0; x < w; x++) { let a = 0, n = 0; for (let y = -r; y < h; y++) { if (y + r < h) { a += t[(y + r) * w + x]; n++; } if (y - r - 1 >= 0) { a -= t[(y - r - 1) * w + x]; n--; } if (y >= 0) o[y * w + x] = a / n; } }
    return o;
  }
  function otsu(v) {
    let max = 1; for (let i = 0; i < v.length; i++) if (v[i] > max) max = v[i];
    const H = new Float64Array(256), n = v.length; for (let i = 0; i < n; i++) H[Math.min(255, v[i] / max * 255 | 0)]++;
    let s = 0, sB = 0, wB = 0, best = 0, t = 128; for (let i = 0; i < 256; i++) s += i * H[i];
    for (let i = 0; i < 256; i++) { wB += H[i]; if (!wB) continue; const wF = n - wB; if (!wF) break; sB += i * H[i]; const q = wB * wF * Math.pow(sB / wB - (s - sB) / wF, 2); if (q > best) { best = q; t = i; } }
    return (t + .5) * max / 255;
  }

  /* Plus grande zone au-dessus du seuil, puis son enveloppe convexe. */
  function zone(v, w, h, seuil) {
    const vu = new Uint8Array(w * h), pile = new Int32Array(w * h); let best = null, bestN = 0;
    for (let i = 0; i < w * h; i++) {
      if (vu[i] || v[i] <= seuil) continue; let n = 0, s = 0; const mn = new Int16Array(h).fill(w), mx = new Int16Array(h).fill(-1); pile[s++] = i; vu[i] = 1;
      while (s) { const p = pile[--s], x = p % w, y = (p / w) | 0; n++; if (x < mn[y]) mn[y] = x; if (x > mx[y]) mx[y] = x;
        if (x > 0 && !vu[p - 1] && v[p - 1] > seuil) { vu[p - 1] = 1; pile[s++] = p - 1; } if (x < w - 1 && !vu[p + 1] && v[p + 1] > seuil) { vu[p + 1] = 1; pile[s++] = p + 1; }
        if (y > 0 && !vu[p - w] && v[p - w] > seuil) { vu[p - w] = 1; pile[s++] = p - w; } if (y < h - 1 && !vu[p + w] && v[p + w] > seuil) { vu[p + w] = 1; pile[s++] = p + w; } }
      if (n > bestN) { bestN = n; best = [mn, mx]; }
    }
    if (!best || bestN < w * h * .06) return null;
    const pts = []; for (let y = 0; y < h; y++) if (best[1][y] >= 0) { pts.push([best[0][y], y]); pts.push([best[1][y] + 1, y]); pts.push([best[0][y], y + 1]); pts.push([best[1][y] + 1, y + 1]); }
    return enveloppe(pts);
  }
  const croix = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  function enveloppe(p) {
    p.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const demi = l => { const r = []; l.forEach(q => { while (r.length > 1 && croix(r[r.length - 2], r[r.length - 1], q) <= 0) r.pop(); r.push(q); }); r.pop(); return r; };
    return demi(p).concat(demi(p.slice().reverse()));
  }
  const aire = q => { let s = 0; for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length]; s += a[0] * b[1] - a[1] * b[0]; } return Math.abs(s / 2); };
  function inter(a, b, c, d) { const x = (a[0] - b[0]) * (c[1] - d[1]) - (a[1] - b[1]) * (c[0] - d[0]); if (Math.abs(x) < 1e-9) return null; const p = a[0] * b[1] - a[1] * b[0], q = c[0] * d[1] - c[1] * d[0]; return [(p * (c[0] - d[0]) - (a[0] - b[0]) * q) / x, (p * (c[1] - d[1]) - (a[1] - b[1]) * q) / x]; }
  /* Enveloppe → quatre côtés : on retire à chaque fois le côté dont la disparition ajoute le moins de surface. Un coin corné ou caché par un doigt est ainsi reconstitué. */
  function quatreCotes(p) {
    p = p.slice(); let garde = 400;
    while (p.length > 4 && garde--) {
      let bi = -1, bc = 1e18, bp = null; const n = p.length;
      for (let i = 0; i < n; i++) { const a = p[(i + n - 1) % n], b = p[i], c = p[(i + 1) % n], d = p[(i + 2) % n], x = inter(a, b, c, d); if (!x) continue;
        if (croix(b, c, x) * croix(b, c, a) > 0) continue; const cout = aire([b, x, c]); if (cout < bc) { bc = cout; bi = i; bp = x; } }
      if (bi < 0) return null; const j = (bi + 1) % n; p[bi] = bp; p.splice(j, 1);
    }
    return p.length === 4 ? p : null;
  }
  function ranger(q) {   // sens horaire, en partant du coin en haut à gauche
    const cx = q.reduce((s, p) => s + p[0], 0) / 4, cy = q.reduce((s, p) => s + p[1], 0) / 4, r = q.slice().sort((a, b) => Math.atan2(a[1] - cy, a[0] - cx) - Math.atan2(b[1] - cy, b[0] - cx));
    let k = 0; r.forEach((p, i) => { if (p[0] + p[1] < r[k][0] + r[k][1]) k = i; }); return r.slice(k).concat(r.slice(0, k));
  }
  /* Force du bord le long d'un côté : écart entre l'intérieur et l'extérieur, en comptant les points faibles plutôt que la moyenne. */
  function note(q, g, w, h) {
    let tot = 0, pire = 9e9;
    for (let i = 0; i < 4; i++) { const a = q[i], b = q[(i + 1) % 4], L = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L, v = [];
      for (let t = .05; t < .96; t += .03) { const x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t; let m = 0; for (let e = -2; e <= 2; e++) { const xx = Math.round(x + nx * e), yy = Math.round(y + ny * e); if (xx >= 0 && yy >= 0 && xx < w && yy < h && g[yy * w + xx] > m) m = g[yy * w + xx]; } v.push(m); }
      v.sort((x, y) => x - y); const s = v[v.length * .3 | 0]; tot += s; if (s < pire) pire = s; }
    return (tot / 4 + pire) / 2;
  }
  /* Le papier est partout plus clair (ou partout plus foncé) que la table : sur un carrelage ou une ligne de texte, le signe change en route. */
  function constance(q, v, w, h) {
    let s = 0, n = 0; const cx = (q[0][0] + q[2][0]) / 2, cy = (q[0][1] + q[2][1]) / 2, lit = (x, y) => v[borne(Math.round(y), 0, h - 1) * w + borne(Math.round(x), 0, w - 1)];
    for (let i = 0; i < 4; i++) { const a = q[i], b = q[(i + 1) % 4], L = Math.hypot(b[0] - a[0], b[1] - a[1]); let nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L; if ((cx - a[0]) * nx + (cy - a[1]) * ny < 0) { nx = -nx; ny = -ny; }
      for (let t = .06; t < .95; t += .03) { const x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, d = lit(x + nx * 4, y + ny * 4) - lit(x - nx * 4, y - ny * 4); s += borne(d / 6, -1, 1); n++; } }
    return Math.abs(s / n);
  }
  function convexe(q) { let s = 0; for (let i = 0; i < 4; i++) { const c = croix(q[i], q[(i + 1) % 4], q[(i + 2) % 4]); if (!c || (s && c * s < 0)) return false; s = c; } return true; }
  /* Recale chaque côté sur la crête du gradient, puis recoupe les quatre droites. */
  function affiner(q, g, w, h) {
    const dr = []; for (let i = 0; i < 4; i++) { const a = q[i], b = q[(i + 1) % 4], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L; let P = [];
      for (let t = .06; t < .95; t += 1.5 / L) { const x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t; let m = 0, me = 0; for (let e = -4; e <= 4; e++) { const xx = Math.round(x + nx * e), yy = Math.round(y + ny * e); if (xx < 1 || yy < 1 || xx >= w - 1 || yy >= h - 1) continue; const v = g[yy * w + xx] * (1 - Math.abs(e) * .05); if (v > m) { m = v; me = e; } } if (m > 6) P.push([t * L, me, m]); }
      let A = 0, B = 0; for (let k = 0; k < 3 && P.length > 6; k++) { let s = 0, sx = 0, sy = 0, sxx = 0, sxy = 0; P.forEach(p => { s += p[2]; sx += p[2] * p[0]; sy += p[2] * p[1]; sxx += p[2] * p[0] * p[0]; sxy += p[2] * p[0] * p[1]; }); const de = s * sxx - sx * sx; if (!de) break; B = (s * sxy - sx * sy) / de; A = (sy - B * sx) / s; P = P.filter(p => Math.abs(p[1] - A - B * p[0]) < 1.6); }
      const f = u => [a[0] + (b[0] - a[0]) * u / L + nx * (A + B * u), a[1] + (b[1] - a[1]) * u / L + ny * (A + B * u)]; dr.push([f(0), f(L)]); }
    const r = [0, 1, 2, 3].map(i => inter(dr[(i + 3) % 4][0], dr[(i + 3) % 4][1], dr[i][0], dr[i][1])); if (r.some(p => !p)) return q;
    return r.every((p, i) => Math.hypot(p[0] - q[i][0], p[1] - q[i][1]) < Math.max(w, h) * .08) ? r : q;
  }
  /* Droites par transformée de Hough : sert quand le papier a presque la couleur de la table. */
  function droites(g, gx, gy, w, h, seuil) {
    const N = 120, R = Math.ceil(Math.hypot(w, h)), acc = new Float32Array(N * (2 * R + 1)), co = [], si = []; for (let i = 0; i < N; i++) { co.push(Math.cos(i * Math.PI / N)); si.push(Math.sin(i * Math.PI / N)); }
    for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) { const p = y * w + x; if (g[p] < seuil) continue; const t = Math.atan2(gy[p], gx[p]) / Math.PI * N, c = Math.round(t); for (let e = -3; e <= 3; e++) { const i = ((c + e) % N + N) % N; acc[i * (2 * R + 1) + Math.round(x * co[i] + y * si[i]) + R] += Math.min(40, g[p]); } }
    const o = []; for (let k = 0; k < 10; k++) { let m = 0, mi = 0; for (let i = 0; i < acc.length; i++) if (acc[i] > m) { m = acc[i]; mi = i; } if (!m || (o.length && m < o[0].f * .12)) break; const i = mi / (2 * R + 1) | 0, r = mi % (2 * R + 1) - R; o.push({ a: i * Math.PI / N, r, f: m });
      for (let e = -6; e <= 6; e++) { let j = i + e, rr = r; if (j < 0) { j += N; rr = -r; } else if (j >= N) { j -= N; rr = -r; } for (let z = -9; z <= 9; z++) { const q = rr + z + R; if (q >= 0 && q <= 2 * R) acc[j * (2 * R + 1) + q] = 0; } } }
    return o.map(l => { const c = Math.cos(l.a), s = Math.sin(l.a); return { f: l.f, a: l.a, p: [c * l.r, s * l.r], q: [c * l.r - s * 100, s * l.r + c * 100] }; });
  }

  const entier = (im, m) => { const x = im.w * (m || 0), y = im.h * (m || 0); return [[x, y], [im.w - x, y], [im.w - x, im.h - y], [x, im.h - y]]; };
  /* Cherche les bords du document. Rend { cadre, sur, note } ; sur = false quand rien de net n'a été trouvé (cadre = presque toute la photo). */
  function detecter(im, taille) {
    const r = reduire(im, taille || 300), w = r.w, h = r.h, n = w * h, C = [0, 1, 2].map(c => { const v = new Float32Array(n); for (let i = 0; i < n; i++) v[i] = r.d[i * 3 + c]; return flouBoite(v, w, h, 1); });
    // gradient : le plus fort des trois canaux (un papier bleu clair sur une table beige n'a pas de bord en gris)
    const g = new Float32Array(n), gx = new Float32Array(n), gy = new Float32Array(n);
    C.forEach(v => { for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const p = y * w + x, a = (v[p + 1] - v[p - 1]) * 2 + v[p - w + 1] - v[p - w - 1] + v[p + w + 1] - v[p + w - 1], b = (v[p + w] - v[p - w]) * 2 + v[p + w - 1] - v[p - w - 1] + v[p + w + 1] - v[p - w + 1], m = Math.sqrt(a * a + b * b) / 4; if (m > g[p]) { g[p] = m; gx[p] = a; gy[p] = b; } } });
    const cand = [], ajoute = p => { if (p) { const q = quatreCotes(p); if (q) cand.push(ranger(q)); } };
    const lum = new Float32Array(n); for (let i = 0; i < n; i++) lum[i] = .299 * C[0][i] + .587 * C[1][i] + .114 * C[2][i]; const L2 = flouBoite(lum, w, h, 2), t = otsu(L2);
    [1, .9, 1.12].forEach(k => ajoute(zone(L2, w, h, t * k)));
    // écart à la couleur du pourtour : papier sombre, carte de couleur…
    const tri = [[], [], []]; for (let x = 0; x < w; x += 2) [x, (h - 1) * w + x].forEach(p => C.forEach((v, c) => tri[c].push(v[p]))); for (let y = 0; y < h; y += 2) [y * w, y * w + w - 1].forEach(p => C.forEach((v, c) => tri[c].push(v[p])));
    const med = tri.map(v => v.sort((a, b) => a - b)[v.length >> 1]), ec = new Float32Array(n); for (let i = 0; i < n; i++) ec[i] = Math.hypot(C[0][i] - med[0], C[1][i] - med[1], C[2][i] - med[2]); const E2 = flouBoite(ec, w, h, 2), te = otsu(E2); [1, .7].forEach(k => ajoute(zone(E2, w, h, te * k)));
    // quatre droites
    const s = Float32Array.from(g).sort(), l = droites(g, gx, gy, w, h, Math.max(5, s[n * .9 | 0])), ecart = (a, b) => { const d = Math.abs(a - b) % Math.PI; return Math.min(d, Math.PI - d); };
    for (let a = 0; a < l.length; a++) for (let b = a + 1; b < l.length; b++) if (ecart(l[a].a, l[b].a) < .5) for (let c = 0; c < l.length; c++) for (let d = c + 1; d < l.length; d++) if (a < c && c !== b && d !== b && ecart(l[c].a, l[d].a) < .5 && ecart(l[a].a, l[c].a) > .9) {
      const q = [inter(l[a].p, l[a].q, l[c].p, l[c].q), inter(l[a].p, l[a].q, l[d].p, l[d].q), inter(l[b].p, l[b].q, l[d].p, l[d].q), inter(l[b].p, l[b].q, l[c].p, l[c].q)]; if (q.every(p => p && p[0] > -w * .04 && p[0] < w * 1.04 && p[1] > -h * .04 && p[1] < h * 1.04)) cand.push(ranger(q)); }
    let best = null, bs = 0;
    cand.forEach(q0 => { if (!convexe(q0)) return; const q = affiner(q0, g, w, h); if (!convexe(q)) return; const A = aire(q) / n; if (A < .07 || A > .985) return;
      const c = [0, 1, 2, 3].map(i => Math.hypot(q[i][0] - q[(i + 1) % 4][0], q[i][1] - q[(i + 1) % 4][1])); if (Math.min.apply(0, c) < Math.max(w, h) * .12 || Math.max(c[0] / c[2], c[2] / c[0], c[1] / c[3], c[3] / c[1]) > 2.4) return;
      const s2 = note(q, g, w, h) * Math.pow(A, .55) * (.25 + constance(q, L2, w, h)); if (s2 > bs) { bs = s2; best = q; } });
    const sur = !!best && note(best, g, w, h) > 5; if (!sur) return { cadre: entier(im, .04), sur: false, note: bs };
    const kx = im.w / w, ky = im.h / h; return { cadre: best.map(p => [borne(p[0] * kx, 0, im.w), borne(p[1] * ky, 0, im.h)]), sur: true, note: bs };
  }

  /* Proportions réelles d'une feuille vue de biais (Zhang et He, 2003) : sans cela, une page prise penchée sort écrasée. */
  function proportions(q, W, H) {
    const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), simple = (d(q[0], q[1]) + d(q[3], q[2])) / (d(q[0], q[3]) + d(q[1], q[2])), u0 = W / 2, v0 = H / 2, f = p => [p[0] - u0, p[1] - v0, 1], m1 = f(q[0]), m2 = f(q[1]), m3 = f(q[3]), m4 = f(q[2]);
    const x = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], s = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], k2 = s(x(m1, m4), m3) / s(x(m2, m4), m3), k3 = s(x(m1, m4), m2) / s(x(m3, m4), m2);
    const n2 = [k2 * m2[0] - m1[0], k2 * m2[1] - m1[1], k2 - 1], n3 = [k3 * m3[0] - m1[0], k3 * m3[1] - m1[1], k3 - 1]; if (Math.abs(n2[2]) < .02 || Math.abs(n3[2]) < .02) return simple;
    const f2 = -(n2[0] * n3[0] + n2[1] * n3[1]) / (n2[2] * n3[2]), D = Math.max(W, H); if (!(f2 > D * D * .3 && f2 < D * D * 9)) return simple;
    const r = Math.sqrt(((n2[0] * n2[0] + n2[1] * n2[1]) / f2 + n2[2] * n2[2]) / ((n3[0] * n3[0] + n3[1] * n3[1]) / f2 + n3[2] * n3[2])); return r > simple * .6 && r < simple * 1.7 ? r : simple;
  }
  /* Une feuille A4 à peu de chose près devient exactement une A4. */
  const arrondiA4 = r => { const a = Math.SQRT2; return Math.abs(r * a - 1) < .075 ? 1 / a : Math.abs(r / a - 1) < .075 ? a : r; };

  /* Redresse le cadre en rectangle. o : { max, ratio } */
  function redresser(im, q, o) {
    const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), l = Math.max(d(q[0], q[1]), d(q[3], q[2])), ht = Math.max(d(q[0], q[3]), d(q[1], q[2])), r = o.ratio || l / ht;
    let H = Math.max(ht, l / r), W = H * r; const k = Math.min(1, o.max / Math.max(W, H)); W = Math.max(8, Math.round(W * k)); H = Math.max(8, Math.round(H * k));
    const x0 = q[0][0], y0 = q[0][1], x1 = q[1][0], y1 = q[1][1], x2 = q[2][0], y2 = q[2][1], x3 = q[3][0], y3 = q[3][1], a1 = x1 - x2, a2 = x3 - x2, a3 = x0 - x1 + x2 - x3, b1 = y1 - y2, b2 = y3 - y2, b3 = y0 - y1 + y2 - y3, den = a1 * b2 - a2 * b1;
    const g = (a3 * b2 - a2 * b3) / den, h = (a1 * b3 - a3 * b1) / den, A = x1 - x0 + g * x1, B = x3 - x0 + h * x3, D = y1 - y0 + g * y1, E = y3 - y0 + h * y3, S = im.d, sw = im.w, mx = sw - 1.001, my = im.h - 1.001, out = Image2(W, H), O = out.d;
    for (let y = 0, p = 0; y < H; y++) { const v = (y + .5) / H; for (let x = 0; x < W; x++, p += 4) { const u = (x + .5) / W, z = 1 / (g * u + h * v + 1); let sx = (A * u + B * v + x0) * z - .5, sy = (D * u + E * v + y0) * z - .5; sx = sx < 0 ? 0 : sx > mx ? mx : sx; sy = sy < 0 ? 0 : sy > my ? my : sy;
      const ix = sx | 0, iy = sy | 0, fx = sx - ix, fy = sy - iy, i = (iy * sw + ix) * 4, j = i + sw * 4, w00 = (1 - fx) * (1 - fy), w10 = fx * (1 - fy), w01 = (1 - fx) * fy, w11 = fx * fy;
      O[p] = S[i] * w00 + S[i + 4] * w10 + S[j] * w01 + S[j + 4] * w11; O[p + 1] = S[i + 1] * w00 + S[i + 5] * w10 + S[j + 1] * w01 + S[j + 5] * w11; O[p + 2] = S[i + 2] * w00 + S[i + 6] * w10 + S[j + 2] * w01 + S[j + 6] * w11; O[p + 3] = 255; } }
    return out;
  }

  /* Papier vu sans l'encre : le plus clair de chaque voisinage, lissé. Diviser l'image par ce fond retire ombres et jaunissement. */
  function papier(im) {
    const r = reduire(im, 160), w = r.w, h = r.h, n = w * h, rayon = Math.max(3, Math.round(Math.max(w, h) / 22)), f = [];
    for (let c = 0; c < 3; c++) { let v = new Float32Array(n); for (let i = 0; i < n; i++) v[i] = r.d[i * 3 + c]; const t = new Float32Array(n), u = new Float32Array(n);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let m = 0; for (let e = Math.max(0, x - rayon); e <= Math.min(w - 1, x + rayon); e++) if (v[y * w + e] > m) m = v[y * w + e]; t[y * w + x] = m; }
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let m = 0; for (let e = Math.max(0, y - rayon); e <= Math.min(h - 1, y + rayon); e++) if (t[e * w + x] > m) m = t[e * w + x]; u[y * w + x] = m; }
      f.push(flouBoite(flouBoite(u, w, h, rayon), w, h, rayon >> 1)); }
    return { w, h, f };
  }
  Numerisation.FILTRES = [['original', 'Original'], ['magique', 'Couleur nette'], ['eclairci', 'Éclairci'], ['gris', 'Gris'], ['nb', 'Noir et blanc']];
  /* o : { filtre, lum (-100 à 100), con (-100 à 100) } */
  function filtrer(im, o) {
    const W = im.w, H = im.h, n = W * H, S = im.d, out = Image2(W, H), O = out.d, F = o.filtre || 'original', lum = (o.lum || 0) * 1.1, co = 1 + (o.con || 0) / 100 * (o.con > 0 ? 1.6 : .8);
    const T = new Uint8ClampedArray(512); const courbe = (noir, blanc) => { for (let i = 0; i < 512; i++) T[i] = ((i - noir) * 255 / (blanc - noir) - 128) * co + 128 + lum; };
    if (F === 'original') { courbe(0, 255); for (let i = 0; i < n * 4; i += 4) { O[i] = T[S[i]]; O[i + 1] = T[S[i + 1]]; O[i + 2] = T[S[i + 2]]; O[i + 3] = 255; } return out; }
    const P = papier(im), doux = F === 'eclairci' ? .55 : 1, G = F === 'nb' ? new Uint8ClampedArray(n) : null; if (F === 'nb') courbe(0, 255); else courbe(F === 'magique' ? 38 : F === 'gris' ? 22 : 8, F === 'eclairci' ? 250 : 240);
    const kx = P.w / W, ky = P.h / H;
    for (let y = 0, p = 0, q = 0; y < H; y++) { const fy = borne((y + .5) * ky - .5, 0, P.h - 1.001), iy = fy | 0, ty = fy - iy; for (let x = 0; x < W; x++, p += 4, q++) { const fx = borne((x + .5) * kx - .5, 0, P.w - 1.001), ix = fx | 0, tx = fx - ix, i = iy * P.w + ix, a = (1 - tx) * (1 - ty), b = tx * (1 - ty), c = (1 - tx) * ty, d = tx * ty; let r = 0, v = 0, l = 0;
      for (let z = 0; z < 3; z++) { const f = P.f[z], m = f[i] * a + f[i + 1] * b + f[i + P.w] * c + f[i + P.w + 1] * d, g = 255 / Math.max(40, m), e = Math.min(511, S[p + z] * (1 + (g - 1) * doux)) | 0; if (z === 0) r = e; else if (z === 1) v = e; else l = e; }
      if (F === 'gris' || F === 'nb') { const e = (r * 77 + v * 150 + l * 29) >> 8; if (G) G[q] = e > 255 ? 255 : e; else O[p] = O[p + 1] = O[p + 2] = T[e]; } else { O[p] = T[r]; O[p + 1] = T[v]; O[p + 2] = T[l]; } O[p + 3] = 255; } }
    if (!G) return out;
    // noir et blanc : seuil local (Bradley et Roth), bords adoucis pour que les lettres restent lisibles en petit
    const I = new Float64Array((W + 1) * (H + 1)); for (let y = 0; y < H; y++) { let r = 0; for (let x = 0; x < W; x++) { r += G[y * W + x]; I[(y + 1) * (W + 1) + x + 1] = I[y * (W + 1) + x + 1] + r; } }
    const s = Math.max(6, Math.round(Math.max(W, H) / 40)), t = .16 - (o.lum || 0) / 700 - 0, raide = 9 + (o.con || 0) / 14;
    for (let y = 0, p = 0, q = 0; y < H; y++) { const y1 = Math.max(0, y - s), y2 = Math.min(H, y + s + 1); for (let x = 0; x < W; x++, p += 4, q++) { const x1 = Math.max(0, x - s), x2 = Math.min(W, x + s + 1), m = (I[y2 * (W + 1) + x2] - I[y1 * (W + 1) + x2] - I[y2 * (W + 1) + x1] + I[y1 * (W + 1) + x1]) / ((x2 - x1) * (y2 - y1)); O[p] = O[p + 1] = O[p + 2] = 128 + (G[q] - m * (1 - t)) * raide; O[p + 3] = 255; } }
    return out;
  }
  /* Photo à refaire ? Rend { sombre, floue, lumiere, nettete }. */
  function qualite(im) {
    const r = reduire(im, 600), w = r.w, h = r.h, l = new Float32Array(w * h); let s = 0; for (let i = 0; i < w * h; i++) { l[i] = .299 * r.d[i * 3] + .587 * r.d[i * 3 + 1] + .114 * r.d[i * 3 + 2]; s += l[i]; } const v = [];
    for (let by = 0; by < 8; by++) for (let bx = 0; bx < 8; bx++) { let a = 0, b = 0, n = 0; for (let y = 1 + by * (h >> 3); y < Math.min(h - 1, (by + 1) * (h >> 3)); y++) for (let x = 1 + bx * (w >> 3); x < Math.min(w - 1, (bx + 1) * (w >> 3)); x++) { const p = y * w + x, e = 4 * l[p] - l[p - 1] - l[p + 1] - l[p - w] - l[p + w]; a += e; b += e * e; n++; } if (n) v.push(b / n - a * a / n / n); }
    v.sort((a, b) => b - a); const net = Math.sqrt(v[Math.min(5, v.length - 1)] || 0), lu = s / w / h; return { lumiere: lu, nettete: net, sombre: lu < 60, floue: net < 7 };
  }
  Object.assign(Numerisation, { detecter, redresser, filtrer, qualite, proportions, arrondiA4, entier });
  /* PDF : une image JPEG par page, écrite telle quelle. pages : [{ jpeg: Uint8Array, w, h, gris }], o : { format: 'a4' | 'image', marge (mm), titre } */
  Numerisation.pdf = function (pages, o) {
    o = o || {}; const PT = 72 / 25.4, bouts = [], pos = []; let n = 0; const oct = s => { const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i) & 255; return u; }, met = x => { const u = typeof x === 'string' ? oct(x) : x; bouts.push(u); n += u.length; }, f = v => +v.toFixed(2);
    const hexa = s => '<FEFF' + Array.from({ length: s.length }, (_, i) => ('000' + s.charCodeAt(i).toString(16)).slice(-4)).join('') + '>', objet = (k, c) => { pos[k] = n; met(k + ' 0 obj\n'); c.forEach(met); met('\nendobj\n'); };
    met('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n'); objet(1, ['<</Type/Catalog/Pages 2 0 R>>']); objet(2, ['<</Type/Pages/Count ' + pages.length + '/Kids[' + pages.map((_, i) => (4 + i * 3) + ' 0 R').join(' ') + ']>>']); objet(3, ['<</Producer(Appli-numerisation)' + (o.titre ? '/Title' + hexa(o.titre) : '') + '>>']);
    pages.forEach((p, i) => { const k = 4 + i * 3, couche = p.w > p.h, m = (o.marge || 0) * PT; let W, H, w, h;
      if (o.format === 'image') { w = p.w / 200 * 72; h = p.h / 200 * 72; W = w + 2 * m; H = h + 2 * m; } else { W = (couche ? 297 : 210) * PT; H = (couche ? 210 : 297) * PT; const z = Math.min((W - 2 * m) / p.w, (H - 2 * m) / p.h); w = p.w * z; h = p.h * z; }
      const c = 'q ' + f(w) + ' 0 0 ' + f(h) + ' ' + f((W - w) / 2) + ' ' + f((H - h) / 2) + ' cm /I Do Q';
      objet(k, ['<</Type/Page/Parent 2 0 R/MediaBox[0 0 ' + f(W) + ' ' + f(H) + ']/Resources<</XObject<</I ' + (k + 2) + ' 0 R>>>>/Contents ' + (k + 1) + ' 0 R>>']); objet(k + 1, ['<</Length ' + c.length + '>>\nstream\n' + c + '\nendstream']);
      objet(k + 2, ['<</Type/XObject/Subtype/Image/Width ' + p.w + '/Height ' + p.h + '/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ' + p.jpeg.length + '>>\nstream\n', p.jpeg, '\nendstream']); });
    const x = n, t = 4 + pages.length * 3; met('xref\n0 ' + t + '\n0000000000 65535 f \n' + pos.slice(1).map(q => ('000000000' + q).slice(-10) + ' 00000 n \n').join('') + 'trailer\n<</Size ' + t + '/Root 1 0 R/Info 3 0 R>>\nstartxref\n' + x + '\n%%EOF');
    const r = new Uint8Array(n); let a = 0; bouts.forEach(u => { r.set(u, a); a += u.length; }); return r;
  };
  /* L'écran. Numerisation.monter(element, hote) : tout ce qui touche au téléphone passe par « hote » (voir docs/PONT.md). */
  const CSS_NUM = `
.nm{color:var(--nm-fg);font-size:16px;line-height:1.4;--nm-fg:var(--fg,#2b2726);--nm-doux:var(--muted,#6f6965);--nm-carte:var(--card,#fff);--nm-trait:var(--line,#d9d4d1);--nm-champ:var(--field,#f8f6f5);--nm-acc:var(--red,#b8322b);--nm-sur:var(--on-red,#fff);--nm-mal:var(--bad,#b8322b)}
.nm *{box-sizing:border-box}.nm [hidden]{display:none!important}
.nm button{font:inherit;color:inherit;background:none;border:0;padding:0;margin:0;cursor:pointer;-webkit-tap-highlight-color:transparent}
.nm button:focus,.nm input:focus,.nm select:focus{outline:2px solid var(--nm-acc);outline-offset:1px}
.nm .nm-b{min-height:48px;border-radius:10px;border:1px solid var(--nm-trait);background:var(--nm-carte);font-weight:600;font-size:15px;line-height:1.15;padding:4px 10px;text-align:center}
.nm .nm-b.nm-p{background:var(--nm-acc);border-color:var(--nm-acc);color:var(--nm-sur)}.nm .nm-b:disabled{opacity:.45}
.nm-r{display:flex;margin:0 -4px 12px}.nm .nm-r>*{flex:1 1 0;min-width:0;margin-left:4px;margin-right:4px}
.nm-c{display:block;margin:0 0 12px}.nm-c>span{display:block;font-size:14px;color:var(--nm-doux);margin:0 0 4px}
.nm input[type=text],.nm select{display:block;width:100%;min-width:0;min-height:46px;font:inherit;font-size:16px;color:var(--nm-fg);background:var(--nm-champ);border:1px solid var(--nm-trait);border-radius:10px;padding:10px 12px;margin:0}
.nm-vide{text-align:center;padding:26px 8px 8px}.nm-vide svg{width:84px;height:84px;fill:none;stroke:var(--nm-doux);stroke-width:1.4;stroke-linecap:round;stroke-linejoin:round}.nm-vide b{display:block;font-size:19px;margin:10px 0 4px}.nm-vide p{margin:0 auto 18px;max-width:34em;color:var(--nm-doux)}
.nm-pages{list-style:none;margin:0 0 14px;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(128px,1fr));grid-gap:12px}
.nm-pages li{position:relative;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;touch-action:pan-y}
.nm .nm-pg{display:flex;width:100%;height:176px;align-items:center;justify-content:center;background:var(--nm-champ);border:1px solid var(--nm-trait);border-radius:10px;padding:8px;overflow:hidden}
.nm-pg img{max-width:100%;max-height:158px;display:block;box-shadow:0 1px 5px rgba(0,0,0,.28);pointer-events:none}
.nm-no{position:absolute;left:8px;top:8px;min-width:28px;height:28px;line-height:28px;border-radius:14px;background:#2b2726;color:#fff;font-size:14px;font-weight:700;text-align:center;padding:0 6px;font-variant-numeric:tabular-nums}
.nm .nm-sup{position:absolute;right:0;top:0;width:44px;height:44px;font-size:24px;line-height:1;color:#2b2726}.nm-sup span{display:block;width:28px;height:28px;line-height:26px;margin:8px;border-radius:14px;background:rgba(255,255,255,.92);box-shadow:0 0 0 1px rgba(0,0,0,.25)}
.nm-pages li.nm-pris{opacity:.4}.nm-pages li.nm-cible .nm-pg{box-shadow:-5px 0 0 var(--nm-acc)}
.nm-barre{display:flex;align-items:center;margin:0 0 10px}.nm-barre b{flex:1;font-size:17px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.nm .nm-barre .nm-b{flex:none;min-width:88px}.nm-barre .nm-ret{margin-right:10px;min-width:48px!important}
.nm-scene{position:relative;background:#2b2726;border-radius:12px;overflow:hidden;height:52vh;min-height:220px;margin:0 0 10px;touch-action:none}.nm-scene canvas{position:absolute;left:0;top:0;width:100%;height:100%;display:block}
.nm-scene.nm-lit{touch-action:auto}.nm-att{position:absolute;left:0;right:0;bottom:10px;text-align:center;pointer-events:none}.nm-att span{display:inline-block;background:rgba(0,0,0,.72);color:#fff;border-radius:16px;padding:5px 14px;font-size:14px}
.nm-seg{display:flex;border:1px solid var(--nm-trait);border-radius:10px;overflow:hidden;margin:0 0 12px}.nm .nm-seg button{flex:1 1 0;min-width:44px;min-height:44px;font-size:15px;line-height:1.1;padding:2px 4px;border-left:1px solid var(--nm-trait)}.nm .nm-seg button:first-child{border-left:0}
.nm .nm-seg button[aria-pressed=true]{background:var(--nm-fg);color:var(--nm-carte);font-weight:700}
.nm-filtres{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));grid-gap:6px;margin:0 0 8px}.nm .nm-filtres button{font-size:12.5px;line-height:1.15;border-radius:10px;border:1px solid var(--nm-trait);padding:5px 2px;min-height:108px;background:var(--nm-carte)}
.nm-filtres canvas{display:block;height:66px;width:auto;max-width:100%;margin:0 auto 5px;background:#fff}.nm .nm-filtres button[aria-pressed=true]{border:2px solid var(--nm-acc);padding:4px 1px;font-weight:700}
.nm-gl{display:flex;align-items:center;min-height:44px;font-size:15px}.nm-gl span{flex:none;width:92px}.nm-gl input{flex:1;min-width:0;height:44px;margin:0;accent-color:var(--nm-acc)}.nm-gl output{flex:none;width:42px;text-align:right;font-variant-numeric:tabular-nums}
.nm-avis{border-left:4px solid var(--nm-mal);background:var(--nm-champ);padding:9px 12px;margin:0 0 10px;font-size:15px;border-radius:0 8px 8px 0}.nm-doux{color:var(--nm-doux);font-size:14px;margin:0 0 12px}
.nm-info{position:fixed;left:12px;right:12px;bottom:18px;z-index:60;background:#2b2726;color:#fff;border-radius:12px;padding:12px 14px;display:flex;align-items:center;max-width:520px;margin:0 auto;box-shadow:0 6px 24px rgba(0,0,0,.35)}.nm-info span{flex:1}.nm .nm-info button{min-height:44px;padding:0 12px;font-weight:700;color:#ffd0cc}
@media(min-width:820px){.nm-deux{display:grid;grid-template-columns:minmax(0,1fr) 340px;grid-gap:24px;align-items:start}.nm-scene{height:68vh}.nm-pages{grid-template-columns:repeat(auto-fill,minmax(160px,1fr))}}
@media(max-width:359px){.nm-filtres{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media(orientation:landscape) and (max-height:480px){.nm-scene{height:82vh}.nm-deux{display:grid;grid-template-columns:minmax(0,1fr) 250px;grid-gap:14px;align-items:start}.nm-filtres{grid-template-columns:repeat(3,minmax(0,1fr))}}`;
  const ech = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]), souffle = () => new Promise(ok => setTimeout(ok, 16));
  const toile = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }, versToile = im => { const c = toile(im.w, im.h); c.getContext('2d').putImageData(new ImageData(im.d, im.w, im.h), 0, 0); return c; };
  const enBlob = (c, q) => new Promise((ok, ko) => c.toBlob(b => b ? ok(b) : ko(new Error('mémoire insuffisante')), 'image/jpeg', q)), enOctets = b => new Promise((ok, ko) => { const f = new FileReader(); f.onload = () => ok(new Uint8Array(f.result)); f.onerror = ko; f.readAsArrayBuffer(b); });
  const image = b => new Promise((ok, ko) => { const u = URL.createObjectURL(b), i = new Image(); i.onload = () => { URL.revokeObjectURL(u); ok(i); }; i.onerror = () => { URL.revokeObjectURL(u); ko(new Error('cette image ne s\'ouvre pas')); }; i.src = u; });

  /* Sens noté par l'appareil photo. Avant Chrome 81, le navigateur l'ignorait : la photo sortait couchée. */
  function sensExif(u) {
    if (u[0] !== 255 || u[1] !== 216) return 1; let p = 2; const v = new DataView(u.buffer, u.byteOffset, u.length);
    while (p + 4 < u.length && u[p] === 255) { const m = u[p + 1], n = v.getUint16(p + 2); if (m === 0xE1 && v.getUint32(p + 4) === 0x45786966) { const t = p + 10, le = u[t] === 0x49, d = t + v.getUint32(t + 4, le); if (d + 2 > u.length) return 1; const k = v.getUint16(d, le); for (let i = 0; i < k && d + 14 + i * 12 <= u.length; i++) if (v.getUint16(d + 2 + i * 12, le) === 0x112) return v.getUint16(d + 10 + i * 12, le); return 1; } if (m === 0xDA) return 1; p += 2 + n; }
    return 1;
  }
  Numerisation.sensExif = sensExif;
  const navigateurTourne = () => !!(window.CSS && CSS.supports && CSS.supports('image-orientation', 'from-image'));
  async function ouvrirPhoto(fichier, max) {
    const i = await image(fichier), s = navigateurTourne() ? 1 : sensExif(await enOctets(fichier.slice(0, 262144))), w = i.naturalWidth, h = i.naturalHeight, k = Math.min(1, max / Math.max(w, h)), W = Math.round(w * k), H = Math.round(h * k), c = s > 4 ? toile(H, W) : toile(W, H), g = c.getContext('2d');
    const M = { 2: [-1, 0, 0, 1, W, 0], 3: [-1, 0, 0, -1, W, H], 4: [1, 0, 0, -1, 0, H], 5: [0, 1, 1, 0, 0, 0], 6: [0, 1, -1, 0, H, 0], 7: [0, -1, -1, 0, H, W], 8: [0, -1, 1, 0, 0, W] }[s]; if (M) g.setTransform.apply(g, M); g.imageSmoothingQuality = 'high'; g.drawImage(i, 0, 0, W, H); return c;
  }
  const lireToile = c => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height); return { w: c.width, h: c.height, d: d.data }; };

  /* Brouillon : Android ferme souvent l'appli pendant que l'appareil photo est ouvert. Les pages sont donc gardées au fur et à mesure. */
  const coffre = { db: null, ouvrir: () => new Promise(ok => { try { const r = indexedDB.open('numerisation', 1); r.onupgradeneeded = () => r.result.createObjectStore('p'); r.onsuccess = () => { coffre.db = r.result; ok(); }; r.onerror = () => ok(); } catch (e) { ok(); } }),
    faire: (mode, f) => new Promise(ok => { if (!coffre.db) return ok(null); try { const t = coffre.db.transaction('p', mode), q = f(t.objectStore('p')); t.oncomplete = () => ok(q ? q.result : true); t.onerror = t.onabort = () => ok(null); } catch (e) { ok(null); } }) };

  /* Essai de vitesse, sur une feuille dessinée : dit si ce téléphone suivrait une visée en direct faite en JavaScript. */
  Numerisation.mesurer = async function () {
    const c = toile(1280, 960), g = c.getContext('2d'), ch = () => (window.performance && performance.now) ? performance.now() : Date.now(), T = []; g.fillStyle = '#7a6248'; g.fillRect(0, 0, 1280, 960); g.save(); g.translate(640, 480); g.rotate(.12); g.fillStyle = '#f6f5f0'; g.fillRect(-260, -370, 520, 740); g.fillStyle = '#333'; for (let y = -320; y < 340; y += 22) g.fillRect(-220, y, 300 + (y * 37 % 130), 7); g.restore();
    const petit = toile(320, 240), pg = petit.getContext('2d'); let trouve = 0; for (let i = 0; i < 14; i++) { await souffle(); const t = ch(); pg.drawImage(c, 0, 0, 320, 240); const r = detecter(lireToile(petit), 300); if (i > 3) { T.push(ch() - t); if (r.sur) trouve++; } } T.sort((a, b) => a - b);
    const im = lireToile(c); await souffle(); let t = ch(); const r = redresser(im, detecter(im).cadre, { max: 1754 }), w = ch() - t; await souffle(); t = ch(); filtrer(r, { filtre: 'magique' }); const f = ch() - t, m = T[T.length >> 1];
    return { parImage: Math.round(m), pire: Math.round(T[T.length - 1]), trouve, redresser: Math.round(w), filtrer: Math.round(f), navigateur: (/Chrome\/(\d+)/.exec(navigator.userAgent) || [])[1] || '?', android: (/Android ([\d.]+)/.exec(navigator.userAgent) || [])[1] || '', coeurs: navigator.hardwareConcurrency || 0, verdict: m < 70 ? 'direct' : m < 160 ? 'lent' : 'natif' };
  };

  Numerisation.monter = function (racine, hote) {
    const H = Object.assign({ lire: k => { try { return localStorage.getItem('num.' + k); } catch (e) { return null; } }, ecrire: (k, v) => { try { localStorage.setItem('num.' + k, v); } catch (e) { /* tant pis */ } },
      fichier: (nom, mime, o) => { const u = URL.createObjectURL(new Blob([o], { type: mime })), a = document.createElement('a'); a.href = u; a.download = nom; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 20000); return nom + ' enregistré'; }, partager: null, imprimer: null }, hote || {});
    if (!document.getElementById('nm-css')) { const s = document.createElement('style'); s.id = 'nm-css'; s.textContent = CSS_NUM; document.head.appendChild(s); }
    racine.innerHTML = ''; const R = document.createElement('div'); R.className = 'nm'; racine.appendChild(R); const q = s => R.querySelector(s);
    const jour = () => { const d = new Date(), z = n => ('0' + n).slice(-2); return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()); };
    let P = [], nom = 'Document ' + jour(), file = [], rang = 0, total = 0, V = null, onglet = 'cadre', occupe = '', format = H.lire('format') || 'a4', qual = H.lire('qualite') || 'normal', dernier = H.lire('filtre') || 'magique', pret = false;
    const info = (t, btn, f) => { const a = q('.nm-info'); if (a) a.remove(); const d = document.createElement('div'); d.className = 'nm-info'; d.setAttribute('role', 'status'); d.innerHTML = '<span>' + ech(t) + '</span>' + (btn ? '<button type="button">' + ech(btn) + '</button>' : ''); if (btn) d.lastChild.onclick = () => { d.remove(); f(); }; R.appendChild(d); setTimeout(() => d.remove(), btn ? 8000 : 3800); };
    const sansMini = p => { const o = Object.assign({}, p); delete o.toile; return o; }, garder = p => coffre.faire('readwrite', s => s.put(sansMini(p), p.id)), garderListe = () => coffre.faire('readwrite', s => s.put({ nom, ordre: P.map(p => p.id) }, 'doc')), oublier = id => coffre.faire('readwrite', s => s.delete(id));
    const reglages = p => ({ filtre: p.filtre, lum: p.lum, con: p.con });
    const source = async p => p.toile || (p.toile = await ouvrirPhoto(p.src, 4000));
    async function rendre(p, max) { const im = lireToile(await source(p)); await souffle(); const r = redresser(im, p.cadre, { max, ratio: arrondiA4(proportions(p.cadre, im.w, im.h)) }); await souffle(); return filtrer(r, reglages(p)); }
    const libere = p => { if (p.toile) { p.toile.width = p.toile.height = 0; p.toile = null; } };   // une photo ouverte pèse 30 Mo
    async function vignette(p) { const c = versToile(await rendre(p, 420)); p.mini = c.toDataURL('image/jpeg', .8); }

    async function ajouter(fichiers, remplace) {
      file = Array.from(fichiers).filter(f => /^image\//.test(f.type) || !f.type); rang = 0; total = file.length; if (!total) { info('Choisis une image.'); return; } await suivante(remplace);
    }
    async function suivante(remplace) {
      const f = file.shift(); if (!f) { V = null; dessiner(); return; } rang++; occupe = 'Ouverture de la photo…'; dessiner(); await souffle();
      try {
        const c = await ouvrirPhoto(f, 3000), im = lireToile(c), r = detecter(im), k = qualite(im), b = await enBlob(c, .92), p = { id: 'p' + Date.now() + Math.floor(Math.random() * 1e4), src: b, toile: c, w: c.width, h: c.height, cadre: r.cadre, sur: r.sur, filtre: dernier, lum: 0, con: 0, alerte: k.sombre ? 'Photo sombre : le texte risque de manquer. Allume ou rapproche-toi d\'une fenêtre.' : k.floue ? 'Photo peut-être floue. Agrandis pour vérifier, ou reprends-la.' : '' };
        V = { p, neuf: true, remplace: remplace || null }; onglet = 'cadre';
      } catch (e) { info('Photo non ajoutée : ' + e.message + '.'); occupe = ''; if (file.length) return suivante(); V = null; }
      occupe = ''; dessiner();
    }
    async function valider() {
      const p = V.p; occupe = 'Mise au propre…'; dessiner(); await souffle(); try { await vignette(p); } catch (e) { occupe = ''; dessiner(); info('Impossible : ' + e.message + '.'); return; }
      if (V.neuf) { const i = V.remplace ? P.map(x => x.id).indexOf(V.remplace) : -1; if (i >= 0) { oublier(P[i].id); P[i] = p; } else P.push(p); } dernier = p.filtre; H.ecrire('filtre', dernier);
      libere(p); const ok = await garder(p); await garderListe(); if (!ok && coffre.db) info('Le téléphone n\'a plus de place : cette page ne sera pas gardée si l\'appli se ferme.'); occupe = ''; if (file.length) return suivante(); V = null; dessiner();
    }
    const abandonner = () => { if (!V) return; libere(V.p); if (V.avant) Object.assign(V.p, V.avant); V = null; file = []; dessiner(); };

    const APPAREIL = '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M12 5h17l8 8v30H12z"/><path d="M29 5v8h8"/><path d="M18 21h13M18 27h13M18 33h8"/><path d="M5 12V5h3M5 36v7h3M43 12V5M43 36v7"/></svg>';
    const entrees = () => '<input type="file" accept="image/*" capture="environment" hidden data-e="photo"><input type="file" accept="image/*" multiple hidden data-e="images">';
    function vueDoc() {
      if (!P.length) return '<div class="nm-vide">' + APPAREIL + '<b>Numériser un document</b><p>Photographie une feuille, un ticket ou une facture. Les bords sont repérés, la page est redressée et nettoyée. Rien ne sort du téléphone.</p></div><div class="nm-r"><button type="button" class="nm-b nm-p" data-a="photo">Prendre une photo</button><button type="button" class="nm-b" data-a="images">Choisir des images</button></div><div class="nm-r" style="margin-top:26px"><button type="button" class="nm-b" style="border-color:transparent;background:none;font-weight:400;text-decoration:underline" data-a="mesure">Mesurer la vitesse de ce téléphone</button></div><div data-mesure></div>' + entrees();
      return '<div class="nm-deux"><div><ul class="nm-pages">' + P.map((p, i) => '<li data-id="' + p.id + '"><button type="button" class="nm-pg" data-ouvre="' + p.id + '" aria-label="Page ' + (i + 1) + ', modifier"><img alt="" src="' + (p.mini || '') + '"></button><span class="nm-no" aria-hidden="true">' + (i + 1) + '</span><button type="button" class="nm-sup" data-sup="' + p.id + '" aria-label="Retirer la page ' + (i + 1) + '"><span aria-hidden="true">×</span></button></li>').join('') + '</ul><div class="nm-r"><button type="button" class="nm-b" data-a="photo">Photo suivante</button><button type="button" class="nm-b" data-a="images">Ajouter des images</button></div>' + (P.length > 1 ? '<p class="nm-doux">Appui long sur une page, puis glisse pour la déplacer.</p>' : '') + entrees() + '</div>'
        + '<div><label class="nm-c"><span>Nom du fichier</span><input type="text" data-nom value="' + ech(nom) + '" autocomplete="off"></label><div class="nm-r" style="margin-bottom:0"><label class="nm-c"><span>Page</span><select data-format><option value="a4"' + (format === 'a4' ? ' selected' : '') + '>A4</option><option value="image"' + (format === 'image' ? ' selected' : '') + '>Taille du document</option></select></label><label class="nm-c"><span>Qualité</span><select data-qual>' + [['leger', 'Légère, pour l\'e-mail'], ['normal', 'Normale'], ['fin', 'Fine, pour imprimer']].map(o => '<option value="' + o[0] + '"' + (qual === o[0] ? ' selected' : '') + '>' + o[1] + '</option>').join('') + '</select></label></div>'
        + '<div class="nm-r"><button type="button" class="nm-b nm-p" data-x="pdf">Enregistrer en PDF</button></div><div class="nm-r">' + (H.partager ? '<button type="button" class="nm-b" data-x="partager">Partager</button>' : '') + (H.imprimer ? '<button type="button" class="nm-b" data-x="imprimer">Imprimer</button>' : '') + '<button type="button" class="nm-b" data-x="images">' + (P.length > 1 ? 'En images' : 'En image') + '</button><button type="button" class="nm-b" data-a="neuf">Nouveau</button></div></div></div>';
    }
    function vuePage() {
      const p = V.p, n = P.map(x => x.id).indexOf(p.id);
      return '<div class="nm-barre"><button type="button" class="nm-b nm-ret" data-a="abandon" aria-label="Revenir sans garder">‹</button><b>' + (V.neuf ? (total > 1 ? 'Photo ' + rang + ' sur ' + total : 'Page ' + (V.remplace ? P.map(x => x.id).indexOf(V.remplace) + 1 : P.length + 1)) : 'Page ' + (n + 1)) + '</b><button type="button" class="nm-b nm-p" data-a="valider">Valider</button></div>'
        + '<div class="nm-deux"><div class="nm-scene' + (onglet === 'cadre' ? '' : ' nm-lit') + '"><canvas></canvas><div class="nm-att" hidden><span></span></div></div><div><div class="nm-seg" role="group" aria-label="Réglage">' + [['cadre', 'Recadrer'], ['aspect', 'Aspect']].map(o => '<button type="button" data-o="' + o[0] + '" aria-pressed="' + (onglet === o[0]) + '">' + o[1] + '</button>').join('') + '</div>'
        + (onglet === 'cadre' ? (p.alerte ? '<div class="nm-avis" role="alert">' + ech(p.alerte) + '</div>' : '') + '<p class="nm-doux">' + (p.sur ? 'Bords repérés. Déplace un coin ou un côté si besoin.' : 'Bords non trouvés : place les quatre coins sur le document.') + '</p><div class="nm-r"><button type="button" class="nm-b" data-a="auto">Bords auto</button><button type="button" class="nm-b" data-a="tout">Toute la photo</button><button type="button" class="nm-b" data-a="tourner">Pivoter</button></div>' + (V.neuf ? '' : '<div class="nm-r"><button type="button" class="nm-b" data-a="refaire">Refaire la photo</button><button type="button" class="nm-b" data-a="double">Dupliquer</button></div>')
          : '<div class="nm-filtres" role="group" aria-label="Rendu">' + Numerisation.FILTRES.map(f => '<button type="button" data-f="' + f[0] + '" aria-pressed="' + (p.filtre === f[0]) + '"><canvas></canvas>' + f[1] + '</button>').join('') + '</div>' + [['lum', 'Luminosité'], ['con', 'Contraste']].map(g => '<label class="nm-gl"><span>' + g[1] + '</span><input type="range" min="-100" max="100" step="5" data-g="' + g[0] + '" value="' + p[g[0]] + '"><output>' + p[g[0]] + '</output></label>').join('') + (P.length > (V.neuf ? 0 : 1) ? '<div class="nm-r" style="margin-top:8px"><button type="button" class="nm-b" data-a="partout">Même aspect pour toutes les pages</button></div>' : ''))
        + '</div></div>' + entrees();
    }
    const attente = t => { const a = q('.nm-att'); if (a) { a.hidden = !t; a.firstChild.textContent = t || ''; } };
    function dessiner() {
      if (!pret || (occupe && !q('.nm-scene'))) { R.innerHTML = '<p class="nm-doux" role="status" style="padding:30px 0;text-align:center">' + ech(occupe || 'Ouverture…') + '</p>' + entrees(); return; }
      if (occupe) { attente(occupe); Array.from(R.querySelectorAll('button')).forEach(b => { b.disabled = true; }); return; }
      R.innerHTML = V ? vuePage() : vueDoc(); if (V) { if (onglet === 'cadre') scene(); else apercu(true); }
    }

    /* ---- recadrage ---- */
    let vue = null, pris = null;
    function scene() {
      const c = q('.nm-scene canvas'); if (!c || onglet !== 'cadre') return; const b = c.getBoundingClientRect(), r = Math.min(2, window.devicePixelRatio || 1), p = V.p, t = p.toile; if (!t) { attente('Ouverture…'); source(p).then(() => { attente(''); scene(); }); return; }
      if (c.width !== Math.round(b.width * r) || c.height !== Math.round(b.height * r)) { c.width = Math.round(b.width * r); c.height = Math.round(b.height * r); }
      const g = c.getContext('2d'), m = 22, k = Math.min((b.width - 2 * m) / t.width, (b.height - 2 * m) / t.height), ox = (b.width - t.width * k) / 2, oy = (b.height - t.height * k) / 2; vue = { k, ox, oy, w: b.width, h: b.height }; g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, b.width, b.height);
      const cle = t.width + 'x' + t.height + '@' + Math.round(k * 1e4) + p.id + (p.tour || 0); if (!scene.fond || scene.cle !== cle) { const f = toile(Math.max(1, Math.round(t.width * k * r)), Math.max(1, Math.round(t.height * k * r))), fg = f.getContext('2d'); fg.imageSmoothingQuality = 'high'; fg.drawImage(t, 0, 0, f.width, f.height); scene.fond = f; scene.cle = cle; } g.drawImage(scene.fond, ox, oy, t.width * k, t.height * k);
      const Q = p.cadre.map(a => [ox + a[0] * k, oy + a[1] * k]), tour = () => { g.beginPath(); Q.forEach((a, i) => i ? g.lineTo(a[0], a[1]) : g.moveTo(a[0], a[1])); g.closePath(); };
      g.save(); g.beginPath(); g.rect(0, 0, b.width, b.height); Q.slice().reverse().forEach((a, i) => i ? g.lineTo(a[0], a[1]) : g.moveTo(a[0], a[1])); g.closePath(); g.fillStyle = 'rgba(0,0,0,.5)'; g.fill('evenodd'); g.restore();
      tour(); g.lineWidth = 5; g.strokeStyle = 'rgba(0,0,0,.55)'; g.stroke(); g.lineWidth = 2.5; g.strokeStyle = '#ffd84a'; g.stroke();
      Q.forEach((a, i) => { const d = Q[(i + 1) % 4], mx = (a[0] + d[0]) / 2, my = (a[1] + d[1]) / 2, an = Math.atan2(d[1] - a[1], d[0] - a[0]); g.save(); g.translate(mx, my); g.rotate(an); g.fillStyle = '#ffd84a'; g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 1.5; g.beginPath(); g.rect(-14, -4, 28, 8); g.fill(); g.stroke(); g.restore(); });
      Q.forEach((a, i) => { g.beginPath(); g.arc(a[0], a[1], pris && pris.c === i ? 8 : 12, 0, 7); g.fillStyle = 'rgba(255,216,74,.3)'; g.fill(); g.lineWidth = 5; g.strokeStyle = 'rgba(0,0,0,.55)'; g.stroke(); g.lineWidth = 3; g.strokeStyle = '#ffd84a'; g.stroke(); });
      if (pris && pris.c >= 0) { const a = p.cadre[pris.c], A = Q[pris.c], z = 56, cx = A[0] > b.width / 2 ? z + 8 : b.width - z - 8, cy = z + 8, e = z / (k * 3); g.save(); g.beginPath(); g.arc(cx, cy, z, 0, 7); g.fillStyle = '#111'; g.fill(); g.clip(); g.drawImage(t, a[0] - e, a[1] - e, 2 * e, 2 * e, cx - z, cy - z, 2 * z, 2 * z);   // loupe, du côté opposé au doigt
        g.strokeStyle = '#ffd84a'; g.lineWidth = 2; [p.cadre[(pris.c + 1) % 4], p.cadre[(pris.c + 3) % 4]].forEach(d => { const L = Math.hypot(d[0] - a[0], d[1] - a[1]) || 1; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + (d[0] - a[0]) / L * z, cy + (d[1] - a[1]) / L * z); g.stroke(); }); g.restore(); g.beginPath(); g.arc(cx, cy, z, 0, 7); g.lineWidth = 3; g.strokeStyle = '#fff'; g.stroke(); }
    }
    const point = v => { const b = q('.nm-scene canvas').getBoundingClientRect(); return [v.clientX - b.left, v.clientY - b.top]; };
    const baisse = v => {
      if (!V || onglet !== 'cadre' || !vue || occupe || !v.target.closest('.nm-scene')) return; const a = point(v), Q = V.p.cadre.map(c => [vue.ox + c[0] * vue.k, vue.oy + c[1] * vue.k]); let m = 44, c = -1, s = -1; Q.forEach((p, i) => { const d = Math.hypot(p[0] - a[0], p[1] - a[1]); if (d < m) { m = d; c = i; } });
      if (c < 0) { m = 34; Q.forEach((p, i) => { const d = Q[(i + 1) % 4], dx = d[0] - p[0], dy = d[1] - p[1], t = borne(((a[0] - p[0]) * dx + (a[1] - p[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1), e = Math.hypot(p[0] + t * dx - a[0], p[1] + t * dy - a[1]); if (e < m) { m = e; s = i; } }); if (s < 0) return; }
      pris = { c, s, a, q: V.p.cadre.map(p => p.slice()) }; v.preventDefault(); scene();
    };
    const bouge = v => {
      if (!R.isConnected) { document.removeEventListener('pointermove', bouge); document.removeEventListener('pointerup', leve); document.removeEventListener('pointercancel', leve); window.removeEventListener('resize', taille); return; }
      if (glisse.li) return glisse.bouge(v); if (!pris || !V) { glisse.annule(v); return; } const a = point(v), dx = (a[0] - pris.a[0]) / vue.k, dy = (a[1] - pris.a[1]) / vue.k, t = V.p.toile, n = pris.q.map(p => p.slice()), va = i => { n[i] = [borne(n[i][0] + dx, 0, t.width), borne(n[i][1] + dy, 0, t.height)]; };
      if (pris.c >= 0) va(pris.c); else { va(pris.s); va((pris.s + 1) % 4); } if (convexe(n) && aire(n) > t.width * t.height * .004) { V.p.cadre = n; V.p.sur = true; scene(); }
    };
    const leve = v => { if (glisse.li || glisse.min) glisse.fin(v && v.type === 'pointerup'); if (pris) { pris = null; if (V && onglet === 'cadre') scene(); } }, taille = () => { if (V && onglet === 'cadre') scene(); };

    /* ---- aspect ---- */
    let base = null, tour = 0;
    async function apercu(neuf) {
      const moi = ++tour, p = V && V.p; if (!p) return; attente('Mise au propre…'); await souffle();
      try { if (neuf || !base || base.id !== p.id) { const im = lireToile(await source(p)); base = { id: p.id, im: redresser(im, p.cadre, { max: 1100, ratio: arrondiA4(proportions(p.cadre, im.w, im.h)) }) }; base.petit = redresser(base.im, entier(base.im), { max: 150 }); }
        if (moi !== tour || !V || onglet !== 'aspect') return; if (neuf) Array.from(R.querySelectorAll('[data-f]')).forEach(b => { const c = versToile(filtrer(base.petit, { filtre: b.dataset.f })), d = b.firstChild; d.width = c.width; d.height = c.height; d.getContext('2d').drawImage(c, 0, 0); }); await souffle(); if (moi !== tour || !V || onglet !== 'aspect') return;
        const t = versToile(filtrer(base.im, reglages(p))), c = q('.nm-scene canvas'), b = c.getBoundingClientRect(), r = Math.min(2, window.devicePixelRatio || 1); c.width = b.width * r; c.height = b.height * r; const k = Math.min((c.width - 16) / t.width, (c.height - 16) / t.height), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(t, (c.width - t.width * k) / 2, (c.height - t.height * k) / 2, t.width * k, t.height * k); attente('');
      } catch (e) { attente('Impossible : ' + e.message); }
    }

    /* ---- sortie ---- */
    async function sortir(quoi) {
      const Q = { leger: [1240, .62], normal: [1754, .78], fin: [2600, .88] }[qual], n = propre(nom) || 'Document', pages = []; occupe = 'Préparation…'; R.querySelector('[data-x=' + quoi + ']').textContent = '…'; Array.from(R.querySelectorAll('button')).forEach(b => { b.disabled = true; });
      try {
        for (let i = 0; i < P.length; i++) { const b = R.querySelector('[data-x=' + quoi + ']'); if (b) b.textContent = 'Page ' + (i + 1) + ' sur ' + P.length; const c = versToile(await rendre(P[i], Q[0])); libere(P[i]); const o = await enOctets(await enBlob(c, Q[1])); pages.push({ jpeg: o, w: c.width, h: c.height }); c.width = c.height = 0; }
        let m; if (quoi === 'images') { for (let i = 0; i < pages.length; i++) m = await H.fichier(n + (pages.length > 1 ? ' ' + (i + 1) : '') + '.jpg', 'image/jpeg', pages[i].jpeg); if (pages.length > 1) m = pages.length + ' images enregistrées'; }
        else { const pdf = Numerisation.pdf(pages, { format, titre: n }); if (quoi === 'partager') m = await H.partager(n + '.pdf', 'application/pdf', pdf); else if (quoi === 'imprimer') m = await H.imprimer(n + '.pdf', pdf); else { m = await H.fichier(n + '.pdf', 'application/pdf', pdf); if (m) m += ' · ' + (pdf.length > 1e6 ? (pdf.length / 1e6).toFixed(1).replace('.', ',') + ' Mo' : Math.round(pdf.length / 1e3) + ' Ko'); } }
        occupe = ''; dessiner(); if (m) info(m);
      } catch (e) { occupe = ''; dessiner(); info('Impossible : ' + e.message); }
    }
    const propre = s => String(s).replace(/[\\/:*?"<>|\u0000-\u001f]/g, '-').trim().slice(0, 80);

    /* ---- appui long : déplacer une page ---- */
    const glisse = { li: null, min: 0, cible: null, x: 0, y: 0, t: 0,
      annule: v => { if (glisse.min && Math.abs(v.clientX - glisse.x) + Math.abs(v.clientY - glisse.y) > 10) { clearTimeout(glisse.min); glisse.min = 0; } },
      bouge: v => { const e = document.elementFromPoint(v.clientX, v.clientY), l = e && e.closest('.nm-pages li'); if (l !== glisse.cible) { if (glisse.cible) glisse.cible.classList.remove('nm-cible'); glisse.cible = l; if (l && l !== glisse.li) l.classList.add('nm-cible'); } },
      fin: ok => { clearTimeout(glisse.min); glisse.min = 0; if (!glisse.li) return; const a = P.map(p => p.id).indexOf(glisse.li.dataset.id), b = glisse.cible ? P.map(p => p.id).indexOf(glisse.cible.dataset.id) : -1; glisse.li.classList.remove('nm-pris'); if (glisse.cible) glisse.cible.classList.remove('nm-cible'); glisse.li = glisse.cible = null; glisse.t = Date.now(); if (ok && b >= 0 && a !== b) { const p = P.splice(a, 1)[0]; P.splice(b, 0, p); garderListe(); dessiner(); } } };

    R.addEventListener('pointerdown', v => { const l = v.target.closest('.nm-pages li'); if (l && !v.target.closest('.nm-sup')) { glisse.x = v.clientX; glisse.y = v.clientY; glisse.min = setTimeout(() => { glisse.min = 0; glisse.li = l; l.classList.add('nm-pris'); if (navigator.vibrate) navigator.vibrate(15); }, 450); } baisse(v); });
    R.addEventListener('touchmove', v => { if (glisse.li || pris) v.preventDefault(); }, { passive: false }); R.addEventListener('contextmenu', v => { if (v.target.closest('.nm-pages')) v.preventDefault(); });
    document.addEventListener('pointermove', bouge); document.addEventListener('pointerup', leve); document.addEventListener('pointercancel', leve); window.addEventListener('resize', taille);
    R.addEventListener('click', v => {
      const b = v.target.closest('button'); if (!b || occupe) return; const d = b.dataset, p = V && V.p;
      if (d.ouvre) { if (Date.now() - glisse.t < 400) return; const x = P.filter(y => y.id === d.ouvre)[0]; V = { p: x, neuf: false, avant: { cadre: x.cadre.map(c => c.slice()), filtre: x.filtre, lum: x.lum, con: x.con, src: x.src, w: x.w, h: x.h, tour: x.tour } }; onglet = 'cadre'; dessiner(); }
      else if (d.sup) { const i = P.map(y => y.id).indexOf(d.sup), x = P.splice(i, 1)[0]; garderListe(); dessiner(); const t = setTimeout(() => { if (P.indexOf(x) < 0) oublier(x.id); }, 9000); info('Page ' + (i + 1) + ' retirée', 'Annuler', () => { clearTimeout(t); P.splice(i, 0, x); garderListe(); if (!V) dessiner(); }); }
      else if (d.o) { onglet = d.o; dessiner(); } else if (d.x) sortir(d.x);
      else if (d.f) { p.filtre = d.f; Array.from(R.querySelectorAll('[data-f]')).forEach(x => x.setAttribute('aria-pressed', x === b)); apercu(); }
      else if (d.a === 'photo' || d.a === 'images') q('[data-e=' + d.a + ']').click(); else if (d.a === 'refaire') { refait = p.id; q('[data-e=photo]').click(); }
      else if (d.a === 'valider') valider(); else if (d.a === 'abandon') abandonner();
      else if (d.a === 'auto') { attente('Recherche des bords…'); souffle().then(() => source(p)).then(c => { const r = detecter(lireToile(c)); p.cadre = r.cadre; p.sur = r.sur; dessiner(); if (!r.sur) info('Pas de bord net trouvé.'); }); }
      else if (d.a === 'tout') { p.cadre = entier({ w: p.w, h: p.h }); p.sur = true; scene(); }
      else if (d.a === 'tourner') source(p).then(async c => { const n = toile(c.height, c.width), g = n.getContext('2d'), h = c.height; g.translate(h, 0); g.rotate(Math.PI / 2); g.drawImage(c, 0, 0); p.toile = n; p.w = n.width; p.h = n.height; p.tour = (p.tour || 0) + 1; p.cadre = p.cadre.map(a => [h - a[1], a[0]]); p.cadre = [p.cadre[3], p.cadre[0], p.cadre[1], p.cadre[2]]; scene(); p.src = await enBlob(n, .92); });
      else if (d.a === 'double') { const n = Object.assign({}, p, { id: 'p' + Date.now(), cadre: p.cadre.map(c => c.slice()), toile: null }); P.splice(P.indexOf(p) + 1, 0, n); garder(n); garderListe(); libere(p); V = null; dessiner(); info('Page dupliquée'); }
      else if (d.a === 'partout') { const g = reglages(p); occupe = 'Pages…'; dessiner(); (async () => { for (const x of P) if (x !== p) { Object.assign(x, g); await vignette(x); libere(x); await garder(x); } occupe = ''; dessiner(); info('Même aspect pour toutes les pages'); })(); }
      else if (d.a === 'mesure') { b.disabled = true; b.textContent = 'Mesure…'; Numerisation.mesurer().then(m => { const z = q('[data-mesure]'); if (!z) return; const t = (m.android ? 'Android ' + m.android + ', ' : '') + 'Chrome ' + m.navigateur + ' : bords en ' + m.parImage + ' ms (pire ' + m.pire + ' ms), redressement ' + m.redresser + ' ms, nettoyage ' + m.filtrer + ' ms.'; H.ecrire('mesure', t); b.disabled = false; b.textContent = 'Mesurer de nouveau'; z.innerHTML = '<div class="nm-avis" style="border-color:var(--nm-trait)"><b>' + { direct: 'La visée en direct suivra sur ce téléphone.', lent: 'La visée en direct sera un peu lente sur ce téléphone.', natif: 'Trop lent pour une visée en direct dans la page : il faudra la version native.' }[m.verdict] + '</b><br>' + ech(t) + '</div>'; }); }
      else if (d.a === 'neuf') { const vieux = P, vn = nom; P = []; nom = 'Document ' + jour(); garderListe(); dessiner(); const t = setTimeout(() => vieux.forEach(x => oublier(x.id)), 9000); info('Document retiré', 'Annuler', () => { clearTimeout(t); P = vieux; nom = vn; garderListe(); dessiner(); }); }
    });
    let refait = null, att = 0;
    R.addEventListener('input', v => { const t = v.target, d = t.dataset; if ('nom' in d) { nom = t.value; garderListe(); } else if (d.g) { V.p[d.g] = +t.value; t.nextSibling.textContent = t.value; clearTimeout(att); att = setTimeout(() => apercu(), 180); } });
    R.addEventListener('change', v => { const t = v.target, d = t.dataset; if (d.e) { const f = Array.from(t.files); t.value = ''; const r = refait; refait = null; if (f.length) { if (r && V) { libere(V.p); if (V.avant) Object.assign(V.p, V.avant); } ajouter(f, r); } } else if ('format' in d) { format = t.value; H.ecrire('format', format); } else if ('qual' in d) { qual = t.value; H.ecrire('qualite', qual); } });

    dessiner();
    const ouverture = coffre.ouvrir().then(() => coffre.faire('readonly', s => s.get('doc'))).then(async d => { if (d && d.ordre) { nom = d.nom || nom; for (const id of d.ordre) { const p = await coffre.faire('readonly', s => s.get(id)); if (p && p.src) P.push(p); } } pret = true; dessiner(); });
    return { ouverture, ajouter: f => ouverture.then(() => ajouter(f)), retour: () => { if (V && !occupe) { abandonner(); return true; } return !!occupe; }, etat: () => ({ pages: P.length, vue: V ? onglet : 'document', format, qualite: qual }) };
  };
  return Numerisation;
})();
if (typeof module !== 'undefined') module.exports = Numerisation;
