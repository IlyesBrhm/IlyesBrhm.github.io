/* Bilad al-Sam, version navigateur.
   Même carte (GameMap.creerTerrain), mêmes constantes (Player : saut, vitesse, gravité),
   mêmes règles (Casser / Poser : 2 cases de portée, le feu brûle le bouclier puis les coeurs)
   et mêmes sprites que le jeu JavaFX d'origine. */
window.JeuBilad = (function () {
  const T = 32, COLS = 58, LIGNES = 32;
  const SAUT = -3.5, VITESSE = 0.7, GRAVITE = 0.08;
  /* Le jeu d'origine avance d'un pas par image, deux pas ici pour que la partie soit plus vive */
  const PAS_PAR_IMAGE = 2;
  const DOSSIER = new URL("sprites/", document.currentScript.src).href;
  const NOMS = ["Herbe", "Terre", "Pierre", "Nuage", "Feu", "PersoLeft", "PersoRight", "PersoLeftPioche", "persoRightPioche", "pioche", "potionVie", "heart5", "bouclier5", "inventory", "inventory-selected"];

  function creerTerrain() {
    const t = Array.from({ length: LIGNES }, (_, y) => new Array(COLS).fill(y < 20 ? 0 : y === 20 ? 1 : 2));
    const bloc = (x, y, id) => { if (y >= 0 && y < LIGNES && x >= 0 && x < COLS) t[y][x] = id; };
    const ligne = (a, b, y, id) => { for (let x = a; x <= b; x++) bloc(x, y, id); };
    const rect = (x0, y0, l, h, id) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + l; x++) bloc(x, y, id); };
    ligne(10, 13, 1, 4); ligne(6, 17, 2, 4); ligne(5, 16, 3, 4); ligne(6, 14, 4, 4);
    ligne(40, 49, 1, 4); ligne(39, 50, 2, 4); ligne(38, 49, 3, 4); ligne(41, 47, 4, 4);
    rect(10, 18, 3, 2, 3);
    bloc(18, 19, 5); bloc(19, 19, 5);
    return t;
  }

  function charger() {
    return Promise.all(NOMS.map((n) => new Promise((ok) => {
      const i = new Image();
      i.onload = () => ok([n, i]); i.onerror = () => ok([n, null]);
      i.src = DOSSIER + n + ".png";
    }))).then(Object.fromEntries);
  }

  function monter(canvas, options) {
    const o = Object.assign({ zoom: 1.5, hud: true }, options);
    const ctx = canvas.getContext("2d");
    const solide = (id) => id === 1 || id === 2 || id === 3;
    let img = {}, carte, joueur, touches = new Set(), actif = false, boucle = 0, objet = 0, vies, bouclier, dernierFeu = 0, rougeur = 0, miettes = [];

    function reset() {
      carte = creerTerrain();
      joueur = { x: 5 * T, y: 19 * T, vy: 0, sol: true, droite: true };
      vies = 5; bouclier = 5; miettes = [];
    }
    const tuile = (y, x) => (y < 0 || y >= LIGNES || x < 0 || x >= COLS ? 0 : carte[y][x]);

    function pas() {
      const j = joueur, bas = Math.floor((j.y + T - 1) / T);
      if (touches.has("g")) {
        const fx = j.x - VITESSE;
        if (fx >= 0 && !solide(tuile(bas, Math.floor(fx / T)))) { j.x = fx; }
        j.droite = false;
      }
      if (touches.has("d")) {
        const fx = j.x + VITESSE, c = Math.floor((fx + T - 1) / T);
        if (c < COLS && !solide(tuile(bas, c))) { j.x = fx; }
        j.droite = true;
      }
      if (touches.has("s") && j.sol) { j.vy = SAUT; j.sol = false; }
      let vy = j.vy + GRAVITE, y = j.y + vy, sol = false;
      const g = Math.floor(j.x / T), d = Math.floor((j.x + T - 1) / T);
      if (vy > 0) {
        const b = Math.floor((y + T) / T);
        if (b < LIGNES && (solide(tuile(b, g)) || solide(tuile(b, d)))) { y = (b - 1) * T; vy = 0; sol = true; }
      } else if (vy < 0) {
        const h = Math.floor(y / T);
        if (h >= 0 && (solide(tuile(h, g)) || solide(tuile(h, d)))) { y = (h + 1) * T; vy = 0; }
      }
      const max = (LIGNES - 1) * T;
      if (y > max) { y = max; vy = 0; sol = true; }
      if (y < 0) { y = 0; vy = 0; }
      j.y = y; j.vy = vy; j.sol = sol;

      if (tuile(Math.floor(j.y / T), Math.floor(j.x / T)) === 5) {
        const n = performance.now();
        if (n - dernierFeu > 1000) {
          dernierFeu = n; rougeur = 1;
          if (bouclier > 0) bouclier--; else vies--;
          if (vies <= 0) reset();
        }
      }
    }

    function dessiner() {
      const W = canvas.width, H = canvas.height, z = o.zoom * (canvas.width / canvas.clientWidth || 1);
      const vw = W / z, vh = H / z;
      const cx = Math.max(0, Math.min(COLS * T - vw, joueur.x + 16 - vw / 2));
      const cy = Math.max(0, Math.min(LIGNES * T - vh, joueur.y + 16 - vh * 0.62));
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = "#b1f2ff"; ctx.fillRect(0, 0, W, H);
      ctx.setTransform(z, 0, 0, z, Math.round(-cx * z), Math.round(-cy * z));
      const x0 = Math.floor(cx / T), x1 = Math.ceil((cx + vw) / T), y0 = Math.floor(cy / T), y1 = Math.ceil((cy + vh) / T);
      const par = { 1: img.Herbe, 2: img.Terre, 3: img.Pierre, 4: img.Nuage, 5: img.Feu };
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
        const im = par[tuile(y, x)];
        if (im === img.Feu) { ctx.fillStyle = "#fff"; ctx.fillRect(x * T, y * T, T + 0.5, T + 0.5); } /* dans le jeu Java, les images transparentes sont posées sur du blanc */
        if (im) ctx.drawImage(im, x * T, y * T, T + 0.5, T + 0.5);
      }
      const s = objet === 0 ? (joueur.droite ? img.persoRightPioche : img.PersoLeftPioche) : (joueur.droite ? img.PersoRight : img.PersoLeft);
      if (s) ctx.drawImage(s, joueur.x - 16, joueur.y - 32, 64, 64);
      miettes.forEach((m) => { ctx.fillStyle = m.c; ctx.fillRect(m.x, m.y, 4, 4); });
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      if (rougeur > 0) { ctx.fillStyle = "rgba(255,0,0," + 0.35 * rougeur + ")"; ctx.fillRect(0, 0, W, H); }
      if (o.hud) {
        const u = (canvas.width / canvas.clientWidth || 1), c = 34 * u;
        for (let i = 0; i < 5; i++) {
          ctx.globalAlpha = i < vies ? 1 : 0.22; if (img.heart5) ctx.drawImage(img.heart5, 12 * u + i * 26 * u, 10 * u, c, c);
          ctx.globalAlpha = i < bouclier ? 1 : 0.22; if (img.bouclier5) ctx.drawImage(img.bouclier5, 12 * u + i * 26 * u, 40 * u, c, c);
        }
        ctx.globalAlpha = 1;
        const k = 46 * u, d = W - 3 * k - 12 * u;
        ["pioche", "Terre", "Pierre"].forEach((n, i) => {
          const f = i === objet ? img["inventory-selected"] : img.inventory;
          if (f) ctx.drawImage(f, d + i * k, 10 * u, k, k);
          if (img[n]) ctx.drawImage(img[n], d + i * k + k * 0.27, 10 * u + k * 0.27, k * 0.46, k * 0.46);
        });
      }
      return { cx, cy, z };
    }

    function image() {
      boucle = 0;
      for (let i = 0; i < PAS_PAR_IMAGE; i++) pas();
      rougeur = Math.max(0, rougeur - 0.05);
      miettes = miettes.filter((m) => (m.vie -= 1) > 0);
      miettes.forEach((m) => { m.x += m.vx; m.y += m.vy; m.vy += 0.2; });
      dessiner();
      if (actif) boucle = requestAnimationFrame(image);
    }
    function marche(v) { actif = v; if (v && !boucle) boucle = requestAnimationFrame(image); if (!v) touches.clear(); }

    function taille() {
      const r = Math.min(2, devicePixelRatio || 1);
      canvas.width = Math.round(canvas.clientWidth * r); canvas.height = Math.round(canvas.clientHeight * r);
      if (carte) dessiner();
    }

    const TOUCHE = { KeyA: "g", KeyQ: "g", ArrowLeft: "g", KeyD: "d", ArrowRight: "d", KeyW: "s", KeyZ: "s", ArrowUp: "s", Space: "s" };
    canvas.tabIndex = 0;
    canvas.addEventListener("keydown", (e) => {
      if (e.code === "Digit1") objet = 0;
      if (e.code === "Digit2") objet = 1;
      if (e.code === "Digit3") objet = 2;
      const t = TOUCHE[e.code];
      if (t) { touches.add(t); marche(true); e.preventDefault(); }
    });
    canvas.addEventListener("keyup", (e) => { const t = TOUCHE[e.code]; if (t) touches.delete(t); });
    canvas.addEventListener("blur", () => touches.clear());

    const COULEUR = { 1: "#4d7a2c", 2: "#4a2a08", 3: "#6d6a66" };
    canvas.addEventListener("pointerdown", (e) => {
      canvas.focus({ preventScroll: true });
      marche(true);
      const r = canvas.getBoundingClientRect(), v = dessiner(), u = canvas.width / r.width;
      const px = (e.clientX - r.left) * u, py = (e.clientY - r.top) * u;
      const k = 46 * u, d = canvas.width - 3 * k - 12 * u;
      if (o.hud && py < 10 * u + k && px > d) { objet = Math.min(2, Math.floor((px - d) / k)); return; }
      const x = Math.floor((px / v.z + v.cx) / T), y = Math.floor((py / v.z + v.cy) / T);
      if (Math.abs(x - joueur.x / T) > 2 || Math.abs(y - joueur.y / T) > 2) return;
      const id = tuile(y, x);
      if (objet === 0 && solide(id)) {
        carte[y][x] = 0;
        for (let i = 0; i < 10; i++) miettes.push({ x: x * T + 4 + Math.random() * 24, y: y * T + 4 + Math.random() * 20, vx: (Math.random() - 0.5) * 3, vy: -Math.random() * 3, vie: 34, c: COULEUR[id] });
      } else if (objet > 0 && id === 0) {
        const jx = Math.floor((joueur.x + 16) / T), jy = Math.floor((joueur.y + 16) / T);
        if (x !== jx || y !== jy) carte[y][x] = objet === 1 ? 2 : 3;
      }
    });

    reset();
    const ro = new ResizeObserver(taille); ro.observe(canvas);
    charger().then((r) => { img = r; taille(); });
    const vu = new IntersectionObserver((l) => { if (!l[0].isIntersecting) marche(false); });
    vu.observe(canvas);

    return {
      touche(t, appui) { if (appui) { touches.add(t); marche(true); } else touches.delete(t); },
      recommencer() { reset(); dessiner(); },
      detruire() { marche(false); ro.disconnect(); vu.disconnect(); }
    };
  }
  return { monter, creerTerrain };
})();
