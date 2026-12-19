/* Appli-qr-code 0.1.0 : fabriquer et lire des codes. Fichier produit par outils/construire.py : ne pas modifier ici. */
var Codes = (function () {
  'use strict';
  /* Codes : fabrication et lecture. Aucun appel réseau. Chrome 78 (Android 7).
     Un encodeur rend { type, n, m, noir(x, y) } pour un code carré, ou { type, barres:[0|1…], gardes } pour un code à barres. */
  const Codes = { VERSION: '@VERSION@', encodeurs: {} };
  class ErreurCode extends Error { constructor(m) { super(m); this.name = 'ErreurCode'; } }

  const utf8 = t => { const o = []; for (const c of unescape(encodeURIComponent(t))) o.push(c.charCodeAt(0)); return o; };
  const latin1 = t => /^[\x00-\xff]*$/.test(t) ? Array.from(t, c => c.charCodeAt(0)) : null;

  // Corps de Galois GF(256), polynôme au choix : 0x11D pour le QR code, 0x12D pour Data Matrix.
  function galois(poly) {
    const exp = new Uint8Array(512), log = new Uint8Array(256); let x = 1;
    for (let i = 0; i < 255; i++) { exp[i] = x; log[x] = i; x <<= 1; if (x & 256) x ^= poly; }
    for (let i = 255; i < 512; i++) exp[i] = exp[i - 255];
    const mul = (a, b) => a && b ? exp[log[a] + log[b]] : 0, memo = {};
    // polynôme générateur de degré n, racines a^base … a^(base+n-1) ; coefficient de tête omis
    const gen = (n, base) => { const k = n + '.' + base; if (memo[k]) return memo[k];
      let g = [1]; for (let i = 0; i < n; i++) { const r = exp[base + i], h = new Array(g.length + 1).fill(0); g.forEach((c, j) => { h[j] ^= c; h[j + 1] ^= mul(c, r); }); g = h; }
      return (memo[k] = g.slice(1)); };
    const correction = (data, n, base) => { const g = gen(n, base), r = new Array(n).fill(0);
      data.forEach(d => { const f = d ^ r.shift(); r.push(0); if (f) g.forEach((c, i) => { r[i] ^= mul(c, f); }); }); return r; };
    return { correction };
  }
  /* QR code, modèle 2, versions 1 à 40, ISO/IEC 18004. Modes numérique, alphanumérique et octets (UTF-8). */
  const QR = (() => {
    const G = galois(0x11D), NIV = { L: 0, M: 1, Q: 2, H: 3 }, BITS_NIV = [1, 0, 3, 2];
    // Norme, tableau 9 : mots de correction par bloc, puis nombre de blocs (versions 1 à 40, niveaux L M Q H)
    const PAR = ['7,10,15,20,26,18,20,24,30,18,20,24,26,30,22,24,28,30,28,28,28,28,30,30,26,28,30,30,30,30,30,30,30,30,30,30,30,30,30,30',
      '10,16,26,18,24,16,18,22,22,26,30,22,22,24,24,28,28,26,26,26,26,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28',
      '13,22,18,26,18,24,18,22,20,24,28,26,24,20,30,24,28,28,26,30,28,30,30,30,30,28,30,30,30,30,30,30,30,30,30,30,30,30,30,30',
      '17,28,22,16,22,28,26,26,24,28,24,28,22,24,24,30,28,28,26,28,30,24,30,30,30,30,30,30,30,30,30,30,30,30,30,30,30,30,30,30'].map(l => l.split(',').map(Number));
    const BLOCS = ['1,1,1,1,1,2,2,2,2,4,4,4,4,4,6,6,6,6,7,8,8,9,9,10,12,12,12,13,14,15,16,17,18,19,19,20,21,22,24,25',
      '1,1,1,2,2,4,4,4,5,5,5,8,9,9,10,10,11,13,14,16,17,17,18,20,21,23,25,26,28,29,31,33,35,37,38,40,43,45,47,49',
      '1,1,2,2,4,4,6,6,8,8,8,10,12,16,12,17,16,18,21,20,23,23,25,27,29,34,34,35,38,40,43,45,48,51,53,56,59,62,65,68',
      '1,1,2,4,4,4,5,6,8,8,11,11,16,16,18,16,19,21,25,25,25,34,30,32,35,37,40,42,45,48,51,54,57,60,63,66,70,74,77,81'].map(l => l.split(',').map(Number));
    const ALNUM = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:';
    const alignements = v => { if (v === 1) return []; const n = Math.floor(v / 7) + 2, pas = v === 32 ? 26 : Math.ceil((v * 4 + 4) / (n * 2 - 2)) * 2, r = [6];
      for (let p = v * 4 + 10; r.length < n; p -= pas) r.splice(1, 0, p); return r; };
    const modulesBruts = v => { let r = (16 * v + 128) * v + 64; if (v >= 2) { const a = Math.floor(v / 7) + 2; r -= (25 * a - 10) * a - 55; if (v >= 7) r -= 36; } return r; };
    const capacite = (v, e) => Math.floor(modulesBruts(v) / 8) - PAR[e][v - 1] * BLOCS[e][v - 1];

    function segment(t) {
      if (/^\d+$/.test(t)) return { mode: 1, n: t.length, lon: [10, 12, 14], bits: b => { for (let i = 0; i < t.length; i += 3) { const s = t.substr(i, 3); b(parseInt(s, 10), s.length * 3 + 1); } }, taille: Math.ceil(t.length * 10 / 3) };
      if (/^[0-9A-Z $%*+\-.\/:]+$/.test(t)) return { mode: 2, n: t.length, lon: [9, 11, 13], taille: Math.ceil(t.length * 5.5), bits: b => { let i = 0; for (; i + 1 < t.length; i += 2) b(ALNUM.indexOf(t[i]) * 45 + ALNUM.indexOf(t[i + 1]), 11); if (i < t.length) b(ALNUM.indexOf(t[i]), 6); } };
      const o = utf8(t); return { mode: 4, n: o.length, lon: [8, 16, 16], taille: o.length * 8, bits: b => o.forEach(x => b(x, 8)) };
    }
    function penalite(M, n) {   // norme § 7.8.3
      let p = 0, noirs = 0; const fen = [1, 0, 1, 1, 1, 0, 1];
      for (let sens = 0; sens < 2; sens++) for (let i = 0; i < n; i++) {
        const l = new Array(n); for (let j = 0; j < n; j++) l[j] = sens ? M[j][i] : M[i][j];
        for (let j = 0, k; j < n; j = k) { k = j; while (k < n && l[k] === l[j]) k++; if (k - j >= 5) p += k - j - 2; }
        for (let j = 0; j + 7 <= n; j++) if (fen.every((f, k) => l[j + k] === f)) {
          const clair = (a, b) => { for (let k = a; k < b; k++) if (k >= 0 && k < n && l[k]) return false; return true; };
          if (clair(j - 4, j)) p += 40; if (clair(j + 7, j + 11)) p += 40; }
      }
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { noirs += M[y][x]; if (x && y && M[y][x] === M[y - 1][x] && M[y][x] === M[y][x - 1] && M[y][x] === M[y - 1][x - 1]) p += 3; }
      return p + Math.floor(Math.abs(noirs * 20 - n * n * 10) / (n * n)) * 10;
    }
    const MASQ = [(x, y) => (x + y) % 2, (x, y) => y % 2, x => x % 3, (x, y) => (x + y) % 3, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2,
      (x, y) => x * y % 2 + x * y % 3, (x, y) => (x * y % 2 + x * y % 3) % 2, (x, y) => ((x + y) % 2 + x * y % 3) % 2];

    /* o : { niveau: 'L'|'M'|'Q'|'H', monter: true (prend le niveau supérieur si la taille ne change pas), version: minimum, masque: 0 à 7 (essais seulement) } */
    return function (texte, o) {
      o = o || {}; if (!texte) throw new ErreurCode('Rien à encoder.');
      let e = NIV[o.niveau || 'H']; const s = segment(String(texte)); let v = Math.max(1, o.version || 1), besoin;
      for (; ; v++) { if (v > 40) throw new ErreurCode('Contenu trop long pour un QR code : raccourcis le texte ou baisse la correction.'); besoin = 4 + s.lon[v < 10 ? 0 : v < 27 ? 1 : 2] + bitsDe(s); if (besoin <= capacite(v, e) * 8 && s.n < Math.pow(2, s.lon[v < 10 ? 0 : v < 27 ? 1 : 2])) break; }
      if (o.monter !== false) while (e < 3 && besoin <= capacite(v, e + 1) * 8) e++;
      // flux de bits
      const cap = capacite(v, e), oct = []; let acc = 0, nb = 0;
      const b = (val, k) => { for (let i = k - 1; i >= 0; i--) { acc = acc << 1 | (val >>> i & 1); if (++nb === 8) { oct.push(acc); acc = nb = 0; } } };
      b(s.mode, 4); b(s.n, s.lon[v < 10 ? 0 : v < 27 ? 1 : 2]); s.bits(b);
      b(0, Math.min(4, cap * 8 - oct.length * 8 - nb)); if (nb) b(0, 8 - nb);
      for (let r = 0xEC; oct.length < cap; r ^= 0xEC ^ 0x11) oct.push(r);
      // blocs, correction, entrelacement
      const nbl = BLOCS[e][v - 1], ec = PAR[e][v - 1], brut = Math.floor(modulesBruts(v) / 8), courts = nbl - brut % nbl, lc = Math.floor(brut / nbl) - ec, bl = [];
      for (let i = 0, k = 0; i < nbl; i++) { const d = oct.slice(k, k += lc + (i < courts ? 0 : 1)); bl.push({ d, c: G.correction(d, ec, 0) }); }
      const suite = []; for (let i = 0; i <= lc; i++) bl.forEach(x => { if (i < x.d.length) suite.push(x.d[i]); }); for (let i = 0; i < ec; i++) bl.forEach(x => suite.push(x.c[i]));
      // matrice
      const n = v * 4 + 17, M = [], F = []; for (let y = 0; y < n; y++) { M.push(new Array(n).fill(0)); F.push(new Array(n).fill(0)); }
      const pose = (x, y, c) => { if (x >= 0 && y >= 0 && x < n && y < n) { M[y][x] = c ? 1 : 0; F[y][x] = 1; } };
      for (let i = 0; i < n; i++) { pose(6, i, i % 2 === 0); pose(i, 6, i % 2 === 0); }
      [[3, 3], [n - 4, 3], [3, n - 4]].forEach(([cx, cy]) => { for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const d = Math.max(Math.abs(dx), Math.abs(dy)); pose(cx + dx, cy + dy, d !== 2 && d !== 4); } });
      const al = alignements(v), der = al.length - 1;
      al.forEach((y, i) => al.forEach((x, j) => { if ((i === 0 && j === 0) || (i === 0 && j === der) || (i === der && j === 0)) return; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) pose(x + dx, y + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1); }));
      const format = m => { const d = BITS_NIV[e] << 3 | m; let r = d; for (let i = 0; i < 10; i++) r = r << 1 ^ (r >>> 9) * 0x537; const f = (d << 10 | r) ^ 0x5412, bit = i => f >>> i & 1;
        for (let i = 0; i <= 5; i++) pose(8, i, bit(i)); pose(8, 7, bit(6)); pose(8, 8, bit(7)); pose(7, 8, bit(8)); for (let i = 9; i < 15; i++) pose(14 - i, 8, bit(i));
        for (let i = 0; i < 8; i++) pose(n - 1 - i, 8, bit(i)); for (let i = 8; i < 15; i++) pose(8, n - 15 + i, bit(i)); pose(8, n - 8, 1); };
      format(0);
      if (v >= 7) { let r = v; for (let i = 0; i < 12; i++) r = r << 1 ^ (r >>> 11) * 0x1F25; const f = v << 12 | r; for (let i = 0; i < 18; i++) { const a = n - 11 + i % 3, c = Math.floor(i / 3), bit = f >>> i & 1; pose(a, c, bit); pose(c, a, bit); } }
      let k = 0; for (let d = n - 1; d >= 1; d -= 2) { if (d === 6) d = 5; for (let q = 0; q < n; q++) for (let j = 0; j < 2; j++) { const x = d - j, y = (d + 1 & 2) === 0 ? n - 1 - q : q; if (!F[y][x] && k < suite.length * 8) { M[y][x] = suite[k >>> 3] >>> (7 - (k & 7)) & 1; k++; } } }
      const masque = m => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!F[y][x] && MASQ[m](x, y) === 0) M[y][x] ^= 1; };
      let mieux = 0, min = Infinity; for (let m = 0; m < 8; m++) { if (o.masque != null && o.masque !== m) continue; masque(m); format(m); const p = penalite(M, n); if (p < min) { min = p; mieux = m; } masque(m); }
      masque(mieux); format(mieux);
      return { type: 'qr', n, m: n, marge: 4, version: v, niveau: 'LMQH'[e], octets: oct.length, noir: (x, y) => !!M[y][x] };
    };
    function bitsDe(s) { return s.mode === 1 ? Math.floor(s.n / 3) * 10 + [0, 4, 7][s.n % 3] : s.mode === 2 ? Math.floor(s.n / 2) * 11 + (s.n % 2) * 6 : s.n * 8; }
  })();
  Codes.encodeurs.qr = QR;
  /* Data Matrix ECC 200, ISO/IEC 16022. Carrés de 10 à 132 et rectangles
     (le 144, dont l'entrelacement est lu différemment selon les lecteurs, est écarté). Encodage ASCII (chiffres par paires), C40 ou octets : le plus court gagne. */
  const DM = (() => {
    const G = galois(0x12D);
    // [lignes, colonnes, lignes par région, colonnes par région, mots de données, mots de correction, blocs]
    const T = [[10, 10, 8, 8, 3, 5, 1], [12, 12, 10, 10, 5, 7, 1], [14, 14, 12, 12, 8, 10, 1], [16, 16, 14, 14, 12, 12, 1], [18, 18, 16, 16, 18, 14, 1], [20, 20, 18, 18, 22, 18, 1], [22, 22, 20, 20, 30, 20, 1], [24, 24, 22, 22, 36, 24, 1], [26, 26, 24, 24, 44, 28, 1],
      [32, 32, 14, 14, 62, 36, 1], [36, 36, 16, 16, 86, 42, 1], [40, 40, 18, 18, 114, 48, 1], [44, 44, 20, 20, 144, 56, 1], [48, 48, 22, 22, 174, 68, 1], [52, 52, 24, 24, 204, 84, 2], [64, 64, 14, 14, 280, 112, 2], [72, 72, 16, 16, 368, 144, 4], [80, 80, 18, 18, 456, 192, 4],
      [88, 88, 20, 20, 576, 224, 4], [96, 96, 22, 22, 696, 272, 4], [104, 104, 24, 24, 816, 336, 6], [120, 120, 18, 18, 1050, 408, 6], [132, 132, 20, 20, 1304, 496, 8]];
    const R = [[8, 18, 6, 16, 5, 7, 1], [8, 32, 6, 14, 10, 11, 1], [12, 26, 10, 24, 16, 14, 1], [12, 36, 10, 16, 22, 18, 1], [16, 36, 14, 16, 32, 24, 1], [16, 48, 14, 22, 49, 28, 1]];

    function ascii(t) { const o = []; for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); if (c > 255) return null; if (/^\d\d$/.test(t.substr(i, 2))) { o.push(130 + +t.substr(i, 2)); i++; } else if (c > 127) o.push(235, c - 127); else o.push(c + 1); } return o; }
    // C40 : majuscules, chiffres et espace, trois caractères pour deux mots. On ne l'utilise que pour ces textes-là, fin de message en ASCII.
    function c40(t) {
      if (!/^[0-9A-Z ]+$/.test(t) || t.length < 4) return null;
      const v = c => c === ' ' ? 3 : c <= '9' ? +c + 4 : c.charCodeAt(0) - 51, k = t.length - t.length % 3, o = [230];
      for (let i = 0; i < k; i += 3) { const x = 1600 * v(t[i]) + 40 * v(t[i + 1]) + v(t[i + 2]) + 1; o.push(x >> 8, x & 255); }
      o.push(254); return o.concat(ascii(t.slice(k)));
    }
    function octets(t) {
      let d = latin1(t); const tete = []; if (!d) { d = utf8(t); tete.push(241, 27); }   // ECI 26 : UTF-8
      const o = tete.concat(231), brouille = x => { const p = o.length + 1, r = 149 * p % 255 + 1, y = x + r; o.push(y > 255 ? y - 256 : y); };
      if (d.length < 250) brouille(d.length); else { brouille(Math.floor(d.length / 250) + 249); brouille(d.length % 250); }
      d.forEach(brouille); return o;
    }
    // Placement des modules, norme annexe F : diagonales de « L » (utah) et quatre cas de coin
    function placer(mots, nl, nc) {
      const A = new Array(nl * nc).fill(-1), mod = (l, c, k, b) => { if (l < 0) { l += nl; c += 4 - (nl + 4) % 8; } if (c < 0) { c += nc; l += 4 - (nc + 4) % 8; } A[l * nc + c] = mots[k] >> (8 - b) & 1; };
      const huit = (P, k) => P.forEach((p, i) => mod(p[0], p[1], k, i + 1));
      const utah = (l, c, k) => huit([[l - 2, c - 2], [l - 2, c - 1], [l - 1, c - 2], [l - 1, c - 1], [l - 1, c], [l, c - 2], [l, c - 1], [l, c]], k);
      let k = 0, l = 4, c = 0;
      do {
        if (l === nl && c === 0) huit([[nl - 1, 0], [nl - 1, 1], [nl - 1, 2], [0, nc - 2], [0, nc - 1], [1, nc - 1], [2, nc - 1], [3, nc - 1]], k++);
        if (l === nl - 2 && c === 0 && nc % 4) huit([[nl - 3, 0], [nl - 2, 0], [nl - 1, 0], [0, nc - 4], [0, nc - 3], [0, nc - 2], [0, nc - 1], [1, nc - 1]], k++);
        if (l === nl - 2 && c === 0 && nc % 8 === 4) huit([[nl - 3, 0], [nl - 2, 0], [nl - 1, 0], [0, nc - 2], [0, nc - 1], [1, nc - 1], [2, nc - 1], [3, nc - 1]], k++);
        if (l === nl + 4 && c === 2 && !(nc % 8)) huit([[nl - 1, 0], [nl - 1, nc - 1], [0, nc - 3], [0, nc - 2], [0, nc - 1], [1, nc - 3], [1, nc - 2], [1, nc - 1]], k++);
        do { if (l < nl && c >= 0 && A[l * nc + c] < 0) utah(l, c, k++); l -= 2; c += 2; } while (l >= 0 && c < nc);
        l += 1; c += 3;
        do { if (l >= 0 && c < nc && A[l * nc + c] < 0) utah(l, c, k++); l += 2; c -= 2; } while (l < nl && c >= 0);
        l += 3; c += 1;
      } while (l < nl || c < nc);
      if (A[nl * nc - 1] < 0) { A[nl * nc - 1] = A[nl * nc - nc - 2] = 1; }
      return A.map(x => x > 0 ? 1 : 0);
    }
    /* o : { rectangle: true } pour un code allongé (petites pièces, tranches) */
    return function (texte, o) {
      o = o || {}; texte = String(texte); if (!texte) throw new ErreurCode('Rien à encoder.');
      const d = [ascii(texte), c40(texte), octets(texte)].filter(x => x).sort((a, b) => a.length - b.length)[0];
      const f = (o.rectangle ? R : T).filter(t => t[4] >= d.length)[0];
      if (!f) throw new ErreurCode(o.rectangle ? 'Contenu trop long pour un Data Matrix rectangulaire : prends le carré.' : 'Contenu trop long pour un Data Matrix.');
      const [nl, nc, rl, rc, nd, ne, nb] = f, mots = d.slice();
      if (mots.length < nd) mots.push(129);
      while (mots.length < nd) { const p = mots.length + 1, x = 129 + 149 * p % 253 + 1; mots.push(x > 254 ? x - 254 : x); }
      const ec = new Array(ne), par = ne / nb;
      for (let i = 0; i < nb; i++) { const b = []; for (let j = i; j < nd; j += nb) b.push(mots[j]); G.correction(b, par, 1).forEach((x, j) => { ec[j * nb + i] = x; }); }
      const H = nl / (rl + 2), V = nc / (rc + 2), A = placer(mots.concat(ec), rl * H, rc * V);
      const noir = (x, y) => { const ly = y % (rl + 2), lx = x % (rc + 2);
        if (lx === 0 || ly === rl + 1) return true; if (ly === 0) return lx % 2 === 0; if (lx === rc + 1) return ly % 2 === 1;
        return !!A[(Math.floor(y / (rl + 2)) * rl + ly - 1) * rc * V + Math.floor(x / (rc + 2)) * rc + lx - 1]; };
      return { type: 'datamatrix', n: nc, m: nl, marge: 2, mots: d, noir };
    };
  })();
  Codes.encodeurs.datamatrix = DM;
  /* Codes à barres. Les motifs donnent les largeurs barre, espace, barre… */
  const etendre = l => { const o = []; let n = 1; for (const c of l) { for (let i = 0; i < +c; i++) o.push(n); n ^= 1; } return o; };

  const C128 = (() => {   // ISO/IEC 15417
    const P = ('212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212 112232 122132 122231 113222 123122 123221 223211 221132 221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 212123 212321 232121 111323 131123 131321 112313 132113 132311 211313 231113 231311 112133 112331 132131 113123 113321 133121 313121 211331 231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 214121 412121 111143 111341 131141 114113 114311 411113 411311 113141 114131 311141 411131 211412 211214 211232 2331112').split(' ');
    const DEB = { A: 103, B: 104, C: 105 }, VERS = { A: 101, B: 100, C: 99 };
    const val = (s, t, i) => { const c = t.charCodeAt(i);
      if (s === 'C') return /^\d\d$/.test(t.substr(i, 2)) ? [+t.substr(i, 2), 2] : null;
      if (s === 'B') return c >= 32 && c < 128 ? [c - 32, 1] : null;
      return c < 32 ? [c + 64, 1] : c < 96 ? [c - 32, 1] : null; };
    return function (t) {
      t = String(t); if (!t) throw new ErreurCode('Rien à encoder.');
      const mauvais = t.match(/[^\x00-\x7f]/); if (mauvais) throw new ErreurCode('Le Code 128 n\'accepte pas « ' + mauvais[0] + ' » : lettres sans accent, chiffres et signes courants seulement.');
      if (t.length > 80) throw new ErreurCode('Un Code 128 de plus de 80 caractères ne se lit plus : prends un QR code ou un Data Matrix.');
      // chemin le plus court entre les jeux A, B et C (programmation dynamique, depuis la fin)
      const S = ['B', 'C', 'A'], n = t.length, M = []; M[n] = { A: [0], B: [0], C: [0] };
      for (let i = n - 1; i >= 0; i--) { const m = {}; S.forEach(s => { const v = val(s, t, i); m[s] = v && M[i + v[1]] && M[i + v[1]][s] ? [1 + M[i + v[1]][s][0], null] : [Infinity]; });
        const b = S.slice().sort((x, y) => m[x][0] - m[y][0])[0]; S.forEach(s => { if (m[b][0] + 1 < m[s][0]) m[s] = [m[b][0] + 1, b]; }); M[i] = m; }
      let s = S.slice().sort((x, y) => M[0][x][0] - M[0][y][0])[0], i = 0; const o = [DEB[s]];
      while (i < n) { const c = M[i][s][1]; if (c) { o.push(VERS[c]); s = c; } const v = val(s, t, i); o.push(v[0]); i += v[1]; }
      o.push(o.reduce((a, x, k) => a + x * (k || 1), 0) % 103, 106);
      return { type: 'code128', barres: etendre(o.map(x => P[x]).join('')), marge: 10, texte: t };
    };
  })();
  Codes.encodeurs.code128 = C128;

  const cleEAN = t => (10 - Array.from(t.slice(0, 12)).reduce((s, c, i) => s + +c * (i % 2 ? 3 : 1), 0) % 10) % 10;
  Codes.cleEAN = cleEAN;
  Codes.encodeurs.ean13 = function (t) {   // ISO/IEC 15420
    t = String(t).replace(/[\s.-]/g, '');
    if (!/^\d{12,13}$/.test(t)) throw new ErreurCode('Un EAN-13 compte 12 chiffres, plus une clé calculée (13 en tout).');
    const cle = cleEAN(t); if (t.length === 13 && +t[12] !== cle) throw new ErreurCode('Clé fausse : le dernier chiffre devrait être ' + cle + ', pas ' + t[12] + '. Un chiffre est sans doute mal recopié.');
    t = t.slice(0, 12) + cle;
    const L = '3211 2221 2122 1411 1132 1231 1114 1312 1213 3112'.split(' '), PAR = 'LLLLLL LLGLGG LLGGLG LLGGGL LGLLGG LGGLLG LGGGLL LGLGLG LGLGGL LGGLGL'.split(' ')[+t[0]];
    const barres = [1, 0, 1], bits = (m, n) => { for (const c of m) { for (let i = 0; i < +c; i++) barres.push(n); n ^= 1; } };
    for (let i = 1; i <= 6; i++) bits(PAR[i - 1] === 'L' ? L[+t[i]] : Array.from(L[+t[i]]).reverse().join(''), 0);
    barres.push(0, 1, 0, 1, 0); for (let i = 7; i <= 12; i++) bits(L[+t[i]], 1); barres.push(1, 0, 1);
    return { type: 'ean13', barres, marge: 11, texte: t, gardes: [[0, 3], [45, 50], [92, 95]] };
  };
  /* Rendus : SVG et PNG à l'unité, PDF en planches. Les dimensions sont en millimètres : un code se juge à sa taille réelle. */
  const echap = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const r3 = n => +n.toFixed(3);

  /* Plan d'un code : rectangles noirs en mm, texte et logo. Sert aux trois rendus, qui donnent donc exactement la même chose.
     o : { largeur (mm, marge comprise), hauteur (mm, codes à barres), legende, couleur, fond, logo, logoPart } */
  function plan(code, o) {
    const rect = [], L = o.largeur || 30, textes = [];
    let H, mod, x0 = 0;
    if (code.barres) {
      const n = code.barres.length + 2 * code.marge; mod = L / n; H = o.hauteur || Math.max(8, L * .3);
      const bas = i => code.gardes && code.gardes.some(g => i >= g[0] && i < g[1]);
      for (let i = 0; i < code.barres.length;) { if (!code.barres[i]) { i++; continue; } let j = i; while (j < code.barres.length && code.barres[j] && bas(j) === bas(i)) j++; rect.push([(code.marge + i) * mod, 1, (j - i) * mod, H - 1 + (bas(i) ? 5 * mod : 0)]); i = j; }
      if (code.type === 'ean13') {   // chiffres dans les gardes, comme sur un produit
        const t = code.texte, c = mod * 9; textes.push({ t: t[0], x: code.marge * mod - 1.5 * mod, y: H + c * .95, c, a: 'end' });
        [[1, 24], [7, 71]].forEach(p => textes.push({ t: t.slice(p[0], p[0] + 6), x: (code.marge + p[1]) * mod, y: H + c * .95, c, a: 'middle', large: 40 * mod })); H += c + mod;
      }
    } else {
      mod = L / (code.n + 2 * code.marge); H = (code.m + 2 * code.marge) * mod; x0 = code.marge * mod;
      for (let y = 0; y < code.m; y++) for (let x = 0; x < code.n;) { if (!code.noir(x, y)) { x++; continue; } let k = x; while (k < code.n && code.noir(k, y)) k++; rect.push([x0 + x * mod, x0 + y * mod, (k - x) * mod, mod]); x = k; }
    }
    let logo = null;
    if (o.logo && code.type === 'qr') { const c = L * Math.min(.3, o.logoPart || .2); logo = { x: (L - c) / 2, y: (H - c) / 2, c }; }
    const leg = String(o.legende || '').trim();
    if (leg) {
      const c = Math.max(2, Math.min(4.2, L * .1)), max = Math.max(4, Math.floor(L * .94 / (c * .56))), l = [];
      leg.split(/\n/).forEach(p => { let s = ''; p.split(' ').forEach(m => { while (m.length > max) { if (s) { l.push(s); s = ''; } l.push(m.slice(0, max)); m = m.slice(max); } if ((s + ' ' + m).trim().length > max) { l.push(s); s = m; } else s = (s + ' ' + m).trim(); }); l.push(s); });
      const lignes = l.filter(x => x).slice(0, 3); let y = H + c * (code.barres ? 1.1 : .7); lignes.forEach(t => { textes.push({ t, x: L / 2, y, c, a: 'middle' }); y += c * 1.2; }); H = y - c * .6;
    }
    return { L, H, rect, textes, logo, module: mod };
  }

  Codes.svg = function (code, o) {
    o = o || {}; const p = plan(code, o), coul = o.couleur || '#000000', fond = o.fond || '#ffffff';
    return '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="' + r3(p.L) + 'mm" height="' + r3(p.H) + 'mm" viewBox="0 0 ' + r3(p.L) + ' ' + r3(p.H) + '">'
      + (fond === 'aucun' ? '' : '<rect width="100%" height="100%" fill="' + echap(fond) + '"/>')
      + '<path fill="' + echap(coul) + '" shape-rendering="crispEdges" d="' + p.rect.map(r => 'M' + r3(r[0]) + ' ' + r3(r[1]) + 'h' + r3(r[2]) + 'v' + r3(r[3]) + 'h-' + r3(r[2]) + 'z').join('') + '"/>'
      + (p.logo ? '<rect x="' + r3(p.logo.x) + '" y="' + r3(p.logo.y) + '" width="' + r3(p.logo.c) + '" height="' + r3(p.logo.c) + '" fill="' + echap(fond === 'aucun' ? '#ffffff' : fond) + '"/><image x="' + r3(p.logo.x + p.logo.c * .06) + '" y="' + r3(p.logo.y + p.logo.c * .06) + '" width="' + r3(p.logo.c * .88) + '" height="' + r3(p.logo.c * .88) + '" xlink:href="' + echap(o.logo) + '"/>' : '')
      + p.textes.map(t => '<text x="' + r3(t.x) + '" y="' + r3(t.y) + '" font-family="Helvetica,Arial,sans-serif" font-size="' + r3(t.c) + '" text-anchor="' + t.a + '"' + (t.large ? ' textLength="' + r3(t.large) + '"' : '') + ' fill="' + echap(coul) + '">' + echap(t.t) + '</text>').join('') + '</svg>';
  };

  /* Dessin sur un canvas. Chaque module occupe un nombre entier de points : aucun bord flou, donc une lecture sûre. */
  Codes.canvas = function (code, o, pxVise) {
    o = o || {}; const modules = code.barres ? code.barres.length + 2 * code.marge : code.n + 2 * code.marge, e = Math.max(1, Math.round((pxVise || 1000) / modules)), p = plan(code, Object.assign({}, o, { largeur: o.largeur || 30 })), k = modules * e / p.L;
    const c = document.createElement('canvas'); c.width = modules * e; c.height = Math.ceil(p.H * k); const g = c.getContext('2d');
    if (o.fond !== 'aucun') { g.fillStyle = o.fond || '#ffffff'; g.fillRect(0, 0, c.width, c.height); }
    g.fillStyle = o.couleur || '#000000'; p.rect.forEach(r => { const x = Math.round(r[0] * k), y = Math.round(r[1] * k); g.fillRect(x, y, Math.round((r[0] + r[2]) * k) - x, Math.round((r[1] + r[3]) * k) - y); });
    p.textes.forEach(t => { g.font = r3(t.c * k) + 'px Helvetica,Arial,sans-serif'; g.textAlign = t.a === 'middle' ? 'center' : t.a;
      if (t.large) { const n = t.t.length, pas = t.large * k / n; Array.from(t.t).forEach((ch, i) => g.fillText(ch, t.x * k - t.large * k / 2 + pas * (i + .5), t.y * k)); } else g.fillText(t.t, t.x * k, t.y * k, c.width * .98); });
    const fini = () => c;
    if (!p.logo) return Promise.resolve(c);
    return new Promise((ok, ko) => { const i = new Image(); i.onload = () => { const l = p.logo; g.fillStyle = o.fond && o.fond !== 'aucun' ? o.fond : '#ffffff'; g.fillRect(l.x * k, l.y * k, l.c * k, l.c * k);
      const b = l.c * .88 * k, r = Math.min(b / i.width, b / i.height), w = i.width * r, h = i.height * r; g.drawImage(i, (l.x + l.c / 2) * k - w / 2, (l.y + l.c / 2) * k - h / 2, w, h); ok(fini()); }; i.onerror = () => ko(new ErreurCode('Le logo n\'a pas pu être lu.')); i.src = o.logo; });
  };

  /* PDF vectoriel, écrit à la main : pas de bibliothèque, pas de réseau.
     etiquettes : [{ code, options }], f : { page:[L,H], cols, ligs, larg, haut, gauche, haute, pasX, pasY, reperes, depart } en mm. */
  Codes.FORMATS = [
    { id: 'a4-3x8', nom: 'A4 · 24 étiquettes 70 × 37 mm', page: [210, 297], cols: 3, ligs: 8, larg: 70, haut: 37, gauche: 0, haute: .5, pasX: 70, pasY: 37 },
    { id: 'a4-3x7', nom: 'A4 · 21 étiquettes 63,5 × 38,1 mm', page: [210, 297], cols: 3, ligs: 7, larg: 63.5, haut: 38.1, gauche: 7.2, haute: 15.1, pasX: 66, pasY: 38.1 },
    { id: 'a4-2x7', nom: 'A4 · 14 étiquettes 99,1 × 38,1 mm', page: [210, 297], cols: 2, ligs: 7, larg: 99.1, haut: 38.1, gauche: 4.7, haute: 15.1, pasX: 101.6, pasY: 38.1 },
    { id: 'a4-5x13', nom: 'A4 · 65 étiquettes 38,1 × 21,2 mm', page: [210, 297], cols: 5, ligs: 13, larg: 38.1, haut: 21.2, gauche: 4.7, haute: 10.7, pasX: 40.6, pasY: 21.2 },
    { id: 'unite', nom: 'Une étiquette par page (étiqueteuse)', perso: true }];
  Codes.pdf = function (etiquettes, f) {
    const PT = 72 / 25.4, pages = [], parPage = f.cols * f.ligs, n2 = v => +(v * PT).toFixed(2);
    const rgb = h => [1, 3, 5].map(i => +(parseInt(h.substr(i, 2), 16) / 255).toFixed(3)).join(' ');
    const win = { '€': '\\200', '…': '\\205', '’': '\\222', '‘': '\\221', '“': '\\223', '”': '\\224', '•': '\\225', '–': '\\226', '—': '\\227', 'œ': '\\234', 'Œ': '\\214' };
    const txt = s => Array.from(s).map(c => win[c] || (/[()\\]/.test(c) ? '\\' + c : c.charCodeAt(0) < 127 && c.charCodeAt(0) > 31 ? c : c.charCodeAt(0) < 256 && c.charCodeAt(0) > 159 ? '\\' + c.charCodeAt(0).toString(8) : '?')).join('');
    const HELV = { i: .222, l: .222, j: .222, ' ': .278, '.': .278, ',': .278, ':': .278, t: .278, f: .278, I: .278, '/': .278, r: .333, '-': .333, '(': .333, ')': .333, m: .833, M: .833, W: .944, w: .722, '@': 1.015 };
    const larg = (t, c) => Array.from(t).reduce((s, x) => s + (HELV[x] || (/[A-Z]/.test(x) ? .68 : .55)), 0) * c;
    let i = f.depart || 0;
    etiquettes.forEach(e => {
      const pg = Math.floor(i / parPage), k = i % parPage, cx = f.gauche + (k % f.cols) * f.pasX, cy = f.haute + Math.floor(k / f.cols) * f.pasY; i++;
      while (pages.length <= pg) pages.push([]);
      const o = Object.assign({}, e.options, { logo: null }); let p = plan(e.code, o);
      const m = 2, t = Math.min(1, (f.larg - m) / p.L, (f.haut - m) / p.H); if (t < 1) { p = plan(e.code, Object.assign({}, o, { largeur: p.L * t, hauteur: o.hauteur ? o.hauteur * t : undefined })); const t2 = Math.min(1, (f.haut - m) / p.H); if (t2 < 1) p = plan(e.code, Object.assign({}, o, { largeur: p.L * t2, hauteur: o.hauteur ? o.hauteur * t * t2 : undefined })); }
      e.module = p.module; const X = cx + (f.larg - p.L) / 2, Y = cy + (f.haut - p.H) / 2, yy = y => f.page[1] - Y - y, s = [];
      if (o.fond && o.fond !== 'aucun' && o.fond.toLowerCase() !== '#ffffff') s.push(rgb(o.fond) + ' rg ' + [n2(X), n2(yy(p.H)), n2(p.L), n2(p.H)].join(' ') + ' re f');
      s.push(rgb(o.couleur || '#000000') + ' rg'); p.rect.forEach(q => s.push([n2(X + q[0]), n2(yy(q[1] + q[3])), n2(q[2]), n2(q[3])].join(' ') + ' re')); s.push('f');
      p.textes.forEach(q => { const w = larg(q.t, q.c), x = q.a === 'middle' ? q.x - (q.large || w) / 2 : q.a === 'end' ? q.x - w : q.x; s.push('BT /F1 ' + n2(q.c) + ' Tf ' + (q.large ? n2((q.large - w) / q.t.length) + ' Tc ' : '0 Tc ') + n2(X + x) + ' ' + n2(yy(q.y)) + ' Td (' + txt(q.t) + ') Tj ET'); });
      if (f.reperes) { s.push('.6 G .2 w'); [[cx, cy], [cx + f.larg, cy], [cx, cy + f.haut], [cx + f.larg, cy + f.haut]].forEach(([a, b]) => s.push([n2(a - 1.5), n2(f.page[1] - b), 'm', n2(a + 1.5), n2(f.page[1] - b), 'l', n2(a), n2(f.page[1] - b - 1.5), 'm', n2(a), n2(f.page[1] - b + 1.5), 'l S'].join(' '))); }
      pages[pg].push(s.join('\n'));
    });
    if (!pages.length) pages.push([]);
    const obj = ['<</Type/Catalog/Pages 2 0 R/ViewerPreferences<</PrintScaling/None>>>>', '<</Type/Pages/Count ' + pages.length + '/Kids[' + pages.map((p, k) => (4 + 2 * k) + ' 0 R').join(' ') + ']>>', '<</Type/Font/Subtype/Type1/BaseFont/Helvetica/Encoding/WinAnsiEncoding>>'];
    pages.forEach((p, k) => { const c = p.join('\n'); obj.push('<</Type/Page/Parent 2 0 R/MediaBox[0 0 ' + n2(f.page[0]) + ' ' + n2(f.page[1]) + ']/Resources<</Font<</F1 3 0 R>>>>/Contents ' + (5 + 2 * k) + ' 0 R>>', '<</Length ' + c.length + '>>\nstream\n' + c + '\nendstream'); });
    let s = '%PDF-1.4\n'; const pos = obj.map((o, k) => { const q = s.length; s += (k + 1) + ' 0 obj\n' + o + '\nendobj\n'; return q; }), x = s.length;
    s += 'xref\n0 ' + (obj.length + 1) + '\n0000000000 65535 f \n' + pos.map(q => ('0000000000' + q).slice(-10) + ' 00000 n \n').join('') + 'trailer\n<</Size ' + (obj.length + 1) + '/Root 1 0 R>>\nstartxref\n' + x + '\n%%EOF';
    const u = new Uint8Array(s.length); for (let k = 0; k < s.length; k++) u[k] = s.charCodeAt(k); return u;
  };

  /* Ce qui gêne la lecture. Rend des phrases, les plus graves d'abord. */
  const lum = h => [1, 3, 5].map(i => { const v = parseInt(h.substr(i, 2), 16) / 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }).reduce((s, v, i) => s + v * [.2126, .7152, .0722][i], 0);
  Codes.conseils = function (code, o) {
    const l = [], p = plan(code, o), f = o.fond === 'aucun' ? '#ffffff' : o.fond || '#ffffff', a = lum(o.couleur || '#000000'), b = lum(f), k = (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
    if (a >= b) l.push('Code clair sur fond foncé : beaucoup de lecteurs ne le lisent pas. Inverse les couleurs.');
    else if (k < 4) l.push('Couleurs trop proches (contraste ' + k.toFixed(1).replace('.', ',') + '). Assombris le code ou éclaircis le fond.');
    const min = code.type === 'datamatrix' ? .25 : code.barres ? .19 : .35;
    if (p.module < min) l.push('Trop petit pour son contenu : chaque ' + (code.barres ? 'barre fine' : 'carré') + ' fait ' + p.module.toFixed(2).replace('.', ',') + ' mm. Vise au moins ' + Math.ceil(p.L * min / p.module) + ' mm de large' + (code.type === 'qr' && code.niveau !== 'L' ? ', ou baisse la correction' : '') + '.');
    if (o.logo && code.type === 'qr') { if (code.niveau !== 'H') l.push('Avec un logo, garde la correction élevée (H).'); if ((o.logoPart || .2) > .22) l.push('Logo trop grand : il cache une partie du code.'); }
    if (code.type === 'qr' && code.version > 25) l.push('Code très dense : il demandera un bon téléphone et une impression nette.');
    if (o.fond === 'aucun') l.push('Sans fond, pose le code sur une surface claire et unie.');
    return l;
  };
  /* Contenus : un formulaire par usage, et la phrase normalisée qui va dans le code. */
  const propre = s => String(s == null ? '' : s).trim(), lignes = s => propre(s).split(/\n/).map(propre).filter(x => x);
  const wifi = s => propre(s).replace(/([\\;,:"])/g, '\\$1');
  const vc = s => propre(s).replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1');
  const dateICS = s => { const m = /^(\d{4})-(\d\d)-(\d\d)(?:T(\d\d):(\d\d))?/.exec(s || ''); return m ? m[1] + m[2] + m[3] + (m[4] ? 'T' + m[4] + m[5] + '00' : '') : ''; };
  const exige = (v, q) => { if (!propre(v)) throw new ErreurCode('Il manque : ' + q + '.'); return propre(v); };
  function ibanJuste(i) { i = i.slice(4) + i.slice(0, 4); let r = 0; for (const c of i) { const v = c >= 'A' ? String(c.charCodeAt(0) - 55) : c; for (const d of v) r = (r * 10 + +d) % 97; } return r === 1; }
  const T = (id, nom, plus) => Object.assign({ id, nom }, plus);
  Codes.CONTENUS = [
    { id: 'texte', nom: 'Texte', ico: 'T', champs: [T('t', 'Texte', { long: 1, ex: 'PIÈCE 0042 · lot 7' })], faire: c => exige(c.t, 'le texte'), titre: c => c.t },
    { id: 'url', nom: 'Adresse web', ico: '🌐', champs: [T('u', 'Adresse', { mode: 'url', ex: 'exemple.fr/notice' })], faire: c => { const u = exige(c.u, 'l\'adresse'); return /^[a-z][a-z0-9+.-]*:/i.test(u) ? u : 'https://' + u; }, titre: c => c.u },
    { id: 'ref', nom: 'Référence interne', ico: '🔧', champs: [T('g', 'De quoi s\'agit-il ?', { choix: [['piece', 'Pièce'], ['machine', 'Machine'], ['benne', 'Benne'], ['conteneur', 'Conteneur'], ['affaire', 'Affaire']] }), T('r', 'Référence', { ex: 'A15-0042' }), T('d', 'Désignation (facultatif)', { ex: 'Bride tournée Ø 120' })],
      faire: c => 'utillage:' + (c.g || 'piece') + '/' + encodeURIComponent(exige(c.r, 'la référence')).replace(/%20/g, '+') + (propre(c.d) ? '?d=' + encodeURIComponent(propre(c.d)).replace(/%20/g, '+') : ''), titre: c => c.r, legende: c => propre(c.r) + (propre(c.d) ? '\n' + propre(c.d) : '') },
    { id: 'wifi', nom: 'Wi-Fi', ico: '📶', champs: [T('s', 'Nom du réseau', { ex: 'Atelier' }), T('p', 'Mot de passe', { secret: 1 }), T('k', 'Sécurité', { choix: [['WPA', 'WPA / WPA2 / WPA3'], ['WEP', 'WEP (ancien)'], ['nopass', 'Réseau ouvert']] }), T('h', 'Réseau masqué', { case: 1 })],
      faire: c => { const k = c.k || 'WPA', s = wifi(exige(c.s, 'le nom du réseau')); if (k !== 'nopass') exige(c.p, 'le mot de passe'); return 'WIFI:T:' + k + ';S:' + s + ';' + (k === 'nopass' ? '' : 'P:' + String(c.p).replace(/([\\;,:"])/g, '\\$1') + ';') + (c.h ? 'H:true;' : '') + ';'; }, titre: c => c.s },
    { id: 'contact', nom: 'Contact', ico: '👤', champs: [T('p', 'Prénom'), T('n', 'Nom'), T('o', 'Société'), T('f', 'Fonction'), T('tel', 'Téléphones, un par ligne', { long: 1, mode: 'tel' }), T('mail', 'Adresses e-mail, une par ligne', { long: 1, mode: 'email' }), T('adr', 'Adresses postales, une par ligne', { long: 1, ex: '12 rue des Lilas, 91000 Évry' }), T('url', 'Liens, un par ligne', { long: 1, mode: 'url' }), T('b', 'Anniversaire', { date: 1 }), T('img', 'Lien vers la photo', { mode: 'url', aide: 'Une photo intégrée ne tient pas dans un QR code lisible : on met son adresse.' }), T('note', 'Note', { long: 1 })],
      faire: c => { if (!propre(c.p) && !propre(c.n) && !propre(c.o)) throw new ErreurCode('Il manque : un nom, un prénom ou une société.');
        const l = ['BEGIN:VCARD', 'VERSION:3.0', 'N:' + vc(c.n) + ';' + vc(c.p) + ';;;', 'FN:' + vc([propre(c.p), propre(c.n)].filter(x => x).join(' ') || c.o)];
        if (propre(c.o)) l.push('ORG:' + vc(c.o)); if (propre(c.f)) l.push('TITLE:' + vc(c.f)); lignes(c.tel).forEach(t => { const n = t.replace(/[^\d+]/g, ''); l.push('TEL;TYPE=' + (/^(0|\+33)[67]/.test(n) ? 'CELL' : 'VOICE') + ':' + n); }); lignes(c.mail).forEach(m => l.push('EMAIL:' + m));
        lignes(c.adr).forEach(a => { const m = /^(.*?)[, ]+(\d{5})\s+(.+)$/.exec(a); l.push('ADR:;;' + (m ? vc(m[1]) + ';' + vc(m[3]) + ';;' + m[2] + ';' : vc(a) + ';;;;')); }); lignes(c.url).forEach(u => l.push('URL:' + (/^[a-z]+:/i.test(u) ? u : 'https://' + u)));
        if (propre(c.b)) l.push('BDAY:' + c.b); if (propre(c.img)) l.push('PHOTO;VALUE=uri:' + propre(c.img)); if (propre(c.note)) l.push('NOTE:' + vc(c.note)); return l.concat('END:VCARD').join('\n'); }, titre: c => [propre(c.p), propre(c.n)].filter(x => x).join(' ') || c.o },
    { id: 'tel', nom: 'Téléphone', ico: '📞', champs: [T('n', 'Numéro', { mode: 'tel', ex: '01 23 45 67 89' })], faire: c => 'tel:' + exige(c.n, 'le numéro').replace(/[^\d+*#]/g, ''), titre: c => c.n },
    { id: 'sms', nom: 'SMS', ico: '💬', champs: [T('n', 'Numéro', { mode: 'tel' }), T('m', 'Message', { long: 1 })], faire: c => 'SMSTO:' + exige(c.n, 'le numéro').replace(/[^\d+]/g, '') + ':' + propre(c.m), titre: c => c.n },
    { id: 'mail', nom: 'E-mail', ico: '✉️', champs: [T('a', 'Adresse', { mode: 'email' }), T('s', 'Objet'), T('m', 'Message', { long: 1 })], faire: c => { const q = [['subject', c.s], ['body', c.m]].filter(x => propre(x[1])).map(x => x[0] + '=' + encodeURIComponent(propre(x[1]))).join('&'); return 'mailto:' + exige(c.a, 'l\'adresse') + (q ? '?' + q : ''); }, titre: c => c.a },
    { id: 'geo', nom: 'Position', ico: '📍', champs: [T('la', 'Latitude', { nombre: 1, ex: '48,6367' }), T('lo', 'Longitude', { nombre: 1, ex: '2,2453' })], faire: c => { const a = +String(exige(c.la, 'la latitude')).replace(',', '.'), o = +String(exige(c.lo, 'la longitude')).replace(',', '.'); if (!(Math.abs(a) <= 90 && Math.abs(o) <= 180)) throw new ErreurCode('Latitude entre -90 et 90, longitude entre -180 et 180.'); return 'geo:' + a + ',' + o; }, titre: c => c.la + ' ; ' + c.lo },
    { id: 'agenda', nom: 'Rendez-vous', ico: '📅', champs: [T('t', 'Titre'), T('d', 'Début', { moment: 1 }), T('f', 'Fin', { moment: 1 }), T('l', 'Lieu'), T('n', 'Note', { long: 1 })], faire: c => { const d = dateICS(exige(c.d, 'le début')), f = dateICS(c.f); if (f && f < d) throw new ErreurCode('La fin est avant le début.'); return ['BEGIN:VEVENT', 'SUMMARY:' + vc(exige(c.t, 'le titre')), 'DTSTART:' + d].concat(f ? ['DTEND:' + f] : [], propre(c.l) ? ['LOCATION:' + vc(c.l)] : [], propre(c.n) ? ['DESCRIPTION:' + vc(c.n)] : [], 'END:VEVENT').join('\n'); }, titre: c => c.t },
    { id: 'sepa', nom: 'Virement', ico: '€', champs: [T('n', 'Bénéficiaire'), T('i', 'IBAN'), T('b', 'BIC (facultatif)'), T('m', 'Montant en euros', { nombre: 1 }), T('r', 'Motif')], max: 'M', faire: c => {
      const n = exige(c.n, 'le bénéficiaire').slice(0, 70), i = exige(c.i, 'l\'IBAN').replace(/\s/g, '').toUpperCase(); if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(i) || !ibanJuste(i)) throw new ErreurCode('IBAN faux : un caractère est sans doute mal recopié.');
      let m = ''; if (propre(c.m)) { const v = +String(c.m).replace(/\s/g, '').replace(',', '.'); if (!(v >= .01 && v <= 999999999.99)) throw new ErreurCode('Montant illisible.'); m = 'EUR' + v.toFixed(2); }
      return ['BCD', '002', '1', 'SCT', propre(c.b).replace(/\s/g, '').toUpperCase(), n, i, m, '', '', propre(c.r).slice(0, 140)].join('\n').replace(/\n+$/, ''); }, titre: c => c.n }];
  Codes.contenu = id => Codes.CONTENUS.filter(c => c.id === id)[0];

  /* Reconnaît un texte lu : { genre, nom, resume, ouvrir } */
  Codes.reconnaitre = function (t) {
    const un = (g, n, r, o) => ({ genre: g, nom: n, resume: r, ouvrir: o || '' }), ch = k => { const m = new RegExp('(?:^|\\n)' + k + '[^:\\n]*:([^\\n\\r]*)', 'i').exec(t); return m ? m[1].replace(/\\n/g, '\n').replace(/\\([,;\\])/g, '$1') : ''; };
    if (/^https?:/i.test(t)) return un('url', 'Adresse web', t, t);
    if (/^utillage:/i.test(t)) { const m = /^utillage:([^/]+)\/([^?]*)(?:\?d=(.*))?/i.exec(t), d = s => { try { return decodeURIComponent((s || '').replace(/\+/g, ' ')); } catch (e) { return s; } }; return m ? un('ref', 'Référence interne', m[1] + ' ' + d(m[2]) + (m[3] ? ' · ' + d(m[3]) : '')) : un('texte', 'Texte', t); }
    if (/^WIFI:/i.test(t)) { const v = k => { const m = new RegExp('[:;]' + k + ':((?:\\\\.|[^;\\\\])*)').exec(t); return m ? m[1].replace(/\\(.)/g, '$1') : ''; }; return un('wifi', 'Wi-Fi', 'Réseau ' + v('S') + (v('P') ? '\nMot de passe ' + v('P') : '\nRéseau ouvert')); }
    if (/^BEGIN:VCARD/i.test(t)) return un('contact', 'Contact', [ch('FN'), ch('ORG'), ch('TEL'), ch('EMAIL')].filter(x => x).join('\n'));
    if (/^BEGIN:VEVENT/i.test(t)) return un('agenda', 'Rendez-vous', [ch('SUMMARY'), ch('DTSTART'), ch('LOCATION')].filter(x => x).join('\n'));
    if (/^BCD\r?\n/.test(t)) { const l = t.split(/\r?\n/); return un('sepa', 'Virement', [l[5], l[6], (l[7] || '').replace('EUR', '') + ' €', l[10]].filter(x => x && x !== ' €').join('\n')); }
    if (/^tel:/i.test(t)) return un('tel', 'Téléphone', t.slice(4), t); if (/^sms(to)?:/i.test(t)) return un('sms', 'SMS', t.replace(/^sms(to)?:/i, '').replace(':', '\n')); if (/^mailto:/i.test(t)) return un('mail', 'E-mail', t.slice(7).split('?')[0], t); if (/^geo:/i.test(t)) return un('geo', 'Position', t.slice(4), t);
    return un('texte', 'Texte', t);
  };

  /* Série : une ligne par code, « contenu ; légende ; copies ». Accepte le copier-coller d'un tableur et les CSV. */
  Codes.serie = function (texte) {
    const l = String(texte || '').replace(/^\ufeff/, '').split(/\r?\n/).filter(x => x.trim()), sep = l.some(x => x.indexOf('\t') >= 0) ? '\t' : l.some(x => x.indexOf(';') >= 0) ? ';' : null;
    const couper = x => { if (!sep) return [x]; const o = []; let s = '', q = false; for (let i = 0; i < x.length; i++) { const c = x[i]; if (c === '"') { if (q && x[i + 1] === '"') { s += '"'; i++; } else if (q || !s) q = !q; else s += c; } else if (c === sep && !q) { o.push(s); s = ''; } else s += c; } return o.concat(s); };
    const r = l.map((x, i) => { const c = couper(x).map(propre), n = parseInt(c[2], 10); return { ligne: i + 1, contenu: c[0], legende: c[1] || '', copies: n > 0 ? Math.min(n, 500) : 1 }; });
    if (r.length > 1 && /^(contenu|code|r[ée]f(érence|erence)?|texte)$/i.test(r[0].contenu)) r.shift();   // ligne de titres
    return r.filter(x => x.contenu);
  };
  /* L'écran. Codes.monter(element, hote) : tout ce qui touche au téléphone passe par « hote » (voir docs/PONT.md). */
  const CSS_CODES = `
.cq{color:var(--cq-fg);font-size:16px;line-height:1.4;--cq-fg:var(--fg,#2b2726);--cq-doux:var(--muted,#6f6965);--cq-carte:var(--card,#fff);--cq-trait:var(--line,#d9d4d1);--cq-champ:var(--field,#f8f6f5);--cq-acc:var(--red,#b8322b);--cq-sur:var(--on-red,#fff);--cq-mal:var(--bad,#b8322b)}
.cq *{box-sizing:border-box}.cq [hidden]{display:none!important}
.cq button{font:inherit;color:inherit;background:none;border:0;padding:0;margin:0;cursor:pointer;-webkit-tap-highlight-color:transparent}
.cq button:focus,.cq input:focus,.cq textarea:focus,.cq select:focus{outline:2px solid var(--cq-acc);outline-offset:1px}
.cq-ong{display:flex;border-bottom:1px solid var(--cq-trait);margin-bottom:14px}
.cq .cq-ong button{flex:1 1 auto;min-width:44px;min-height:46px;padding:0 4px;font-weight:600;font-size:15px;color:var(--cq-doux);border-bottom:3px solid transparent}
.cq .cq-ong button[aria-selected=true]{color:var(--cq-fg);border-color:var(--cq-acc)}
.cq-deux{display:block}
.cq-types{display:grid;grid-template-columns:repeat(auto-fill,minmax(92px,1fr));grid-gap:6px;margin:0 0 14px}
.cq .cq-types button{min-height:60px;border:1px solid var(--cq-trait);border-radius:10px;background:var(--cq-carte);font-size:13px;line-height:1.15;padding:6px 4px;display:flex;flex-direction:column;align-items:center;justify-content:center;touch-action:pan-y;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
.cq-types svg{width:22px;height:22px;margin-bottom:4px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
.cq .cq-types button[aria-pressed=true]{border:2px solid var(--cq-acc);padding:5px 3px;font-weight:700}
.cq .cq-types button.cq-pris{opacity:.45}
.cq .cq-types button.cq-cible{box-shadow:-4px 0 0 var(--cq-acc)}
.cq label.cq-c{display:block;margin:0 0 12px}.cq label.cq-c>span{display:block;font-size:14px;color:var(--cq-doux);margin:0 0 4px}
.cq input[type=text],.cq input[type=date],.cq input[type=datetime-local],.cq input[type=password],.cq textarea,.cq select{display:block;width:100%;min-width:0;min-height:46px;font:inherit;font-size:16px;color:var(--cq-fg);background:var(--cq-champ);border:1px solid var(--cq-trait);border-radius:10px;padding:10px 12px;margin:0}
.cq textarea{min-height:74px;resize:vertical}.cq small{display:block;font-size:13px;color:var(--cq-doux);margin-top:4px}
.cq-case{display:flex;align-items:center;min-height:44px;margin:0 0 8px}.cq-case input{accent-color:var(--cq-acc);width:22px;height:22px;margin:0 10px 0 0;flex:none}
.cq-seg{display:flex;border:1px solid var(--cq-trait);border-radius:10px;overflow:hidden;margin:0 0 12px}
.cq .cq-seg button{flex:1 1 auto;min-width:44px;min-height:44px;font-size:13.5px;padding:0 3px;line-height:1.1;border-left:1px solid var(--cq-trait)}.cq .cq-seg button:first-child{border-left:0}
.cq .cq-seg button[aria-pressed=true]{background:var(--cq-fg);color:var(--cq-carte);font-weight:700}
.cq .cq-seg button:disabled{opacity:.4;text-decoration:line-through}
.cq-vue{background:#fff;border:1px solid var(--cq-trait);border-radius:12px;padding:10px;text-align:center;margin:0 0 10px;min-height:150px;display:flex;align-items:center;justify-content:center;color:#5d5754}
.cq-vue svg{max-width:100%;max-height:46vh;width:230px;height:auto;display:block}.cq-vue.cq-large svg{width:100%}
.cq-fiche{font-size:14px;color:var(--cq-doux);margin:0 0 10px;font-variant-numeric:tabular-nums}
.cq-avis{border-left:4px solid var(--cq-mal);background:var(--cq-champ);padding:9px 12px;margin:0 0 10px;font-size:15px;border-radius:0 8px 8px 0}
.cq-avis b{display:block}
.cq-sorties{display:grid;grid-template-columns:repeat(2,1fr);grid-gap:8px;margin:0 0 16px}
.cq-sorties button:first-child:nth-last-child(odd){grid-column:1/-1}
.cq .cq-b{min-height:48px;border-radius:10px;border:1px solid var(--cq-trait);background:var(--cq-carte);font-weight:600;font-size:15px;padding:0 12px;text-align:center}
.cq .cq-b.cq-p{background:var(--cq-acc);border-color:var(--cq-acc);color:var(--cq-sur)}.cq .cq-b:disabled{opacity:.45}.cq .cq-plein{width:100%;margin:0 0 12px}
.cq details{border-top:1px solid var(--cq-trait);margin:0 0 12px}.cq summary{min-height:48px;display:flex;align-items:center;font-weight:600;cursor:pointer;list-style:none}
.cq summary::-webkit-details-marker{display:none}.cq summary:before{content:"+";width:24px;font-size:20px;font-weight:400}.cq details[open] summary:before{content:"–"}
.cq-rang{display:flex;margin:0 -5px}.cq-rang>*{flex:1 1 0;min-width:0;margin-left:5px!important;margin-right:5px!important}
.cq input[type=color]{width:100%;height:46px;padding:4px;border:1px solid var(--cq-trait);border-radius:10px;background:var(--cq-champ)}
.cq-l{list-style:none;margin:0;padding:0}.cq-l li{display:flex;align-items:center;border-bottom:1px solid var(--cq-trait)}
.cq .cq-l .cq-o{flex:1;min-width:0;display:flex;align-items:center;text-align:left;min-height:64px;padding:8px 0}
.cq-mini{width:48px;height:48px;flex:none;background:#fff;border:1px solid var(--cq-trait);border-radius:6px;margin-right:12px;display:flex;align-items:center;justify-content:center;overflow:hidden}.cq-mini svg{width:44px;height:auto;max-height:44px}
.cq-o span.cq-t{flex:1;min-width:0}.cq-o b,.cq-o small{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cq .cq-x{width:44px;height:44px;flex:none;font-size:22px;color:var(--cq-doux)}
.cq-vide{color:var(--cq-doux);padding:18px 0}
.cq-res{border:1px solid var(--cq-trait);border-radius:12px;padding:14px;background:var(--cq-carte);margin:12px 0}.cq-res h3{margin:0 0 6px;font-size:17px}
.cq-res p{margin:0 0 12px;white-space:pre-wrap;overflow-wrap:break-word;word-break:break-word}
.cq-photo{max-width:100%;max-height:34vh;border-radius:10px;display:block;margin:0 auto 12px}
.cq-info{position:fixed;left:12px;right:12px;bottom:18px;z-index:60;background:#2b2726;color:#fff;border-radius:12px;padding:12px 14px;display:flex;align-items:center;max-width:520px;margin:0 auto;box-shadow:0 6px 24px rgba(0,0,0,.35)}
.cq-info span{flex:1}.cq .cq-info button{min-height:44px;padding:0 12px;font-weight:700;color:#ffd0cc}
@media(min-width:820px){.cq-deux{display:grid;grid-template-columns:minmax(0,1fr) 340px;grid-gap:28px;align-items:start}.cq-droite{position:sticky;top:12px}}
@media(max-width:359px){.cq .cq-ong button{font-size:13.5px}.cq-types{grid-template-columns:repeat(3,1fr)}.cq .cq-seg button{font-size:13px}}`;
  const ICO = { texte: 'M5 6h14M12 6v13', url: 'M12 3a9 9 0 100 18 9 9 0 000-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18', ref: 'M4 4h7l9 9-7 7-9-9zM8 8h.01', wifi: 'M3 9c5-5 13-5 18 0M6.5 12.5c3-3 8-3 11 0M10 16c1-1 3-1 4 0M12 19h.01', contact: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 20c1-5 15-5 16 0', tel: 'M6 3h3l2 5-2 2c1 2 3 4 5 5l2-2 5 2v3c0 2-2 3-4 2C10 18 5 12 4 6c0-2 1-3 2-3z', sms: 'M4 5h16v11H10l-5 4v-4H4z', mail: 'M3 6h18v13H3zM3 7l9 7 9-7', geo: 'M12 21c-5-6-7-9-7-12a7 7 0 0114 0c0 3-2 6-7 12zM12 11a2 2 0 100-4 2 2 0 000 4z', agenda: 'M4 6h16v14H4zM4 10h16M8 3v5M16 3v5', sepa: 'M18 7a6 6 0 100 10M4 10.5h9M4 13.5h9' };
  const SORTES = [['qr', 'QR'], ['datamatrix', 'Data Matrix'], ['code128', 'Code 128'], ['ean13', 'EAN-13']];
  const NOMS = { qr: 'QR code', datamatrix: 'Data Matrix', code128: 'Code 128', ean13: 'EAN-13' };
  const fr = (n, d) => n.toFixed(d == null ? 1 : d).replace(/\.0+$/, '').replace('.', ',');
  const nombre = s => { const v = parseFloat(String(s).replace(/\s/g, '').replace(',', '.')); return isFinite(v) ? v : NaN; };

  /* Réunit contenu + réglages en un code. Seule porte d'entrée : écran, série et historique passent tous par ici. */
  Codes.fabriquer = function (d) {
    const c = Codes.contenu(d.contenu), v = d.valeurs || {}; let t;
    if (d.sorte === 'ean13') t = v.t; else if (d.sorte === 'code128' && d.contenu === 'ref') t = exige(v.r, 'la référence'); else t = c.faire(v);
    const niveau = c.max && 'LMQH'.indexOf(d.niveau) > 'LMQH'.indexOf(c.max) ? c.max : d.niveau;   // le virement SEPA impose la correction M
    const code = Codes.encodeurs[d.sorte](t, d.sorte === 'qr' ? { niveau: niveau || 'H', monter: !c.max } : {}); code.contenu = t; return code;
  };
  Codes.optionsDe = (d, leg) => ({ largeur: Math.max(5, Math.min(600, nombre(d.largeur) || 30)), hauteur: d.sorte === 'code128' || d.sorte === 'ean13' ? Math.max(4, nombre(d.hauteur) || 12) : 0, legende: leg, couleur: d.couleur, fond: d.fond, logo: d.logo || null, logoPart: (+d.logoPart || 20) / 100 });

  Codes.monter = function (racine, hote) {
    const H = Object.assign({
      lire: k => { try { return localStorage.getItem('codes.' + k); } catch (e) { return null; } },
      ecrire: (k, v) => { try { localStorage.setItem('codes.' + k, v); return true; } catch (e) { return false; } },
      fichier: (nom, mime, oct) => { const u = URL.createObjectURL(new Blob([oct], { type: mime })), a = document.createElement('a'); a.href = u; a.download = nom; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 20000); return nom + ' enregistré'; },
      copier: t => navigator.clipboard.writeText(t), ouvrir: u => { window.open(u, '_blank', 'noopener'); }, lecteur: null, copierImage: null, imprimer: null, partager: null, ouvrirRef: null, exemple: null
    }, hote || {});
    const lireJ = (k, d) => { try { const v = JSON.parse(H.lire(k)); return v == null ? d : v; } catch (e) { return d; } }, ecrireJ = (k, v) => H.ecrire(k, JSON.stringify(v));
    const DEFAUT = { contenu: 'texte', valeurs: {}, sorte: 'qr', niveau: 'H', largeur: '30', hauteur: '12', leg: 'auto', legende: '', couleur: '#000000', fond: '#ffffff', logo: '', logoPart: 20 };
    let D = Object.assign({}, DEFAUT, lireJ('reglages', {}), { valeurs: {} }), ong = 'faire', histo = lireJ('historique', []), ordre = lireJ('ordre', []), saisies = {}, code = null, erreur = '', idOuvert = null;
    let S = Object.assign({ texte: '', format: 'a4-3x8', depart: '0', reperes: false, l: '50', h: '30', sorte: 'qr', largeur: '25', niveau: 'H', legende: true }, lireJ('serie', {})), lu = null;
    if (!document.getElementById('cq-css')) { const s = document.createElement('style'); s.id = 'cq-css'; s.textContent = CSS_CODES; document.head.appendChild(s); }
    racine.innerHTML = ''; const R = document.createElement('div'); R.className = 'cq'; racine.appendChild(R); const q = s => R.querySelector(s), e = echap;
    const info = (t, btn, f) => { const a = q('.cq-info'); if (a) a.remove(); const d = document.createElement('div'); d.className = 'cq-info'; d.setAttribute('role', 'status'); d.innerHTML = '<span>' + e(t) + '</span>' + (btn ? '<button type="button">' + e(btn) + '</button>' : ''); if (btn) d.lastChild.onclick = () => { d.remove(); f(); }; R.appendChild(d); setTimeout(() => d.remove(), btn ? 7000 : 3500); };
    const legende = d => { const c = Codes.contenu(d.contenu), v = d.valeurs || {}; return d.leg === 'non' ? '' : d.leg === 'perso' ? d.legende : d.sorte === 'ean13' ? '' : propre(c.legende ? c.legende(v) : c.titre(v)).split('\n').slice(0, 2).join('\n').slice(0, 90); };
    const titre = d => propre(Codes.contenu(d.contenu).titre(d.valeurs || {})).split('\n')[0] || propre((d.valeurs || {}).r) || 'Sans titre';
    const nomFic = (d, x) => ((d.sorte + '-' + titre(d)).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48) || 'code') + '.' + x;
    const octets = s => new Uint8Array(utf8(s)), ordonnes = () => { const l = Codes.CONTENUS.slice(), p = i => { const k = ordre.indexOf(i.id); return k < 0 ? 99 : k; }; return l.map((c, i) => [p(c), i, c]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(x => x[2]); };
    const seg = (n, l, v, non) => '<div class="cq-seg" role="group" data-seg="' + n + '">' + l.map(o => '<button type="button" data-v="' + o[0] + '" aria-pressed="' + (v === o[0]) + '"' + (non && non(o[0]) ? ' disabled' : '') + '>' + e(o[1]) + '</button>').join('') + '</div>';

    function champ(c, v) {
      const at = ' data-k="' + c.id + '"', ph = c.ex ? ' placeholder="' + e(c.ex) + '"' : '';
      if (c.case) return '<label class="cq-case"><input type="checkbox"' + at + (v ? ' checked' : '') + '>' + e(c.nom) + '</label>';
      const t = c.choix ? '<select' + at + '>' + c.choix.map(o => '<option value="' + o[0] + '"' + (v === o[0] ? ' selected' : '') + '>' + e(o[1]) + '</option>').join('') + '</select>'
        : c.long ? '<textarea rows="2"' + at + ph + (c.mode ? ' inputmode="' + c.mode + '"' : '') + '>' + e(v || '') + '</textarea>'
          : '<input type="' + (c.date ? 'date' : c.moment ? 'datetime-local' : 'text') + '"' + at + ph + (c.mode ? ' inputmode="' + c.mode + '"' : c.nombre ? ' inputmode="decimal"' : '') + ' autocomplete="off" autocapitalize="' + (c.mode || c.secret ? 'none' : 'sentences') + '" value="' + e(v || '') + '">';
      return '<label class="cq-c"><span>' + e(c.nom) + '</span>' + t + (c.aide ? '<small>' + e(c.aide) + '</small>' : '') + '</label>';
    }
    const impossible = s => (s === 'ean13' && D.contenu !== 'texte') || (s === 'code128' && D.contenu !== 'texte' && D.contenu !== 'ref') || (s === 'datamatrix' && D.contenu === 'sepa');

    function vueFaire() {
      const c = Codes.contenu(D.contenu), barre = D.sorte === 'code128' || D.sorte === 'ean13';
      if (impossible(D.sorte)) D.sorte = 'qr';
      return '<div class="cq-deux"><div><div class="cq-types" role="group" aria-label="Contenu du code">' + ordonnes().map(x => '<button type="button" data-type="' + x.id + '" aria-pressed="' + (x.id === D.contenu) + '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + ICO[x.id] + '"/></svg>' + e(x.nom) + '</button>').join('') + '</div>'
        + '<div data-form>' + (D.sorte === 'ean13' ? champ({ id: 't', nom: 'Numéro : 12 ou 13 chiffres', mode: 'numeric', ex: '376000000001' }, D.valeurs.t) : c.champs.map(x => champ(x, D.valeurs[x.id])).join('')) + '</div></div>'
        + '<div class="cq-droite">' + seg('sorte', SORTES, D.sorte, impossible) + '<div class="cq-vue"></div><div class="cq-fiche"></div><div data-avis></div><div class="cq-sorties" data-sorties>'
        + '<button type="button" class="cq-b cq-p" data-s="png">Image</button><button type="button" class="cq-b" data-s="pdf">PDF</button><button type="button" class="cq-b" data-s="svg">SVG</button><button type="button" class="cq-b" data-s="copier">Copier</button>' + (H.partager ? '<button type="button" class="cq-b" data-s="partager">Partager</button>' : '') + (H.imprimer ? '<button type="button" class="cq-b" data-s="imprimer">Imprimer</button>' : '') + '</div>'
        + '<details data-reg' + (vueFaire.ouvert ? ' open' : '') + '><summary>Taille et habillage</summary><div class="cq-rang"><label class="cq-c"><span>Largeur en mm</span><input type="text" inputmode="decimal" data-d="largeur" value="' + e(D.largeur) + '"></label>' + (barre ? '<label class="cq-c"><span>Hauteur en mm</span><input type="text" inputmode="decimal" data-d="hauteur" value="' + e(D.hauteur) + '"></label>' : '') + '</div>'
        + (D.sorte === 'qr' ? (c.max ? '<small style="margin-bottom:12px">Correction moyenne (M), imposée par la norme du virement.</small>' : '<label class="cq-c" style="margin-bottom:4px"><span>Correction : part du code qui peut être abîmée</span></label>' + seg('niveau', [['L', '7 %'], ['M', '15 %'], ['Q', '25 %'], ['H', '30 %']], D.niveau)) : '')
        + (D.sorte === 'ean13' ? '' : '<label class="cq-c" style="margin-bottom:4px"><span>Texte sous le code</span></label>' + seg('leg', [['auto', 'Automatique'], ['perso', 'Le mien'], ['non', 'Aucun']], D.leg) + (D.leg === 'perso' ? '<label class="cq-c"><span>Mon texte</span><textarea rows="2" data-d="legende">' + e(D.legende) + '</textarea></label>' : ''))
        + '<div class="cq-rang"><label class="cq-c"><span>Couleur</span><input type="color" data-d="couleur" value="' + e(D.couleur) + '"></label><label class="cq-c"><span>Fond</span><input type="color" data-d="fond" value="' + e(D.fond === 'aucun' ? '#ffffff' : D.fond) + '"></label></div><label class="cq-case"><input type="checkbox" data-sansfond' + (D.fond === 'aucun' ? ' checked' : '') + '>Fond transparent</label>'
        + (D.sorte === 'qr' ? '<button type="button" class="cq-b cq-plein" data-logo>' + (D.logo ? 'Retirer le logo' : 'Mettre un logo au centre') + '</button>' : '') + '<input type="file" accept="image/*" hidden data-flogo></details></div></div>';
    }
    function actualiser() {
      if (ong !== 'faire') return; code = null; erreur = ''; const v = q('.cq-vue'), vide = Object.keys(D.valeurs).every(k => !propre(D.valeurs[k] === true ? '' : D.valeurs[k]) || /^(k|g)$/.test(k));
      const o = Codes.optionsDe(D, legende(D)); if (D.sorte !== 'qr') o.logo = null;
      if (!vide) try { code = Codes.fabriquer(D); } catch (x) { if (!(x instanceof ErreurCode)) throw x; erreur = x.message; }
      v.className = 'cq-vue' + (code && code.barres ? ' cq-large' : ''); v.innerHTML = code ? Codes.svg(code, o) : '<span>' + (vide ? 'Le code apparaît ici pendant que tu remplis.' : 'Pas encore de code') + '</span>';
      const p = code && plan(code, o); q('.cq-fiche').textContent = code ? NOMS[D.sorte] + ' · ' + fr(p.L) + ' × ' + fr(p.H) + ' mm · ' + (code.barres ? 'barre fine de ' : 'carrés de ') + fr(p.module, 2) + ' mm' : '';
      const l = code ? Codes.conseils(code, o) : erreur ? [erreur] : []; q('[data-avis]').innerHTML = l.length ? '<div class="cq-avis" role="alert"><b>' + (code ? 'Attention à la lecture' : 'À corriger') + '</b>' + l.map(e).join('<br>') + '</div>' : '';
      Array.from(R.querySelectorAll('[data-s]')).forEach(b => { b.disabled = !code; });
    }
    function garder(id) {
      const d = JSON.parse(JSON.stringify(D)), cle = x => JSON.stringify([x.contenu, x.valeurs, x.sorte]); histo = histo.filter(x => cle(x.d) !== cle(d) && x.id !== id); histo.unshift({ id: Date.now(), d }); histo = histo.slice(0, 200);
      while (!ecrireJ('historique', histo) && histo.length > 1) histo.pop();
      const r = {}; ['sorte', 'niveau', 'largeur', 'hauteur', 'leg', 'couleur', 'fond'].forEach(k => r[k] = D[k]); ecrireJ('reglages', r);
    }
    const bytesPng = c => new Promise(ok => c.toBlob(b => { const f = new FileReader(); f.onload = () => ok([new Uint8Array(f.result), b]); f.readAsArrayBuffer(b); }, 'image/png'));
    async function sortir(quoi) {
      const o = Codes.optionsDe(D, legende(D)); if (D.sorte !== 'qr') o.logo = null;
      try {
        let m = '';
        if (quoi === 'svg') m = await H.fichier(nomFic(D, 'svg'), 'image/svg+xml', octets(Codes.svg(code, o)));
        else if (quoi === 'pdf') { const p = plan(code, o); if (o.logo) info('Le PDF sort sans le logo. Pour le garder, prends l\'image ou le SVG.'); m = await H.fichier(nomFic(D, 'pdf'), 'application/pdf', Codes.pdf([{ code, options: o }], { page: [p.L + 2, p.H + 2], cols: 1, ligs: 1, larg: p.L + 2, haut: p.H + 2, gauche: 0, haute: 0, pasX: 0, pasY: 0 })); if (o.logo) m = ''; }
        else { const c = await Codes.canvas(code, o, 1200), b = await bytesPng(c);
          if (quoi === 'copier') { if (H.copierImage) m = await H.copierImage(b[0]) || 'Image copiée'; else if (window.ClipboardItem && navigator.clipboard && navigator.clipboard.write) { await navigator.clipboard.write([new ClipboardItem({ 'image/png': b[1] })]); m = 'Image copiée'; } else { await H.copier(code.contenu); m = 'Texte du code copié (ce téléphone ne copie pas les images)'; } }
          else if (quoi === 'partager') m = await H.partager(nomFic(D, 'png'), 'image/png', b[0]); else if (quoi === 'imprimer') m = await H.imprimer(b[0], plan(code, o)); else m = await H.fichier(nomFic(D, 'png'), 'image/png', b[0]); }
        garder(idOuvert); idOuvert = null; if (m) info(m);
      } catch (x) { info(x instanceof ErreurCode ? x.message : 'Impossible : ' + (x && x.message || x)); }
    }

    /* Série */
    const formatS = () => { const f = Codes.FORMATS.filter(x => x.id === S.format)[0] || Codes.FORMATS[0]; if (!f.perso) return Object.assign({}, f, { depart: Math.max(0, Math.min(f.cols * f.ligs - 1, Math.floor(nombre(S.depart) || 0))), reperes: S.reperes }); const l = Math.max(10, nombre(S.l) || 50), h = Math.max(8, nombre(S.h) || 30); return { page: [l, h], cols: 1, ligs: 1, larg: l, haut: h, gauche: 0, haute: 0, pasX: 0, pasY: 0, depart: 0 }; };
    function calculSerie() {
      const l = Codes.serie(S.texte), bons = [], faux = [], f = formatS(); let petit = 0;
      l.forEach(x => { try { const c = Codes.encodeurs[S.sorte](x.contenu, S.sorte === 'qr' ? { niveau: S.niveau } : {}), o = { largeur: Math.max(5, nombre(S.largeur) || 25), hauteur: 12, legende: S.legende && S.sorte !== 'ean13' ? x.legende || x.contenu : '' }; for (let i = 0; i < x.copies; i++) bons.push({ code: c, options: o }); } catch (k) { if (!(k instanceof ErreurCode)) throw k; faux.push('Ligne ' + x.ligne + ' : ' + k.message); } });
      if (bons.length > 3000) { faux.push('Au plus 3000 étiquettes à la fois.'); bons.length = 3000; }
      return { l, bons, faux, f, pages: Math.ceil((bons.length + f.depart) / (f.cols * f.ligs)), petit };
    }
    function vueSerie() {
      const f = Codes.FORMATS.filter(x => x.id === S.format)[0] || Codes.FORMATS[0];
      return '<div class="cq-deux"><div><label class="cq-c"><span>Une ligne par code</span><textarea rows="7" data-sk="texte" placeholder="A15-0042 ; Bride tournée ; 2&#10;A15-0043 ; Flasque" autocapitalize="none" spellcheck="false">' + e(S.texte) + '</textarea><small>Dans l\'ordre : contenu ; texte sous le code ; nombre d\'étiquettes. Seul le contenu est obligatoire. Tu peux coller depuis un tableur.</small></label><button type="button" class="cq-b cq-plein" data-csv>Ouvrir un fichier CSV</button><input type="file" accept=".csv,.txt,text/csv,text/plain" hidden data-fcsv>'
        + seg('ssorte', SORTES, S.sorte) + '<label class="cq-c"><span>Papier</span><select data-sk="format">' + Codes.FORMATS.map(x => '<option value="' + x.id + '"' + (x.id === S.format ? ' selected' : '') + '>' + e(x.nom) + '</option>').join('') + '</select></label>'
        + '<div class="cq-rang"><label class="cq-c"><span>Largeur du code, mm</span><input type="text" inputmode="decimal" data-sk="largeur" value="' + e(S.largeur) + '"></label>' + (f.perso ? '' : '<label class="cq-c"><span>Étiquettes déjà prises</span><input type="text" inputmode="numeric" data-sk="depart" value="' + e(S.depart) + '"></label>') + '</div>'
        + (f.perso ? '<div class="cq-rang"><label class="cq-c"><span>Étiquette, largeur mm</span><input type="text" inputmode="decimal" data-sk="l" value="' + e(S.l) + '"></label><label class="cq-c"><span>Hauteur mm</span><input type="text" inputmode="decimal" data-sk="h" value="' + e(S.h) + '"></label></div>' : '<label class="cq-case"><input type="checkbox" data-sk="reperes"' + (S.reperes ? ' checked' : '') + '>Repères de découpe</label>')
        + (S.sorte === 'ean13' ? '' : '<label class="cq-case"><input type="checkbox" data-sk="legende"' + (S.legende ? ' checked' : '') + '>Texte sous le code</label>') + '</div><div class="cq-droite"><div data-bilan></div></div></div>';
    }
    function bilan() {
      const z = q('[data-bilan]'); if (!z) return; const r = calculSerie(), n = r.bons.length, f = r.f, w = f.page[0], h = f.page[1]; let a = '';
      if (n) { const pris = f.depart, t = f.cols * f.ligs; a = '<div class="cq-vue"><svg viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="Première page" style="width:auto;height:' + (w > h ? 150 : 260) + 'px">'; a += '<rect width="' + w + '" height="' + h + '" fill="#fff" stroke="#999"/>';
        for (let i = 0; i < t; i++) { const x = f.gauche + (i % f.cols) * f.pasX, y = f.haute + Math.floor(i / f.cols) * f.pasY, b = r.bons[i - pris]; a += '<rect x="' + r3(x) + '" y="' + r3(y) + '" width="' + f.larg + '" height="' + f.haut + '" rx="1" fill="' + (i < pris ? '#ddd' : 'none') + '" stroke="#bbb" stroke-width=".4"/>'; if (b && (i - pris < 24 || t < 30)) { const p = plan(b.code, b.options), k = Math.min(1, (f.larg - 2) / p.L, (f.haut - 2) / p.H); a += '<g transform="translate(' + r3(x + (f.larg - p.L * k) / 2) + ' ' + r3(y + (f.haut - p.H * k) / 2) + ') scale(' + r3(k) + ')"><path d="' + p.rect.map(u => 'M' + r3(u[0]) + ' ' + r3(u[1]) + 'h' + r3(u[2]) + 'v' + r3(u[3]) + 'h-' + r3(u[2]) + 'z').join('') + '"/>' + p.textes.map(u => '<text x="' + r3(u.x) + '" y="' + r3(u.y) + '" font-size="' + r3(u.c) + '" font-family="Arial,sans-serif" text-anchor="' + u.a + '">' + e(u.t) + '</text>').join('') + '</g>'; } else if (b) a += '<rect x="' + r3(x + 3) + '" y="' + r3(y + 3) + '" width="' + r3(f.haut * .55) + '" height="' + r3(f.haut * .55) + '" fill="#777"/>'; } a += '</svg></div>'; }
      let mn = 99, fit = false; r.bons.slice(0, 200).forEach(b => { const p = plan(b.code, b.options), k = Math.min(1, (f.larg - 2) / p.L, (f.haut - 2) / p.H); if (k < 1) fit = true; mn = Math.min(mn, p.module * k); }); const lim = S.sorte === 'qr' ? .35 : S.sorte === 'datamatrix' ? .25 : .19, av = r.faux.slice(0, 6).concat(r.faux.length > 6 ? ['… et ' + (r.faux.length - 6) + ' autres lignes'] : []);
      if (n && mn < lim) av.push('Codes trop fins pour être lus à coup sûr (' + fr(mn, 2) + ' mm). Agrandis-les ou prends de plus grandes étiquettes.');
      z.innerHTML = a + '<div class="cq-fiche">' + (n ? n + ' étiquette' + (n > 1 ? 's' : '') + ' sur ' + r.pages + ' page' + (r.pages > 1 ? 's' : '') + (fit ? ' · codes réduits pour tenir dans l\'étiquette' : '') : S.texte.trim() ? '' : 'La première page apparaît ici.') + '</div>' + (av.length ? '<div class="cq-avis" role="alert"><b>À vérifier</b>' + av.map(e).join('<br>') + '</div>' : '') + '<button type="button" class="cq-b cq-p cq-plein" data-planche' + (n ? '' : ' disabled') + '>Faire le PDF</button><small>À l\'impression, choisis « taille réelle » ou 100 %, sinon les étiquettes se décalent.</small>';
    }

    /* Lire */
    const vueLire = () => '<button type="button" class="cq-b cq-p cq-plein" data-photo>Prendre le code en photo</button><button type="button" class="cq-b cq-plein" data-image>Choisir une image</button><input type="file" accept="image/*" capture="environment" hidden data-fl="1"><input type="file" accept="image/*" hidden data-fl="2"><div data-lu>' + resLu() + '</div>';
    const resLu = () => !lu ? '<p class="cq-vide">QR, Data Matrix, Code 128, EAN-13 et les autres codes courants. Tout se passe sur ce téléphone.</p>' : (lu.img ? '<img class="cq-photo" alt="" src="' + lu.img + '">' : '') + (lu.attente ? '<p class="cq-vide" role="status">Recherche du code…</p>' : lu.texte == null ? '<div class="cq-avis" role="alert"><b>Aucun code trouvé</b>' + e(lu.raison || 'Rapproche-toi, évite les reflets et cadre le code bien droit, avec un peu de blanc autour.') + '</div>'
      : '<div class="cq-res"><h3>' + e(lu.r.nom) + '</h3><p>' + e(lu.r.resume) + '</p><div class="cq-sorties" style="margin:0">' + (lu.r.ouvrir || (lu.r.genre === 'ref' && H.ouvrirRef) ? '<button type="button" class="cq-b cq-p" data-lo>Ouvrir</button>' : '') + '<button type="button" class="cq-b" data-lc>Copier</button><button type="button" class="cq-b" data-lr>Refaire ce code</button></div><small style="margin-top:10px">' + e(lu.format || '') + '</small></div>');
    async function lireImage(f) {
      if (!f) return; lu = { attente: 1, img: URL.createObjectURL(f) }; q('[data-lu]').innerHTML = resLu();
      try {
        if (!H.lecteur) throw new ErreurCode('La lecture n\'est pas installée ici.'); const i = new Image(); await new Promise((ok, ko) => { i.onload = ok; i.onerror = () => ko(new ErreurCode('Cette image ne s\'ouvre pas.')); i.src = lu.img; });
        const r = await H.lecteur(i); lu = r ? { img: lu.img, texte: r.texte, format: r.format, r: Codes.reconnaitre(r.texte) } : { img: lu.img, texte: null };
      } catch (x) { lu = { img: lu.img, texte: null, raison: x instanceof ErreurCode ? x.message : 'Erreur : ' + x.message }; }
      if (q('[data-lu]')) q('[data-lu]').innerHTML = resLu();
    }

    /* Historique */
    function vueHisto() {
      if (!histo.length) return '<p class="cq-vide">Chaque code que tu enregistres, copies ou imprimes arrive ici. Tu le rouvres d\'un appui.</p>';
      return '<ul class="cq-l">' + histo.slice(0, 80).map(h => { let m = ''; try { const c = Codes.fabriquer(Object.assign({}, h.d, { niveau: 'L' })); m = Codes.svg(c, { largeur: 30, hauteur: 18 }); } catch (x) { /* vignette facultative */ } const j = new Date(h.id); return '<li><button type="button" class="cq-o" data-h="' + h.id + '"><span class="cq-mini">' + m + '</span><span class="cq-t"><b>' + e(titre(h.d)) + '</b><small>' + e(Codes.contenu(h.d.contenu).nom) + ' · ' + NOMS[h.d.sorte] + ' · ' + j.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) + '</small></span></button><button type="button" class="cq-x" data-hx="' + h.id + '" aria-label="Retirer ' + e(titre(h.d)) + '">×</button></li>'; }).join('') + '</ul>';
    }

    function dessiner() {
      R.innerHTML = '<div class="cq-ong" role="tablist">' + [['faire', 'Fabriquer'], ['serie', 'Série'], ['lire', 'Lire'], ['histo', 'Historique']].map(o => '<button type="button" role="tab" data-ong="' + o[0] + '" aria-selected="' + (ong === o[0]) + '">' + o[1] + '</button>').join('') + '</div>' + (ong === 'faire' ? vueFaire() : ong === 'serie' ? vueSerie() : ong === 'lire' ? vueLire() : vueHisto());
      actualiser(); bilan();
    }
    const choisirType = id => { saisies[D.contenu] = D.valeurs; D.contenu = id; D.valeurs = saisies[id] || {}; idOuvert = null; if (impossible(D.sorte)) D.sorte = 'qr'; dessiner(); };
    let debut = 0;
    R.addEventListener('click', v => {
      const b = v.target.closest('button'); if (!b) return; const d = b.dataset;
      if (d.ong) { ong = d.ong; dessiner(); } else if (d.type) { if (Date.now() - debut > 400) choisirType(d.type); }
      else if (d.s) sortir(d.s);
      else if (d.v) { const n = b.parentNode.dataset.seg; if (n === 'ssorte') { S.sorte = d.v; ecrireJ('serie', S); } else { D[n] = d.v; if (n === 'leg' && d.v === 'perso' && !D.legende) D.legende = legende(Object.assign({}, D, { leg: 'auto' })); if (n === 'sorte' && (d.v === 'code128' || d.v === 'ean13') && nombre(D.largeur) < 40) D.largeur = '40'; } dessiner(); }
      else if ('logo' in d) { if (D.logo) { D.logo = ''; dessiner(); } else q('[data-flogo]').click(); }
      else if ('csv' in d) q('[data-fcsv]').click(); else if ('photo' in d) q('[data-fl="1"]').click(); else if ('image' in d) q('[data-fl="2"]').click();
      else if ('planche' in d) { const r = calculSerie(); Promise.resolve().then(() => H.fichier('etiquettes-' + r.bons.length + '.pdf', 'application/pdf', Codes.pdf(r.bons, r.f))).then(m => m && info(m), x => info('Impossible : ' + x.message)); }
      else if ('lc' in d) Promise.resolve(H.copier(lu.texte)).then(() => info('Copié'), () => info('La copie a été refusée.'));
      else if ('lo' in d) { if (lu.r.genre === 'ref') H.ouvrirRef(lu.texte); else H.ouvrir(lu.r.ouvrir); }
      else if ('lr' in d) { saisies[D.contenu] = D.valeurs; D.contenu = 'texte'; D.valeurs = { t: lu.texte }; D.sorte = 'qr'; ong = 'faire'; dessiner(); }
      else if (d.h) { const h = histo.filter(x => x.id === +d.h)[0]; D = Object.assign({}, DEFAUT, JSON.parse(JSON.stringify(h.d))); idOuvert = h.id; ong = 'faire'; dessiner(); }
      else if (d.hx) { const k = histo.map(x => x.id).indexOf(+d.hx), h = histo.splice(k, 1)[0]; ecrireJ('historique', histo); dessiner(); info('Retiré de l\'historique', 'Annuler', () => { histo.splice(k, 0, h); ecrireJ('historique', histo); if (ong === 'histo') dessiner(); }); }
    });
    let att = 0;
    const saisie = v => {
      const t = v.target, d = t.dataset, val = t.type === 'checkbox' ? t.checked : t.value;
      if (d.k) { D.valeurs[d.k] = val; actualiser(); } else if (d.d) { D[d.d] = val; actualiser(); }
      else if ('sansfond' in d) { D.fond = val ? 'aucun' : '#ffffff'; actualiser(); }
      else if (d.sk) { S[d.sk] = val; ecrireJ('serie', S); if (d.sk === 'format') dessiner(); else { clearTimeout(att); att = setTimeout(bilan, 250); } }
    };
    R.addEventListener('input', saisie);
    R.addEventListener('change', v => {
      const t = v.target, d = t.dataset, f = t.files && t.files[0];
      if ('flogo' in d && f) { const r = new FileReader(); r.onload = () => { const i = new Image(); i.onload = () => { const c = document.createElement('canvas'), k = Math.min(1, 256 / Math.max(i.width, i.height)); c.width = Math.max(1, i.width * k); c.height = Math.max(1, i.height * k); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); D.logo = c.toDataURL('image/png'); D.niveau = 'H'; dessiner(); }; i.onerror = () => info('Ce logo ne s\'ouvre pas.'); i.src = r.result; }; r.readAsDataURL(f); }
      else if ('fcsv' in d && f) { const r = new FileReader(); r.onload = () => { let s; const u = new Uint8Array(r.result); try { s = new TextDecoder('utf-8', { fatal: true }).decode(u); } catch (x) { s = new TextDecoder('windows-1252').decode(u); } S.texte = s; ecrireJ('serie', S); dessiner(); }; r.readAsArrayBuffer(f); }
      else if (d.fl) { lireImage(f); t.value = ''; } else if (t.tagName === 'SELECT' || t.type === 'color' || t.type === 'checkbox') saisie(v);
    });
    R.addEventListener('toggle', v => { if (v.target.matches && v.target.matches('[data-reg]')) vueFaire.ouvert = v.target.open; }, true);

    /* Appui long sur une tuile : on la déplace, l'ordre est gardé. */
    let pris = null, min = 0, x0 = 0, y0 = 0, cible = null;
    const fin = ok => { clearTimeout(min); if (pris) { if (ok && cible && cible !== pris) { const l = ordonnes().map(c => c.id).filter(i => i !== pris.dataset.type); l.splice(l.indexOf(cible.dataset.type), 0, pris.dataset.type); ordre = l; ecrireJ('ordre', ordre); dessiner(); } else { pris.classList.remove('cq-pris'); if (cible) cible.classList.remove('cq-cible'); } debut = Date.now(); } pris = cible = null; };
    R.addEventListener('pointerdown', v => { const b = v.target.closest('[data-type]'); if (!b) return; x0 = v.clientX; y0 = v.clientY; min = setTimeout(() => { pris = b; b.classList.add('cq-pris'); if (navigator.vibrate) navigator.vibrate(15); }, 450); });
    const bouge = v => { if (!R.isConnected) { document.removeEventListener('pointermove', bouge); document.removeEventListener('pointerup', leve); document.removeEventListener('pointercancel', annule); return; } if (!pris) { if (Math.abs(v.clientX - x0) + Math.abs(v.clientY - y0) > 10) clearTimeout(min); return; } const a = document.elementFromPoint(v.clientX, v.clientY), b = a && a.closest('[data-type]'); if (b !== cible) { if (cible) cible.classList.remove('cq-cible'); cible = b; if (b && b !== pris) b.classList.add('cq-cible'); } }, leve = () => fin(true), annule = () => fin(false);   // se retirent seuls quand l'hôte enlève l'écran
    document.addEventListener('pointermove', bouge); document.addEventListener('pointerup', leve); document.addEventListener('pointercancel', annule);
    R.addEventListener('touchmove', v => { if (pris) v.preventDefault(); }, { passive: false }); R.addEventListener('contextmenu', v => { if (v.target.closest('[data-type]')) v.preventDefault(); });
    dessiner();
    return { aller: o => { ong = o; dessiner(); }, ouvrir: (contenu, valeurs, sorte) => { D = Object.assign({}, D, { contenu, valeurs: valeurs || {}, sorte: sorte || 'qr' }); ong = 'faire'; dessiner(); }, lu: (texte, format) => { lu = { texte, format, r: Codes.reconnaitre(texte) }; ong = 'lire'; dessiner(); }, onglet: () => ong, etat: () => ({ onglet: ong, contenu: D.contenu, sorte: D.sorte, niveau: D.niveau, largeur: D.largeur }) };
  };
  Codes.VERSION = '0.1.0';
  return Codes;
})();
if (typeof module !== 'undefined') module.exports = Codes;
