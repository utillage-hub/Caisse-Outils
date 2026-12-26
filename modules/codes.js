/* Appli-qr-code 0.4.0 : fabriquer et lire des codes. Fichier produit par outils/construire.py : ne pas modifier ici. */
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
  /* Contours, pochoir et DXF. Toutes les cotes sont en millimètres.
     Un pochoir est une plaque : les carrés noirs sont des trous, le reste est la matière. Sans précaution, la matière
     entourée de trous (l'intérieur des trois grands repères, par exemple) tomberait à la découpe. On relie donc chaque
     îlot par des ponts qui traversent les trous, jusqu'à ce qu'il ne reste qu'un seul morceau. */

  /* Contours d'une grille. plein(x, y), w × h cases, xs et ys : positions des lignes. retrait : rentre les bords vers le plein.
     Rend des boucles de points ; b.vide est vrai quand la boucle entoure de la matière restée au milieu d'un trou. */
  function contours(w, h, plein, xs, ys, retrait) {
    const P = (x, y) => x >= 0 && y >= 0 && x < w && y < h && plein(x, y), N = w + 1, dep = new Map(), D = [[1, 0], [0, 1], [-1, 0], [0, -1]], boucles = [];
    const ajoute = (x, y, d) => { const k = y * N + x; if (!dep.has(k)) dep.set(k, []); dep.get(k).push(d); };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (P(x, y)) { if (!P(x, y - 1)) ajoute(x, y, 0); if (!P(x + 1, y)) ajoute(x + 1, y, 1); if (!P(x, y + 1)) ajoute(x + 1, y + 1, 2); if (!P(x - 1, y)) ajoute(x, y + 1, 3); }
    dep.forEach((l, k0) => { while (l.length) {
      let x = k0 % N, y = Math.floor(k0 / N), d = l.pop(); const pts = [], x0 = x, y0 = y, d0 = d;
      for (;;) {
        x += D[d][0]; y += D[d][1]; if (x === x0 && y === y0) { if (d !== d0) pts.push([x, y, d, d0]); break; }
        const s = dep.get(y * N + x), v = [1, 0, 3].map(t => (d + t) % 4).filter(t => s.indexOf(t) >= 0)[0]; s.splice(s.indexOf(v), 1);   // à un croisement, on tourne vers sa propre case
        if (v !== d) pts.push([x, y, d, v]); d = v;
      }
      let a = 0; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; a += p[0] * q[1] - q[0] * p[1]; });
      const e = retrait || 0, b = pts.map(p => [xs[p[0]] + e * (-D[p[2]][1] - D[p[3]][1]), ys[p[1]] + e * (D[p[2]][0] + D[p[3]][0])]); b.vide = a < 0; boucles.push(b);
    } });
    return boucles;
  }

  /* o : options d'un code + { pont : largeur des ponts en part de carré (0,2 : lecture la plus sûre ; 0,3 : plus solide ; au-delà la lecture souffre, mesuré par tests/pochoir.py), bord : cadre ajouté autour, en mm } */
  Codes.pochoir = function (code, o) {
    const p = plan(code, Object.assign({}, o, { legende: '', logo: null })), bord = o.bord == null ? 10 : o.bord, part = Math.max(.15, Math.min(.35, o.pont || .2)), trous = []; let ponts = 0, H = p.H;
    if (code.barres) {   // barres : la matière tient déjà en haut et en bas
      const b = Math.max.apply(null, p.rect.map(r => r[1] + r[3])); H = b + 1; p.rect.forEach(r => trous.push([[r[0], r[1]], [r[0] + r[2], r[1]], [r[0] + r[2], r[1] + r[3]], [r[0], r[1] + r[3]]]));
    } else {
      const n = code.n, m = code.m, W = n + 2, T = m + 2, clair = (x, y) => x < 1 || y < 1 || x > n || y > m || !code.noir(x - 1, y - 1), id = new Int32Array(W * T).fill(-1), taille = [], V = [[0, -1], [1, 0], [0, 1], [-1, 0]];
      for (let k = 0; k < W * T; k++) { if (id[k] >= 0 || !clair(k % W, Math.floor(k / W))) continue; const c = taille.length, f = [k]; id[k] = c; taille.push(0); while (f.length) { const q = f.pop(), x = q % W, y = Math.floor(q / W); taille[c]++; V.forEach(v => { const a = x + v[0], b = y + v[1], z = b * W + a; if (a >= 0 && b >= 0 && a < W && b < T && id[z] < 0 && clair(a, b)) { id[z] = c; f.push(z); } }); } }
      // rayons possibles : d'un îlot, tout droit à travers les trous, jusqu'à une autre matière
      const R = []; for (let y = 1; y < T - 1; y++) for (let x = 1; x < W - 1; x++) { if (!clair(x, y) || !id[y * W + x]) continue; V.forEach((v, d) => { let a = x + v[0], b = y + v[1], l = 0; while (a >= 0 && b >= 0 && a < W && b < T && !clair(a, b)) { a += v[0]; b += v[1]; l++; } if (!l || a < 0 || b < 0 || a >= W || b >= T) return; const c1 = id[y * W + x], c2 = id[b * W + a]; if (c1 === c2) return;
        const g = (x + v[1] >= 0 && !clair(x + v[1], y + v[0]) ? 1 : 0) + (!clair(x - v[1], y - v[0]) ? 1 : 0);   // dans un coin d'îlot : le milieu des repères, que le lecteur vise, reste intact
        R.push({ x, y, d, l, a: c1, b: c2, prix: l * 10 - g * 3 }); }); }
      R.sort((a, b) => a.prix - b.prix || a.y - b.y || a.x - b.x);
      const pere = taille.map((t, i) => i), tete = i => { while (pere[i] !== i) i = pere[i] = pere[pere[i]]; return i; }, nb = taille.map(() => 0), pris = new Map(), poses = [];
      const poser = r => { const v = V[r.d]; for (let i = 1; i <= r.l; i++) { const k = (r.y + v[1] * i) * W + r.x + v[0] * i; pris.set(k, (pris.get(k) || 0) | (r.d % 2 ? 2 : 1)); } nb[r.a]++; nb[r.b]++; poses.push(r); pere[tete(r.a)] = tete(r.b); };
      const loin = r => poses.filter(q => q.a === r.a || q.b === r.a).reduce((s, q) => Math.min(s, Math.abs(q.x - r.x) + Math.abs(q.y - r.y) + (q.d !== r.d ? 2 : 0)), 99);
      const croise = r => { const v = V[r.d]; for (let i = 1; i <= r.l; i++) { const z = pris.get((r.y + v[1] * i) * W + r.x + v[0] * i); if (z && z !== (r.d % 2 ? 2 : 1)) return true; } return false; };   // deux ponts en croix hacheraient le carré
      [false, true].forEach(tout => R.forEach(r => { if (tete(r.a) !== tete(r.b) && (tout || !croise(r))) poser(r); }));
      taille.forEach((t, c) => { if (!c) return; const but = t >= 6 ? 2 : 1; while (nb[c] < but) { const l = R.filter(r => r.a === c && poses.indexOf(r) < 0 && r.l < 3 && !croise(r) && loin(r) > 1).sort((a, b) => loin(b) - loin(a) || a.prix - b.prix)[0]; if (!l) break; poser(l); } });   // un grand îlot tenu en un seul point plierait
      ponts = poses.length;
      const s = p.module, x0 = code.marge * s, bornes = q => { const l = []; for (let i = 0; i < q; i++) l.push(x0 + i * s, x0 + (i + (1 - part) / 2) * s, x0 + (i + (1 + part) / 2) * s); l.push(x0 + q * s); return l; };
      const xs = bornes(n), ys = bornes(m), trou = (x, y) => { const c = Math.floor(x / 3), l = Math.floor(y / 3); if (!code.noir(c, l)) return false; const v = pris.get((l + 1) * W + c + 1) || 0; return !((v & 1 && x % 3 === 1) || (v & 2 && y % 3 === 1)); };
      contours(3 * n, 3 * m, trou, xs, ys, s * .03).forEach(b => { if (b.vide) throw new Error('pochoir : un morceau n\'est pas relié'); trous.push(b); });
    }
    const dec = trous.map(t => t.map(q => [q[0] + bord, q[1] + bord])), L = p.L + 2 * bord; H += 2 * bord;
    return { L, H, trous: dec, cadre: [[0, 0], [L, 0], [L, H], [0, H]], ponts, pont: part * p.module, module: p.module };
  };
  const chemin = l => l.map(b => 'M' + b.map(q => r3(q[0]) + ' ' + r3(q[1])).join('L') + 'z').join('');
  /* apercu : trous noirs sur plaque blanche. Sinon : traits de coupe fins, comme les attend une découpe laser. */
  Codes.pochoirSvg = (p, apercu) => '<svg xmlns="http://www.w3.org/2000/svg" width="' + r3(p.L) + 'mm" height="' + r3(p.H) + 'mm" viewBox="0 0 ' + r3(p.L) + ' ' + r3(p.H) + '">' + (apercu ? '<rect width="100%" height="100%" fill="#fff"/><path d="' + chemin(p.trous) + '" fill="#17181b"/><path d="' + chemin([p.cadre]) + '" fill="none" stroke="#17181b" stroke-width="' + r3(p.L / 150) + '"/>' : '<path d="' + chemin([p.cadre].concat(p.trous)) + '" fill="none" stroke="#ff0000" stroke-width="0.1"/>') + '</svg>';
  Codes.pochoirCanvas = (p, px) => { const c = document.createElement('canvas'), k = (px || 1200) / p.L; c.width = Math.round(p.L * k); c.height = Math.round(p.H * k); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#000'; g.beginPath(); p.trous.forEach(b => { b.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](q[0] * k, q[1] * k)); g.closePath(); }); g.fill(); g.strokeStyle = '#000'; g.lineWidth = Math.max(2, k * .4); g.strokeRect(1, 1, c.width - 2, c.height - 2); return c; };
  Codes.pochoirPdf = function (p) {
    const K = 72 / 25.4, m = 5, n = v => +(v * K).toFixed(2), t = b => b.map((q, i) => n(q[0] + m) + ' ' + n(p.H + m - q[1]) + (i ? ' l' : ' m')).join(' ') + ' h', c = '0 g ' + p.trous.map(t).join('\n') + ' f\n0 G .3 w ' + t(p.cadre) + ' S';
    const o = ['<</Type/Catalog/Pages 2 0 R/ViewerPreferences<</PrintScaling/None>>>>', '<</Type/Pages/Count 1/Kids[3 0 R]>>', '<</Type/Page/Parent 2 0 R/MediaBox[0 0 ' + n(p.L + 2 * m) + ' ' + n(p.H + 2 * m) + ']/Resources<<>>/Contents 4 0 R>>', '<</Length ' + c.length + '>>\nstream\n' + c + '\nendstream'];
    let s = '%PDF-1.4\n'; const pos = o.map((x, i) => { const q = s.length; s += (i + 1) + ' 0 obj\n' + x + '\nendobj\n'; return q; }), x = s.length;
    s += 'xref\n0 5\n0000000000 65535 f \n' + pos.map(q => ('0000000000' + q).slice(-10) + ' 00000 n \n').join('') + 'trailer\n<</Size 5/Root 1 0 R>>\nstartxref\n' + x + '\n%%EOF'; return new Uint8Array(utf8(s));
  };
  /* DXF R12, le plus largement lu : polylignes fermées, en mm, axe Y vers le haut. couches : [{ nom, couleur, boucles }] */
  function dxf(L, H, couches, textes) {
    const s = [], e = (c, v) => s.push(c, v), f = v => (+v.toFixed(4)).toString();
    e(0, 'SECTION'); e(2, 'HEADER'); e(9, '$ACADVER'); e(1, 'AC1009'); e(9, '$INSUNITS'); e(70, 4); e(9, '$MEASUREMENT'); e(70, 1); e(9, '$EXTMIN'); e(10, 0); e(20, 0); e(30, 0); e(9, '$EXTMAX'); e(10, f(L)); e(20, f(H)); e(30, 0); e(0, 'ENDSEC');
    e(0, 'SECTION'); e(2, 'TABLES'); e(0, 'TABLE'); e(2, 'LAYER'); e(70, couches.length); couches.forEach(c => { e(0, 'LAYER'); e(2, c.nom); e(70, 0); e(62, c.couleur); e(6, 'CONTINUOUS'); }); e(0, 'ENDTAB'); e(0, 'ENDSEC'); e(0, 'SECTION'); e(2, 'ENTITIES');
    couches.forEach(c => c.boucles.forEach(b => { e(0, 'POLYLINE'); e(8, c.nom); e(66, 1); e(10, 0); e(20, 0); e(30, 0); e(70, 1); b.forEach(q => { e(0, 'VERTEX'); e(8, c.nom); e(10, f(q[0])); e(20, f(H - q[1])); e(30, 0); }); e(0, 'SEQEND'); e(8, c.nom); }));
    (textes || []).forEach(t => { const j = t.a === 'middle' ? 1 : t.a === 'end' ? 2 : 0, X = f(t.x), Y = f(H - t.y); e(0, 'TEXT'); e(8, 'TEXTE'); e(10, X); e(20, Y); e(30, 0); e(40, f(t.c * .72)); e(1, t.t.replace(/[^\x20-\x7e]/g, c => { const n = c.charCodeAt(0).toString(16).toUpperCase(); return '\\U+' + ('0000' + n).slice(-4); })); if (j) { e(72, j); e(11, X); e(21, Y); e(31, 0); } });
    e(0, 'ENDSEC'); e(0, 'EOF'); return new Uint8Array(utf8(s.join('\r\n') + '\r\n'));
  }
  Codes.pochoirDxf = p => dxf(p.L, p.H, [{ nom: 'DECOUPE', couleur: 1, boucles: p.trous }, { nom: 'CONTOUR', couleur: 5, boucles: [p.cadre] }]);
  /* Le code lui-même : contours des parties noires, à graver ou à découper dans un adhésif. */
  Codes.dxf = function (code, o) {
    const p = plan(code, Object.assign({}, o, { logo: null })), s = p.module; let b;
    if (code.barres) b = p.rect.map(r => [[r[0], r[1]], [r[0] + r[2], r[1]], [r[0] + r[2], r[1] + r[3]], [r[0], r[1] + r[3]]]);
    else { const l = n => { const t = []; for (let i = 0; i <= n; i++) t.push((code.marge + i) * s); return t; }; b = contours(code.n, code.m, (x, y) => code.noir(x, y), l(code.n), l(code.m), 0); }
    return dxf(p.L, p.H, [{ nom: 'CODE', couleur: 7, boucles: b }].concat(p.textes.length ? [{ nom: 'TEXTE', couleur: 3, boucles: [] }] : []), p.textes);
  };
  /* BMP 24 bits, pour les vieux logiciels et les étiqueteuses. */
  Codes.bmp = function (c) {
    const w = c.width, h = c.height, d = c.getContext('2d').getImageData(0, 0, w, h).data, l = (w * 3 + 3) & ~3, u = new Uint8Array(54 + l * h), v = new DataView(u.buffer);
    u[0] = 66; u[1] = 77; v.setUint32(2, u.length, true); v.setUint32(10, 54, true); v.setUint32(14, 40, true); v.setInt32(18, w, true); v.setInt32(22, h, true); v.setUint16(26, 1, true); v.setUint16(28, 24, true); v.setUint32(34, l * h, true); v.setUint32(38, 11811, true); v.setUint32(42, 11811, true);
    for (let y = 0; y < h; y++) for (let x = 0, q = 54 + (h - 1 - y) * l, k = y * w * 4; x < w; x++, q += 3, k += 4) { u[q] = d[k + 2]; u[q + 1] = d[k + 1]; u[q + 2] = d[k]; } return u;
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
    /* Contact : la fiche complète (voir 45-fiche.js), note comprise. Les anciens contacts de la 0.1.0 sont repris. */
    { id: 'contact', nom: 'Contact', ico: '👤', champs: [], fiche: true,
      faire: c => { const F = Codes.fiche, f = c.fiche ? F.complete(c.fiche) : F.depuisAncien(c); if (!F.nomComplet(f.personnes[0]) && !propre(f.societe.nom)) throw new ErreurCode('Il manque : un nom ou une société.'); return F.vcard(f, { court: c.court }); },
      titre: c => c.fiche ? Codes.fiche.titre(c.fiche) : [propre(c.p), propre(c.n)].filter(x => x).join(' ') || c.o,
      legende: c => { if (!c.fiche) return [propre(c.p), propre(c.n)].filter(x => x).join(' ') || propre(c.o); const F = Codes.fiche, p = F.nomComplet(c.fiche.personnes[0]), s = propre(c.fiche.societe.nom); return [p, s].filter(x => x).join('\n'); } },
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

  /* Le contraire de « faire » : retrouve le formulaire d'un texte lu, pour le modifier. Rend { contenu, valeurs }. */
  Codes.decomposer = function (t) {
    const g = Codes.reconnaitre(t).genre, d = s => { try { return decodeURIComponent(String(s || '')); } catch (e) { return String(s || ''); } }, plus = s => d(String(s || '').replace(/\+/g, ' ')), ch = (k, deb) => { const m = new RegExp('(?:^|\\n)' + k + '[^:\\n]*:([^\\n\\r]*)', 'i').exec(t); return m ? m[1].replace(/\\n/gi, '\n').replace(/\\([,;\\])/g, '$1') : ''; }; let v = null, m;
    if (g === 'url') v = { u: t };
    else if (g === 'ref' && (m = /^utillage:([^/]+)\/([^?]*)(?:\?d=(.*))?/i.exec(t))) v = { g: m[1], r: plus(m[2]), d: plus(m[3]) };
    else if (g === 'wifi') { const w = k => { const x = new RegExp('[:;]' + k + ':((?:\\\\.|[^;\\\\])*)').exec(t); return x ? x[1].replace(/\\(.)/g, '$1') : ''; }, k = w('T'); v = { s: w('S'), p: w('P'), k: /wep/i.test(k) ? 'WEP' : k && !/nopass/i.test(k) ? 'WPA' : 'nopass', h: /true/i.test(w('H')) }; }
    else if (g === 'tel') v = { n: t.slice(4) };
    else if (g === 'sms' && (m = /^sms(?:to)?:([^:?]*)(?::([\s\S]*))?/i.exec(t))) v = { n: m[1], m: m[2] || '' };
    else if (g === 'mail') { const q = t.slice(7).split('?'), a = k => { const x = new RegExp('(?:^|&)' + k + '=([^&]*)', 'i').exec(q[1] || ''); return x ? d(x[1]) : ''; }; v = { a: d(q[0]), s: a('subject'), m: a('body') }; }
    else if (g === 'geo' && (m = /^geo:(-?[\d.]+),(-?[\d.]+)/i.exec(t))) v = { la: m[1].replace('.', ','), lo: m[2].replace('.', ',') };
    else if (g === 'agenda') { const j = k => { const x = /^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d))?/.exec(ch(k)); return x ? x[1] + '-' + x[2] + '-' + x[3] + 'T' + (x[4] || '00') + ':' + (x[5] || '00') : ''; }; v = { t: ch('SUMMARY'), d: j('DTSTART'), f: j('DTEND'), l: ch('LOCATION'), n: ch('DESCRIPTION') }; }
    else if (g === 'sepa') { const l = t.split(/\r?\n/); v = { n: l[5] || '', i: l[6] || '', b: l[4] || '', m: (l[7] || '').replace('EUR', '').replace('.', ','), r: l[10] || '' }; }
    return v ? { contenu: g, valeurs: v } : { contenu: 'texte', valeurs: { t } };
  };

  /* Série : une ligne par code, « contenu ; légende ; copies ». Accepte le copier-coller d'un tableur et les CSV. */
  Codes.serie = function (texte) {
    const l = String(texte || '').replace(/^\ufeff/, '').split(/\r?\n/).filter(x => x.trim()), sep = l.some(x => x.indexOf('\t') >= 0) ? '\t' : l.some(x => x.indexOf(';') >= 0) ? ';' : null;
    const couper = x => { if (!sep) return [x]; const o = []; let s = '', q = false; for (let i = 0; i < x.length; i++) { const c = x[i]; if (c === '"') { if (q && x[i + 1] === '"') { s += '"'; i++; } else if (q || !s) q = !q; else s += c; } else if (c === sep && !q) { o.push(s); s = ''; } else s += c; } return o.concat(s); };
    const r = l.map((x, i) => { const c = couper(x).map(propre), n = parseInt(c[2], 10); return { ligne: i + 1, contenu: c[0], legende: c[1] || '', copies: n > 0 ? Math.min(n, 500) : 1 }; });
    if (r.length > 1 && /^(contenu|code|r[ée]f(érence|erence)?|texte)$/i.test(r[0].contenu)) r.shift();   // ligne de titres
    return r.filter(x => x.contenu);
  };
  /* Fiche contact : une personne ou une société, ses numéros et adresses étiquetés, et une note
     qui suit toujours la même trame. Mêmes données pour les contacts du téléphone, Google Contacts,
     la vCard et le QR code. Fonctions pures : aucun écran, aucun réseau ici. */
  const F = Codes.fiche = {};
  const aujourdhui = () => { const d = new Date(), z = n => ('0' + n).slice(-2); return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()); };
  F.aujourdhui = aujourdhui;
  F.dateFr = s => { const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(s || ''); return m ? m[3] + '/' + m[2] + '/' + m[1] : propre(s); };

  F.nouvelle = () => ({ id: 'f' + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36), cree: aujourdhui(), modifie: aujourdhui(),
    personnes: [], tels: [], mails: [], adresses: [], sites: [], societe: {}, secteur: '', ape: '', machines: [],
    rencontre: {}, donnePar: {}, imports: [], notes: '' });
  /* Complète une fiche venue d'ailleurs (ancienne version, fichier) avec les champs manquants. */
  F.complete = f => { const n = F.nouvelle(); Object.keys(n).forEach(k => { if (f[k] == null) f[k] = n[k]; }); return f; };

  /* ---------- noms ---------- */
  const majuscule = m => m.toLowerCase().replace(/(^|[\s'’-])([a-zà-öø-ÿ])/g, (x, a, b) => a + b.toUpperCase());
  F.prenom = s => majuscule(propre(s));
  F.nom = s => propre(s).toUpperCase();
  F.nomComplet = p => p ? [F.prenom(p.prenom), F.nom(p.nom)].filter(x => x).join(' ') : '';
  /* « pierre dupont », « DUPONT Pierre », « Pierre Dupont » → { prenom, nom }. Le nom est le mot écrit en majuscules, sinon le dernier. */
  F.couperNom = s => {
    const m = propre(s).replace(/\s+/g, ' ').split(' ').filter(x => x); if (!m.length) return { prenom: '', nom: '' };
    if (m.length === 1) return { prenom: '', nom: F.nom(m[0]) };
    const maj = m.filter(x => x.length > 1 && x === x.toUpperCase() && /[A-ZÀ-Ý]/.test(x));
    if (maj.length && maj.length < m.length) return { prenom: F.prenom(m.filter(x => maj.indexOf(x) < 0).join(' ')), nom: F.nom(maj.join(' ')) };
    return { prenom: F.prenom(m.slice(0, -1).join(' ')), nom: F.nom(m[m.length - 1]) };
  };

  /* ---------- téléphones ---------- */
  /* Rend { local: « 06 12 34 56 78 », inter: « +33 6 12 34 56 78 », brut: « +33612345678 » } ou null. */
  F.tel = s => {
    let n = propre(s).replace(/\(0\)/g, '').replace(/[^\d+]/g, ''); if (/^00/.test(n)) n = '+' + n.slice(2);
    if (/^0[1-9]\d{8}$/.test(n)) n = '+33' + n.slice(1);
    if (/^\+33[1-9]\d{8}$/.test(n)) { const l = '0' + n.slice(3); return { local: l.replace(/(\d\d)(?=\d)/g, '$1 '), inter: '+33 ' + l[1] + ' ' + l.slice(2).replace(/(\d\d)(?=\d)/g, '$1 '), brut: n }; }
    if (/^\+\d{7,15}$/.test(n)) return { local: n, inter: n, brut: n };
    if (/^\d{3,6}$/.test(n)) return { local: n, inter: n, brut: n };   // numéro court
    return null;
  };
  F.estMobile = s => /^\+33[67]/.test((F.tel(s) || {}).brut || '');

  /* ---------- numéros d'entreprise ---------- */
  const luhn = s => { let t = 0; for (let i = 0; i < s.length; i++) { let v = +s[s.length - 1 - i]; if (i % 2) { v *= 2; if (v > 9) v -= 9; } t += v; } return t % 10 === 0; };
  F.sirenValide = s => /^\d{9}$/.test(s) && luhn(s);
  F.siretValide = s => /^\d{14}$/.test(s) && (luhn(s) || /^356000000/.test(s));   // La Poste fait exception
  F.tva = siren => { if (!/^\d{9}$/.test(siren)) return ''; const c = (12 + 3 * (+siren % 97)) % 97; return 'FR' + ('0' + c).slice(-2) + siren; };
  F.groupes = (s, t) => { s = String(s || '').replace(/\D/g, ''); return t === 'siret' ? s.replace(/^(\d{3})(\d{3})(\d{3})(\d{5})$/, '$1 $2 $3 $4') : s.replace(/^(\d{3})(\d{3})(\d{3})$/, '$1 $2 $3'); };
  F.EFFECTIFS = { NN: 'non renseigné', '00': '0 salarié', '01': '1 ou 2 salariés', '02': '3 à 5 salariés', '03': '6 à 9 salariés', 11: '10 à 19 salariés', 12: '20 à 49 salariés', 21: '50 à 99 salariés', 22: '100 à 199 salariés', 31: '200 à 249 salariés', 32: '250 à 499 salariés', 41: '500 à 999 salariés', 42: '1 000 à 1 999 salariés', 51: '2 000 à 4 999 salariés', 52: '5 000 à 9 999 salariés', 53: '10 000 salariés et plus' };
  /* Catégories juridiques (Insee) : les plus courantes au niveau 3, sinon le niveau 2. */
  F.FORMES = { 1000: 'Entrepreneur individuel', 5202: 'Société en nom collectif', 5306: 'Société en commandite simple', 5498: 'EURL', 5499: 'SARL', 5505: 'SA à participation ouvrière', 5599: 'SA à conseil d\'administration', 5699: 'SA à directoire', 5710: 'SAS', 5720: 'SASU', 5800: 'Société européenne', 6220: 'GIE', 6540: 'SCI', 6599: 'Société civile', 9220: 'Association déclarée', 9300: 'Fondation',
    10: 'Entrepreneur individuel', 21: 'Indivision', 22: 'Société créée de fait', 23: 'Société en participation', 31: 'Personne morale étrangère immatriculée au RCS', 32: 'Personne morale étrangère', 41: 'Établissement public industriel ou commercial', 51: 'Société coopérative commerciale', 52: 'Société en nom collectif', 53: 'Société en commandite', 54: 'SARL', 55: 'SA à conseil d\'administration', 56: 'SA à directoire', 57: 'SAS', 58: 'Société européenne', 61: 'Caisse d\'épargne', 62: 'GIE', 63: 'Coopérative agricole', 64: 'Mutuelle d\'assurance', 65: 'Société civile', 69: 'Autre personne morale au RCS', 71: 'Administration de l\'État', 72: 'Collectivité territoriale', 73: 'Établissement public administratif', 74: 'Personne morale de droit public', 81: 'Organisme de protection sociale', 82: 'Mutuelle', 83: 'Comité d\'entreprise', 84: 'Organisme professionnel', 85: 'Organisme de retraite', 91: 'Syndicat de copropriété', 92: 'Association', 93: 'Fondation', 99: 'Personne morale de droit privé' };
  F.forme = c => F.FORMES[c] || F.FORMES[String(c).slice(0, 2)] || '';
  F.activite = ape => { const c = propre(ape).toUpperCase().replace(/^(\d\d)\.?(\d\d)([A-Z])$/, '$1.$2$3'); return (Codes.NAF || {})[c] || ''; };

  /* ---------- étiquettes proposées ---------- */
  F.ETIQ_TEL = ['Standard', 'Accueil', 'Ligne directe', 'Mobile', 'Atelier', 'Commercial', 'Comptabilité', 'SAV', 'Fax'];
  F.ETIQ_MAIL = ['Contact', 'Commercial', 'Comptabilité', 'Devis', 'SAV'];
  F.ETIQ_ADR = ['Siège', 'Succursale', 'Établissement', 'Atelier', 'Dépôt', 'Livraison', 'Facturation'];
  F.ETIQ_SITE = ['Site web', 'LinkedIn', 'Google Maps', 'Facebook', 'Pappers', 'Annuaire'];
  F.RENCONTRES = ['Salon', 'Portes ouvertes', 'Visite', 'Rendez-vous', 'Appel', 'Prospection', 'Conférence', 'Formation', 'Chantier', 'Autre'];
  F.MACHINES = ['Tour CN', 'Tour conventionnel', 'Décolleteuse', 'Centre d\'usinage vertical', 'Centre d\'usinage horizontal', 'Centre 5 axes', 'Fraiseuse', 'Rectifieuse', 'Électroérosion à fil', 'Électroérosion par enfonçage', 'Presse plieuse', 'Cisaille', 'Découpe laser tôle', 'Découpe laser tube', 'Découpe plasma', 'Découpe jet d\'eau', 'Poinçonneuse', 'Rouleuse', 'Cintreuse', 'Robot de soudure', 'Poste à souder', 'Scie', 'Perceuse', 'Presse', 'Machine à mesurer', 'Imprimante 3D', 'Autre'];
  F.ETATS = ['Neuf', 'Bon état', 'Usé', 'À remplacer', 'À vendre'];
  /* Noms des personnes de la fiche, pour étiqueter un numéro ou un mail. */
  F.etiquettesPersonnes = f => (f.personnes || []).map(F.nomComplet).filter(x => x);

  /* ---------- nom affiché ---------- */
  F.titre = f => F.nomComplet((f.personnes || [])[0]) || propre((f.societe || {}).nom) || 'Fiche sans nom';
  F.sousTitre = f => { const p = (f.personnes || [])[0], s = propre((f.societe || {}).nom); return [p && F.nomComplet(p) ? propre(p.fonction) : '', p && F.nomComplet(p) ? s : propre((f.adresses || [])[0] && f.adresses[0].ville)].filter(x => x).join(' · '); };
  F.adresseTexte = a => [propre(a.rue), propre(a.complement), [propre(a.cp), propre(a.ville)].filter(x => x).join(' '), /^france$/i.test(propre(a.pays)) ? '' : propre(a.pays)].filter(x => x).join(', ');

  /* ---------- la note, toujours dans le même ordre ----------
     Ce qu'on cherche en ouvrant une fiche : qui, d'où on le connaît, la société, son métier, ses machines,
     puis ce qu'on a noté, et en dernier d'où viennent les informations. */
  const ligne = (l, x) => { x = propre(x); if (x) l.push(x); };
  F.machineTexte = m => {
    const n = parseInt(m.nombre, 10) > 1 ? parseInt(m.nombre, 10) + ' × ' : '', mm = [propre(m.marque), propre(m.modele)].filter(x => x).join(' ');
    return n + [propre(m.type) || 'Machine', mm + (propre(m.annee) ? ' (' + propre(m.annee) + ')' : ''), propre(m.cn) ? 'CN ' + propre(m.cn) : '', propre(m.capacites), propre(m.options), propre(m.etat), propre(m.projet), propre(m.remarques)].filter(x => x).join(' – ');
  };
  F.rencontreTexte = r => { r = r || {}; const quoi = [propre(r.type), propre(r.evenement) + (propre(r.nature) ? ' (' + propre(r.nature) + ')' : '')].filter(x => x).join(' – '); return [quoi, F.dateFr(r.date), propre(r.lieu)].filter(x => x).join(', '); };
  F.donneParTexte = d => { d = d || {}; const qui = [propre(d.qui), propre(d.societe) ? '(' + propre(d.societe) + ')' : ''].filter(x => x).join(' '); return qui ? qui + (d.date ? ', le ' + F.dateFr(d.date) : '') + (propre(d.comment) ? ' – ' + propre(d.comment) : '') : ''; };
  F.liens = s => { const n = String(s || '').replace(/\D/g, ''); return n.length >= 9 ? ['https://www.pappers.fr/entreprise/' + n.slice(0, 9), 'https://annuaire-entreprises.data.gouv.fr/entreprise/' + n.slice(0, 9)] : []; };

  /* o.court : version pour un QR code lisible (sans les liens ni l'historique, machines résumées). */
  F.note = (f, o) => {
    o = o || {}; const b = [], s = f.societe || {};
    const P = (f.personnes || []).filter(p => F.nomComplet(p) || propre(p.fonction));
    if (P.length) { b.push('🕵️ Contacts :'); P.forEach(p => { b.push('• ' + [F.nomComplet(p), propre(p.fonction)].filter(x => x).join(' – ')); if (propre(p.interets)) b.push('  Centres d\'intérêt : ' + propre(p.interets)); if (propre(p.notes)) b.push('  ' + propre(p.notes)); }); }
    const r = F.rencontreTexte(f.rencontre), d = F.donneParTexte(f.donnePar);
    if (r) b.push('Rencontre : ' + r); if (d) b.push('Donné par : ' + d);
    const so = [];
    ligne(so, s.nom ? 'Raison sociale : ' + propre(s.nom) + (propre(s.enseigne) && propre(s.enseigne) !== propre(s.nom) ? ' (' + propre(s.enseigne) + ')' : '') : '');
    ligne(so, [s.siren ? 'SIREN : ' + F.groupes(s.siren) : '', s.siret ? 'SIRET : ' + F.groupes(s.siret, 'siret') + (s.siretLib ? ' (' + s.siretLib + ')' : '') : ''].filter(x => x).join(' · '));
    ligne(so, s.tva ? 'N° TVA : ' + s.tva : '');
    ligne(so, [propre(s.forme) ? 'Forme : ' + propre(s.forme) : '', s.creation ? 'Créée le ' + F.dateFr(s.creation) : '', propre(s.effectif) ? 'Effectif : ' + propre(s.effectif) : ''].filter(x => x).join(' · '));
    ligne(so, propre(s.capital) ? 'Capital : ' + propre(s.capital) : '');
    ligne(so, propre(s.dirigeants) ? 'Dirigeants : ' + propre(s.dirigeants) : '');
    ligne(so, propre(s.etablissements) ? 'Établissements : ' + propre(s.etablissements) : '');
    (f.adresses || []).forEach(a => { const t = F.adresseTexte(a); if (t && !o.court) ligne(so, (propre(a.lib) || 'Adresse') + ' : ' + t); });
    ligne(so, propre(s.infos));
    if (!o.court) F.liens(s.siren || s.siret).forEach(l => so.push(l));
    if (so.length) { if (b.length) b.push(''); b.push('🗂️ Infos société :'); so.forEach(x => b.push(x)); }
    const sec = [propre(f.secteur), propre(f.ape) ? 'code APE ' + propre(f.ape).toUpperCase() : ''].filter(x => x);
    if (sec.length) { if (b.length) b.push(''); b.push('🛒 Secteur d\'activité : ' + (sec.length > 1 ? sec[0] + ' (' + sec[1] + ')' : sec[0])); }
    const M = (f.machines || []).filter(m => propre(m.type) || propre(m.marque) || propre(m.modele));
    if (M.length) { if (b.length) b.push(''); b.push('⚙️ Parc Machines :'); M.forEach(m => b.push('• ' + (o.court ? [parseInt(m.nombre, 10) > 1 ? parseInt(m.nombre, 10) + ' ×' : '', propre(m.type), propre(m.marque), propre(m.modele)].filter(x => x).join(' ') : F.machineTexte(m)))); }
    if (propre(f.notes)) { if (b.length) b.push(''); b.push('Notes : ' + propre(f.notes)); }
    if (!o.court) {
      const im = (f.imports || []).map(i => i.source + (i.date ? ' (' + F.dateFr(i.date) + ')' : '')).filter((x, i, l) => l.indexOf(x) === i);
      if (b.length) b.push(''); b.push('Fiche créée le ' + F.dateFr(f.cree) + (f.modifie && f.modifie !== f.cree ? ', modifiée le ' + F.dateFr(f.modifie) : '')); if (im.length) b.push('Importé : ' + im.join(', '));
    }
    return b.join('\n');
  };

  /* ---------- vCard 3.0 ----------
     Les étiquettes libres (« Standard », « Pierre DUPONT », « Siège ») passent par X-ABLabel, que lisent Google Contacts et l'iPhone. */
  const vcf = s => propre(s).replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1');
  F.vcard = (f, o) => {
    o = o || {}; const p = (f.personnes || [])[0] || {}, s = f.societe || {}, l = ['BEGIN:VCARD', 'VERSION:3.0'], nom = F.nomComplet(p); let k = 0;
    const item = (ligne, lab, std) => { if (lab && std.indexOf(lab) < 0) { k++; l.push('item' + k + '.' + ligne); l.push('item' + k + '.X-ABLabel:' + vcf(lab)); } else l.push(ligne); };
    l.push('N:' + vcf(F.nom(p.nom)) + ';' + vcf(F.prenom(p.prenom)) + ';;;'); l.push('FN:' + vcf(nom || s.nom || 'Contact'));
    if (propre(s.nom)) l.push('ORG:' + vcf(s.nom)); if (propre(p.fonction) && nom) l.push('TITLE:' + vcf(p.fonction));
    (f.tels || []).forEach(t => { const n = F.tel(t.v); if (!n) return; const lab = propre(t.qui), ty = /^fax/i.test(lab) ? 'WORK,FAX' : /mobile|portable/i.test(lab) || (F.estMobile(t.v) && !lab) ? 'CELL' : 'WORK,VOICE'; item('TEL;TYPE=' + ty + ':' + n.inter, lab, ['Mobile', 'Fax']); });
    (f.mails || []).forEach(m => { if (propre(m.v)) item('EMAIL;TYPE=INTERNET,WORK:' + propre(m.v), propre(m.qui), []); });
    (f.adresses || []).forEach(a => { if (F.adresseTexte(a)) item('ADR;TYPE=WORK:;' + vcf(a.complement) + ';' + vcf(a.rue) + ';' + vcf(a.ville) + ';;' + vcf(a.cp) + ';' + vcf(propre(a.pays) || 'France'), propre(a.lib), []); });
    (f.sites || []).forEach(u => { const v = propre(u.v); if (v && !(o.court && /maps|pappers|annuaire/i.test(u.lib || ''))) item('URL:' + (/^[a-z][a-z0-9+.-]*:/i.test(v) ? v : 'https://' + v), propre(u.lib), []); });
    if (o.note !== false) { const n = F.note(f, o); if (n) l.push('NOTE:' + vcf(n)); }
    return l.concat('END:VCARD').join('\r\n') + '\r\n';
  };

  /* ---------- Google Contacts (.csv) : le fichier de « Importer » dans contacts.google.com ---------- */
  F.csvGoogle = (fiches, libelle) => {
    const max = k => Math.max(1, Math.max.apply(0, fiches.map(f => (f[k] || []).length))), nT = max('tels'), nM = max('mails'), nA = max('adresses'), nS = max('sites'), CH = 4;
    const t = ['First Name', 'Middle Name', 'Last Name', 'Name Prefix', 'Name Suffix', 'Nickname', 'File As', 'Organization Name', 'Organization Title', 'Organization Department', 'Birthday', 'Notes', 'Labels'];
    for (let i = 1; i <= nM; i++) t.push('E-mail ' + i + ' - Label', 'E-mail ' + i + ' - Value');
    for (let i = 1; i <= nT; i++) t.push('Phone ' + i + ' - Label', 'Phone ' + i + ' - Value');
    for (let i = 1; i <= nA; i++) t.push('Address ' + i + ' - Label', 'Address ' + i + ' - Formatted', 'Address ' + i + ' - Street', 'Address ' + i + ' - City', 'Address ' + i + ' - PO Box', 'Address ' + i + ' - Region', 'Address ' + i + ' - Postal Code', 'Address ' + i + ' - Country', 'Address ' + i + ' - Extended Address');
    for (let i = 1; i <= nS; i++) t.push('Website ' + i + ' - Label', 'Website ' + i + ' - Value');
    for (let i = 1; i <= CH; i++) t.push('Custom Field ' + i + ' - Label', 'Custom Field ' + i + ' - Value');
    const lignes = fiches.map(f => {
      const p = (f.personnes || [])[0] || {}, s = f.societe || {}, r = [F.prenom(p.prenom), '', F.nom(p.nom), '', '', '', '', propre(s.nom), F.nomComplet(p) ? propre(p.fonction) : '', '', '', F.note(f), ['* myContacts'].concat(libelle ? [libelle] : []).join(' ::: ')];
      for (let i = 0; i < nM; i++) { const m = (f.mails || [])[i] || {}; r.push(propre(m.v) ? propre(m.qui) || 'Travail' : '', propre(m.v)); }
      for (let i = 0; i < nT; i++) { const x = (f.tels || [])[i] || {}, n = F.tel(x.v); r.push(n ? propre(x.qui) || (F.estMobile(x.v) ? 'Mobile' : 'Travail') : '', n ? n.inter : ''); }
      for (let i = 0; i < nA; i++) { const a = (f.adresses || [])[i] || {}, v = F.adresseTexte(a); r.push(v ? propre(a.lib) || 'Travail' : '', v, propre(a.rue), propre(a.ville), '', '', propre(a.cp), v ? propre(a.pays) || 'France' : '', propre(a.complement)); }
      for (let i = 0; i < nS; i++) { const u = (f.sites || [])[i] || {}; r.push(propre(u.v) ? propre(u.lib) || 'Site web' : '', propre(u.v)); }
      const c = [['SIRET', s.siret ? F.groupes(s.siret, 'siret') : ''], ['N° TVA', s.tva], ['Code APE', propre(f.ape).toUpperCase()], ['Rencontre', F.rencontreTexte(f.rencontre)]].filter(x => propre(x[1]));
      for (let i = 0; i < CH; i++) r.push(c[i] ? c[i][0] : '', c[i] ? propre(c[i][1]) : '');
      return r;
    });
    const q = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    return '\ufeff' + [t].concat(lignes).map(r => r.map(q).join(',')).join('\r\n') + '\r\n';
  };

  /* ---------- relire une vCard (code lu, fichier) ---------- */
  F.depuisVcard = txt => {
    const f = F.nouvelle(), l = String(txt).replace(/\r?\n[ \t]/g, '').split(/\r?\n/), lab = {}, d = v => v.replace(/\\n/gi, '\n').replace(/\\([,;\\])/g, '$1');
    l.forEach(x => { const m = /^(item\d+)\.X-ABLABEL:(.*)$/i.exec(x); if (m) lab[m[1].toLowerCase()] = d(m[2]); });
    const p = {}; f.personnes.push(p);
    l.forEach(x => {
      const m = /^(?:(item\d+)\.)?([A-Z-]+)((?:;[^:]*)?):(.*)$/i.exec(x); if (!m) return; const k = m[2].toUpperCase(), par = m[3].toUpperCase(), v = m[4], et = m[1] ? lab[m[1].toLowerCase()] || '' : '';
      if (k === 'N') { const n = v.split(';'); p.nom = F.nom(d(n[0] || '')); p.prenom = F.prenom(d(n[1] || '')); }
      else if (k === 'FN' && !p.nom) { const n = F.couperNom(d(v)); p.prenom = n.prenom; p.nom = n.nom; }
      else if (k === 'ORG') f.societe.nom = d(v.split(';')[0]); else if (k === 'TITLE') p.fonction = d(v);
      else if (k === 'TEL') { const n = F.tel(v); if (n) f.tels.push({ v: n.local, qui: et || (/FAX/.test(par) ? 'Fax' : /CELL/.test(par) ? 'Mobile' : '') }); }
      else if (k === 'EMAIL') f.mails.push({ v: d(v), qui: et }); else if (k === 'URL') f.sites.push({ v: d(v), lib: et || (/linkedin/i.test(v) ? 'LinkedIn' : 'Site web') });
      else if (k === 'ADR') { const a = v.split(';').map(d); f.adresses.push({ lib: et, complement: a[1] || '', rue: a[2] || '', ville: a[3] || '', cp: a[5] || '', pays: a[6] || '' }); }
      else if (k === 'NOTE') f.notes = d(v);
    });
    if (!F.nomComplet(p) && !propre(p.fonction)) f.personnes = [];
    return f;
  };
  /* Ancien contenu « contact » des codes 0.1.0 → fiche. */
  F.depuisAncien = c => { const f = F.nouvelle(); if (propre(c.p) || propre(c.n)) f.personnes.push({ prenom: F.prenom(c.p), nom: F.nom(c.n), fonction: propre(c.f) }); f.societe.nom = propre(c.o);
    lignes(c.tel).forEach(v => f.tels.push({ v, qui: '' })); lignes(c.mail).forEach(v => f.mails.push({ v, qui: '' })); lignes(c.url).forEach(v => f.sites.push({ v, lib: '' }));
    lignes(c.adr).forEach(a => { const m = /^(.*?)[, ]+(\d{5})\s+(.+)$/.exec(a); f.adresses.push(m ? { rue: m[1], cp: m[2], ville: m[3] } : { rue: a }); }); f.notes = propre(c.note); return f; };

  /* Fusionne des trouvailles dans une fiche sans rien écraser ni doubler. */
  F.fusionner = (f, t) => {
    const deja = (l, v, cle) => l.some(x => cle(x) === cle({ v }));
    const telCle = x => (F.tel(x.v) || {}).brut || propre(x.v), mailCle = x => propre(x.v).toLowerCase(), siteCle = x => propre(x.v).toLowerCase().replace(/^https?:\/\/(www\.)?/, '').replace(/\/+$/, '');
    (t.tels || []).forEach(x => { if (F.tel(x.v) && !deja(f.tels, x.v, telCle)) f.tels.push({ v: F.tel(x.v).local, qui: x.qui || '' }); });
    (t.mails || []).forEach(x => { if (propre(x.v) && !deja(f.mails, x.v, mailCle)) f.mails.push({ v: propre(x.v), qui: x.qui || '' }); });
    (t.sites || []).forEach(x => { if (propre(x.v) && !deja(f.sites, x.v, siteCle)) f.sites.push({ v: propre(x.v), lib: x.lib || '' }); });
    (t.adresses || []).forEach(a => { const k = F.adresseTexte(a).toLowerCase(); if (k && !f.adresses.some(b => F.adresseTexte(b).toLowerCase() === k)) f.adresses.push(Object.assign({ lib: '', rue: '', complement: '', cp: '', ville: '', pays: '' }, a)); });
    (t.personnes || []).forEach(p => { const n = F.nomComplet(p).toLowerCase(); if (!n) return; const q = f.personnes.filter(x => F.nomComplet(x).toLowerCase() === n)[0]; if (q) { ['fonction', 'interets', 'linkedin'].forEach(k => { if (!propre(q[k]) && propre(p[k])) q[k] = p[k]; }); } else f.personnes.push(Object.assign({ prenom: '', nom: '', fonction: '', interets: '' }, p)); });
    if (t.societe) Object.keys(t.societe).forEach(k => { if (propre(t.societe[k]) && !propre(f.societe[k])) f.societe[k] = t.societe[k]; else if (t.ecraser && propre(t.societe[k])) f.societe[k] = t.societe[k]; });
    if (propre(t.secteur) && !propre(f.secteur)) f.secteur = t.secteur; if (propre(t.ape) && !propre(f.ape)) f.ape = t.ape;
    if (t.source) f.imports.push({ source: t.source, date: aujourdhui() });
    f.modifie = aujourdhui(); return f;
  };
  /* Libellés NAF rév. 2 (Insee, Licence Ouverte 2.0), fabriqués par outils/tables.py. */
  Codes.NAF = {"01.11Z":"Culture de céréales (à l'exception du riz), de légumineuses et de graines oléagineuses","01.12Z":"Culture du riz","01.13Z":"Culture de légumes, de melons, de racines et de tubercules","01.14Z":"Culture de la canne à sucre","01.15Z":"Culture du tabac","01.16Z":"Culture de plantes à fibres","01.19Z":"Autres cultures non permanentes","01.21Z":"Culture de la vigne","01.22Z":"Culture de fruits tropicaux et subtropicaux","01.23Z":"Culture d'agrumes","01.24Z":"Culture de fruits à pépins et à noyau","01.25Z":"Culture d'autres fruits d'arbres ou d'arbustes et de fruits à coque","01.26Z":"Culture de fruits oléagineux","01.27Z":"Culture de plantes à boissons","01.28Z":"Culture de plantes à épices, aromatiques, médicinales et pharmaceutiques","01.29Z":"Autres cultures permanentes","01.30Z":"Reproduction de plantes","01.41Z":"Élevage de vaches laitières","01.42Z":"Élevage d'autres bovins et de buffles","01.43Z":"Élevage de chevaux et d'autres équidés","01.44Z":"Élevage de chameaux et d'autres camélidés","01.45Z":"Élevage d'ovins et de caprins","01.46Z":"Élevage de porcins","01.47Z":"Élevage de volailles","01.49Z":"Élevage d'autres animaux","01.50Z":"Culture et élevage associés","01.61Z":"Activités de soutien aux cultures","01.62Z":"Activités de soutien à la production animale","01.63Z":"Traitement primaire des récoltes","01.64Z":"Traitement des semences","01.70Z":"Chasse, piégeage et services annexes","02.10Z":"Sylviculture et autres activités forestières","02.20Z":"Exploitation forestière","02.30Z":"Récolte de produits forestiers non ligneux poussant à l'état sauvage","02.40Z":"Services de soutien à l'exploitation forestière","03.11Z":"Pêche en mer","03.12Z":"Pêche en eau douce","03.21Z":"Aquaculture en mer","03.22Z":"Aquaculture en eau douce","05.10Z":"Extraction de houille","05.20Z":"Extraction de lignite","06.10Z":"Extraction de pétrole brut","06.20Z":"Extraction de gaz naturel","07.10Z":"Extraction de minerais de fer","07.21Z":"Extraction de minerais d'uranium et de thorium","07.29Z":"Extraction d'autres minerais de métaux non ferreux","08.11Z":"Extraction de pierres ornementales et de construction, de calcaire industriel, de gypse, de craie et d'ardoise","08.12Z":"Exploitation de gravières et sablières, extraction d'argiles et de kaolin","08.91Z":"Extraction des minéraux chimiques et d'engrais minéraux","08.92Z":"Extraction de tourbe","08.93Z":"Production de sel","08.99Z":"Autres activités extractives n.c.a.","09.10Z":"Activités de soutien à l'extraction d'hydrocarbures","09.90Z":"Activités de soutien aux autres industries extractives","10.11Z":"Transformation et conservation de la viande de boucherie","10.12Z":"Transformation et conservation de la viande de volaille","10.13A":"Préparation industrielle de produits à base de viande","10.13B":"Charcuterie","10.20Z":"Transformation et conservation de poisson, de crustacés et de mollusques","10.31Z":"Transformation et conservation de pommes de terre","10.32Z":"Préparation de jus de fruits et légumes","10.39A":"Autre transformation et conservation de légumes","10.39B":"Transformation et conservation de fruits","10.41A":"Fabrication d'huiles et graisses brutes","10.41B":"Fabrication d'huiles et graisses raffinées","10.42Z":"Fabrication de margarine et graisses comestibles similaires","10.51A":"Fabrication de lait liquide et de produits frais","10.51B":"Fabrication de beurre","10.51C":"Fabrication de fromage","10.51D":"Fabrication d'autres produits laitiers","10.52Z":"Fabrication de glaces et sorbets","10.61A":"Meunerie","10.61B":"Autres activités du travail des grains","10.62Z":"Fabrication de produits amylacés","10.71A":"Fabrication industrielle de pain et de pâtisserie fraîche","10.71B":"Cuisson de produits de boulangerie","10.71C":"Boulangerie et boulangerie-pâtisserie","10.71D":"Pâtisserie","10.72Z":"Fabrication de biscuits, biscottes et pâtisseries de conservation","10.73Z":"Fabrication de pâtes alimentaires","10.81Z":"Fabrication de sucre","10.82Z":"Fabrication de cacao, chocolat et de produits de confiserie","10.83Z":"Transformation du thé et du café","10.84Z":"Fabrication de condiments et assaisonnements","10.85Z":"Fabrication de plats préparés","10.86Z":"Fabrication d'aliments homogénéisés et diététiques","10.89Z":"Fabrication d'autres produits alimentaires n.c.a.","10.91Z":"Fabrication d'aliments pour animaux de ferme","10.92Z":"Fabrication d'aliments pour animaux de compagnie","11.01Z":"Production de boissons alcooliques distillées","11.02A":"Fabrication de vins effervescents","11.02B":"Vinification","11.03Z":"Fabrication de cidre et de vins de fruits","11.04Z":"Production d'autres boissons fermentées non distillées","11.05Z":"Fabrication de bière","11.06Z":"Fabrication de malt","11.07A":"Industrie des eaux de table","11.07B":"Production de boissons rafraîchissantes","12.00Z":"Fabrication de produits à base de tabac","13.10Z":"Préparation de fibres textiles et filature","13.20Z":"Tissage","13.30Z":"Ennoblissement textile","13.91Z":"Fabrication d'étoffes à mailles","13.92Z":"Fabrication d'articles textiles, sauf habillement","13.93Z":"Fabrication de tapis et moquettes","13.94Z":"Fabrication de ficelles, cordes et filets","13.95Z":"Fabrication de non-tissés, sauf habillement","13.96Z":"Fabrication d'autres textiles techniques et industriels","13.99Z":"Fabrication d'autres textiles n.c.a.","14.11Z":"Fabrication de vêtements en cuir","14.12Z":"Fabrication de vêtements de travail","14.13Z":"Fabrication de vêtements de dessus","14.14Z":"Fabrication de vêtements de dessous","14.19Z":"Fabrication d'autres vêtements et accessoires","14.20Z":"Fabrication d'articles en fourrure","14.31Z":"Fabrication d'articles chaussants à mailles","14.39Z":"Fabrication d'autres articles à mailles","15.11Z":"Apprêt et tannage des cuirs ; préparation et teinture des fourrures","15.12Z":"Fabrication d'articles de voyage, de maroquinerie et de sellerie","15.20Z":"Fabrication de chaussures","16.10A":"Sciage et rabotage du bois, hors imprégnation","16.10B":"Imprégnation du bois","16.21Z":"Fabrication de placage et de panneaux de bois","16.22Z":"Fabrication de parquets assemblés","16.23Z":"Fabrication de charpentes et d'autres menuiseries","16.24Z":"Fabrication d'emballages en bois","16.29Z":"Fabrication d'objets divers en bois ; fabrication d'objets en liège, vannerie et sparterie","17.11Z":"Fabrication de pâte à papier","17.12Z":"Fabrication de papier et de carton","17.21A":"Fabrication de carton ondulé","17.21B":"Fabrication de cartonnages","17.21C":"Fabrication d'emballages en papier","17.22Z":"Fabrication d'articles en papier à usage sanitaire ou domestique","17.23Z":"Fabrication d'articles de papeterie","17.24Z":"Fabrication de papiers peints","17.29Z":"Fabrication d'autres articles en papier ou en carton","18.11Z":"Imprimerie de journaux","18.12Z":"Autre imprimerie (labeur)","18.13Z":"Activités de pré-presse","18.14Z":"Reliure et activités connexes","18.20Z":"Reproduction d'enregistrements","19.10Z":"Cokéfaction","19.20Z":"Raffinage du pétrole","20.11Z":"Fabrication de gaz industriels","20.12Z":"Fabrication de colorants et de pigments","20.13A":"Enrichissement et retraitement de matières nucléaires","20.13B":"Fabrication d'autres produits chimiques inorganiques de base n.c.a.","20.14Z":"Fabrication d'autres produits chimiques organiques de base","20.15Z":"Fabrication de produits azotés et d'engrais","20.16Z":"Fabrication de matières plastiques de base","20.17Z":"Fabrication de caoutchouc synthétique","20.20Z":"Fabrication de pesticides et d'autres produits agrochimiques","20.30Z":"Fabrication de peintures, vernis, encres et mastics","20.41Z":"Fabrication de savons, détergents et produits d'entretien","20.42Z":"Fabrication de parfums et de produits pour la toilette","20.51Z":"Fabrication de produits explosifs","20.52Z":"Fabrication de colles","20.53Z":"Fabrication d'huiles essentielles","20.59Z":"Fabrication d'autres produits chimiques n.c.a.","20.60Z":"Fabrication de fibres artificielles ou synthétiques","21.10Z":"Fabrication de produits pharmaceutiques de base","21.20Z":"Fabrication de préparations pharmaceutiques","22.11Z":"Fabrication et rechapage de pneumatiques","22.19Z":"Fabrication d'autres articles en caoutchouc","22.21Z":"Fabrication de plaques, feuilles, tubes et profilés en matières plastiques","22.22Z":"Fabrication d'emballages en matières plastiques","22.23Z":"Fabrication d'éléments en matières plastiques pour la construction","22.29A":"Fabrication de pièces techniques à base de matières plastiques","22.29B":"Fabrication de produits de consommation courante en matières plastiques","23.11Z":"Fabrication de verre plat","23.12Z":"Façonnage et transformation du verre plat","23.13Z":"Fabrication de verre creux","23.14Z":"Fabrication de fibres de verre","23.19Z":"Fabrication et façonnage d'autres articles en verre, y compris verre technique","23.20Z":"Fabrication de produits réfractaires","23.31Z":"Fabrication de carreaux en céramique","23.32Z":"Fabrication de briques, tuiles et produits de construction, en terre cuite","23.41Z":"Fabrication d'articles céramiques à usage domestique ou ornemental","23.42Z":"Fabrication d'appareils sanitaires en céramique","23.43Z":"Fabrication d'isolateurs et pièces isolantes en céramique","23.44Z":"Fabrication d'autres produits céramiques à usage technique","23.49Z":"Fabrication d'autres produits céramiques","23.51Z":"Fabrication de ciment","23.52Z":"Fabrication de chaux et plâtre","23.61Z":"Fabrication d'éléments en béton pour la construction","23.62Z":"Fabrication d'éléments en plâtre pour la construction","23.63Z":"Fabrication de béton prêt à l'emploi","23.64Z":"Fabrication de mortiers et bétons secs","23.65Z":"Fabrication d'ouvrages en fibre-ciment","23.69Z":"Fabrication d'autres ouvrages en béton, en ciment ou en plâtre","23.70Z":"Taille, façonnage et finissage de pierres","23.91Z":"Fabrication de produits abrasifs","23.99Z":"Fabrication d'autres produits minéraux non métalliques n.c.a.","24.10Z":"Sidérurgie","24.20Z":"Fabrication de tubes, tuyaux, profilés creux et accessoires correspondants en acier","24.31Z":"Étirage à froid de barres","24.32Z":"Laminage à froid de feuillards","24.33Z":"Profilage à froid par formage ou pliage","24.34Z":"Tréfilage à froid","24.41Z":"Production de métaux précieux","24.42Z":"Métallurgie de l'aluminium","24.43Z":"Métallurgie du plomb, du zinc ou de l'étain","24.44Z":"Métallurgie du cuivre","24.45Z":"Métallurgie des autres métaux non ferreux","24.46Z":"Élaboration et transformation de matières nucléaires","24.51Z":"Fonderie de fonte","24.52Z":"Fonderie d'acier","24.53Z":"Fonderie de métaux légers","24.54Z":"Fonderie d'autres métaux non ferreux","25.11Z":"Fabrication de structures métalliques et de parties de structures","25.12Z":"Fabrication de portes et fenêtres en métal","25.21Z":"Fabrication de radiateurs et de chaudières pour le chauffage central","25.29Z":"Fabrication d'autres réservoirs, citernes et conteneurs métalliques","25.30Z":"Fabrication de générateurs de vapeur, à l'exception des chaudières pour le chauffage central","25.40Z":"Fabrication d'armes et de munitions","25.50A":"Forge, estampage, matriçage ; métallurgie des poudres","25.50B":"Découpage, emboutissage","25.61Z":"Traitement et revêtement des métaux","25.62A":"Décolletage","25.62B":"Mécanique industrielle","25.71Z":"Fabrication de coutellerie","25.72Z":"Fabrication de serrures et de ferrures","25.73A":"Fabrication de moules et modèles","25.73B":"Fabrication d'autres outillages","25.91Z":"Fabrication de fûts et emballages métalliques similaires","25.92Z":"Fabrication d'emballages métalliques légers","25.93Z":"Fabrication d'articles en fils métalliques, de chaînes et de ressorts","25.94Z":"Fabrication de vis et de boulons","25.99A":"Fabrication d'articles métalliques ménagers","25.99B":"Fabrication d'autres articles métalliques","26.11Z":"Fabrication de composants électroniques","26.12Z":"Fabrication de cartes électroniques assemblées","26.20Z":"Fabrication d'ordinateurs et d'équipements périphériques","26.30Z":"Fabrication d'équipements de communication","26.40Z":"Fabrication de produits électroniques grand public","26.51A":"Fabrication d'équipements d'aide à la navigation","26.51B":"Fabrication d'instrumentation scientifique et technique","26.52Z":"Horlogerie","26.60Z":"Fabrication d'équipements d'irradiation médicale, d'équipements électromédicaux et électrothérapeutiques","26.70Z":"Fabrication de matériels optique et photographique","26.80Z":"Fabrication de supports magnétiques et optiques","27.11Z":"Fabrication de moteurs, génératrices et transformateurs électriques","27.12Z":"Fabrication de matériel de distribution et de commande électrique","27.20Z":"Fabrication de piles et d'accumulateurs électriques","27.31Z":"Fabrication de câbles de fibres optiques","27.32Z":"Fabrication d'autres fils et câbles électroniques ou électriques","27.33Z":"Fabrication de matériel d'installation électrique","27.40Z":"Fabrication d'appareils d'éclairage électrique","27.51Z":"Fabrication d'appareils électroménagers","27.52Z":"Fabrication d'appareils ménagers non électriques","27.90Z":"Fabrication d'autres matériels électriques","28.11Z":"Fabrication de moteurs et turbines, à l'exception des moteurs d'avions et de véhicules","28.12Z":"Fabrication d'équipements hydrauliques et pneumatiques","28.13Z":"Fabrication d'autres pompes et compresseurs","28.14Z":"Fabrication d'autres articles de robinetterie","28.15Z":"Fabrication d'engrenages et d'organes mécaniques de transmission","28.21Z":"Fabrication de fours et brûleurs","28.22Z":"Fabrication de matériel de levage et de manutention","28.23Z":"Fabrication de machines et d'équipements de bureau (à l'exception des ordinateurs et équipements périphériques)","28.24Z":"Fabrication d'outillage portatif à moteur incorporé","28.25Z":"Fabrication d'équipements aérauliques et frigorifiques industriels","28.29A":"Fabrication d'équipements d'emballage, de conditionnement et de pesage","28.29B":"Fabrication d'autres machines d'usage général","28.30Z":"Fabrication de machines agricoles et forestières","28.41Z":"Fabrication de machines-outils pour le travail des métaux","28.49Z":"Fabrication d'autres machines-outils","28.91Z":"Fabrication de machines pour la métallurgie","28.92Z":"Fabrication de machines pour l'extraction ou la construction","28.93Z":"Fabrication de machines pour l'industrie agro-alimentaire","28.94Z":"Fabrication de machines pour les industries textiles","28.95Z":"Fabrication de machines pour les industries du papier et du carton","28.96Z":"Fabrication de machines pour le travail du caoutchouc ou des plastiques","28.99A":"Fabrication de machines d'imprimerie","28.99B":"Fabrication d'autres machines spécialisées","29.10Z":"Construction de véhicules automobiles","29.20Z":"Fabrication de carrosseries et remorques","29.31Z":"Fabrication d'équipements électriques et électroniques automobiles","29.32Z":"Fabrication d'autres équipements automobiles","30.11Z":"Construction de navires et de structures flottantes","30.12Z":"Construction de bateaux de plaisance","30.20Z":"Construction de locomotives et d'autre matériel ferroviaire roulant","30.30Z":"Construction aéronautique et spatiale","30.40Z":"Construction de véhicules militaires de combat","30.91Z":"Fabrication de motocycles","30.92Z":"Fabrication de bicyclettes et de véhicules pour invalides","30.99Z":"Fabrication d'autres équipements de transport n.c.a.","31.01Z":"Fabrication de meubles de bureau et de magasin","31.02Z":"Fabrication de meubles de cuisine","31.03Z":"Fabrication de matelas","31.09A":"Fabrication de sièges d'ameublement d'intérieur","31.09B":"Fabrication d'autres meubles et industries connexes de l'ameublement","32.11Z":"Frappe de monnaie","32.12Z":"Fabrication d'articles de joaillerie et bijouterie","32.13Z":"Fabrication d'articles de bijouterie fantaisie et articles similaires","32.20Z":"Fabrication d'instruments de musique","32.30Z":"Fabrication d'articles de sport","32.40Z":"Fabrication de jeux et jouets","32.50A":"Fabrication de matériel médico-chirurgical et dentaire","32.50B":"Fabrication de lunettes","32.91Z":"Fabrication d'articles de brosserie","32.99Z":"Autres activités manufacturières n.c.a.","33.11Z":"Réparation d'ouvrages en métaux","33.12Z":"Réparation de machines et équipements mécaniques","33.13Z":"Réparation de matériels électroniques et optiques","33.14Z":"Réparation d'équipements électriques","33.15Z":"Réparation et maintenance navale","33.16Z":"Réparation et maintenance d'aéronefs et d'engins spatiaux","33.17Z":"Réparation et maintenance d'autres équipements de transport","33.19Z":"Réparation d'autres équipements","33.20A":"Installation de structures métalliques, chaudronnées et de tuyauterie","33.20B":"Installation de machines et équipements mécaniques","33.20C":"Conception d'ensemble et assemblage sur site industriel d'équipements de contrôle des processus industriels","33.20D":"Installation d'équipements électriques, de matériels électroniques et optiques ou d'autres matériels","35.11Z":"Production d'électricité","35.12Z":"Transport d'électricité","35.13Z":"Distribution d'électricité","35.14Z":"Commerce d'électricité","35.21Z":"Production de combustibles gazeux","35.22Z":"Distribution de combustibles gazeux par conduites","35.23Z":"Commerce de combustibles gazeux par conduites","35.30Z":"Production et distribution de vapeur et d'air conditionné","36.00Z":"Captage, traitement et distribution d'eau","37.00Z":"Collecte et traitement des eaux usées","38.11Z":"Collecte des déchets non dangereux","38.12Z":"Collecte des déchets dangereux","38.21Z":"Traitement et élimination des déchets non dangereux","38.22Z":"Traitement et élimination des déchets dangereux","38.31Z":"Démantèlement d'épaves","38.32Z":"Récupération de déchets triés","39.00Z":"Dépollution et autres services de gestion des déchets","41.10A":"Promotion immobilière de logements","41.10B":"Promotion immobilière de bureaux","41.10C":"Promotion immobilière d'autres bâtiments","41.10D":"Supports juridiques de programmes","41.20A":"Construction de maisons individuelles","41.20B":"Construction d'autres bâtiments","42.11Z":"Construction de routes et autoroutes","42.12Z":"Construction de voies ferrées de surface et souterraines","42.13A":"Construction d'ouvrages d'art","42.13B":"Construction et entretien de tunnels","42.21Z":"Construction de réseaux pour fluides","42.22Z":"Construction de réseaux électriques et de télécommunications","42.91Z":"Construction d'ouvrages maritimes et fluviaux","42.99Z":"Construction d'autres ouvrages de génie civil n.c.a.","43.11Z":"Travaux de démolition","43.12A":"Travaux de terrassement courants et travaux préparatoires","43.12B":"Travaux de terrassement spécialisés ou de grande masse","43.13Z":"Forages et sondages","43.21A":"Travaux d'installation électrique dans tous locaux","43.21B":"Travaux d'installation électrique sur la voie publique","43.22A":"Travaux d'installation d'eau et de gaz en tous locaux","43.22B":"Travaux d'installation d'équipements thermiques et de climatisation","43.29A":"Travaux d'isolation","43.29B":"Autres travaux d'installation n.c.a.","43.31Z":"Travaux de plâtrerie","43.32A":"Travaux de menuiserie bois et PVC","43.32B":"Travaux de menuiserie métallique et serrurerie","43.32C":"Agencement de lieux de vente","43.33Z":"Travaux de revêtement des sols et des murs","43.34Z":"Travaux de peinture et vitrerie","43.39Z":"Autres travaux de finition","43.91A":"Travaux de charpente","43.91B":"Travaux de couverture par éléments","43.99A":"Travaux d'étanchéification","43.99B":"Travaux de montage de structures métalliques","43.99C":"Travaux de maçonnerie générale et gros œuvre de bâtiment","43.99D":"Autres travaux spécialisés de construction","43.99E":"Location avec opérateur de matériel de construction","45.11Z":"Commerce de voitures et de véhicules automobiles légers","45.19Z":"Commerce d'autres véhicules automobiles","45.20A":"Entretien et réparation de véhicules automobiles légers","45.20B":"Entretien et réparation d'autres véhicules automobiles","45.31Z":"Commerce de gros d'équipements automobiles","45.32Z":"Commerce de détail d'équipements automobiles","45.40Z":"Commerce et réparation de motocycles","46.11Z":"Intermédiaires du commerce en matières premières agricoles, animaux vivants, matières premières textiles et produits semi-finis","46.12A":"Centrales d'achat de carburant","46.12B":"Autres intermédiaires du commerce en combustibles, métaux, minéraux et produits chimiques","46.13Z":"Intermédiaires du commerce en bois et matériaux de construction","46.14Z":"Intermédiaires du commerce en machines, équipements industriels, navires et avions","46.15Z":"Intermédiaires du commerce en meubles, articles de ménage et quincaillerie","46.16Z":"Intermédiaires du commerce en textiles, habillement, fourrures, chaussures et articles en cuir","46.17A":"Centrales d'achat alimentaires","46.17B":"Autres intermédiaires du commerce en denrées, boissons et tabac","46.18Z":"Intermédiaires spécialisés dans le commerce d'autres produits spécifiques","46.19A":"Centrales d'achat non alimentaires","46.19B":"Autres intermédiaires du commerce en produits divers","46.21Z":"Commerce de gros (commerce interentreprises) de céréales, de tabac non manufacturé, de semences et d'aliments pour le bétail","46.22Z":"Commerce de gros (commerce interentreprises) de fleurs et plantes","46.23Z":"Commerce de gros (commerce interentreprises) d'animaux vivants","46.24Z":"Commerce de gros (commerce interentreprises) de cuirs et peaux","46.31Z":"Commerce de gros (commerce interentreprises) de fruits et légumes","46.32A":"Commerce de gros (commerce interentreprises) de viandes de boucherie","46.32B":"Commerce de gros (commerce interentreprises) de produits à base de viande","46.32C":"Commerce de gros (commerce interentreprises) de volailles et gibier","46.33Z":"Commerce de gros (commerce interentreprises) de produits laitiers, œufs, huiles et matières grasses comestibles","46.34Z":"Commerce de gros (commerce interentreprises) de boissons","46.35Z":"Commerce de gros (commerce interentreprises) de produits à base de tabac","46.36Z":"Commerce de gros (commerce interentreprises) de sucre, chocolat et confiserie","46.37Z":"Commerce de gros (commerce interentreprises) de café, thé, cacao et épices","46.38A":"Commerce de gros (commerce interentreprises) de poissons, crustacés et mollusques","46.38B":"Commerce de gros (commerce interentreprises) alimentaire spécialisé divers","46.39A":"Commerce de gros (commerce interentreprises) de produits surgelés","46.39B":"Commerce de gros (commerce interentreprises) alimentaire non spécialisé","46.41Z":"Commerce de gros (commerce interentreprises) de textiles","46.42Z":"Commerce de gros (commerce interentreprises) d'habillement et de chaussures","46.43Z":"Commerce de gros (commerce interentreprises) d'appareils électroménagers","46.44Z":"Commerce de gros (commerce interentreprises) de vaisselle, verrerie et produits d'entretien","46.45Z":"Commerce de gros (commerce interentreprises) de parfumerie et de produits de beauté","46.46Z":"Commerce de gros (commerce interentreprises) de produits pharmaceutiques","46.47Z":"Commerce de gros (commerce interentreprises) de meubles, de tapis et d'appareils d'éclairage","46.48Z":"Commerce de gros (commerce interentreprises) d'articles d'horlogerie et de bijouterie","46.49Z":"Commerce de gros (commerce interentreprises) d'autres biens domestiques","46.51Z":"Commerce de gros (commerce interentreprises) d'ordinateurs, d'équipements informatiques périphériques et de logiciels","46.52Z":"Commerce de gros (commerce interentreprises) de composants et d'équipements électroniques et de télécommunication","46.61Z":"Commerce de gros (commerce interentreprises) de matériel agricole","46.62Z":"Commerce de gros (commerce interentreprises) de machines-outils","46.63Z":"Commerce de gros (commerce interentreprises) de machines pour l'extraction, la construction et le génie civil","46.64Z":"Commerce de gros (commerce interentreprises) de machines pour l'industrie textile et l'habillement","46.65Z":"Commerce de gros (commerce interentreprises) de mobilier de bureau","46.66Z":"Commerce de gros (commerce interentreprises) d'autres machines et équipements de bureau","46.69A":"Commerce de gros (commerce interentreprises) de matériel électrique","46.69B":"Commerce de gros (commerce interentreprises) de fournitures et équipements industriels divers","46.69C":"Commerce de gros (commerce interentreprises) de fournitures et équipements divers pour le commerce et les services","46.71Z":"Commerce de gros (commerce interentreprises) de combustibles et de produits annexes","46.72Z":"Commerce de gros (commerce interentreprises) de minerais et métaux","46.73A":"Commerce de gros (commerce interentreprises) de bois et de matériaux de construction","46.73B":"Commerce de gros (commerce interentreprises) d'appareils sanitaires et de produits de décoration","46.74A":"Commerce de gros (commerce interentreprises) de quincaillerie","46.74B":"Commerce de gros (commerce interentreprises) de fournitures pour la plomberie et le chauffage","46.75Z":"Commerce de gros (commerce interentreprises) de produits chimiques","46.76Z":"Commerce de gros (commerce interentreprises) d'autres produits intermédiaires","46.77Z":"Commerce de gros (commerce interentreprises) de déchets et débris","46.90Z":"Commerce de gros (commerce interentreprises) non spécialisé","47.11A":"Commerce de détail de produits surgelés","47.11B":"Commerce d'alimentation générale","47.11C":"Supérettes","47.11D":"Supermarchés","47.11E":"Magasins multi-commerces","47.11F":"Hypermarchés","47.19A":"Grands magasins","47.19B":"Autres commerces de détail en magasin non spécialisé","47.21Z":"Commerce de détail de fruits et légumes en magasin spécialisé","47.22Z":"Commerce de détail de viandes et de produits à base de viande en magasin spécialisé","47.23Z":"Commerce de détail de poissons, crustacés et mollusques en magasin spécialisé","47.24Z":"Commerce de détail de pain, pâtisserie et confiserie en magasin spécialisé","47.25Z":"Commerce de détail de boissons en magasin spécialisé","47.26Z":"Commerce de détail de produits à base de tabac en magasin spécialisé","47.29Z":"Autres commerces de détail alimentaires en magasin spécialisé","47.30Z":"Commerce de détail de carburants en magasin spécialisé","47.41Z":"Commerce de détail d'ordinateurs, d'unités périphériques et de logiciels en magasin spécialisé","47.42Z":"Commerce de détail de matériels de télécommunication en magasin spécialisé","47.43Z":"Commerce de détail de matériels audio et vidéo en magasin spécialisé","47.51Z":"Commerce de détail de textiles en magasin spécialisé","47.52A":"Commerce de détail de quincaillerie, peintures et verres en petites surfaces (moins de 400 m²)","47.52B":"Commerce de détail de quincaillerie, peintures et verres en grandes surfaces (400 m² et plus)","47.53Z":"Commerce de détail de tapis, moquettes et revêtements de murs et de sols en magasin spécialisé","47.54Z":"Commerce de détail d'appareils électroménagers en magasin spécialisé","47.59A":"Commerce de détail de meubles","47.59B":"Commerce de détail d'autres équipements du foyer","47.61Z":"Commerce de détail de livres en magasin spécialisé","47.62Z":"Commerce de détail de journaux et papeterie en magasin spécialisé","47.63Z":"Commerce de détail d'enregistrements musicaux et vidéo en magasin spécialisé","47.64Z":"Commerce de détail d'articles de sport en magasin spécialisé","47.65Z":"Commerce de détail de jeux et jouets en magasin spécialisé","47.71Z":"Commerce de détail d'habillement en magasin spécialisé","47.72A":"Commerce de détail de la chaussure","47.72B":"Commerce de détail de maroquinerie et d'articles de voyage","47.73Z":"Commerce de détail de produits pharmaceutiques en magasin spécialisé","47.74Z":"Commerce de détail d'articles médicaux et orthopédiques en magasin spécialisé","47.75Z":"Commerce de détail de parfumerie et de produits de beauté en magasin spécialisé","47.76Z":"Commerce de détail de fleurs, plantes, graines, engrais, animaux de compagnie et aliments pour ces animaux en magasin spécialisé","47.77Z":"Commerce de détail d'articles d'horlogerie et de bijouterie en magasin spécialisé","47.78A":"Commerces de détail d'optique","47.78B":"Commerces de détail de charbons et combustibles","47.78C":"Autres commerces de détail spécialisés divers","47.79Z":"Commerce de détail de biens d'occasion en magasin","47.81Z":"Commerce de détail alimentaire sur éventaires et marchés","47.82Z":"Commerce de détail de textiles, d'habillement et de chaussures sur éventaires et marchés","47.89Z":"Autres commerces de détail sur éventaires et marchés","47.91A":"Vente à distance sur catalogue général","47.91B":"Vente à distance sur catalogue spécialisé","47.99A":"Vente à domicile","47.99B":"Vente par automates et autres commerces de détail hors magasin, éventaires ou marchés n.c.a.","49.10Z":"Transport ferroviaire interurbain de voyageurs","49.20Z":"Transports ferroviaires de fret","49.31Z":"Transports urbains et suburbains de voyageurs","49.32Z":"Transports de voyageurs par taxis","49.39A":"Transports routiers réguliers de voyageurs","49.39B":"Autres transports routiers de voyageurs","49.39C":"Téléphériques et remontées mécaniques","49.41A":"Transports routiers de fret interurbains","49.41B":"Transports routiers de fret de proximité","49.41C":"Location de camions avec chauffeur","49.42Z":"Services de déménagement","49.50Z":"Transports par conduites","50.10Z":"Transports maritimes et côtiers de passagers","50.20Z":"Transports maritimes et côtiers de fret","50.30Z":"Transports fluviaux de passagers","50.40Z":"Transports fluviaux de fret","51.10Z":"Transports aériens de passagers","51.21Z":"Transports aériens de fret","51.22Z":"Transports spatiaux","52.10A":"Entreposage et stockage frigorifique","52.10B":"Entreposage et stockage non frigorifique","52.21Z":"Services auxiliaires des transports terrestres","52.22Z":"Services auxiliaires des transports par eau","52.23Z":"Services auxiliaires des transports aériens","52.24A":"Manutention portuaire","52.24B":"Manutention non portuaire","52.29A":"Messagerie, fret express","52.29B":"Affrètement et organisation des transports","53.10Z":"Activités de poste dans le cadre d'une obligation de service universel","53.20Z":"Autres activités de poste et de courrier","55.10Z":"Hôtels et hébergement similaire","55.20Z":"Hébergement touristique et autre hébergement de courte durée","55.30Z":"Terrains de camping et parcs pour caravanes ou véhicules de loisirs","55.90Z":"Autres hébergements","56.10A":"Restauration traditionnelle","56.10B":"Cafétérias et autres libres-services","56.10C":"Restauration de type rapide","56.21Z":"Services des traiteurs","56.29A":"Restauration collective sous contrat","56.29B":"Autres services de restauration n.c.a.","56.30Z":"Débits de boissons","58.11Z":"Édition de livres","58.12Z":"Édition de répertoires et de fichiers d'adresses","58.13Z":"Édition de journaux","58.14Z":"Édition de revues et périodiques","58.19Z":"Autres activités d'édition","58.21Z":"Édition de jeux électroniques","58.29A":"Édition de logiciels système et de réseau","58.29B":"Édition de logiciels outils de développement et de langages","58.29C":"Édition de logiciels applicatifs","59.11A":"Production de films et de programmes pour la télévision","59.11B":"Production de films institutionnels et publicitaires","59.11C":"Production de films pour le cinéma","59.12Z":"Post-production de films cinématographiques, de vidéo et de programmes de télévision","59.13A":"Distribution de films cinématographiques","59.13B":"Édition et distribution vidéo","59.14Z":"Projection de films cinématographiques","59.20Z":"Enregistrement sonore et édition musicale","60.10Z":"Édition et diffusion de programmes radio","60.20A":"Édition de chaînes généralistes","60.20B":"Édition de chaînes thématiques","61.10Z":"Télécommunications filaires","61.20Z":"Télécommunications sans fil","61.30Z":"Télécommunications par satellite","61.90Z":"Autres activités de télécommunication","62.01Z":"Programmation informatique","62.02A":"Conseil en systèmes et logiciels informatiques","62.02B":"Tierce maintenance de systèmes et d'applications informatiques","62.03Z":"Gestion d'installations informatiques","62.09Z":"Autres activités informatiques","63.11Z":"Traitement de données, hébergement et activités connexes","63.12Z":"Portails Internet","63.91Z":"Activités des agences de presse","63.99Z":"Autres services d'information n.c.a.","64.11Z":"Activités de banque centrale","64.19Z":"Autres intermédiations monétaires","64.20Z":"Activités des sociétés holding","64.30Z":"Fonds de placement et entités financières similaires","64.91Z":"Crédit-bail","64.92Z":"Autre distribution de crédit","64.99Z":"Autres activités des services financiers, hors assurance et caisses de retraite, n.c.a.","65.11Z":"Assurance vie","65.12Z":"Autres assurances","65.20Z":"Réassurance","65.30Z":"Caisses de retraite","66.11Z":"Administration de marchés financiers","66.12Z":"Courtage de valeurs mobilières et de marchandises","66.19A":"Supports juridiques de gestion de patrimoine mobilier","66.19B":"Autres activités auxiliaires de services financiers, hors assurance et caisses de retraite, n.c.a.","66.21Z":"Évaluation des risques et dommages","66.22Z":"Activités des agents et courtiers d'assurances","66.29Z":"Autres activités auxiliaires d'assurance et de caisses de retraite","66.30Z":"Gestion de fonds","68.10Z":"Activités des marchands de biens immobiliers","68.20A":"Location de logements","68.20B":"Location de terrains et d'autres biens immobiliers","68.31Z":"Agences immobilières","68.32A":"Administration d'immeubles et autres biens immobiliers","68.32B":"Supports juridiques de gestion de patrimoine immobilier","69.10Z":"Activités juridiques","69.20Z":"Activités comptables","70.10Z":"Activités des sièges sociaux","70.21Z":"Conseil en relations publiques et communication","70.22Z":"Conseil pour les affaires et autres conseils de gestion","71.11Z":"Activités d'architecture","71.12A":"Activité des géomètres","71.12B":"Ingénierie, études techniques","71.20A":"Contrôle technique automobile","71.20B":"Analyses, essais et inspections techniques","72.11Z":"Recherche-développement en biotechnologie","72.19Z":"Recherche-développement en autres sciences physiques et naturelles","72.20Z":"Recherche-développement en sciences humaines et sociales","73.11Z":"Activités des agences de publicité","73.12Z":"Régie publicitaire de médias","73.20Z":"Études de marché et sondages","74.10Z":"Activités spécialisées de design","74.20Z":"Activités photographiques","74.30Z":"Traduction et interprétation","74.90A":"Activité des économistes de la construction","74.90B":"Activités spécialisées, scientifiques et techniques diverses","75.00Z":"Activités vétérinaires","77.11A":"Location de courte durée de voitures et de véhicules automobiles légers","77.11B":"Location de longue durée de voitures et de véhicules automobiles légers","77.12Z":"Location et location-bail de camions","77.21Z":"Location et location-bail d'articles de loisirs et de sport","77.22Z":"Location de vidéocassettes et disques vidéo","77.29Z":"Location et location-bail d'autres biens personnels et domestiques","77.31Z":"Location et location-bail de machines et équipements agricoles","77.32Z":"Location et location-bail de machines et équipements pour la construction","77.33Z":"Location et location-bail de machines de bureau et de matériel informatique","77.34Z":"Location et location-bail de matériels de transport par eau","77.35Z":"Location et location-bail de matériels de transport aérien","77.39Z":"Location et location-bail d'autres machines, équipements et biens matériels n.c.a.","77.40Z":"Location-bail de propriété intellectuelle et de produits similaires, à l'exception des œuvres soumises à copyright","78.10Z":"Activités des agences de placement de main-d'œuvre","78.20Z":"Activités des agences de travail temporaire","78.30Z":"Autre mise à disposition de ressources humaines","79.11Z":"Activités des agences de voyage","79.12Z":"Activités des voyagistes","79.90Z":"Autres services de réservation et activités connexes","80.10Z":"Activités de sécurité privée","80.20Z":"Activités liées aux systèmes de sécurité","80.30Z":"Activités d'enquête","81.10Z":"Activités combinées de soutien lié aux bâtiments","81.21Z":"Nettoyage courant des bâtiments","81.22Z":"Autres activités de nettoyage des bâtiments et nettoyage industriel","81.29A":"Désinfection, désinsectisation, dératisation","81.29B":"Autres activités de nettoyage n.c.a.","81.30Z":"Services d'aménagement paysager","82.11Z":"Services administratifs combinés de bureau","82.19Z":"Photocopie, préparation de documents et autres activités spécialisées de soutien de bureau","82.20Z":"Activités de centres d'appels","82.30Z":"Organisation de foires, salons professionnels et congrès","82.91Z":"Activités des agences de recouvrement de factures et des sociétés d'information financière sur la clientèle","82.92Z":"Activités de conditionnement","82.99Z":"Autres activités de soutien aux entreprises n.c.a.","84.11Z":"Administration publique générale","84.12Z":"Administration publique (tutelle) de la santé, de la formation, de la culture et des services sociaux, autre que sécurité sociale","84.13Z":"Administration publique (tutelle) des activités économiques","84.21Z":"Affaires étrangères","84.22Z":"Défense","84.23Z":"Justice","84.24Z":"Activités d'ordre public et de sécurité","84.25Z":"Services du feu et de secours","84.30A":"Activités générales de sécurité sociale","84.30B":"Gestion des retraites complémentaires","84.30C":"Distribution sociale de revenus","85.10Z":"Enseignement pré-primaire","85.20Z":"Enseignement primaire","85.31Z":"Enseignement secondaire général","85.32Z":"Enseignement secondaire technique ou professionnel","85.41Z":"Enseignement post-secondaire non supérieur","85.42Z":"Enseignement supérieur","85.51Z":"Enseignement de disciplines sportives et d'activités de loisirs","85.52Z":"Enseignement culturel","85.53Z":"Enseignement de la conduite","85.59A":"Formation continue d'adultes","85.59B":"Autres enseignements","85.60Z":"Activités de soutien à l'enseignement","86.10Z":"Activités hospitalières","86.21Z":"Activité des médecins généralistes","86.22A":"Activités de radiodiagnostic et de radiothérapie","86.22B":"Activités chirurgicales","86.22C":"Autres activités des médecins spécialistes","86.23Z":"Pratique dentaire","86.90A":"Ambulances","86.90B":"Laboratoires d'analyses médicales","86.90C":"Centres de collecte et banques d'organes","86.90D":"Activités des infirmiers et des sages-femmes","86.90E":"Activités des professionnels de la rééducation, de l'appareillage et des pédicures-podologues","86.90F":"Activités de santé humaine non classées ailleurs","87.10A":"Hébergement médicalisé pour personnes âgées","87.10B":"Hébergement médicalisé pour enfants handicapés","87.10C":"Hébergement médicalisé pour adultes handicapés et autre hébergement médicalisé","87.20A":"Hébergement social pour handicapés mentaux et malades mentaux","87.20B":"Hébergement social pour toxicomanes","87.30A":"Hébergement social pour personnes âgées","87.30B":"Hébergement social pour handicapés physiques","87.90A":"Hébergement social pour enfants en difficultés","87.90B":"Hébergement social pour adultes et familles en difficultés et autre hébergement social","88.10A":"Aide à domicile","88.10B":"Accueil ou accompagnement sans hébergement d'adultes handicapés ou de personnes âgées","88.10C":"Aide par le travail","88.91A":"Accueil de jeunes enfants","88.91B":"Accueil ou accompagnement sans hébergement d'enfants handicapés","88.99A":"Autre accueil ou accompagnement sans hébergement d'enfants et d'adolescents","88.99B":"Action sociale sans hébergement n.c.a.","90.01Z":"Arts du spectacle vivant","90.02Z":"Activités de soutien au spectacle vivant","90.03A":"Création artistique relevant des arts plastiques","90.03B":"Autre création artistique","90.04Z":"Gestion de salles de spectacles","91.01Z":"Gestion des bibliothèques et des archives","91.02Z":"Gestion des musées","91.03Z":"Gestion des sites et monuments historiques et des attractions touristiques similaires","91.04Z":"Gestion des jardins botaniques et zoologiques et des réserves naturelles","92.00Z":"Organisation de jeux de hasard et d'argent","93.11Z":"Gestion d'installations sportives","93.12Z":"Activités de clubs de sports","93.13Z":"Activités des centres de culture physique","93.19Z":"Autres activités liées au sport","93.21Z":"Activités des parcs d'attractions et parcs à thèmes","93.29Z":"Autres activités récréatives et de loisirs","94.11Z":"Activités des organisations patronales et consulaires","94.12Z":"Activités des organisations professionnelles","94.20Z":"Activités des syndicats de salariés","94.91Z":"Activités des organisations religieuses","94.92Z":"Activités des organisations politiques","94.99Z":"Autres organisations fonctionnant par adhésion volontaire","95.11Z":"Réparation d'ordinateurs et d'équipements périphériques","95.12Z":"Réparation d'équipements de communication","95.21Z":"Réparation de produits électroniques grand public","95.22Z":"Réparation d'appareils électroménagers et d'équipements pour la maison et le jardin","95.23Z":"Réparation de chaussures et d'articles en cuir","95.24Z":"Réparation de meubles et d'équipements du foyer","95.25Z":"Réparation d'articles d'horlogerie et de bijouterie","95.29Z":"Réparation d'autres biens personnels et domestiques","96.01A":"Blanchisserie-teinturerie de gros","96.01B":"Blanchisserie-teinturerie de détail","96.02A":"Coiffure","96.02B":"Soins de beauté","96.03Z":"Services funéraires","96.04Z":"Entretien corporel","96.09Z":"Autres services personnels n.c.a.","97.00Z":"Activités des ménages en tant qu'employeurs de personnel domestique","98.10Z":"Activités indifférenciées des ménages en tant que producteurs de biens pour usage propre","98.20Z":"Activités indifférenciées des ménages en tant que producteurs de services pour usage propre","99.00Z":"Activités des organisations et organismes extraterritoriaux"};
  /* Imports : lire un texte (signature de mail, texte partagé, capture lue), un lien Google Maps ou LinkedIn,
     chercher la société dans les registres publics, lire le site de la société.
     Le réseau passe par « web » : { json(url), texte(url) } fourni par l'écran. Seules des sources gratuites. */
  const I = Codes.imports = {};

  /* ---------- un texte quelconque → trouvailles ---------- */
  const MOTS_SOC = /\b(SAS|SASU|SARL|EURL|SA|SNC|SCI|GIE|S\.A\.S\.?|S\.A\.R\.L\.?|Groupe|Group|Industrie|Industries|Ets|Établissements|Etablissements|Atelier|Ateliers|Société|Societe|Usinage|Mécanique|Mecanique|Chaudronnerie|Métallerie|Metallerie|Sarl|Sas)\b/;
  const FONCTIONS = /\b(directeur|directrice|responsable|gérant|gérante|gerant|président|présidente|president|chargé|chargée|commercial|commerciale|ingénieur|ingenieur|technicien|technicienne|assistant|assistante|acheteur|acheteuse|chef|manager|ceo|cto|coo|dg|pdg|fondateur|fondatrice|associé|associée|comptable|conducteur|conductrice|opérateur|operateur|dessinateur|dessinatrice|projeteur|technico|business|sales|account|purchasing|buyer|head|owner|founder)\b/i;
  const ETIQ_PRE = [[/standard|accueil|switchboard|tél\.?\s*(?:fixe|bureau)/i, 'Standard'], [/fax|télécopie/i, 'Fax'], [/ligne directe|direct/i, 'Ligne directe'], [/mobile|portable|port\.|gsm|cell/i, 'Mobile']];
  const RE_TEL = /(?:(?:\+|00)33\s?\(?0?\)?[\s.-]?[1-9]|\b0[1-9])(?:[\s.-]?\d{2}){4}\b|\+(?!33)\d{1,3}(?:[\s.-]?\d{1,4}){2,5}/g;
  const RE_TEL1 = new RegExp(RE_TEL.source), aUnTel = l => RE_TEL1.test(l);
  const RE_MAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
  const RE_URL = /\b(?:https?:\/\/|www\.)[^\s<>"'()]+|\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:fr|com|eu|net|org|io|be|ch|de)(?:\/[^\s<>"'()]*)?/gi;

  I.texte = (t, source) => {
    t = String(t || '').replace(/\u00a0/g, ' ').replace(/[|•·]/g, '\n'); const r = { tels: [], mails: [], sites: [], adresses: [], personnes: [], societe: {}, source: source || '', maps: [], linkedin: [] };
    const lignesT = t.split(/\r?\n/).map(x => x.replace(/\s+/g, ' ').trim()).filter(x => x);
    lignesT.forEach((l, i) => {
      (l.match(RE_TEL) || []).forEach(x => {
        const n = F.tel(x); if (!n || n.brut.replace(/\D/g, '').length < 9) return;
        let av = l.slice(0, l.indexOf(x)); if (!propre(av.replace(/[:.\s-]/g, '')) && lignesT[i - 1] && !aUnTel(lignesT[i - 1]) && lignesT[i - 1].length < 30) av = lignesT[i - 1];
        let qui = ''; ETIQ_PRE.some(e => { if (e[0].test(av)) { qui = e[1]; return true; } return false; }); r.tels.push({ v: n.local, qui });
      });
    });
    (t.match(RE_MAIL) || []).forEach(m => r.mails.push({ v: m.replace(/\.$/, ''), qui: /^(contact|info|accueil|bonjour|hello)@/i.test(m) ? 'Contact' : /^(compta|comptabilite|factur)/i.test(m) ? 'Comptabilité' : /^(commercial|vente|sales|devis)@/i.test(m) ? 'Commercial' : '' }));
    const sansMail = t.replace(RE_MAIL, ' ');
    (sansMail.match(RE_URL) || []).forEach(u => {
      u = u.replace(/[.,;:]+$/, ''); if (/^\d/.test(u) || /\.(png|jpe?g|gif|pdf)$/i.test(u)) return;
      if (I.estMaps(u)) r.maps.push(u); else if (/linkedin\.com\//i.test(u)) r.linkedin.push(u);
      r.sites.push({ v: u, lib: I.estMaps(u) ? 'Google Maps' : /linkedin\.com\//i.test(u) ? 'LinkedIn' : /facebook\.com/i.test(u) ? 'Facebook' : 'Site web' });
    });
    // SIRET, SIREN, TVA
    const chiffres = t.replace(/(\d)[ .](?=\d)/g, '$1');
    let m = /FR\s?(\d{2})\s?(\d{9})/i.exec(t.replace(/(\d) (?=\d)/g, '$1')); if (m && F.sirenValide(m[2])) { r.societe.tva = 'FR' + m[1] + m[2]; r.societe.siren = m[2]; }
    (chiffres.match(/\b\d{14}\b/g) || []).some(s => { if (F.siretValide(s)) { r.societe.siret = s; r.societe.siren = s.slice(0, 9); return true; } return false; });
    if (!r.societe.siren) { m = /(?:SIREN|RCS[A-Za-zÀ-ÿ\s]*?)\s*:?\s*(\d{9})\b/i.exec(chiffres); if (m && F.sirenValide(m[1])) r.societe.siren = m[1]; }
    m = /\b(?:APE|NAF)\s*:?\s*(\d{2}\.?\d{2}[A-Z])\b/i.exec(t); if (m) r.ape = m[1].toUpperCase().replace(/^(\d\d)(\d\d)/, '$1.$2');
    // adresses : « … 63000 Clermont-Ferrand »
    lignesT.forEach((l, i) => {
      const a = /^(.*?)[,\s]*\b((?:0[1-9]|[1-8]\d|9[0-8])\d{3})\s+([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ' -]{1,40}?)(?:\s+cedex(?:\s*\d+)?)?(?:,?\s*France)?$/i.exec(l);
      if (!a || aUnTel(l) || /@/.test(l)) return;
      let rue = propre(a[1]).replace(/^(adresse|siège|siege)\s*:?\s*/i, ''); if (!rue && lignesT[i - 1] && /\d/.test(lignesT[i - 1]) && !aUnTel(lignesT[i - 1]) && !/@/.test(lignesT[i - 1])) rue = lignesT[i - 1];
      r.adresses.push({ lib: /si[eè]ge/i.test(l + (lignesT[i - 1] || '')) ? 'Siège' : '', rue, cp: a[2], ville: a[3].replace(/\s+cedex.*$/i, '').trim(), pays: 'France' });
    });
    // nom, fonction, société : dans une signature, le nom vient d'habitude en premier, la fonction juste après
    lignesT.slice(0, 14).some((l, i) => {
      if (/[@\d:/]/.test(l) || MOTS_SOC.test(l) || FONCTIONS.test(l) || l.length > 40) return false;
      const w = l.split(' '); if (w.length < 2 || w.length > 4 || !w.every(x => /^[A-ZÀ-Ý][A-Za-zÀ-ÿ'’-]+$/.test(x))) return false;
      if (/^(bonjour|cordialement|merci|bien|madame|monsieur|objet|de|à|le|la)$/i.test(w[0])) return false;
      const n = F.couperNom(l), f = lignesT[i + 1] && FONCTIONS.test(lignesT[i + 1]) && !/[@]/.test(lignesT[i + 1]) ? lignesT[i + 1] : '';
      r.personnes.push({ prenom: n.prenom, nom: n.nom, fonction: f }); return true;
    });
    const so = lignesT.filter(l => MOTS_SOC.test(l) && l.length < 60 && !/[@]/.test(l) && !/^\d/.test(l))[0];
    if (so) r.societe.nom = so.replace(/^(société|societe)\s*:?\s*/i, '');
    if (!r.societe.nom) { const d = r.mails.map(x => x.v.split('@')[1]).filter(x => x && !/(gmail|hotmail|outlook|yahoo|orange|free|sfr|wanadoo|laposte|icloud|live|bbox|neuf)\./i.test(x))[0]; if (d) r.indice = d.split('.').slice(-2, -1)[0].replace(/-/g, ' '); }
    if (r.tels.length === 1 && !r.tels[0].qui && r.personnes.length && F.estMobile(r.tels[0].v)) r.tels[0].qui = F.nomComplet(r.personnes[0]);
    r.tels.forEach(x => { if (x.qui === 'Mobile' && r.personnes.length) x.qui = F.nomComplet(r.personnes[0]); });
    r.mails.forEach(x => { if (!x.qui && r.personnes.length) { const p = r.personnes[0], lo = x.v.split('@')[0].toLowerCase(); if (lo.indexOf(propre(p.nom).toLowerCase()) >= 0 || lo.indexOf(propre(p.prenom).toLowerCase().split(' ')[0]) >= 0) x.qui = F.nomComplet(p); } });
    return r;
  };
  I.vide = r => !(r.tels.length || r.mails.length || r.sites.length || r.adresses.length || r.personnes.length || Object.keys(r.societe).length || r.ape);

  /* ---------- liens Google Maps ---------- */
  I.estMaps = u => /^(?:https?:\/\/)?(?:maps\.app\.goo\.gl|goo\.gl\/maps|(?:www\.)?google\.[a-z.]+\/maps|maps\.google\.[a-z.]+|g\.co\/kgs)/i.test(u);
  I.estCourt = u => /^(?:https?:\/\/)?(?:maps\.app\.goo\.gl|goo\.gl\/maps|g\.co\/kgs)/i.test(u);
  /* Lien long → { nom, lat, lng, requete }. Le lien de consentement de Google contient le vrai lien dans « continue ». */
  I.lireMaps = u => {
    u = String(u || '').trim(); let m = /[?&]continue=([^&]+)/.exec(u); if (m && /consent\./.test(u)) u = decodeURIComponent(m[1]);
    const r = {}, dec = s => { try { return decodeURIComponent(s.replace(/\+/g, ' ')); } catch (e) { return s; } };
    m = /\/maps\/place\/([^/@?]+)/.exec(u); if (m && !/^data=/.test(m[1])) r.nom = dec(m[1]);
    m = /!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/.exec(u) || /@(-?\d+\.\d+),(-?\d+\.\d+)/.exec(u) || /[?&](?:q|ll|query|center)=(-?\d+\.\d+),\s*(-?\d+\.\d+)/.exec(dec(u)); if (m) { r.lat = +m[1]; r.lng = +m[2]; }
    m = /[?&](?:q|query)=([^&]+)/.exec(u); if (m && !/^-?\d+\.\d+,/.test(dec(m[1]))) { const q = dec(m[1]); r.requete = q; if (!r.nom) r.nom = q.split(',')[0]; }
    m = /\/maps\/search\/([^/@?]+)/.exec(u); if (m && !r.nom) r.nom = dec(m[1]);
    return r;
  };
  /* Texte partagé depuis l'appli Google Maps : « Nom », puis l'adresse, puis le lien. */
  I.partageMaps = t => { const l = String(t).split(/\r?\n/).map(x => x.trim()).filter(x => x && !/^https?:/.test(x)); return { nom: l[0] || '', adresse: l.slice(1).join(', ') }; };

  /* ---------- liens LinkedIn : on lit le lien seulement, LinkedIn n'ouvre pas ses pages sans compte ---------- */
  I.lireLinkedIn = u => {
    const m = /linkedin\.com\/(in|pub|company|school)\/([^/?#]+)/i.exec(u || ''); if (!m) return null;
    let s = decodeURIComponent(m[2]).replace(/[-_]+/g, ' ').trim(); if (m[1].toLowerCase() === 'company' || m[1].toLowerCase() === 'school') return { genre: 'societe', nom: majuscule(s), url: 'https://www.linkedin.com/' + m[1] + '/' + m[2] };
    s = s.split(' ').filter(w => !/\d/.test(w) && !/^[a-f0-9]{6,}$/i.test(w)).join(' '); const n = F.couperNom(s); return { genre: 'personne', prenom: n.prenom, nom: n.nom, url: 'https://www.linkedin.com/in/' + m[2] };
  };

  /* ---------- registres publics : API Recherche d'entreprises (État, gratuite, sans clé) ---------- */
  I.API = 'https://recherche-entreprises.api.gouv.fr';
  const nomEts = e => propre([e.numero_voie, e.indice_repetition, e.type_voie, e.libelle_voie].filter(x => x).join(' '));
  const PETITS = /\b(Rue|Avenue|Av|Boulevard|Bd|Chemin|Route|Place|Impasse|Allée|Allee|All|Lieu Dit|Quai|Cours|Square|Rond Point|De|Des|Du|La|Le|Les|Et|Sur|Sous|En|Aux|Au|L|D)\b/g;
  const rueJolie = s => majuscule(s).replace(PETITS, (x, y, i) => i ? x.toLowerCase() : x).replace(/\b(Za|Zi|Zac|Zae|Cd|Rn|Rd)\b/g, x => x.toUpperCase()).replace(/\b([ld]) (?=[aeiouyhéè])/gi, '$1\'');
  const adresseEts = (e, lib) => ({ lib, rue: rueJolie(nomEts(e)) || rueJolie(propre(e.adresse).replace(/\s*\d{5}.*$/, '')), complement: majuscule(propre(e.complement_adresse)), cp: propre(e.code_postal), ville: majuscule(propre(e.libelle_commune)), pays: 'France', siret: e.siret });
  /* Chercher : texte libre, SIREN ou SIRET, avec code postal ou département facultatif. Rend la liste des résultats bruts. */
  I.chercherSociete = async (web, q, o) => {
    o = o || {}; const n = String(q || '').replace(/\s/g, ''); let u = I.API + '/search?per_page=8&q=';
    if (/^\d{9}$|^\d{14}$/.test(n)) u += n; else u += encodeURIComponent(propre(q)) + (o.cp ? '&code_postal=' + o.cp : o.dep ? '&departement=' + o.dep : '');
    const r = await web.json(u); return (r && r.results) || [];
  };
  I.chercherAutour = async (web, lat, lng) => { const r = await web.json(I.API + '/near_point?per_page=12&radius=0.2&lat=' + lat + '&long=' + lng); return (r && r.results) || []; };
  /* Résultat de l'API → trouvailles pour la fiche. siret : l'établissement visé (sinon le siège). */
  I.depuisRegistre = (e, siret) => {
    const s = e.siege || {}, ets = (e.matching_etablissements || []).filter(x => x.siret === siret)[0] || (siret && s.siret === siret ? s : null);
    const dir = (e.dirigeants || []).filter(d => !/commissaire|suppléant/i.test(d.qualite || '')).slice(0, 5).map(d => d.type_dirigeant === 'personne morale' ? propre(d.denomination) + (d.qualite ? ' (' + d.qualite + ')' : '') : [F.prenom(propre(d.prenoms).split(' ')[0]), F.nom(d.nom)].filter(x => x).join(' ') + (d.qualite ? ' (' + d.qualite + ')' : '')).filter(x => x);
    const ape = propre(e.activite_principale || s.activite_principale), t = {
      source: 'Registre des entreprises', ecraser: false, ape, secteur: F.activite(ape),
      societe: { nom: propre(e.nom_raison_sociale || e.nom_complet), enseigne: propre((s.liste_enseignes || [])[0] || s.nom_commercial || e.sigle), siren: e.siren, siret: (ets || s).siret, siretLib: ets && !ets.est_siege ? 'établissement' : 'siège', tva: F.tva(e.siren), forme: F.forme(e.nature_juridique), creation: e.date_creation, effectif: e.tranche_effectif_salarie && e.tranche_effectif_salarie !== 'NN' ? F.EFFECTIFS[e.tranche_effectif_salarie] + (e.annee_tranche_effectif_salarie ? ' (' + e.annee_tranche_effectif_salarie + ')' : '') : '', dirigeants: dir.join(', '), etablissements: e.nombre_etablissements_ouverts > 1 ? e.nombre_etablissements_ouverts + ' ouverts' : '', ferme: e.etat_administratif === 'C' ? 'Société fermée' : '' },
      adresses: [adresseEts(s, 'Siège')].concat(ets && !ets.est_siege ? [adresseEts(ets, 'Établissement')] : []),
      sites: [{ v: 'https://annuaire-entreprises.data.gouv.fr/entreprise/' + e.siren, lib: 'Annuaire' }]
    };
    const fin = e.finances && Object.keys(e.finances).sort().pop(); if (fin && e.finances[fin].ca) t.societe.infos = 'Chiffre d\'affaires ' + fin + ' : ' + Math.round(e.finances[fin].ca / 1000).toLocaleString('fr-FR') + ' k€' + (e.finances[fin].resultat_net != null ? ' · résultat ' + Math.round(e.finances[fin].resultat_net / 1000).toLocaleString('fr-FR') + ' k€' : '');
    return t;
  };
  I.resume = e => [propre(e.nom_complet), e.siren ? 'SIREN ' + F.groupes(e.siren) : '', majuscule(propre((e.siege || {}).libelle_commune)), e.etat_administratif === 'C' ? 'fermée' : ''].filter(x => x).join(' · ');

  /* ---------- Base Adresse Nationale (État, gratuite) ---------- */
  I.adresseDe = async (web, lat, lng) => { const r = await web.json('https://api-adresse.data.gouv.fr/reverse/?lat=' + lat + '&lon=' + lng); const p = r && r.features && r.features[0] && r.features[0].properties; return p ? { rue: p.name, cp: p.postcode, ville: p.city, pays: 'France', distance: p.distance } : null; };

  /* ---------- OpenStreetMap (gratuit, données ODbL) : téléphone, site, mail quand ils y sont ---------- */
  I.osm = async (web, nom, lat, lng) => {
    const d = .004, u = 'https://nominatim.openstreetmap.org/search?format=jsonv2&extratags=1&addressdetails=1&limit=5&bounded=1&viewbox=' + (lng - d) + ',' + (lat + d) + ',' + (lng + d) + ',' + (lat - d) + '&q=' + encodeURIComponent(nom);
    const l = await web.json(u); if (!l || !l.length) return null; const x = l[0], e = x.extratags || {}, a = x.address || {}, t = { tels: [], mails: [], sites: [], adresses: [] };
    [e.phone, e['contact:phone']].filter(v => v).join(';').split(/;/).forEach(v => { if (F.tel(v)) t.tels.push({ v, qui: 'Standard' }); });
    [e.email, e['contact:email']].filter(v => v).forEach(v => t.mails.push({ v, qui: 'Contact' }));
    [e.website, e['contact:website'], e.url].filter(v => v).forEach(v => t.sites.push({ v, lib: 'Site web' }));
    if (a.road && a.postcode) t.adresses.push({ lib: '', rue: [a.house_number, a.road].filter(v => v).join(' '), cp: a.postcode, ville: a.city || a.town || a.village || a.municipality || '', pays: 'France' });
    if (e.opening_hours) t.horaires = e.opening_hours; return t;
  };

  /* ---------- le site de la société : accueil, contact, mentions légales (dans l'appli seulement) ---------- */
  I.lireSite = async (web, site) => {
    let base = propre(site); if (!/^https?:/i.test(base)) base = 'https://' + base; const o = new URL(base).origin, vus = {}, tout = [];
    const chemins = ['', '/contact', '/contact/', '/nous-contacter', '/mentions-legales', '/mentions-legales/', '/mentions-legales.html', '/legal'];
    for (let i = 0; i < chemins.length && tout.length < 4; i++) {
      const u = i ? o + chemins[i] : base; if (vus[u]) continue; vus[u] = 1;
      try { const t = await web.texte(u); if (t && t.length > 200) tout.push(I.htmlTexte(t)); } catch (e) { if (!i) throw e; }
    }
    const r = I.texte(tout.join('\n'), 'Site web'); r.personnes = []; r.sites = r.sites.filter(x => /linkedin\.com\/company/i.test(x.v)); r.societe = { siren: r.societe.siren, siret: r.societe.siret, tva: r.societe.tva }; return r;
  };
  I.htmlTexte = h => String(h).replace(/<(script|style|noscript|svg)[\s\S]*?<\/\1>/gi, ' ').replace(/<a [^>]*href="(?:tel|mailto):([^"]+)"[^>]*>/gi, ' $1 ').replace(/<br\s*\/?>|<\/(p|div|li|h\d|tr|td|span|address|footer|section)>/gi, '\n').replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;|&#160;/g, ' ').replace(/&amp;/g, '&').replace(/&#0?39;|&apos;|&rsquo;/g, '\'').replace(/&eacute;/g, 'é').replace(/&egrave;/g, 'è').replace(/&agrave;/g, 'à').replace(/&ccedil;/g, 'ç').replace(/&#(\d+);/g, (x, n) => String.fromCharCode(+n)).replace(/[ \t]+/g, ' ');
  /* Écran des fiches contacts : liste, fiche, remplissage automatique, sorties.
     Codes.ecranFiches(zone, H, outils) ; outils : { info(texte, bouton, action), versQR(fiche), fichier(nom, mime, octets) }. */
  const CSS_FICHES = `
.cf h2{font-size:18px;margin:0}.cf small{display:block;font-size:13px;color:var(--cq-doux);margin-top:4px}
.cf-barre{display:flex;align-items:center;margin:0 0 12px}.cf-barre h2{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;margin:0 8px}
.cf .cf-ret{width:48px;flex:none;font-size:22px}
.cf-cherche{margin:0 0 10px}
.cf-li{list-style:none;margin:0 0 14px;padding:0}.cf-li li{display:flex;align-items:center;border-bottom:1px solid var(--cq-trait);-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;touch-action:pan-y}
.cf .cf-li .cf-o{flex:1;min-width:0;display:flex;align-items:center;text-align:left;min-height:64px;padding:8px 0}
.cf-ini{width:44px;height:44px;flex:none;border-radius:22px;background:var(--cq-champ);border:1px solid var(--cq-trait);display:flex;align-items:center;justify-content:center;font-weight:700;margin-right:12px}
.cf-o .cf-t{flex:1;min-width:0}.cf-o b,.cf-o small{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cf-li li.cf-pris{opacity:.45}.cf-li li.cf-cible{box-shadow:0 -3px 0 var(--cq-acc)}
.cf details{border:1px solid var(--cq-trait);border-radius:12px;background:var(--cq-carte);margin:0 0 10px;padding:0 12px}
.cf summary{min-height:50px;display:flex;align-items:center;font-weight:700;font-size:16px;cursor:pointer;list-style:none}.cf summary::-webkit-details-marker{display:none}
.cf summary:before{content:"+";flex:none;width:22px;font-weight:400;font-size:20px}.cf details[open]>summary:before{content:"–"}
.cf summary em{font-style:normal;font-weight:400;color:var(--cq-doux);margin-left:auto;padding-left:8px;font-size:14px;white-space:nowrap}
.cf-dedans{padding:2px 0 12px}
.cf-carte{border:1px solid var(--cq-trait);border-radius:10px;padding:10px 10px 0;margin:0 0 10px;background:var(--cq-champ)}
.cf-carte .cf-ent{display:flex;align-items:center;margin:-4px 0 6px}.cf-carte .cf-ent b{flex:1;min-width:0}
.cf-ligne{display:flex;align-items:flex-end;margin:0 0 8px}.cf-ligne>label{flex:1 1 0;min-width:0;margin:0 4px 0 0!important}
.cf .cf-x{width:44px;height:46px;flex:none;font-size:22px;color:var(--cq-doux);border-radius:10px}
.cf .cf-grip{width:44px;height:46px;flex:none;color:var(--cq-doux);font-size:20px;touch-action:none}
.cf-paire{border-left:3px solid var(--cq-trait);padding-left:8px;margin:0 0 14px}.cf-paire>label{margin:6px 0 0!important}.cf-paire .cf-ligne{margin:0}
.cf-paire.cf-pris,.cf-carte.cf-pris{opacity:.45}.cf-paire.cf-cible,.cf-carte.cf-cible{box-shadow:0 -3px 0 var(--cq-acc)}
.cf .cf-plus{display:block;width:100%;min-height:46px;border:1px dashed var(--cq-trait);border-radius:10px;font-weight:600;color:var(--cq-fg);margin:0 0 4px}
.cf-deux{display:flex;margin:0 -4px}.cf-deux>*{flex:1 1 0;min-width:0;margin-left:4px!important;margin-right:4px!important}
@media(max-width:460px){.cf-deux:not(.cf-tient){display:block;margin:0}.cf-deux:not(.cf-tient)>*{margin-left:0!important;margin-right:0!important}.cf-deux:not(.cf-tient)>.cq-b{width:100%;margin-bottom:8px!important}}
.cf .cf-mini{min-height:44px;padding:0 10px;border-radius:8px;border:1px solid var(--cq-trait);font-size:14px;background:var(--cq-carte)}
.cf-auto{border-color:var(--cq-acc)!important}
.cf-res{list-style:none;margin:8px 0;padding:0}.cf-res li{border-top:1px solid var(--cq-trait)}.cf .cf-res button{display:block;width:100%;text-align:left;min-height:52px;padding:8px 0}
.cf-trouve{border:1px solid var(--cq-trait);border-radius:10px;padding:8px 10px;margin:10px 0;background:var(--cq-champ)}
.cf-trouve label{display:flex;align-items:flex-start;min-height:44px;padding:8px 0;border-bottom:1px solid var(--cq-trait);font-size:15px}.cf-trouve label:last-of-type{border-bottom:0}
.cf-trouve input{width:22px;height:22px;flex:none;margin:0 10px 0 0;accent-color:var(--cq-acc)}.cf-trouve span{min-width:0;overflow-wrap:break-word;word-break:break-word}.cf-trouve i{font-style:normal;color:var(--cq-doux);display:block;font-size:13px}
.cf-note{white-space:pre-wrap;overflow-wrap:break-word;word-break:break-word;font:14px/1.45 inherit;background:var(--cq-champ);border:1px solid var(--cq-trait);border-radius:10px;padding:10px;margin:0 0 10px;max-height:60vh;overflow:auto}
.cf-sorties{display:grid;grid-template-columns:1fr 1fr;grid-gap:8px;margin:12px 0}.cf-sorties .cq-p{grid-column:1/-1}
.cf textarea.cf-a1{min-height:46px;height:46px;resize:none;overflow:hidden;line-height:1.35;padding:11px 12px;word-break:break-word}
.cf textarea.cf-ag{resize:none;overflow:hidden}
.cf label.cf-cp{flex:0 0 96px!important}
.cf-etat{font-size:13px;color:var(--cq-doux);min-height:20px;margin:-4px 0 8px}
.cf-att{color:var(--cq-doux);padding:8px 0}
.cf .cf-danger{color:var(--cq-mal);border-color:var(--cq-mal)}
@media(min-width:820px){.cf-ed{display:grid;grid-template-columns:minmax(0,1fr) 360px;grid-gap:24px;align-items:start}.cf-droite{position:sticky;top:12px}}`;

  Codes.ecranFiches = function (zone, H, O) {
    if (!document.getElementById('cf-css')) { const s = document.createElement('style'); s.id = 'cf-css'; s.textContent = CSS_FICHES; document.head.appendChild(s); }
    const e = echap, lireJ = (k, d) => { try { const v = JSON.parse(H.lire(k)); return v == null ? d : v; } catch (x) { return d; } };
    let fiches = lireJ('fiches', []).map(F.complete), vue = 'liste', f = null, filtre = '', trouve = null, resSoc = null, att = '', minut = 0, ouverts = {};
    const garder = () => { if (f) f.modifie = F.aujourdhui(); if (!H.ecrire('fiches', JSON.stringify(fiches))) O.info('Le téléphone n\'a plus de place : la fiche n\'est pas enregistrée.'); };
    const plusTard = () => { clearTimeout(minut); minut = setTimeout(() => { garder(); const n = zone.querySelector('.cf-note'); if (n) n.textContent = F.note(f); const t = zone.querySelector('.cf-barre h2'); if (t) t.textContent = F.titre(f); }, 350); };
    const date = () => new Date().toISOString();
    /* Réseau : le pont de l'appli lit toutes les pages (pas de blocage entre sites) ; sinon le navigateur, pour les services qui l'acceptent. */
    const web = {
      texte: async u => { if (H.lireWeb) { const r = await H.lireWeb(u); if (!r.ok) throw new Error(r.message || 'page illisible'); return r.texte; } let r; try { r = await fetch(u, { credentials: 'omit' }); } catch (x) { throw new Error(navigator.onLine === false ? 'pas de connexion Internet' : 'recherche bloquée dans cette page, elle marche dans l\'appli'); } if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); },
      json: async u => { const t = await web.texte(u); try { return JSON.parse(t); } catch (x) { throw new Error('réponse illisible'); } },
      suivre: async u => { if (!H.lireWeb) return null; const r = await H.lireWeb(u, { suivre: true }); return r.url || null; }
    };

    /* ---------- liste ---------- */
    const initiales = x => (F.titre(x).match(/\b[A-ZÀ-Ý0-9]/g) || ['?']).slice(0, 2).join('');
    function vueListe() {
      const l = fiches.filter(x => !filtre || (F.titre(x) + ' ' + F.sousTitre(x) + ' ' + ((x.societe || {}).nom || '')).toLowerCase().indexOf(filtre.toLowerCase()) >= 0);
      return '<div class="cf"><button type="button" class="cq-b cq-p cq-plein" data-f="nouvelle">Nouvelle fiche contact</button>'
        + (fiches.length > 3 ? '<label class="cq-c cf-cherche"><span>Chercher</span><input type="text" data-filtre value="' + e(filtre) + '" autocomplete="off"></label>' : '')
        + (fiches.length ? '<ul class="cf-li">' + l.map(x => '<li data-id="' + x.id + '"><button type="button" class="cf-o" data-ouvre="' + x.id + '"><span class="cf-ini" aria-hidden="true">' + e(initiales(x)) + '</span><span class="cf-t"><b>' + e(F.titre(x)) + '</b><small>' + e(F.sousTitre(x) || 'Créée le ' + F.dateFr(x.cree)) + '</small></span></button></li>').join('') + '</ul>' + (fiches.length > 1 && !filtre ? '<small style="margin:-6px 0 12px">Appui long sur une fiche, puis glisse pour la déplacer.</small>' : '')
          : '<p class="cf-att">Une fiche rassemble une personne ou une société : numéros et mails étiquetés, adresses, société, secteur, machines, et d\'où vient le contact. Elle part dans les contacts du téléphone, dans Google Contacts ou dans un QR code.</p>')
        + '<div class="cf-sorties">' + (fiches.length ? '<button type="button" class="cq-b" data-f="toutcsv">Toutes vers Google (.csv)</button>' : '') + '<button type="button" class="cq-b" data-f="ouvrirvcf">Ouvrir des cartes (.vcf)</button></div><input type="file" accept=".vcf,text/vcard,text/x-vcard" hidden data-fvcf></div>';
    }

    /* ---------- fiche ---------- */
    const champ = (nom, chemin, val, o) => { o = o || {}; const at = ' data-c="' + chemin + '"' + (o.liste ? ' list="' + o.liste + '"' : '') + (o.mode ? ' inputmode="' + o.mode + '"' : '') + (o.ph ? ' placeholder="' + e(o.ph) + '"' : '');
      const t = o.choix ? '<select' + at + '><option value=""></option>' + o.choix.map(c => '<option' + (c === val ? ' selected' : '') + '>' + e(c) + '</option>').join('') + (val && o.choix.indexOf(val) < 0 ? '<option selected>' + e(val) + '</option>' : '') + '</select>'
        : !o.liste && (!o.type || /^(text|email|url)$/.test(o.type)) && !/^(numeric|tel|decimal)$/.test(o.mode || '') && !o.long ? '<textarea rows="1" class="cf-a1"' + at + ' autocapitalize="' + (o.maj || 'sentences') + '" spellcheck="false">' + e(val || '') + '</textarea>'
        : o.long ? '<textarea rows="2" class="cf-ag"' + at + '>' + e(val || '') + '</textarea>' : '<input type="' + (o.type || 'text') + '"' + at + ' autocomplete="off" autocapitalize="' + (o.maj || 'sentences') + '" value="' + e(val || '') + '">';
      return '<label class="cq-c' + (o.cls ? ' ' + o.cls : '') + '"><span>' + e(nom) + '</span>' + t + '</label>'; };
    const listes = () => '<datalist id="cf-dl-tel">' + F.etiquettesPersonnes(f).concat(F.ETIQ_TEL).map(x => '<option value="' + e(x) + '">').join('') + '</datalist><datalist id="cf-dl-mail">' + F.etiquettesPersonnes(f).concat(F.ETIQ_MAIL).map(x => '<option value="' + e(x) + '">').join('') + '</datalist><datalist id="cf-dl-adr">' + F.ETIQ_ADR.map(x => '<option value="' + e(x) + '">').join('') + '</datalist><datalist id="cf-dl-site">' + F.ETIQ_SITE.map(x => '<option value="' + e(x) + '">').join('') + '</datalist><datalist id="cf-dl-mach">' + F.MACHINES.map(x => '<option value="' + e(x) + '">').join('') + '</datalist>';
    const bloc = (id, titre, compte, corps) => '<details data-bloc="' + id + '"' + (ouverts[id] ? ' open' : '') + '><summary>' + titre + (compte ? '<em>' + compte + '</em>' : '') + '</summary><div class="cf-dedans">' + corps + '</div></details>';
    const grip = (liste, i) => '<button type="button" class="cf-grip" data-grip="' + liste + '.' + i + '" aria-label="Appui long pour déplacer">⠿</button>';
    const suppr = (liste, i, quoi) => '<button type="button" class="cf-x" data-suppr="' + liste + '.' + i + '" aria-label="Retirer ' + e(quoi) + '">×</button>';
    const lignes2 = (liste, cle, dl, nomV, mode, typ) => (f[liste] || []).map((x, i) => '<div class="cf-paire" data-l="' + liste + '" data-i="' + i + '"><div class="cf-ligne">' + grip(liste, i) + champ(nomV, liste + '.' + i + '.v', x.v, { mode, type: typ, maj: 'none' }) + suppr(liste, i, nomV + ' ' + (i + 1)) + '</div>' + champ('Pour', liste + '.' + i + '.' + cle, x[cle], { liste: dl }) + '</div>').join('');

    function vueFiche() {
      const s = f.societe, nP = f.personnes.length, vide = !nP && !f.tels.length && !f.mails.length && !propre(s.nom);
      if (vide) ouverts.auto = true;
      const auto = '<label class="cq-c"><span>Lien Google Maps, LinkedIn, site, ou texte d\'un mail</span><textarea rows="3" data-coller placeholder="Colle ici ce que tu as"></textarea></label><div class="cf-deux cf-tient"><button type="button" class="cq-b cq-p" data-f="analyser">Lire</button><button type="button" class="cq-b" data-f="capture">Capture d\'écran</button></div><input type="file" accept="image/*" hidden data-fcapture>'
        + '<label class="cq-c" style="margin-top:12px"><span>Société : nom, SIREN ou SIRET</span><input type="text" data-soc autocomplete="off" value="' + e(s.siret || s.siren || s.nom || '') + '"></label><button type="button" class="cq-b cq-plein" data-f="societe">Chercher dans le registre des entreprises</button>'
        + (H.lireWeb && f.sites.some(x => !/linkedin|google|maps|facebook|pappers|annuaire/i.test(x.v)) ? '<button type="button" class="cq-b cq-plein" data-f="site">Lire le site de la société</button>' : '')
        + '<div data-att class="cf-att" role="status">' + e(att) + '</div><div data-trouve>' + vueTrouve() + '</div><small>Sources gratuites : registre des entreprises et Base Adresse Nationale de l\'État, OpenStreetMap' + (H.lireWeb ? ', le site de la société' : '') + '. La capture est lue sur le téléphone.</small>';
      const pers = f.personnes.map((p, i) => '<div class="cf-carte" data-l="personnes" data-i="' + i + '"><div class="cf-ent">' + grip('personnes', i) + '<b>' + e(F.nomComplet(p) || 'Personne ' + (i + 1)) + '</b>' + suppr('personnes', i, F.nomComplet(p) || 'la personne') + '</div><div class="cf-deux">' + champ('Prénom', 'personnes.' + i + '.prenom', p.prenom, { maj: 'words' }) + champ('NOM', 'personnes.' + i + '.nom', p.nom, { maj: 'characters' }) + '</div>' + champ('Fonction', 'personnes.' + i + '.fonction', p.fonction) + champ('Centres d\'intérêt', 'personnes.' + i + '.interets', p.interets, { long: 1 }) + '</div>').join('') + '<button type="button" class="cf-plus" data-ajout="personnes">+ Ajouter une personne</button>';
      const coords = '<b style="display:block;margin:2px 0 6px">Téléphones</b>' + lignes2('tels', 'qui', 'cf-dl-tel', 'Numéro', 'tel', 'tel') + '<button type="button" class="cf-plus" data-ajout="tels">+ Téléphone</button><b style="display:block;margin:14px 0 6px">Mails</b>' + lignes2('mails', 'qui', 'cf-dl-mail', 'Mail', 'email', 'email') + '<button type="button" class="cf-plus" data-ajout="mails">+ Mail</button>'
        + '<b style="display:block;margin:14px 0 6px">Sites et liens</b>' + lignes2('sites', 'lib', 'cf-dl-site', 'Lien', 'url', 'url') + '<button type="button" class="cf-plus" data-ajout="sites">+ Lien</button><small>« Pour » : Standard, ou le prénom et le NOM de la personne. Les noms de la fiche sont proposés.</small>';
      const adr = f.adresses.map((a, i) => '<div class="cf-carte" data-l="adresses" data-i="' + i + '"><div class="cf-ent">' + grip('adresses', i) + '<b>' + e(propre(a.lib) || 'Adresse ' + (i + 1)) + '</b>' + suppr('adresses', i, 'l\'adresse') + '</div>' + champ('Siège, succursale…', 'adresses.' + i + '.lib', a.lib, { liste: 'cf-dl-adr' }) + champ('Rue', 'adresses.' + i + '.rue', a.rue) + champ('Complément', 'adresses.' + i + '.complement', a.complement) + '<div class="cf-deux cf-tient">' + champ('Code postal', 'adresses.' + i + '.cp', a.cp, { mode: 'numeric', cls: 'cf-cp' }) + champ('Ville', 'adresses.' + i + '.ville', a.ville) + '</div>' + champ('Pays', 'adresses.' + i + '.pays', a.pays) + '</div>').join('') + '<button type="button" class="cf-plus" data-ajout="adresses">+ Adresse</button>';
      const r = f.rencontre, d = f.donnePar, orig = '<b style="display:block;margin:2px 0 6px">Rencontre</b>' + champ('Comment', 'rencontre.type', r.type, { choix: F.RENCONTRES }) + champ('Événement (nom du salon…)', 'rencontre.evenement', r.evenement) + champ('Type de salon ou d\'événement', 'rencontre.nature', r.nature) + '<div class="cf-deux">' + champ('Date', 'rencontre.date', r.date, { type: 'date' }) + champ('Lieu', 'rencontre.lieu', r.lieu) + '</div>'
        + '<b style="display:block;margin:10px 0 6px">Donné par</b><div class="cf-deux">' + champ('Prénom NOM', 'donnePar.qui', d.qui) + champ('Société', 'donnePar.societe', d.societe) + '</div><div class="cf-deux">' + champ('Date', 'donnePar.date', d.date, { type: 'date' }) + champ('Comment', 'donnePar.comment', d.comment, { ph: 'au téléphone…' }) + '</div>';
      const soc = champ('Raison sociale', 'societe.nom', s.nom) + champ('Enseigne ou nom commercial', 'societe.enseigne', s.enseigne) + '<div class="cf-deux">' + champ('SIREN', 'societe.siren', s.siren, { mode: 'numeric' }) + champ('SIRET', 'societe.siret', s.siret, { mode: 'numeric' }) + '</div>'
        + '<div class="cf-deux">' + champ('N° TVA', 'societe.tva', s.tva, { maj: 'characters' }) + champ('Forme', 'societe.forme', s.forme) + '</div><div class="cf-deux">' + champ('Créée le', 'societe.creation', s.creation, { type: 'date' }) + champ('Effectif', 'societe.effectif', s.effectif) + '</div>' + champ('Capital', 'societe.capital', s.capital) + champ('Dirigeants', 'societe.dirigeants', s.dirigeants, { long: 1 }) + champ('Établissements', 'societe.etablissements', s.etablissements) + champ('Autres informations', 'societe.infos', s.infos, { long: 1 }) + (s.ferme ? '<div class="cq-avis" role="alert"><b>' + e(s.ferme) + '</b>Le registre la donne comme fermée.</div>' : '');
      const sec = champ('Secteur d\'activité', 'secteur', f.secteur, { long: 1 }) + champ('Code APE', 'ape', f.ape, { maj: 'characters', ph: '25.62B' }) + (propre(f.ape) && F.activite(f.ape) && F.activite(f.ape) !== propre(f.secteur) ? '<button type="button" class="cq-b cq-plein" data-f="apelib">Mettre « ' + e(F.activite(f.ape)) + ' »</button>' : '');
      const mach = f.machines.map((m, i) => '<div class="cf-carte" data-l="machines" data-i="' + i + '"><div class="cf-ent">' + grip('machines', i) + '<b>' + e([propre(m.type), propre(m.marque)].filter(x => x).join(' · ') || 'Machine ' + (i + 1)) + '</b>' + suppr('machines', i, 'la machine') + '</div>'
        + '<div class="cf-deux">' + champ('Type', 'machines.' + i + '.type', m.type, { liste: 'cf-dl-mach' }) + champ('Nombre', 'machines.' + i + '.nombre', m.nombre, { mode: 'numeric', cls: 'cf-n' }) + '</div><div class="cf-deux">' + champ('Marque', 'machines.' + i + '.marque', m.marque) + champ('Modèle', 'machines.' + i + '.modele', m.modele) + '</div><div class="cf-deux">' + champ('Année', 'machines.' + i + '.annee', m.annee, { mode: 'numeric' }) + champ('Commande numérique', 'machines.' + i + '.cn', m.cn) + '</div>'
        + champ('Capacités (courses, Ø, tonnage, longueur, puissance)', 'machines.' + i + '.capacites', m.capacites, { long: 1 }) + champ('Options (embarreur, palettes, robot…)', 'machines.' + i + '.options', m.options) + '<div class="cf-deux">' + champ('État', 'machines.' + i + '.etat', m.etat, { choix: F.ETATS }) + champ('Projet', 'machines.' + i + '.projet', m.projet, { ph: 'remplacement 2027' }) + '</div>' + champ('Remarques', 'machines.' + i + '.remarques', m.remarques, { long: 1 }) + '<button type="button" class="cq-b cf-mini" style="margin:0 0 10px" data-double="' + i + '">Dupliquer</button></div>').join('') + '<button type="button" class="cf-plus" data-ajout="machines">+ Machine</button>';
      const n = x => x ? String(x) : '';
      const gauche = bloc('auto', 'Remplir automatiquement', '', auto) + bloc('pers', '🕵️ Contacts', n(nP), pers) + bloc('coord', 'Téléphones, mails, sites', n(f.tels.length + f.mails.length + f.sites.length), coords) + bloc('orig', 'Rencontre, donné par', F.rencontreTexte(r) || F.donneParTexte(d) ? '✓' : '', orig)
        + bloc('soc', '🗂️ Infos société', propre(s.nom) ? '✓' : '', soc) + bloc('adr', 'Adresses', n(f.adresses.length), adr) + bloc('sec', '🛒 Secteur d\'activité', propre(f.secteur) || propre(f.ape) ? '✓' : '', sec) + bloc('mach', '⚙️ Parc Machines', n(f.machines.length), mach) + bloc('notes', 'Notes', propre(f.notes) ? '✓' : '', champ('Notes libres', 'notes', f.notes, { long: 1 }));
      const droite = '<b style="display:block;margin:0 0 6px">La note</b><div class="cf-note">' + e(F.note(f)) + '</div><div class="cf-sorties">' + (H.ajouterContact ? '<button type="button" class="cq-b cq-p" data-f="tel">Ajouter aux contacts du téléphone</button>' : '') + '<button type="button" class="cq-b' + (H.ajouterContact ? '' : ' cq-p') + '" data-f="qr">QR code</button><button type="button" class="cq-b" data-f="csv">Google (.csv)</button><button type="button" class="cq-b" data-f="vcf">Carte (.vcf)</button>' + (H.partager ? '<button type="button" class="cq-b" data-f="partager">Partager</button>' : '') + '<button type="button" class="cq-b" data-f="copier">Copier la note</button><button type="button" class="cq-b cf-danger" data-f="supprimer">Supprimer</button></div>';
      return '<div class="cf">' + listes() + '<div class="cf-barre"><button type="button" class="cq-b cf-ret" data-f="liste" aria-label="Revenir à la liste">‹</button><h2>' + e(F.titre(f)) + '</h2></div><div class="cf-ed"><div>' + gauche + '</div><div class="cf-droite">' + droite + '</div></div></div>';
    }

    /* ---------- trouvailles : on coche ce qu'on garde ---------- */
    function vueTrouve() {
      if (!trouve) return ''; const t = trouve, o = [];
      if (resSoc && resSoc.length) return '<b>Quelle société ?</b><ul class="cf-res">' + resSoc.map((x, i) => '<li><button type="button" data-soci="' + i + '">' + e(I.resume(x)) + '<small>' + e(propre((x.siege || {}).adresse)) + '</small></button></li>').join('') + '</ul><button type="button" class="cq-b cq-plein" data-f="annuler">Aucune de celles-là</button>';
      (t.personnes || []).forEach((p, i) => o.push(['personnes', i, F.nomComplet(p) || p.fonction, [p.fonction].filter(x => x).join('')]));
      if (t.societe) [['nom', 'Raison sociale'], ['enseigne', 'Enseigne'], ['siren', 'SIREN'], ['siret', 'SIRET'], ['tva', 'N° TVA'], ['forme', 'Forme'], ['creation', 'Créée le'], ['effectif', 'Effectif'], ['dirigeants', 'Dirigeants'], ['etablissements', 'Établissements'], ['infos', 'Chiffres']].forEach(k => { if (propre(t.societe[k[0]])) o.push(['societe', k[0], k[0] === 'creation' ? F.dateFr(t.societe[k[0]]) : t.societe[k[0]], k[1] + (propre(f.societe[k[0]]) && propre(f.societe[k[0]]) !== propre(t.societe[k[0]]) ? ' · remplace « ' + propre(f.societe[k[0]]) + ' »' : '')]); });
      if (propre(t.ape)) o.push(['ape', 0, t.ape + (t.secteur ? ' – ' + t.secteur : ''), 'Secteur d\'activité']);
      (t.tels || []).forEach((x, i) => o.push(['tels', i, x.v, x.qui || 'Téléphone, à étiqueter']));
      (t.mails || []).forEach((x, i) => o.push(['mails', i, x.v, x.qui || 'Mail']));
      (t.adresses || []).forEach((x, i) => o.push(['adresses', i, F.adresseTexte(x), x.lib || 'Adresse']));
      (t.sites || []).forEach((x, i) => o.push(['sites', i, x.v, x.lib || 'Lien']));
      if (!o.length) return '<div class="cq-avis" role="alert"><b>Rien de reconnu</b>' + e(t.vide || 'Essaie la capture d\'écran, ou recopie les informations à la main.') + '</div>';
      return '<div class="cf-trouve"><b>Trouvé' + (t.source ? ' · ' + e(t.source) : '') + '</b>' + o.map(x => '<label><input type="checkbox" checked data-pr="' + x[0] + '.' + x[1] + '"><span>' + e(x[2]) + '<i>' + e(x[3]) + '</i></span></label>').join('') + '<div class="cf-deux cf-tient" style="margin-top:8px"><button type="button" class="cq-b cq-p" data-f="prendre">Ajouter à la fiche</button><button type="button" class="cq-b" data-f="annuler">Laisser</button></div>' + (t.texteLu ? '<details style="margin:10px 0 0"><summary>Texte lu</summary><div class="cf-note" style="max-height:30vh">' + e(t.texteLu) + '</div></details>' : '') + '</div>';
    }
    function prendre() {
      const t = trouve, garde = {}; Array.from(zone.querySelectorAll('[data-pr]')).forEach(c => { if (c.checked) garde[c.dataset.pr] = 1; });
      const pris = { source: t.source, tels: [], mails: [], sites: [], adresses: [], personnes: [], societe: {} };
      ['tels', 'mails', 'sites', 'adresses', 'personnes'].forEach(k => (t[k] || []).forEach((x, i) => { if (garde[k + '.' + i]) pris[k].push(x); }));
      Object.keys(t.societe || {}).forEach(k => { if (garde['societe.' + k]) f.societe[k] = t.societe[k]; });   // ce qui vient du registre remplace la saisie
      if (garde['ape.0']) { f.ape = t.ape; if (!propre(f.secteur) || f.secteur === F.activite(f.ape)) f.secteur = t.secteur || F.activite(t.ape); }
      (t.adresses || []).forEach((a, i) => { if (garde['adresses.' + i] && a.lib) { const k = F.adresseTexte(a).toLowerCase(), b = f.adresses.filter(x => F.adresseTexte(x).toLowerCase() === k)[0]; if (b && !propre(b.lib)) b.lib = a.lib; } });
      F.fusionner(f, pris);
      if (f.tels.filter(x => !propre(x.qui) && !F.estMobile(x.v)).length === 1 && !f.tels.some(x => x.qui === 'Standard')) f.tels.filter(x => !propre(x.qui) && !F.estMobile(x.v))[0].qui = 'Standard';
      trouve = null; resSoc = null; att = ''; ['pers', 'coord', 'soc', 'adr', 'sec'].forEach(k => { ouverts[k] = true; }); garder(); dessinerF(); O.info('Ajouté à la fiche');
    }
    const montrer = (t, a) => { trouve = t; att = a || ''; const z = zone.querySelector('[data-trouve]'), w = zone.querySelector('[data-att]'); if (z) z.innerHTML = vueTrouve(); if (w) w.textContent = att; if (z && t) z.scrollIntoView({ block: 'nearest' }); };
    const attendre = t => { att = t; const w = zone.querySelector('[data-att]'); if (w) w.textContent = t; };

    /* ---------- lire un texte collé : lien Maps, LinkedIn, site, signature ---------- */
    async function analyser(texte) {
      texte = propre(texte); if (!texte) { O.info('Colle d\'abord un lien ou un texte.'); return; }
      const r = I.texte(texte, 'Texte collé'), seul = texte.split(/\s+/).length === 1;
      if (r.maps.length) return lireMaps(r.maps[0], texte);
      if (r.linkedin.length) { const l = I.lireLinkedIn(r.linkedin[0]); if (l) { r.source = 'LinkedIn'; r.sites = [{ v: l.url, lib: 'LinkedIn' }]; if (l.genre === 'personne') { r.personnes = [{ prenom: l.prenom, nom: l.nom }]; r.vide = ''; } else { r.societe.nom = r.societe.nom || l.nom; } montrer(r, l.genre === 'personne' ? 'LinkedIn ne montre pas les profils sans compte : le nom vient du lien. Pour le reste, fais une capture du profil.' : 'Cherche maintenant la société dans le registre.'); const s = zone.querySelector('[data-soc]'); if (s && l.genre === 'societe' && !propre(s.value)) s.value = l.nom; return; } }
      if (seul && r.sites.length === 1 && H.lireWeb) { montrer(null, 'Lecture du site…'); try { const s = await I.lireSite(web, r.sites[0].v); s.sites.unshift(r.sites[0]); s.source = 'Site web'; return montrer(s, ''); } catch (x) { return montrer(r, 'Le site n\'a pas répondu (' + x.message + ').'); } }
      r.source = /@/.test(texte) && texte.split('\n').length > 2 ? 'Mail' : 'Texte collé'; montrer(r, '');
      if (!r.societe.nom && r.indice) { const s = zone.querySelector('[data-soc]'); if (s && !propre(s.value)) s.value = r.indice; }
    }
    async function lireMaps(lien, texte) {
      let u = lien.replace(/[.,;)]+$/, ''); if (!/^https?:/i.test(u)) u = 'https://' + u;
      attendre('Lecture du lien Google Maps…');
      if (I.estCourt(u)) { if (!H.lireWeb) { montrer({ vide: 'Un lien court (maps.app.goo.gl) ne s\'ouvre que dans l\'appli. Ici, ouvre-le, puis copie l\'adresse longue de la page.' }, ''); return; } try { u = await web.suivre(u) || u; } catch (x) { return montrer({ vide: 'Le lien ne répond pas (' + x.message + ').' }, ''); } }
      const m = I.lireMaps(u), part = I.partageMaps(texte), t = { source: 'Google Maps', tels: [], mails: [], sites: [{ v: lien, lib: 'Google Maps' }], adresses: [], personnes: [], societe: {} };
      const nom = propre(m.nom) || part.nom; if (nom) t.societe.nom = nom;
      if (part.adresse) { const a = I.texte(part.adresse).adresses[0]; if (a) t.adresses.push(Object.assign(a, { lib: '' })); }
      if (m.lat == null) { montrer(t, nom ? '' : 'Ce lien ne contient ni nom ni position. Partage le lieu depuis Google Maps vers la Caisse, ou colle le nom et l\'adresse.'); return; }
      try { attendre('Adresse…'); const a = await I.adresseDe(web, m.lat, m.lng); if (a && !t.adresses.length && a.distance < 120) t.adresses.push(a); } catch (x) { /* adresse facultative */ }
      try { if (nom) { attendre('OpenStreetMap…'); const o = await I.osm(web, nom, m.lat, m.lng); if (o) { t.tels = o.tels; t.mails = o.mails; t.sites = t.sites.concat(o.sites); if (!t.adresses.length) t.adresses = o.adresses; } } } catch (x) { /* OSM facultatif */ }
      try {
        attendre('Registre des entreprises…'); const cp = (t.adresses[0] || {}).cp; let l = nom ? await I.chercherSociete(web, nom, { cp }) : [];
        if (!l.length && nom && cp) l = await I.chercherSociete(web, nom, { dep: cp.slice(0, 2) });
        if (!l.length) l = (await I.chercherAutour(web, m.lat, m.lng)).filter(x => nom && I.resume(x).toLowerCase().indexOf(nom.toLowerCase().split(' ')[0]) >= 0);
        if (l.length === 1) { const g = I.depuisRegistre(l[0], (l[0].matching_etablissements || []).filter(x => x.code_postal === cp).map(x => x.siret)[0]); fusion(t, g); }
        else if (l.length > 1) { resSoc = l; montrer(t, ''); trouveMaps = t; return; }
      } catch (x) { attendre('Registre indisponible (' + x.message + ').'); }
      montrer(t, t.tels.length ? '' : 'Pas de téléphone public trouvé pour ce lieu : Google le garde pour son service payant. Lis le site de la société, ou fais une capture de la fiche Maps.');
    }
    let trouveMaps = null;
    const fusion = (t, g) => { t.societe = Object.assign({}, g.societe, t.societe.nom && !g.societe.nom ? { nom: t.societe.nom } : {}); t.ape = g.ape; t.secteur = g.secteur; g.adresses.forEach(a => { const k = F.adresseTexte(a).toLowerCase(); const b = t.adresses.filter(x => propre(x.cp) === propre(a.cp))[0]; if (b && !b.lib) b.lib = a.lib; else if (!t.adresses.some(x => F.adresseTexte(x).toLowerCase() === k)) t.adresses.push(a); }); t.sites = t.sites.concat(g.sites); t.source = t.source ? t.source + ' et registre' : g.source; if (t.adresses.some(x => x.lib === 'Siège')) t.adresses.forEach(x => { if (!x.lib) x.lib = 'Établissement'; }); };

    /* ---------- registre ---------- */
    async function chercherSoc() {
      const q = propre((zone.querySelector('[data-soc]') || {}).value); if (!q) { O.info('Écris le nom de la société, son SIREN ou son SIRET.'); return; }
      attendre('Registre des entreprises…'); trouveMaps = null;
      try { const cp = propre((f.adresses.filter(a => propre(a.cp))[0] || {}).cp), n = q.replace(/\s/g, ''); let l = await I.chercherSociete(web, q, {});
        const rang = x => ((x.siege || {}).code_postal === cp || (x.matching_etablissements || []).some(y => y.code_postal === cp) ? 0 : cp && (x.siege || {}).code_postal && x.siege.code_postal.slice(0, 2) === cp.slice(0, 2) ? 1 : 2) + (x.etat_administratif === 'C' ? 3 : 0);
        l = l.map((x, i) => [rang(x), i, x]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(x => x[2]);
        if (!l.length) { montrer({ vide: 'Aucune société trouvée. Vérifie l\'orthographe, ou essaie le SIREN (sur une facture, en bas de page).' }, ''); return; }
        if (l.length === 1) { const g = I.depuisRegistre(l[0], n.length === 14 ? n : null); montrer(g, ''); return; } resSoc = l; montrer({ societe: {} }, '');
      } catch (x) { montrer({ vide: 'Le registre ne répond pas (' + x.message + '). Réessaie plus tard.' }, ''); }
    }

    /* ---------- capture d'écran ---------- */
    async function capture(fichier) {
      if (!fichier) return; if (!H.ocr) { O.info('La lecture des captures n\'est pas installée ici.'); return; }
      attendre('Lecture de la capture… (la première fois, une dizaine de secondes)');
      try { const t = await H.ocr(fichier, p => attendre('Lecture de la capture… ' + Math.round(p * 100) + ' %')); const r = I.texte(t, 'Capture d\'écran'); r.texteLu = t; if (I.vide(r)) r.vide = 'Le texte est lu, mais rien d\'utile n\'y est reconnu. Il est dans « Texte lu » : copie ce qu\'il te faut.'; montrer(r, '');
      } catch (x) { montrer({ vide: 'Capture illisible (' + x.message + ').' }, ''); }
    }

    /* ---------- sorties ---------- */
    const nomFichier = (x, ext) => (F.titre(x).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9 _.-]+/g, ' ').trim().slice(0, 60) || 'contact') + '.' + ext;
    async function sortir(q) {
      try {
        if (q === 'csv') O.info(await O.fichier(nomFichier(f, 'csv'), 'text/csv', new Uint8Array(utf8(F.csvGoogle([f])))) || 'Fichier prêt');
        else if (q === 'vcf') O.info(await O.fichier(nomFichier(f, 'vcf'), 'text/vcard', new Uint8Array(utf8(F.vcard(f)))) || 'Fichier prêt');
        else if (q === 'partager') await H.partager(nomFichier(f, 'vcf'), 'text/vcard', new Uint8Array(utf8(F.vcard(f))));
        else if (q === 'tel') O.info(await H.ajouterContact(f) || 'Vérifie puis enregistre dans l\'appli Contacts');
        else if (q === 'copier') { await H.copier(F.note(f)); O.info('Note copiée'); }
        else if (q === 'qr') O.versQR(JSON.parse(JSON.stringify(f)));
      } catch (x) { O.info('Impossible : ' + (x && x.message || x)); }
    }

    /* ---------- dessin, saisie ---------- */
    const ajuster = t => { t.style.height = '46px'; t.style.height = Math.max(46, t.scrollHeight + 2) + 'px'; };
    function dessinerF() { zone.innerHTML = vue === 'liste' ? vueListe() : vueFiche(); Array.from(zone.querySelectorAll('textarea.cf-a1,textarea.cf-ag')).forEach(ajuster); }
    zone.addEventListener('keydown', v => { if (v.key === 'Enter' && v.target.matches('textarea.cf-a1')) { v.preventDefault(); v.target.blur(); } });
    zone.addEventListener('toggle', v => { if (v.target.matches && v.target.matches('details[open]')) Array.from(v.target.querySelectorAll('textarea.cf-a1,textarea.cf-ag')).forEach(ajuster); }, true);
    const ouvrir = id => { f = fiches.filter(x => x.id === id)[0]; if (!f) return; vue = 'fiche'; trouve = null; resSoc = null; att = ''; ouverts = { pers: true, coord: true }; dessinerF(); window.scrollTo(0, 0); };
    const nouvelle = () => { f = F.nouvelle(); fiches.unshift(f); vue = 'fiche'; trouve = null; resSoc = null; att = ''; ouverts = { auto: true, pers: true }; garder(); dessinerF(); window.scrollTo(0, 0); return f; };
    const poser = (chemin, v) => { const p = chemin.split('.'); let o = f; for (let i = 0; i < p.length - 1; i++) { if (o[p[i]] == null) o[p[i]] = {}; o = o[p[i]]; } o[p[p.length - 1]] = v; };
    const NOUVEAU = { personnes: () => ({ prenom: '', nom: '', fonction: '', interets: '' }), tels: () => ({ v: '', qui: '' }), mails: () => ({ v: '', qui: '' }), sites: () => ({ v: '', lib: '' }), adresses: () => ({ lib: f.adresses.length ? 'Succursale' : 'Siège', rue: '', complement: '', cp: '', ville: '', pays: 'France' }), machines: () => ({ type: '', nombre: '1', marque: '', modele: '', annee: '', cn: '', capacites: '', options: '', etat: '', projet: '', remarques: '' }) };
    const BLOC = { personnes: 'pers', tels: 'coord', mails: 'coord', sites: 'coord', adresses: 'adr', machines: 'mach' };
    zone.addEventListener('click', v => {
      const b = v.target.closest('button'); if (!b || !zone.contains(b)) return; const d = b.dataset;
      if (d.ouvre) { if (Date.now() - glisse.t > 400) ouvrir(d.ouvre); }
      else if (d.ajout) { f[d.ajout].push(NOUVEAU[d.ajout]()); ouverts[BLOC[d.ajout]] = true; garder(); dessinerF(); const l = zone.querySelectorAll('[data-l="' + d.ajout + '"]'), z = l[l.length - 1]; if (z) { const i = z.querySelector('input,select'); if (i) i.focus(); } }
      else if (d.suppr) { const p = d.suppr.split('.'), x = f[p[0]].splice(+p[1], 1)[0]; garder(); dessinerF(); O.info('Retiré', 'Annuler', () => { f[p[0]].splice(+p[1], 0, x); garder(); dessinerF(); }); }
      else if (d.double) { const m = JSON.parse(JSON.stringify(f.machines[+d.double])); f.machines.splice(+d.double + 1, 0, m); garder(); dessinerF(); }
      else if (d.soci) { const x = resSoc[+d.soci], t = trouveMaps; resSoc = null; trouveMaps = null; const cp = t && t.adresses[0] && t.adresses[0].cp, g = I.depuisRegistre(x, cp ? (x.matching_etablissements || []).filter(y => y.code_postal === cp && y.etat_administratif !== 'F').map(y => y.siret)[0] : null); if (t) { fusion(t, g); montrer(t, ''); } else montrer(g, ''); }
      else if (d.f === 'nouvelle') nouvelle(); else if (d.f === 'liste') { garder(); vue = 'liste'; f = null; dessinerF(); }
      else if (d.f === 'analyser') analyser(zone.querySelector('[data-coller]').value); else if (d.f === 'capture') zone.querySelector('[data-fcapture]').click();
      else if (d.f === 'societe') chercherSoc(); else if (d.f === 'prendre') prendre(); else if (d.f === 'annuler') { trouve = null; resSoc = null; trouveMaps = null; montrer(null, ''); }
      else if (d.f === 'site') { const s = f.sites.filter(x => !/linkedin|google|maps|facebook|pappers|annuaire/i.test(x.v))[0]; attendre('Lecture du site…'); I.lireSite(web, s.v).then(r => montrer(r, I.vide(r) ? '' : ''), x => montrer({ vide: 'Le site ne répond pas (' + x.message + ').' }, '')); }
      else if (d.f === 'apelib') { f.secteur = F.activite(f.ape); garder(); zone.querySelector('[data-c=secteur]').value = f.secteur; b.remove(); plusTard(); }
      else if (d.f === 'supprimer') { const i = fiches.indexOf(f), x = f; fiches.splice(i, 1); f = null; vue = 'liste'; garder(); dessinerF(); O.info('Fiche supprimée', 'Annuler', () => { fiches.splice(i, 0, x); garder(); dessinerF(); }); }
      else if (d.f === 'toutcsv') O.fichier('contacts-google.csv', 'text/csv', new Uint8Array(utf8(F.csvGoogle(fiches)))).then(m => O.info(m || 'Fichier prêt'), x => O.info('Impossible : ' + x.message));
      else if (d.f === 'ouvrirvcf') zone.querySelector('[data-fvcf]').click();
      else if (d.f) sortir(d.f);
    });
    zone.addEventListener('input', v => { const t = v.target, d = t.dataset; if (t.matches('textarea.cf-a1')) { if (/\n/.test(t.value)) t.value = t.value.replace(/\s*\n\s*/g, ' '); ajuster(t); } else if (t.matches('textarea.cf-ag')) ajuster(t); if (d.c && f) { poser(d.c, t.value); plusTard(); } else if ('filtre' in d) { filtre = t.value; const p = t.selectionStart; dessinerF(); const n = zone.querySelector('[data-filtre]'); n.focus(); n.setSelectionRange(p, p); } });
    zone.addEventListener('change', v => {
      const t = v.target, d = t.dataset, fi = t.files && t.files[0];
      if (d.c && f) {   // mise en forme à la sortie du champ : Prénom, NOM, téléphone, numéros
        let x = t.value; const k = d.c.split('.').pop();
        if (k === 'prenom') x = F.prenom(x); else if (k === 'nom' && /^personnes/.test(d.c)) x = F.nom(x); else if (/^tels\.\d+\.v$/.test(d.c) && F.tel(x)) x = F.tel(x).local; else if (k === 'qui' && /^\S+\s+\S+/.test(x) && F.ETIQ_TEL.concat(F.ETIQ_MAIL).indexOf(x) < 0) { const n = F.couperNom(x); x = F.nomComplet(n); }
        else if (k === 'siren' || k === 'siret') { x = x.replace(/\D/g, ''); if (k === 'siren' && F.sirenValide(x) && !propre(f.societe.tva)) f.societe.tva = F.tva(x); if (k === 'siret' && F.siretValide(x) && !propre(f.societe.siren)) { f.societe.siren = x.slice(0, 9); if (!propre(f.societe.tva)) f.societe.tva = F.tva(f.societe.siren); } }
        else if (k === 'ape') x = x.toUpperCase().replace(/\s/g, '').replace(/^(\d\d)(\d\d)/, '$1.$2');
        poser(d.c, x); if (x !== t.value) t.value = x; garder(); retoucher(d.c);
      }
      else if ('fcapture' in d && fi) { capture(fi); t.value = ''; }
      else if ('fvcf' in d && fi) { const r = new FileReader(); r.onload = () => { const l = String(r.result).split(/END:VCARD/i).filter(x => /BEGIN:VCARD/i.test(x)).map(x => F.depuisVcard(x + 'END:VCARD')); l.forEach(x => { x.imports.push({ source: 'Carte de visite (.vcf)', date: F.aujourdhui() }); fiches.unshift(x); }); garder(); dessinerF(); O.info(l.length + ' fiche' + (l.length > 1 ? 's' : '') + ' ajoutée' + (l.length > 1 ? 's' : '')); }; r.readAsText(fi); t.value = ''; }
    });
    /* Après une saisie, on retouche seulement ce qui en dépend : redessiner ferait perdre le champ suivant. */
    function retoucher(c) {
      const vf = (k, v) => { const i = zone.querySelector('[data-c="' + k + '"]'); if (i && i.value !== (v || '')) { i.value = v || ''; if (i.matches('textarea.cf-a1,textarea.cf-ag')) ajuster(i); } };
      vf('societe.siren', f.societe.siren); vf('societe.tva', f.societe.tva);
      const m = /^(personnes|adresses|machines)\.(\d+)/.exec(c); if (m) { const x = f[m[1]][+m[2]], b = zone.querySelector('[data-l="' + m[1] + '"][data-i="' + m[2] + '"] .cf-ent b');
        if (b) b.textContent = m[1] === 'personnes' ? F.nomComplet(x) || 'Personne ' + (+m[2] + 1) : m[1] === 'adresses' ? propre(x.lib) || 'Adresse ' + (+m[2] + 1) : [propre(x.type), propre(x.marque)].filter(y => y).join(' · ') || 'Machine ' + (+m[2] + 1); }
      if (/^personnes/.test(c)) { const d = zone.querySelector('#cf-dl-tel'); if (d) { const t = document.createElement('div'); t.innerHTML = listes(); ['cf-dl-tel', 'cf-dl-mail'].forEach(id => { const n = t.querySelector('#' + id), o = zone.querySelector('#' + id); if (n && o) o.innerHTML = n.innerHTML; }); } }
      if (c === 'ape') { const z = zone.querySelector('[data-f=apelib]'), l = F.activite(f.ape), html = l && l !== propre(f.secteur) ? '<button type="button" class="cq-b cq-plein" data-f="apelib">Mettre « ' + e(l) + ' »</button>' : ''; if (z) z.outerHTML = html || ''; else if (html) zone.querySelector('[data-c=ape]').closest('label').insertAdjacentHTML('afterend', html); }
    }
    zone.addEventListener('toggle', v => { const b = v.target.closest && v.target.closest('[data-bloc]'); if (b && b === v.target) ouverts[b.dataset.bloc] = b.open; }, true);

    /* Appui long : déplacer une fiche dans la liste, ou une ligne dans sa rubrique (par la poignée ⠿). */
    const glisse = { el: null, cible: null, min: 0, x: 0, y: 0, t: 0 };
    const fin = ok => { clearTimeout(glisse.min); glisse.min = 0; const a = glisse.el, b = glisse.cible; if (!a) return; a.classList.remove('cf-pris'); if (b) b.classList.remove('cf-cible'); glisse.el = glisse.cible = null; glisse.t = Date.now(); if (!ok || !b || b === a) return;
      if (a.dataset.id) { const i = fiches.map(x => x.id).indexOf(a.dataset.id), j = fiches.map(x => x.id).indexOf(b.dataset.id), x = fiches.splice(i, 1)[0]; fiches.splice(j, 0, x); }
      else { const l = f[a.dataset.l], i = +a.dataset.i, j = +b.dataset.i, x = l.splice(i, 1)[0]; l.splice(j, 0, x); }
      garder(); const y = window.scrollY; dessinerF(); window.scrollTo(0, y); };
    zone.addEventListener('pointerdown', v => { const g = v.target.closest('[data-grip]'), li = v.target.closest('.cf-li li'), el = g ? g.closest('[data-l]') : li; if (!el) return; glisse.x = v.clientX; glisse.y = v.clientY; glisse.min = setTimeout(() => { glisse.el = el; el.classList.add('cf-pris'); if (navigator.vibrate) navigator.vibrate(15); }, g ? 300 : 450); });
    const bouge = v => { if (!zone.isConnected) { document.removeEventListener('pointermove', bouge); document.removeEventListener('pointerup', leve); document.removeEventListener('pointercancel', annule); return; }
      if (!glisse.el) { if (glisse.min && Math.abs(v.clientX - glisse.x) + Math.abs(v.clientY - glisse.y) > 10) { clearTimeout(glisse.min); glisse.min = 0; } return; }
      if (v.clientY < 70) window.scrollBy(0, -12); else if (v.clientY > window.innerHeight - 70) window.scrollBy(0, 12);   // près d'un bord, l'écran suit le doigt
      const a = document.elementFromPoint(v.clientX, v.clientY), b = a && (glisse.el.dataset.id ? a.closest('.cf-li li') : a.closest('[data-l="' + glisse.el.dataset.l + '"]')); if (b !== glisse.cible) { if (glisse.cible) glisse.cible.classList.remove('cf-cible'); glisse.cible = b; if (b && b !== glisse.el) b.classList.add('cf-cible'); } }, leve = () => fin(true), annule = () => fin(false);
    document.addEventListener('pointermove', bouge); document.addEventListener('pointerup', leve); document.addEventListener('pointercancel', annule);
    zone.addEventListener('touchmove', v => { if (glisse.el) v.preventDefault(); }, { passive: false }); zone.addEventListener('contextmenu', v => { if (v.target.closest('.cf-li li,[data-grip]')) v.preventDefault(); });

    dessinerF();
    return {
      dessiner: dessinerF, liste: () => fiches, retour: () => { if (vue === 'fiche') { garder(); vue = 'liste'; f = null; dessinerF(); return true; } return false; },
      ouvrir, nouvelle,
      /* Un partage reçu d'une autre appli (texte ou image) : nouvelle fiche, et on la remplit. */
      recevoir: o => { nouvelle(); if (o.texte) { const c = zone.querySelector('[data-coller]'); if (c) c.value = o.texte; analyser(o.texte); } else if (o.image) capture(o.image); },
      depuisVcard: txt => { const x = F.depuisVcard(txt); x.imports.push({ source: 'QR code lu', date: F.aujourdhui() }); fiches.unshift(x); garder(); ouvrir(x.id); },
      etat: () => ({ vue, fiches: fiches.length, ouverte: f ? f.id : null })
    };
  };

  /* Lecture du texte d'une image, sur l'appareil (Tesseract, Apache 2.0, chargé au premier besoin).
     dossier : où sont tesseract.min.js, worker.min.js, tesseract-core-lstm.js/.wasm et fra.traineddata.gz. */
  Codes.lecteurTexte = function (dossier) {
    let ouvrier = null;
    const charger = () => new Promise((ok, ko) => { if (window.Tesseract) return ok(); const s = document.createElement('script'); s.src = dossier + 'tesseract.min.js'; s.onload = ok; s.onerror = () => ko(new Error('lecteur absent')); document.head.appendChild(s); });
    return async (image, progres) => {
      await charger(); const abs = u => new URL(u, location.href).href; let suivi = null;
      if (!ouvrier) ouvrier = window.Tesseract.createWorker('fra', 1, { workerPath: abs(dossier + 'worker.min.js'), corePath: abs(dossier + 'tesseract-core-lstm.js'), langPath: abs(dossier.replace(/\/?$/, '/')), gzip: true, cacheMethod: 'none', workerBlobURL: false, logger: m => { if (suivi && m.status === 'recognizing text') suivi(m.progress); } });
      const w = await ouvrier; suivi = progres || null; const r = await w.recognize(image); suivi = null; return r.data.text;
    };
  };
  /* L'écran. Codes.monter(element, hote) : tout ce qui touche au téléphone passe par « hote » (voir docs/PONT.md). */
  const CSS_CODES = `
.cq{color:var(--cq-fg);font-size:16px;line-height:1.4;--cq-fg:var(--fg,#2b2726);--cq-doux:var(--muted,#6f6965);--cq-carte:var(--card,#fff);--cq-trait:var(--line,#d9d4d1);--cq-champ:var(--field,#f8f6f5);--cq-acc:var(--red,#b8322b);--cq-sur:var(--on-red,#fff);--cq-mal:var(--bad,#b8322b)}
.cq *{box-sizing:border-box}.cq [hidden]{display:none!important}
.cq button{font:inherit;color:inherit;background:none;border:0;padding:0;margin:0;cursor:pointer;-webkit-tap-highlight-color:transparent}
.cq button:focus,.cq input:focus,.cq textarea:focus,.cq select:focus{outline:2px solid var(--cq-acc);outline-offset:1px}
.cq-ong{display:flex;border-bottom:1px solid var(--cq-trait);margin-bottom:14px}
.cq .cq-ong button{flex:1 1 auto;min-width:44px;min-height:46px;padding:0 3px;font-weight:600;font-size:15px;color:var(--cq-doux);border-bottom:3px solid transparent}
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
.cq-cam{position:relative;border-radius:20px;overflow:hidden;background:#17181b;margin-bottom:12px}.cq-cam[hidden]{display:none}.cq-cam video{display:block;width:100%;height:62vh;max-height:560px;object-fit:cover}
.cq-vise{position:absolute;top:0;left:0;right:0;bottom:0;display:flex;align-items:center;justify-content:center}.cq-vise i{width:230px;height:230px;border-radius:24px;box-shadow:0 0 0 999px rgba(10,8,12,.42),inset 0 0 0 4px #ffb384}
.cq-cam.cq-vu .cq-vise i{box-shadow:0 0 0 999px rgba(10,8,12,.25),inset 0 0 0 8px #37b26c}.cq-cam p{position:absolute;left:12px;right:12px;bottom:14px;margin:0;text-align:center;color:#fff;font-weight:600;text-shadow:0 1px 4px #000}.cq-lampe{position:absolute;right:12px;top:12px;min-height:44px;border:0;border-radius:22px;padding:0 16px;background:#fff;color:#2b0d22;font:600 .95rem inherit}.cq-lampe[hidden]{display:none!important}.cq-lampe[aria-pressed=true]{background:#ffb384}
.cq-quoi{font-size:14px;color:var(--cq-doux);margin:0 0 12px}.cq-quoi b{color:var(--cq-fg)}
.cq-fmt{border:1px solid var(--cq-trait);border-radius:16px;margin:0 0 16px;padding:12px 12px 4px}.cq-fmt h4{margin:0 0 8px;font-size:15px}.cq .cq-fmt button{display:flex;align-items:center;width:100%;min-height:48px;text-align:left;border-top:1px solid var(--cq-trait);padding:4px 0}.cq-fmt button b{flex:0 0 64px;font-size:16px}.cq-fmt button span{font-size:14px;color:var(--cq-doux);line-height:1.3}
.cq .cq-poc{display:flex;align-items:center;min-height:56px;width:100%;text-align:left;border:1px solid var(--cq-trait);border-radius:16px;padding:8px 14px;margin:0 0 12px}.cq-poc span{flex:1}.cq-poc small{margin:0}.cq-poc i{flex:none;font-style:normal;font-weight:700;margin-left:12px}.cq .cq-poc[aria-pressed=true]{border:2px solid var(--cq-acc);padding:7px 13px}
.cq .cq-gros{display:flex;flex-direction:column;align-items:center;justify-content:center;width:100%;min-height:220px;border-radius:28px;background:var(--cq-acc);color:var(--cq-sur);font-weight:700;font-size:21px;margin:0 0 12px;padding:16px}.cq-gros svg{width:104px;height:104px;fill:none;stroke:currentColor;stroke-width:1.3;stroke-linecap:round;stroke-linejoin:round;margin-bottom:8px}.cq-gros span{font-weight:500;font-size:15px;margin-top:4px}.cq .cq-gros:active{transform:scale(.98)}.cq .cq-gros.cq-petit{flex-direction:row;min-height:56px;font-size:17px;border-radius:28px;padding:0 16px}.cq-petit svg{width:28px;height:28px;stroke-width:1.8;margin:0 10px 0 0}.cq-petit span{display:none}.cq-gros[hidden]{display:none!important}
.cq-autre{display:flex;flex-wrap:wrap;margin:4px -4px 0}.cq-autre .cq-b{flex:1 1 140px;margin:4px}
.cq-photo{max-width:100%;max-height:34vh;border-radius:10px;display:block;margin:0 auto 12px}
.cq-info{position:fixed;left:12px;right:12px;bottom:18px;z-index:60;background:#2b2726;color:#fff;border-radius:12px;padding:12px 14px;display:flex;align-items:center;max-width:520px;margin:0 auto;box-shadow:0 6px 24px rgba(0,0,0,.35)}
.cq-info span{flex:1}.cq .cq-info button{min-height:44px;padding:0 12px;font-weight:700;color:#ffd0cc}
@media(min-width:820px){.cq-deux{display:grid;grid-template-columns:minmax(0,1fr) 340px;grid-gap:28px;align-items:start}.cq-droite{position:sticky;top:12px}}
@media(max-width:389px){.cq .cq-ong button{font-size:13.5px;letter-spacing:-.2px}}
@media(max-width:359px){.cq .cq-ong button{font-size:12.5px}.cq-types{grid-template-columns:repeat(3,1fr)}.cq .cq-seg button{font-size:13px}}`;
  const ICO = { texte: 'M5 6h14M12 6v13', url: 'M12 3a9 9 0 100 18 9 9 0 000-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18', ref: 'M4 4h7l9 9-7 7-9-9zM8 8h.01', wifi: 'M3 9c5-5 13-5 18 0M6.5 12.5c3-3 8-3 11 0M10 16c1-1 3-1 4 0M12 19h.01', contact: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 20c1-5 15-5 16 0', tel: 'M6 3h3l2 5-2 2c1 2 3 4 5 5l2-2 5 2v3c0 2-2 3-4 2C10 18 5 12 4 6c0-2 1-3 2-3z', sms: 'M4 5h16v11H10l-5 4v-4H4z', mail: 'M3 6h18v13H3zM3 7l9 7 9-7', geo: 'M12 21c-5-6-7-9-7-12a7 7 0 0114 0c0 3-2 6-7 12zM12 11a2 2 0 100-4 2 2 0 000 4z', agenda: 'M4 6h16v14H4zM4 10h16M8 3v5M16 3v5', sepa: 'M18 7a6 6 0 100 10M4 10.5h9M4 13.5h9' };
  const SORTES = [['qr', 'QR'], ['datamatrix', 'Data Matrix'], ['code128', 'Code 128'], ['ean13', 'EAN-13']];
  const NOMS = { qr: 'QR code', datamatrix: 'Data Matrix', code128: 'Code 128', ean13: 'EAN-13' };
  const fr = (n, d) => n.toFixed(d == null ? 1 : d).replace(/\.0+$/, '').replace('.', ',');
  const QUOI = { qr: 'Le plus courant : tous les téléphones le lisent. Texte, adresse, Wi-Fi, contact…', datamatrix: 'Tout petit : pour marquer une pièce ou un outil, au laser ou à la micropercussion.', code128: 'Des barres pour une référence interne : lettres et chiffres, lu par les douchettes.',
    ean13: '<b>Le code-barres des produits vendus en magasin.</b> 13 chiffres : le dernier est une clé, calculée ici si tu en donnes 12. Pour vendre un produit, le numéro s\'achète auprès de GS1. Pour un usage chez toi seulement, commence par 2 (20 à 29) : ces numéros sont réservés à l\'usage interne.' };
  const FORMATS_FIC = [['png', 'PNG', 'Image nette, lue partout. Le bon choix par défaut'], ['jpeg', 'JPEG', 'Pour les logiciels qui refusent le PNG'], ['webp', 'WebP', 'Image légère, pour un site web'], ['bmp', 'BMP', 'Anciens logiciels et étiqueteuses'], ['svg', 'SVG', 'Dessin qui s\'agrandit sans flou'], ['pdf', 'PDF', 'À sa vraie taille, pour imprimer'], ['dxf', 'DXF', 'Découpe laser, plasma, gravure, CAO']];
  const nombre = s => { const v = parseFloat(String(s).replace(/\s/g, '').replace(',', '.')); return isFinite(v) ? v : NaN; };

  /* Réunit contenu + réglages en un code. Seule porte d'entrée : écran, série et historique passent tous par ici. */
  Codes.fabriquer = function (d) {
    const c = Codes.contenu(d.contenu), v = d.valeurs || {}; let t;
    if (d.sorte === 'ean13') t = v.t; else if (d.sorte === 'code128' && d.contenu === 'ref') t = exige(v.r, 'la référence'); else t = c.faire(v);
    const niveau = c.max && 'LMQH'.indexOf(d.niveau) > 'LMQH'.indexOf(c.max) ? c.max : d.niveau;   // le virement SEPA impose la correction M
    if (d.sorte === 'qr' && c.fiche) {   // une fiche complète est longue : on baisse la correction plutôt que de couper la note
      const L = 'LMQH', n0 = L.indexOf(niveau || 'H'); for (let k = n0; k >= 0; k--) { try { const q = Codes.encodeurs.qr(t, { niveau: L[k], monter: false }); q.contenu = t; if (k < n0) q.baisse = L[k]; return q; } catch (x) { if (!(x instanceof ErreurCode) || !k) throw new ErreurCode('La fiche est trop longue pour un QR code. Coche « Note courte ».'); } }
    }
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
    const DEFAUT = { contenu: 'texte', valeurs: {}, sorte: 'qr', niveau: 'H', pochoir: false, pont: '.2', bord: '10', largeur: '30', hauteur: '12', leg: 'auto', legende: '', couleur: '#000000', fond: '#ffffff', logo: '', logoPart: 20 };
    let fichesV = null;
    let D = Object.assign({}, DEFAUT, lireJ('reglages', {}), { valeurs: {} }), ong = 'faire', histo = lireJ('historique', []), ordre = lireJ('ordre', []), saisies = {}, code = null, erreur = '', idOuvert = null;
    let S = Object.assign({ texte: '', format: 'a4-3x8', depart: '0', reperes: false, l: '50', h: '30', sorte: 'qr', largeur: '25', niveau: 'H', legende: true }, lireJ('serie', {})), lu = null, enr = false, sansDirect = false;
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

    const listeFiches = () => fichesV ? fichesV.liste() : lireJ('fiches', []);
    function formFiche() {
      const L = listeFiches(), v = D.valeurs, id = v.fiche && v.fiche.id;
      if (!L.length && !v.fiche) return '<p class="cq-vide" style="padding:4px 0 12px">Le QR code d\'un contact reprend sa fiche, note comprise.</p><button type="button" class="cq-b cq-p cq-plein" data-fich="nouvelle">Créer une fiche contact</button>';
      return '<label class="cq-c"><span>Fiche</span><select data-fichsel>' + (v.fiche && !L.some(x => x.id === id) ? '<option value="">' + e(Codes.fiche.titre(v.fiche)) + '</option>' : '') + L.map(x => '<option value="' + x.id + '"' + (x.id === id ? ' selected' : '') + '>' + e(Codes.fiche.titre(x) + (Codes.fiche.sousTitre(x) ? ' · ' + Codes.fiche.sousTitre(x) : '')) + '</option>').join('') + '</select></label>'
        + '<label class="cq-case"><input type="checkbox" data-court' + (v.court ? ' checked' : '') + '>Note courte (sans liens ni historique)</label><div class="cq-sorties"><button type="button" class="cq-b" data-fich="modifier">Modifier la fiche</button><button type="button" class="cq-b" data-fich="nouvelle">Nouvelle fiche</button></div>';
    }
    function vueFaire() {
      const c = Codes.contenu(D.contenu), barre = D.sorte === 'code128' || D.sorte === 'ean13';
      if (impossible(D.sorte)) D.sorte = 'qr';
      return '<div class="cq-deux"><div><div class="cq-types" role="group" aria-label="Contenu du code">' + ordonnes().map(x => '<button type="button" data-type="' + x.id + '" aria-pressed="' + (x.id === D.contenu) + '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + ICO[x.id] + '"/></svg>' + e(x.nom) + '</button>').join('') + '</div>'
        + '<div data-form>' + (c.fiche && D.sorte !== 'ean13' ? formFiche() : D.sorte === 'ean13' ? champ({ id: 't', nom: 'Numéro : 12 ou 13 chiffres', mode: 'numeric', ex: '376000000001' }, D.valeurs.t) : c.champs.map(x => champ(x, D.valeurs[x.id])).join('')) + '</div></div>'
        + '<div class="cq-droite">' + seg('sorte', SORTES, D.sorte, impossible) + '<p class="cq-quoi">' + QUOI[D.sorte] + '</p>' + '<div class="cq-vue"></div><div class="cq-fiche"></div><div data-avis></div><div class="cq-sorties" data-sorties>'
        + '<button type="button" class="cq-b cq-p" data-enr aria-expanded="' + enr + '">Enregistrer</button><button type="button" class="cq-b" data-s="copier">Copier</button>' + (H.partager ? '<button type="button" class="cq-b" data-s="partager">Partager</button>' : '') + (H.imprimer ? '<button type="button" class="cq-b" data-s="imprimer">Imprimer</button>' : '') + '</div>'
        + '<div class="cq-fmt" data-fmt' + (enr ? '' : ' hidden') + '><h4>Sous quel format ?</h4>' + FORMATS_FIC.map(f => '<button type="button" data-s="' + f[0] + '"><b>' + f[1] + '</b><span>' + f[2] + '</span></button>').join('') + '</div>'
        + '<button type="button" class="cq-poc" data-poc aria-pressed="' + !!D.pochoir + '"><span><b>Faire un pochoir</b><small>À découper puis à peindre : tout reste relié, rien ne tombe</small></span><i>' + (D.pochoir ? 'Oui' : 'Non') + '</i></button>'
        + (D.pochoir ? (barre ? '' : '<label class="cq-c" style="margin-bottom:4px"><span>Ponts qui tiennent les morceaux</span></label>' + seg('pont', [['.2', 'Fins, lecture sûre'], ['.3', 'Plus solides']], D.pont)) + '<div class="cq-rang"><label class="cq-c"><span>Largeur du code en mm</span><input type="text" inputmode="decimal" data-d="largeur" value="' + e(D.largeur) + '"></label><label class="cq-c"><span>Bord autour en mm</span><input type="text" inputmode="decimal" data-d="bord" value="' + e(D.bord) + '"></label></div>' : '')
        + '<details data-reg' + (vueFaire.ouvert ? ' open' : '') + '><summary>Taille et habillage</summary><div class="cq-rang">' + (D.pochoir ? '' : '<label class="cq-c"><span>Largeur en mm</span><input type="text" inputmode="decimal" data-d="largeur" value="' + e(D.largeur) + '"></label>') + (barre ? '<label class="cq-c"><span>Hauteur en mm</span><input type="text" inputmode="decimal" data-d="hauteur" value="' + e(D.hauteur) + '"></label>' : '') + '</div>'
        + (D.sorte === 'qr' ? (c.max ? '<small style="margin-bottom:12px">Correction moyenne (M), imposée par la norme du virement.</small>' : '<label class="cq-c" style="margin-bottom:4px"><span>Correction : part du code qui peut être abîmée</span></label>' + seg('niveau', [['L', '7 %'], ['M', '15 %'], ['Q', '25 %'], ['H', '30 %']], D.niveau)) : '')
        + (D.sorte === 'ean13' ? '' : '<label class="cq-c" style="margin-bottom:4px"><span>Texte sous le code</span></label>' + seg('leg', [['auto', 'Automatique'], ['perso', 'Le mien'], ['non', 'Aucun']], D.leg) + (D.leg === 'perso' ? '<label class="cq-c"><span>Mon texte</span><textarea rows="2" data-d="legende">' + e(D.legende) + '</textarea></label>' : ''))
        + '<div class="cq-rang"><label class="cq-c"><span>Couleur</span><input type="color" data-d="couleur" value="' + e(D.couleur) + '"></label><label class="cq-c"><span>Fond</span><input type="color" data-d="fond" value="' + e(D.fond === 'aucun' ? '#ffffff' : D.fond) + '"></label></div><label class="cq-case"><input type="checkbox" data-sansfond' + (D.fond === 'aucun' ? ' checked' : '') + '>Fond transparent</label>'
        + (D.sorte === 'qr' ? '<button type="button" class="cq-b cq-plein" data-logo>' + (D.logo ? 'Retirer le logo' : 'Mettre un logo au centre') + '</button>' : '') + '<input type="file" accept="image/*" hidden data-flogo></details></div></div>';
    }
    function actualiser() {
      if (ong !== 'faire') return; code = null; erreur = ''; const v = q('.cq-vue'), vide = Codes.contenu(D.contenu).fiche && D.sorte !== 'ean13' ? !D.valeurs.fiche && !propre(D.valeurs.p) && !propre(D.valeurs.n) && !propre(D.valeurs.o) : Object.keys(D.valeurs).every(k => !propre(D.valeurs[k] === true || D.valeurs[k] === false ? '' : D.valeurs[k]) || /^(k|g)$/.test(k));
      const o = Codes.optionsDe(D, legende(D)); if (D.sorte !== 'qr') o.logo = null;
      if (!vide && !(D.sorte === 'ean13' && !propre(D.valeurs.t))) try { code = Codes.fabriquer(D); } catch (x) { if (!(x instanceof ErreurCode)) throw x; erreur = x.message; }
      v.className = 'cq-vue' + (code && code.barres ? ' cq-large' : ''); const po = code && D.pochoir ? Codes.pochoir(code, optsP(o)) : null; v.innerHTML = po ? Codes.pochoirSvg(po, true) : code ? Codes.svg(code, o) : '<span>' + (vide || (D.sorte === 'ean13' && !propre(D.valeurs.t)) ? D.sorte === 'ean13' ? 'Tape 12 ou 13 chiffres : le code-barres apparaît ici.' : 'Le code apparaît ici pendant que tu remplis.' : 'Le code apparaîtra quand ce qui est signalé dessous sera corrigé.') + '</span>';
      const p = code && plan(code, o); q('.cq-fiche').textContent = code ? NOMS[D.sorte] + ' · ' + fr(p.L) + ' × ' + fr(p.H) + ' mm · ' + (code.barres ? 'barre fine de ' : 'carrés de ') + fr(p.module, 2) + ' mm' : ''; if (po) q('.cq-fiche').textContent = 'Pochoir · plaque de ' + fr(po.L) + ' × ' + fr(po.H) + ' mm · ' + po.trous.length + ' trous' + (po.ponts ? ' · ' + po.ponts + ' ponts de ' + fr(po.pont, 1) + ' mm' : '') + '. En noir : ce qui est découpé.';
      const l = po ? conseilsP(po) : code ? Codes.conseils(code, o) : erreur ? [erreur] : []; if (code && code.baisse) l.unshift('Correction baissée à ' + { L: '7 %', M: '15 %', Q: '25 %' }[code.baisse] + ' pour que toute la fiche tienne. Imprime-le assez grand, ou coche « Note courte ».'); q('[data-avis]').innerHTML = l.length ? '<div class="cq-avis" role="alert"><b>' + (po ? 'Pour un pochoir solide' : code ? 'Attention à la lecture' : 'À corriger') + '</b>' + l.map(e).join('<br>') + '</div>' : '';
      Array.from(R.querySelectorAll('[data-s]')).forEach(b => { b.disabled = !code; });
    }
    const optsP = o => Object.assign({}, o, { pont: +D.pont || .2, bord: Math.max(2, nombre(D.bord) || 10) });
    const conseilsP = p => { const l = []; if (p.ponts && p.pont < 1) l.push('Ponts très fins (' + fr(p.pont, 1) + ' mm). Pour une plaque de métal, vise 1 mm au moins : ' + Math.ceil((p.L - 2 * (nombre(D.bord) || 10)) / p.pont / 5) * 5 + ' mm de large pour le code.'); if (D.logo) l.push('Le logo n\'est pas repris dans le pochoir.'); if (p.ponts) l.push('La peinture referme en partie les ponts : essaie de lire le code peint avant d\'en faire une série.'); if (D.sorte === 'qr' && code && code.niveau !== 'H') l.push('Remets la correction sur 30 % : la peinture bave toujours un peu.'); return l; };
    function garder(id) {
      const d = JSON.parse(JSON.stringify(D)), cle = x => JSON.stringify([x.contenu, x.valeurs, x.sorte]); histo = histo.filter(x => cle(x.d) !== cle(d) && x.id !== id); histo.unshift({ id: Date.now(), d }); histo = histo.slice(0, 200);
      while (!ecrireJ('historique', histo) && histo.length > 1) histo.pop();
      const r = {}; ['sorte', 'niveau', 'largeur', 'hauteur', 'leg', 'couleur', 'fond'].forEach(k => r[k] = D[k]); ecrireJ('reglages', r);
    }
    const octetsDe = b => new Promise(ok => { const f = new FileReader(); f.onload = () => ok(new Uint8Array(f.result)); f.readAsArrayBuffer(b); });
    const bytesPng = c => new Promise(ok => c.toBlob(b => { const f = new FileReader(); f.onload = () => ok([new Uint8Array(f.result), b]); f.readAsArrayBuffer(b); }, 'image/png'));
    async function sortir(quoi) {
      const o = Codes.optionsDe(D, legende(D)); if (D.sorte !== 'qr') o.logo = null;
      try {
        let m = ''; const po = D.pochoir ? Codes.pochoir(code, optsP(o)) : null, nom = x => (po ? 'pochoir-' : '') + nomFic(D, x);
        if (quoi === 'dxf') { if (o.logo && !po) info('Le DXF sort sans le logo.'); m = await H.fichier(nom('dxf'), 'application/dxf', po ? Codes.pochoirDxf(po) : Codes.dxf(code, o)); }
        else if (quoi === 'svg') m = await H.fichier(nom('svg'), 'image/svg+xml', octets(po ? Codes.pochoirSvg(po) : Codes.svg(code, o)));
        else if (quoi === 'pdf' && po) m = await H.fichier(nom('pdf'), 'application/pdf', Codes.pochoirPdf(po));
        else if (quoi === 'pdf') { const p = plan(code, o); if (o.logo) info('Le PDF sort sans le logo. Pour le garder, prends l\'image ou le SVG.'); m = await H.fichier(nomFic(D, 'pdf'), 'application/pdf', Codes.pdf([{ code, options: o }], { page: [p.L + 2, p.H + 2], cols: 1, ligs: 1, larg: p.L + 2, haut: p.H + 2, gauche: 0, haute: 0, pasX: 0, pasY: 0 })); if (o.logo) m = ''; }
        else if (quoi === 'jpeg' || quoi === 'webp' || quoi === 'bmp') { const oo = quoi !== 'webp' && o.fond === 'aucun' ? Object.assign({}, o, { fond: '#ffffff' }) : o, c = po ? Codes.pochoirCanvas(po, 1600) : await Codes.canvas(code, oo, 1200);   // JPEG et BMP n'ont pas de transparence
          if (quoi === 'bmp') m = await H.fichier(nom('bmp'), 'image/bmp', Codes.bmp(c)); else { const b = await new Promise(ok => c.toBlob(ok, 'image/' + quoi, .95)); if (!b || b.type !== 'image/' + quoi) throw new ErreurCode('Cet appareil ne sait pas écrire du ' + (quoi === 'webp' ? 'WebP' : 'JPEG') + '. Prends le PNG.'); m = await H.fichier(nom(quoi === 'jpeg' ? 'jpg' : 'webp'), b.type, await octetsDe(b)); } }
        else { const c = po ? Codes.pochoirCanvas(po, 1600) : await Codes.canvas(code, o, 1200), b = await bytesPng(c);
          if (quoi === 'copier') { if (H.copierImage) m = await H.copierImage(b[0]) || 'Image copiée'; else if (window.ClipboardItem && navigator.clipboard && navigator.clipboard.write) { await navigator.clipboard.write([new ClipboardItem({ 'image/png': b[1] })]); m = 'Image copiée'; } else { await H.copier(code.contenu); m = 'Texte du code copié (ce téléphone ne copie pas les images)'; } }
          else if (quoi === 'partager') m = await H.partager(nom('png'), 'image/png', b[0]); else if (quoi === 'imprimer') m = await H.imprimer(b[0], po || plan(code, o)); else m = await H.fichier(nom('png'), 'image/png', b[0]); }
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
    /* Un gros bouton ouvre l'appareil photo, qui lit en continu. Il ne s'ouvre jamais de lui-même : revenir sur cet écran ne le rallume pas. */
    const vueLire = () => '<button type="button" class="cq-gros' + (lu ? ' cq-petit' : '') + '" data-relire><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8.500a2 2 0 0 1 2-2h2.500L9 4h6l1.500 2.500H19a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><circle cx="12" cy="13" r="4"/></svg>' + (lu ? 'Lire un autre code' : 'Lire un code') + '<span>Touche, vise : il se lit tout seul</span></button><div class="cq-cam" data-cam hidden><video playsinline muted autoplay></video><div class="cq-vise" aria-hidden="true"><i></i></div><p role="status" data-camtxt>Vise le code</p><button type="button" class="cq-lampe" data-lampe hidden aria-pressed="false">Lampe</button></div><button type="button" class="cq-b cq-plein" data-fermecam hidden>Fermer l\'appareil photo</button><div class="cq-autre"' + (lu ? ' hidden' : '') + '><button type="button" class="cq-b" data-image>Depuis une image</button><button type="button" class="cq-b" data-photo>Prendre une photo</button></div><input type="file" accept="image/*" capture="environment" hidden data-fl="1"><input type="file" accept="image/*" hidden data-fl="2"><div data-lu>' + resLu() + '</div>';
    const resLu = () => !lu ? '' : (lu.img ? '<img class="cq-photo" alt="" src="' + lu.img + '">' : '') + (lu.attente ? '<p class="cq-vide" role="status">Recherche du code…</p>' : lu.texte == null ? '<div class="cq-avis" role="alert"><b>Aucun code trouvé</b>' + e(lu.raison || 'Rapproche-toi, évite les reflets et cadre le code bien droit, avec un peu de blanc autour.') + '</div>'
      : '<div class="cq-res"><h3>' + e(lu.r.nom) + '</h3><p>' + e(lu.r.resume) + '</p><div class="cq-sorties" style="margin:0">' + (lu.r.ouvrir || (lu.r.genre === 'ref' && H.ouvrirRef) ? '<button type="button" class="cq-b cq-p" data-lo>Ouvrir</button>' : '') + (lu.r.genre === 'contact' ? '<button type="button" class="cq-b cq-p" data-lf>Créer une fiche</button>' : '') + (lu.r.genre === 'wifi' && Codes.decomposer(lu.texte).valeurs.p ? '<button type="button" class="cq-b cq-p" data-lp>Copier le mot de passe</button>' : '')
        + '<button type="button" class="cq-b" data-lc>Copier</button><button type="button" class="cq-b" data-lg>Partager</button><button type="button" class="cq-b" data-lt>Enregistrer en texte</button><button type="button" class="cq-b" data-lr>Reproduire ce code</button>' + (lu.r.genre === 'contact' ? '' : '<button type="button" class="cq-b" data-lm>Modifier</button>') + '</div><small style="margin-top:10px">' + e(lu.format || '') + '</small></div>');
    let flux = null, camN = 0;
    function arreterCam() { camN++; if (flux) { flux.getTracks().forEach(t => t.stop()); flux = null; } const c = q('[data-cam]'); if (c) c.hidden = true; const g = q('[data-relire]'), x = q('[data-fermecam]'), a = q('.cq-autre'); if (g) g.hidden = false; if (x) x.hidden = true; if (a) a.hidden = !!lu; }
    const voirLu = () => { if (ong === 'lire' && R.isConnected) dessiner(); Codes.dernierLu = lu && lu.texte != null ? lu : null; const z = q('.cq-res,.cq-avis'); if (z) z.scrollIntoView({ block: 'nearest' }); };
    async function ouvrirCam() {
      arreterCam(); const n = camN, c = q('[data-cam]'); if (!c || !H.lecteur) return; const v = c.querySelector('video'), txt = t => { const z = q('[data-camtxt]'); if (z) z.textContent = t; };
      if (sansDirect) { q('[data-fl="1"]').click(); return; }
      lu = null; q('[data-lu]').innerHTML = ''; q('[data-relire]').hidden = true; q('.cq-autre').hidden = true; q('[data-fermecam]').hidden = false; c.classList.remove('cq-vu'); c.hidden = false; txt('Ouverture de l\'appareil photo…');
      try {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('absent');
        const f = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 960 } } });
        if (n !== camN || !R.isConnected) { f.getTracks().forEach(t => t.stop()); return; }
        flux = f; v.srcObject = f; await v.play();
      } catch (x) {
        if (n !== camN) return; arreterCam(); sansDirect = true; try { q('[data-fl="1"]').click(); } catch (y) { /* il touchera le bouton */ }
        q('[data-lu]').innerHTML = '<div class="cq-avis" role="alert"><b>L\'appareil photo ne s\'ouvre pas</b>' + (x && x.name === 'NotAllowedError' ? 'Il n\'est pas autorisé pour la lecture en direct. ' : '') + 'Le gros bouton prend maintenant une photo : elle est lue aussitôt.</div>'; return;
      }
      const piste = flux.getVideoTracks()[0], cap = piste.getCapabilities ? piste.getCapabilities() : {};
      try { if (cap.focusMode && cap.focusMode.indexOf('continuous') >= 0) await piste.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }); } catch (x) { /* mise au point du téléphone */ }
      const lampe = q('[data-lampe]'); if (lampe) { lampe.hidden = !cap.torch; lampe.onclick = () => { const on = lampe.getAttribute('aria-pressed') !== 'true'; piste.applyConstraints({ advanced: [{ torch: on }] }).then(() => lampe.setAttribute('aria-pressed', on), () => {}); }; }
      txt('Vise le code : la lecture est automatique'); let natif = null; try { if (window.BarcodeDetector) natif = new BarcodeDetector(); } catch (x) { natif = null; }
      const FN = { qr_code: 'QR code', data_matrix: 'Data Matrix', code_128: 'Code 128', ean_13: 'EAN-13', ean_8: 'EAN-8', upc_a: 'UPC-A', code_39: 'Code 39', itf: 'ITF', pdf417: 'PDF417', aztec: 'Aztec' };
      (async function boucle() {
        if (n !== camN) return; if (!R.isConnected || ong !== 'lire') { arreterCam(); return; }
        let r = null; if (document.visibilityState !== 'hidden' && v.videoWidth) {
          if (natif) { try { const d = await natif.detect(v); if (d.length) r = { texte: d[0].rawValue, format: FN[d[0].format] || d[0].format }; } catch (x) { natif = null; } }
          if (!r) { try { r = await H.lecteur(v, true); } catch (x) { r = null; } }
        }
        if (n !== camN) return;
        // une seconde d'arrêt sur image : on voit ce qui a été lu
        if (r && r.texte) { v.pause(); const k = q('[data-cam]'); if (k) k.classList.add('cq-vu'); txt('Code lu : ' + Codes.reconnaitre(r.texte).nom); await new Promise(z => setTimeout(z, 1000)); if (n !== camN) return; if (navigator.vibrate) { try { navigator.vibrate(60); } catch (x) { /* facultatif */ } } arreterCam(); lu = { texte: r.texte, format: r.format, r: Codes.reconnaitre(r.texte) }; voirLu(); return; }
        setTimeout(boucle, 90);
      })();
    }
    async function lireImage(f) {
      if (!f) return; arreterCam(); lu = { attente: 1, img: URL.createObjectURL(f) }; q('[data-lu]').innerHTML = resLu();
      try {
        if (!H.lecteur) throw new ErreurCode('La lecture n\'est pas installée ici.'); const i = new Image(); await new Promise((ok, ko) => { i.onload = ok; i.onerror = () => ko(new ErreurCode('Cette image ne s\'ouvre pas.')); i.src = lu.img; });
        const r = await H.lecteur(i); lu = r ? { img: lu.img, texte: r.texte, format: r.format, r: Codes.reconnaitre(r.texte) } : { img: lu.img, texte: null };
      } catch (x) { lu = { img: lu.img, texte: null, raison: x instanceof ErreurCode ? x.message : 'Erreur : ' + x.message }; }
      voirLu();
    }

    /* Historique */
    function vueHisto() {
      if (!histo.length) return '<p class="cq-vide">Chaque code que tu enregistres, copies ou imprimes arrive ici. Tu le rouvres d\'un appui.</p>';
      return '<ul class="cq-l">' + histo.slice(0, 80).map(h => { let m = ''; try { const c = Codes.fabriquer(Object.assign({}, h.d, { niveau: 'L' })); m = Codes.svg(c, { largeur: 30, hauteur: 18 }); } catch (x) { /* vignette facultative */ } const j = new Date(h.id); return '<li><button type="button" class="cq-o" data-h="' + h.id + '"><span class="cq-mini">' + m + '</span><span class="cq-t"><b>' + e(titre(h.d)) + '</b><small>' + e(Codes.contenu(h.d.contenu).nom) + ' · ' + NOMS[h.d.sorte] + ' · ' + j.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) + '</small></span></button><button type="button" class="cq-x" data-hx="' + h.id + '" aria-label="Retirer ' + e(titre(h.d)) + '">×</button></li>'; }).join('') + '</ul>';
    }

    function dessiner() {
      R.innerHTML = '<div class="cq-ong" role="tablist">' + [['faire', 'Codes'], ['fiches', 'Fiches'], ['serie', 'Série'], ['lire', 'Lire'], ['histo', 'Historique']].map(o => '<button type="button" role="tab" data-ong="' + o[0] + '" aria-selected="' + (ong === o[0]) + '">' + o[1] + '</button>').join('') + '</div>' + (ong === 'faire' ? vueFaire() : ong === 'serie' ? vueSerie() : ong === 'lire' ? vueLire() : ong === 'fiches' ? '<div data-fiches></div>' : vueHisto());
      arreterCam();
      if (ong === 'fiches') fichesV = Codes.ecranFiches(q('[data-fiches]'), H, { info, fichier: (n, m, o) => Promise.resolve(H.fichier(n, m, o)), versQR: versQR });
      actualiser(); bilan();
    }
    const versQR = fiche => { saisies[D.contenu] = D.valeurs; D.contenu = 'contact'; D.valeurs = { fiche, court: false }; if (D.sorte !== 'qr' && D.sorte !== 'datamatrix') D.sorte = 'qr'; ong = 'faire'; dessiner(); window.scrollTo(0, 0); };
    const choisirType = id => { saisies[D.contenu] = D.valeurs; D.contenu = id; D.valeurs = saisies[id] || {}; idOuvert = null; if (impossible(D.sorte)) D.sorte = 'qr'; dessiner(); };
    let debut = 0;
    R.addEventListener('click', v => {
      const b = v.target.closest('button'); if (!b) return; const d = b.dataset;
      if (d.fich) { const id = D.valeurs.fiche && D.valeurs.fiche.id; ong = 'fiches'; dessiner(); if (d.fich === 'nouvelle') fichesV.nouvelle(); else if (id) fichesV.ouvrir(id); }
      else if ('lf' in d) { ong = 'fiches'; dessiner(); fichesV.depuisVcard(lu.texte); }
      else if (d.ong) { if (d.ong === 'lire') lu = null; ong = d.ong; dessiner(); } else if (d.type) { if (Date.now() - debut > 400) choisirType(d.type); }
      else if (d.s) sortir(d.s); else if ('enr' in d) { enr = !enr; b.setAttribute('aria-expanded', enr); q('[data-fmt]').hidden = !enr; if (enr) q('[data-fmt]').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
      else if ('poc' in d) { D.pochoir = !D.pochoir; if (D.pochoir) { D.avantP = D.largeur; if (nombre(D.largeur) < 80) D.largeur = '150'; if (D.sorte === 'qr') D.niveau = 'H'; } else if (D.avantP) D.largeur = D.avantP; dessiner(); }
      else if (d.v) { const n = b.parentNode.dataset.seg; if (n === 'ssorte') { S.sorte = d.v; ecrireJ('serie', S); } else { D[n] = d.v; if (n === 'leg' && d.v === 'perso' && !D.legende) D.legende = legende(Object.assign({}, D, { leg: 'auto' })); if (n === 'sorte' && (d.v === 'code128' || d.v === 'ean13') && nombre(D.largeur) < 40) D.largeur = '40'; } dessiner(); }
      else if ('logo' in d) { if (D.logo) { D.logo = ''; dessiner(); } else q('[data-flogo]').click(); }
      else if ('relire' in d) { lu = null; dessiner(); ouvrirCam(); } else if ('fermecam' in d) arreterCam();
      else if ('csv' in d) q('[data-fcsv]').click(); else if ('photo' in d) q('[data-fl="1"]').click(); else if ('image' in d) q('[data-fl="2"]').click();
      else if ('planche' in d) { const r = calculSerie(); Promise.resolve().then(() => H.fichier('etiquettes-' + r.bons.length + '.pdf', 'application/pdf', Codes.pdf(r.bons, r.f))).then(m => m && info(m), x => info('Impossible : ' + x.message)); }
      else if ('lc' in d) Promise.resolve(H.copier(lu.texte)).then(() => info('Copié'), () => info('La copie a été refusée.'));
      else if ('lo' in d) { if (lu.r.genre === 'ref') H.ouvrirRef(lu.texte); else H.ouvrir(lu.r.ouvrir); }
      else if ('lp' in d) Promise.resolve(H.copier(Codes.decomposer(lu.texte).valeurs.p)).then(() => info('Mot de passe copié'), () => info('La copie a été refusée.'));
      else if ('lt' in d) Promise.resolve().then(() => H.fichier('code-lu-' + new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-') + '.txt', 'text/plain', octets(lu.texte))).then(m => m && info(m), x => info('Impossible : ' + x.message));
      else if ('lg' in d) { const t = lu.texte; if (H.partagerTexte) H.partagerTexte(t); else if (navigator.share) navigator.share({ text: t }).catch(x => { if (x && x.name !== 'AbortError') Promise.resolve(H.copier(t)).then(() => info('Le partage n\'est pas possible ici : texte copié.')); }); else Promise.resolve(H.copier(t)).then(() => info('Le partage n\'est pas possible ici : texte copié.')); }
      else if ('lr' in d || 'lm' in d) { const f = lu.format || '', x = 'lm' in d ? Codes.decomposer(lu.texte) : { contenu: 'texte', valeurs: { t: lu.texte } }; saisies[D.contenu] = D.valeurs; D.contenu = x.contenu; D.valeurs = x.valeurs; D.sorte = /data.?matrix/i.test(f) ? 'datamatrix' : /128/.test(f) ? 'code128' : /ean.?13/i.test(f) ? 'ean13' : 'qr'; if (impossible(D.sorte)) D.sorte = 'qr'; idOuvert = null; ong = 'faire'; dessiner(); window.scrollTo(0, 0); }
      else if (d.h) { const h = histo.filter(x => x.id === +d.h)[0]; D = Object.assign({}, DEFAUT, JSON.parse(JSON.stringify(h.d))); idOuvert = h.id; ong = 'faire'; dessiner(); }
      else if (d.hx) { const k = histo.map(x => x.id).indexOf(+d.hx), h = histo.splice(k, 1)[0]; ecrireJ('historique', histo); dessiner(); info('Retiré de l\'historique', 'Annuler', () => { histo.splice(k, 0, h); ecrireJ('historique', histo); if (ong === 'histo') dessiner(); }); }
    });
    let att = 0;
    const saisie = v => {
      const t = v.target, d = t.dataset, val = t.type === 'checkbox' ? t.checked : t.value;
      if ('fichsel' in d) { const x = listeFiches().filter(y => y.id === val)[0]; if (x) D.valeurs = { fiche: JSON.parse(JSON.stringify(x)), court: D.valeurs.court }; actualiser(); }
      else if ('court' in d) { D.valeurs.court = val; actualiser(); }
      else if (d.k) { D.valeurs[d.k] = val; actualiser(); } else if (d.d) { D[d.d] = val; actualiser(); }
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
    return { lire: garde => { ong = 'lire'; lu = garde && Codes.dernierLu || null; dessiner(); }, faire: () => { if (ong === 'lire' || ong === 'fiches') { ong = 'faire'; dessiner(); } }, fermer: arreterCam, fiches: () => { ong = 'fiches'; dessiner(); return fichesV; }, retour: () => ong === 'fiches' && fichesV ? fichesV.retour() : false,
      recevoir: o => { ong = 'fiches'; dessiner(); fichesV.recevoir(o); },
      aller: o => { ong = o; dessiner(); }, ouvrir: (contenu, valeurs, sorte) => { D = Object.assign({}, D, { contenu, valeurs: valeurs || {}, sorte: sorte || 'qr' }); ong = 'faire'; dessiner(); }, lu: (texte, format) => { lu = { texte, format, r: Codes.reconnaitre(texte) }; ong = 'lire'; dessiner(); }, onglet: () => ong, etat: () => ({ onglet: ong, contenu: D.contenu, sorte: D.sorte, niveau: D.niveau, largeur: D.largeur }) };
  };
  Codes.VERSION = '0.4.0';
  return Codes;
})();
if (typeof module !== 'undefined') module.exports = Codes;
