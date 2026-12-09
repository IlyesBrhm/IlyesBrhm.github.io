/* Code QR dessiné dans la page. L'application d'origine demandait l'image à un service de Google qui n'existe plus.
   Mode octets, correction M (L si le texte est long), versions 1 à 6 : assez pour un code de paiement.
   D'après l'algorithme de Project Nayuki (QR Code generator library, licence MIT). */
window.QR = (() => {
  "use strict";
  /* Par niveau de correction : ses bits de format, puis, pour les versions 1 à 6, les octets de correction par bloc et le nombre de blocs */
  const NIVEAUX = [[0, [10, 16, 26, 18, 24, 16], [1, 1, 1, 2, 2, 4]], [1, [7, 10, 15, 20, 26, 18], [1, 1, 1, 1, 1, 2]]];
  const MASQUES = [
    (x, y) => (x + y) % 2 === 0, (x, y) => y % 2 === 0, (x) => x % 3 === 0, (x, y) => (x + y) % 3 === 0,
    (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0, (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
    (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0
  ];

  /* Reed-Solomon sur GF(256) */
  const fois = (x, y) => { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11d); z ^= ((y >>> i) & 1) * x; } return z; };
  const diviseur = (n) => {
    const r = Array(n).fill(0); r[n - 1] = 1; let racine = 1;
    for (let i = 0; i < n; i++) { for (let j = 0; j < n; j++) { r[j] = fois(r[j], racine); if (j + 1 < n) r[j] ^= r[j + 1]; } racine = fois(racine, 2); }
    return r;
  };
  const reste = (donnees, div) => {
    const r = div.map(() => 0);
    for (const b of donnees) { const f = b ^ r.shift(); r.push(0); div.forEach((c, i) => { r[i] ^= fois(c, f); }); }
    return r;
  };

  /* Ce que les lecteurs aiment le moins : longues lignes d'une couleur, carrés pleins, faux repères, trop de noir ou de blanc */
  function penalite(m, n) {
    const MOTIF = [1, 0, 1, 1, 1, 0, 1]; let s = 0, noirs = 0;
    for (let a = 0; a < n; a++) for (let sens = 0; sens < 2; sens++) {
      const g = (b) => (b < 0 || b >= n ? 0 : (sens ? m[b][a] : m[a][b]) ? 1 : 0);
      let c = -1, l = 0;
      for (let b = 0; b < n; b++) {
        const v = g(b);
        if (v === c) { if (++l === 5) s += 3; else if (l > 5) s++; } else { c = v; l = 1; }
        if (b + 7 <= n && MOTIF.every((x, k) => g(b + k) === x) && ([1, 2, 3, 4].every((k) => !g(b - k)) || [7, 8, 9, 10].every((k) => !g(b + k)))) s += 40;
      }
    }
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      if (m[y][x]) noirs++;
      if (x < n - 1 && y < n - 1 && m[y][x] === m[y][x + 1] && m[y][x] === m[y + 1][x] && m[y][x] === m[y + 1][x + 1]) s += 3;
    }
    return s + Math.floor(Math.abs(noirs * 20 - n * n * 10) / (n * n)) * 10;
  }

  /* Le tableau des modules (true = noir), ou null si le texte est trop long. masque : pour en imposer un (essais) */
  function matrice(texte, masque) {
    const octets = [...new TextEncoder().encode(texte)];
    for (const [fb, corrections, blocs] of NIVEAUX) for (let v = 1; v <= 6; v++) {
      const total = ((16 * v + 128) * v + 64 - (v > 1 ? 25 : 0)) >> 3, nb = blocs[v - 1], ne = corrections[v - 1], capa = (total - nb * ne) * 8;
      if (12 + octets.length * 8 > capa) continue;

      /* Les données : mode octets, longueur, texte, fin, puis remplissage */
      const bits = [], pousser = (val, k) => { for (let i = k - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
      pousser(4, 4); pousser(octets.length, 8); octets.forEach((o) => pousser(o, 8));
      pousser(0, Math.min(4, capa - bits.length)); pousser(0, -bits.length & 7);
      for (let p = 0xec; bits.length < capa; p ^= 0xfd) pousser(p, 8);
      const donnees = [];
      for (let i = 0; i < capa; i += 8) donnees.push(bits.slice(i, i + 8).reduce((a, b) => (a << 1) | b, 0));

      /* Blocs, correction, puis entrelacement */
      const courts = nb - (total % nb), long = Math.floor(total / nb), div = diviseur(ne), b = [];
      for (let i = 0, k = 0; i < nb; i++) {
        const d = donnees.slice(k, k + long - ne + (i < courts ? 0 : 1)); k += d.length;
        const c = reste(d, div); if (i < courts) d.push(0); b.push(d.concat(c));
      }
      const mots = [];
      for (let i = 0; i < b[0].length; i++) b.forEach((bl, j) => { if (i !== long - ne || j >= courts) mots.push(bl[i]); });

      /* Les motifs fixes : lignes de synchronisation, trois repères, un motif d'alignement */
      const n = 17 + 4 * v, m = [], fixe = [];
      for (let y = 0; y < n; y++) { m.push(Array(n).fill(false)); fixe.push(Array(n).fill(false)); }
      const poser = (x, y, noir) => { m[y][x] = noir; fixe[y][x] = true; };
      for (let i = 0; i < n; i++) { poser(6, i, i % 2 === 0); poser(i, 6, i % 2 === 0); }
      for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]]) for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
        const x = cx + dx, y = cy + dy, d = Math.max(Math.abs(dx), Math.abs(dy));
        if (x >= 0 && x < n && y >= 0 && y < n) poser(x, y, d !== 2 && d !== 4);
      }
      if (v > 1) for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) poser(n - 7 + dx, n - 7 + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
      const format = (q) => {
        const d = (fb << 3) | q; let r = d;
        for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537);
        const f = ((d << 10) | r) ^ 0x5412, bit = (i) => ((f >>> i) & 1) === 1;
        for (let i = 0; i <= 5; i++) poser(8, i, bit(i));
        poser(8, 7, bit(6)); poser(8, 8, bit(7)); poser(7, 8, bit(8));
        for (let i = 9; i < 15; i++) poser(14 - i, 8, bit(i));
        for (let i = 0; i < 8; i++) poser(n - 1 - i, 8, bit(i));
        for (let i = 8; i < 15; i++) poser(8, n - 15 + i, bit(i));
        poser(8, n - 8, true);
      };
      format(0);

      /* Les octets, en zigzag depuis le coin en bas à droite */
      let i = 0;
      for (let droite = n - 1; droite >= 1; droite -= 2) {
        if (droite === 6) droite = 5;
        for (let k = 0; k < n; k++) for (let j = 0; j < 2; j++) {
          const x = droite - j, y = ((droite + 1) & 2) === 0 ? n - 1 - k : k;
          if (!fixe[y][x] && i < mots.length * 8) { m[y][x] = ((mots[i >>> 3] >>> (7 - (i & 7))) & 1) === 1; i++; }
        }
      }

      /* Le masque le plus lisible */
      const masquer = (q) => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!fixe[y][x] && MASQUES[q](x, y)) m[y][x] = !m[y][x]; };
      let choix = masque, meilleur = Infinity;
      if (choix === undefined) for (let q = 0; q < 8; q++) { masquer(q); format(q); const p = penalite(m, n); if (p < meilleur) { meilleur = p; choix = q; } masquer(q); }
      masquer(choix); format(choix);
      return m;
    }
    return null;
  }

  /* Le code en SVG, avec la marge blanche de 4 modules que demandent les lecteurs */
  function svg(texte) {
    const m = matrice(texte); if (!m) return "";
    const t = m.length + 8; let d = "";
    m.forEach((ligne, y) => ligne.forEach((noir, x) => { if (noir) d += `M${x + 4} ${y + 4}h1v1h-1z`; }));
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${t} ${t}" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h${t}v${t}H0z"/><path d="${d}"/></svg>`;
  }

  return { matrice, svg, reste, diviseur };
})();
