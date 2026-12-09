/* Portfolio d'Ilyes Brahim : ce qui bouge. Chaque bloc ne démarre que si la page en a besoin. */
(() => {
  "use strict";
  const $ = (s, p = document) => p.querySelector(s), $$ = (s, p = document) => [...p.querySelectorAll(s)];
  const calme = matchMedia("(prefers-reduced-motion: reduce)"), html = document.documentElement;
  /* Les quelques phrases écrites par ce fichier, dans la langue de la page */
  const T = html.lang === "en" ? {
    voir: "See the project", lampe: "The lamp", allumer: "Click to turn it on.", eteindre: "Click to turn it off.", bilad: "Bilad al-Sam. Arrow keys or A and D to walk, Space to jump.",
    agrandie: "Enlarged image", fermer: "Close", envoi: "Sending.", envoye: "Message sent. I will reply as soon as I can.", rate: (m) => `The message could not be sent. Please write to me directly at ${m}.`
  } : {
    voir: "Voir le projet", lampe: "La lampe", allumer: "Un clic pour l’allumer.", eteindre: "Un clic pour l’éteindre.", bilad: "Bilad al-Sam. Flèches ou Q et D pour marcher, espace pour sauter.",
    agrandie: "Image agrandie", fermer: "Fermer", envoi: "Envoi en cours.", envoye: "Message envoyé. Je vous réponds dès que possible.", rate: (m) => `L’envoi n’a pas marché. Écrivez-moi directement à ${m}.`
  };

  /* ------------------------------------------------ Changer de langue : le choix est retenu pour la prochaine visite, et on retombe au même endroit de la page */
  try {
    const place = sessionStorage.getItem("place"); window.reprendre(); sessionStorage.removeItem("place"); const y = scrollY;
    /* La police peut arriver après : si personne n'a encore fait défiler, on se recale */
    if (place) document.fonts.ready.then(() => { if (Math.abs(scrollY - y) < 2 && !sessionStorage.getItem("place")) { sessionStorage.setItem("place", place); window.reprendre(); } });
  } catch { /* navigation privée */ }
  $$(".langues a").forEach((a) => a.addEventListener("click", (ev) => {
    const tous = $$(window.REPERES), b = tous.map((x) => x.getBoundingClientRect()); let i = b.findIndex((r, n) => r.height && r.top > 74 && r.top < innerHeight && !tous[n].closest(".recit"));
    if (i < 0) i = b.findLastIndex((r) => r.height && r.top <= 74 && r.bottom > 74); /* au milieu d'une grande image */
    try {
      localStorage.setItem("langue", a.hreflang);
      if (scrollY && i >= 0 && !ev.ctrlKey && !ev.metaKey && !ev.shiftKey && !$(".seulement-en")) sessionStorage.setItem("place", i + "," + b[i].top.toFixed(1));
    } catch { /* navigation privée */ }
  }));

  /* ------------------------------------------------ Les écrans plus bas dans la page s'allument en arrivant */
  const ecrans = $$(".a-allumer").filter((f) => f.getBoundingClientRect().top > innerHeight * 0.9);
  if (ecrans.length && !calme.matches) {
    const vu = new IntersectionObserver((l) => l.forEach((x) => { if (x.isIntersecting) { x.target.classList.remove("noir"); vu.unobserve(x.target); } }), { rootMargin: "0px 0px -14% 0px" });
    ecrans.forEach((f) => { f.classList.add("noir"); vu.observe(f); });
  }

  /* ------------------------------------------------ Accueil : le bureau se présente objet par objet */
  const bureau = $("#bureau");
  if (bureau) {
    const ordi = matchMedia("(min-width: 1120px) and (min-height: 560px)"), telephone = matchMedia("(max-width: 599px)");
    const ecran = $(".ecran", bureau), images = $$("img", ecran), reflets = $$(".reflet", bureau), dock = $$(".dock a", bureau);
    const objets = $$("#objets > li"), visite = objets.filter((o) => !("hors" in o.dataset)), legende = $("#legende"), phrase = $("a", legende);
    let projet = images[0].dataset.projet, ici = -1, minuteur = 0, guide = !calme.matches;
    const charger = (i) => { if (i.dataset.src) { i.src = i.dataset.src; i.removeAttribute("data-src"); } return i.decode ? i.decode().catch(() => {}) : Promise.resolve(); };

    /* Change le projet à l'écran, et la lumière qu'il jette sur le bureau */
    function projeter(id) {
      if (id === projet) return; projet = id;
      const im = images.find((x) => x.dataset.projet === id), rf = reflets.find((x) => x.dataset.projet === id);
      Promise.all([charger(im), telephone.matches ? 0 : charger(rf)]).then(() => {
        if (projet !== id) return;
        images.forEach((x) => { x.classList.toggle("avant", x.classList.contains("vu") && x !== im); x.classList.toggle("vu", x === im); });
        reflets.forEach((x) => x.classList.toggle("vu", x === rf));
        ecran.href = im.dataset.lien;
      });
    }
    /* Éclaire un objet et écrit sa phrase sous le bureau */
    function viser(el, html, href) {
      objets.concat(dock).forEach((x) => x.classList.toggle("vise", x === el));
      if (phrase.dataset.de !== html) { phrase.dataset.de = html; phrase.innerHTML = html; if (href) phrase.href = href; else phrase.removeAttribute("href"); if (!calme.matches) phrase.animate([{ opacity: 0, transform: "translateY(7px)" }, { opacity: 1, transform: "none" }], { duration: 280, easing: "ease-out" }); }
      if (el && el.dataset.montre) projeter(el.dataset.montre);
    }
    const viserObjet = (li) => { ici = visite.includes(li) ? visite.indexOf(li) : ici; viser(li, $(".texte", li).innerHTML, $("a", li).href); };
    const avancer = (n) => viserObjet(visite[(ici + n + visite.length) % visite.length]);

    /* Visite automatique sur ordinateur ; ailleurs, seul l'écran change de projet */
    const attendre = (d) => { clearTimeout(minuteur); if (guide && !document.hidden) minuteur = setTimeout(tour, d); };
    function tour() { if (ordi.matches) avancer(1); else projeter(images[(images.findIndex((x) => x.dataset.projet === projet) + 1) % images.length].dataset.projet); attendre(ordi.matches ? 5600 : 4600); }
    const pause = () => clearTimeout(minuteur), reprendre = () => attendre(3200);

    objets.forEach((li) => { const a = $("a", li); a.addEventListener("pointerenter", () => { if (!ordi.matches) return; pause(); viserObjet(li); }); a.addEventListener("pointerleave", reprendre); a.addEventListener("focus", () => { if (!ordi.matches || !a.matches(":focus-visible")) return; pause(); viserObjet(li); }); a.addEventListener("blur", reprendre); });
    dock.forEach((a) => { const v = () => { pause(); viser(a, `<b>${a.getAttribute("aria-label")}</b> <span>${a.dataset.phrase}</span> <u>${T.voir}</u>`, a.href); }; a.addEventListener("pointerenter", v); a.addEventListener("focus", () => a.matches(":focus-visible") && v()); a.addEventListener("pointerleave", reprendre); a.addEventListener("blur", reprendre); });
    [ecran, legende].forEach((x) => { x.addEventListener("pointerenter", pause); x.addEventListener("pointerleave", reprendre); });
    $$("[data-pas]", legende).forEach((b) => b.addEventListener("click", () => { guide = false; pause(); phrase.parentElement.setAttribute("aria-live", "polite"); avancer(+b.dataset.pas); }));

    const lampe = $("#interrupteur"), eteinte = () => html.classList.contains("eteinte"), dire = () => { pause(); viser(null, `<b>${T.lampe}</b> <span>${eteinte() ? T.allumer : T.eteindre}</span>`); };
    lampe.setAttribute("aria-pressed", String(!eteinte()));
    /* Page préparée d'avance par le navigateur : la lampe a pu changer entre-temps */
    document.addEventListener("prerenderingchange", () => { try { html.classList.toggle("eteinte", sessionStorage.getItem("lampe") === "0"); lampe.setAttribute("aria-pressed", String(!eteinte())); } catch { /* navigation privée */ } });
    lampe.addEventListener("pointerenter", dire); lampe.addEventListener("pointerleave", reprendre);
    lampe.addEventListener("click", () => { html.classList.remove("intro"); lampe.setAttribute("aria-pressed", String(!html.classList.toggle("eteinte"))); try { sessionStorage.setItem("lampe", eteinte() ? "0" : "1"); } catch { /* navigation privée */ } dire(); });

    document.addEventListener("visibilitychange", () => (document.hidden ? pause() : attendre(2500)));
    ordi.addEventListener("change", () => { if (ordi.matches && ici < 0) avancer(1); attendre(4000); });
    if (ordi.matches) { if (calme.matches) avancer(1); else setTimeout(() => ici < 0 && !phrase.dataset.de && avancer(1), html.classList.contains("intro") ? 1500 : 350); }
    attendre(ordi.matches ? 7000 : 4600);
    /* Les autres images arrivent quand la page a fini de s'afficher */
    addEventListener("load", () => setTimeout(() => images.concat(telephone.matches ? [] : reflets).forEach(charger), 900));

    /* En cliquant sur un objet, on s'en approche ; en cliquant sur l'écran, son image devient celle de la page */
    document.addEventListener("click", (ev) => {
      if (ev.ctrlKey || ev.metaKey || ev.shiftKey || ev.altKey) return;
      const a = ev.target.closest && ev.target.closest("#objets a, .legende a, .ecran, .dock a"); if (!a) return;
      if (a.matches(".ecran, .dock a") || /\/proj(ets|ects)\/./.test(a.href)) { const v = images.find((x) => x.classList.contains("vu")); if (v && a.href.endsWith(v.dataset.lien)) v.style.viewTransitionName = "image-" + v.dataset.projet; return; }
      const li = a.closest("li") || $(".vise", $("#objets")); if (!li || !ordi.matches) return;
      const b = bureau.getBoundingClientRect(), s = (n) => parseFloat(li.style.getPropertyValue(n)) / 100;
      try { sessionStorage.setItem("zoom", [b.left + b.width * (s("--x") + s("--l") / 2), b.top + b.height * (s("--y") + s("--h") / 2), 2.3].map((n) => +n.toFixed(1)).join()); } catch { /* navigation privée */ }
    });
  }

  /* ------------------------------------------------ Page d'un projet : jouer, ou naviguer sur un vrai site, sans quitter la page */
  const jouer = $("#jouer");
  if (jouer) {
    const scene = $("#scene"), cadre = $(".ecran-plat", scene), commandes = $(".commandes", scene), site = "site" in jouer.dataset; let partie = null, jeu = null;
    /* Le site garde sa largeur d'ordinateur et il est réduit à la taille du cadre ; sur téléphone, c'est sa version mobile, à taille réelle */
    const ajuster = () => { if (!partie) return; const l = cadre.clientWidth, k = l < 700 ? 1 : Math.min(1, l / 1240); partie.style.cssText = `width:${l / k}px;height:${cadre.clientHeight / k}px;transform:scale(${k})`; }, taille = new ResizeObserver(ajuster);
    function lancer() {
      if (partie) return;
      document.body.classList.add("en-partie"); jouer.hidden = true; commandes.hidden = false;
      if (jouer.dataset.jeu === "bilad") {
        partie = document.createElement("canvas"); partie.setAttribute("aria-label", T.bilad); partie.className = "partie"; cadre.append(partie);
        jeu = window.JeuBilad.monter(partie, { zoom: innerWidth <= 640 ? 1.15 : 1.5, hud: true });
      } else {
        partie = document.createElement("iframe"); partie.title = commandes.dataset.titre; partie.allow = "fullscreen; autoplay"; partie.className = site ? "partie site" : "partie"; partie.src = jouer.dataset.src; cadre.append(partie);
        if (site) taille.observe(cadre);
        partie.addEventListener("load", () => { if (partie) { partie.classList.add("la"); partie.contentWindow.focus(); } });
      }
      partie.focus({ preventScroll: true });
    }
    /* La buvette met ses pages dans l'historique du navigateur et les numérote (history.state.i). En la fermant, on revient d'abord à la page du lancement,
       sinon « Précédent » resterait plusieurs fois sur cette page. Le cadre n'est retiré qu'ensuite : certains navigateurs effacent ses pages de l'historique avec lui. */
    function quitter() {
      if (!partie) return;
      const f = partie; let pas = 0;
      try { pas = Math.min(f.contentWindow.history.state?.i || 0, history.length - 1); } catch (e) { /* un site d'un autre domaine ne montre pas son historique */ }
      if (jeu) jeu.detruire(); taille.disconnect(); partie = jeu = null;
      document.body.classList.remove("en-partie"); jouer.hidden = false; commandes.hidden = true; jouer.focus({ preventScroll: true });
      if (pas > 0) {
        let fait = false; const retirer = () => { if (!fait) { fait = true; f.remove(); } };
        f.style.visibility = "hidden"; f.contentWindow.addEventListener("popstate", retirer, { once: true }); setTimeout(retirer, 1000); history.go(-pas);
      } else f.remove();
    }
    jouer.addEventListener("click", lancer);
    $("[data-quitter]", scene).addEventListener("click", quitter);
    const grand = $("[data-grand]", scene); if (cadre.requestFullscreen) grand.addEventListener("click", () => cadre.requestFullscreen().then(() => partie && partie.focus(), () => {})); else grand.hidden = true;
    $$("[data-t]", scene).forEach((b) => {
      const t = b.dataset.t, fin = () => { if (jeu) jeu.touche(t, false); b.classList.remove("bas"); };
      b.addEventListener("pointerdown", (ev) => { ev.preventDefault(); b.setPointerCapture(ev.pointerId); b.classList.add("bas"); if (jeu) jeu.touche(t, true); });
      b.addEventListener("pointerup", fin); b.addEventListener("pointercancel", fin);
    });
    if (/^#(jouer|visiter|play|visit)$/.test(location.hash)) { history.replaceState(null, "", location.pathname); lancer(); }
  }

  /* ------------------------------------------------ Les pages d'un site, une image par onglet */
  const onglets = $$(".onglets button");
  if (onglets.length) {
    const b = $("#scene [data-loupe]"), modele = $("img", b).cloneNode(), de = onglets[0].dataset.vue; let vue = de; /* toujours partir de la première image, même si les clics s'enchaînent */
    const copie = (a) => { const i = modele.cloneNode(), pour = (t) => t.replaceAll(de, a); i.srcset = pour(i.srcset); i.src = pour(i.src); return i; };
    const montrer = (a) => {
      if (a === vue) return;
      const o = onglets.find((x) => x.dataset.vue === a), i = copie(a); i.alt = o.dataset.alt; b.dataset.loupe = b.dataset.loupe.replace(vue, a); vue = a;
      onglets.forEach((x) => x.setAttribute("aria-pressed", String(x === o)));
      i.decode().catch(() => {}).then(() => {
        if (vue !== a) return; const avant = $$("img", b); avant.forEach((x) => { x.style.viewTransitionName = "none"; }); b.append(i);
        const fin = () => avant.forEach((x) => x.remove()); if (calme.matches) fin(); else i.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, easing: "ease-out" }).finished.then(fin, fin);
      });
    };
    $$("#scene [data-vue]").forEach((x) => { x.addEventListener("click", () => montrer(x.dataset.vue)); x.addEventListener("pointerenter", () => { if (x.dataset.vue !== vue) copie(x.dataset.vue); }, { once: true }); });
  }

  /* ------------------------------------------------ Images agrandies au clic */
  const loupes = $$("[data-loupe]");
  if (loupes.length) {
    const d = document.createElement("dialog"), i = new Image(1600, 1000), f = document.createElement("button");
    d.className = "loupe"; d.setAttribute("aria-label", T.agrandie); f.className = "touche"; f.type = "button"; f.textContent = T.fermer; d.append(i, f); document.body.append(d);
    loupes.forEach((b) => b.addEventListener("click", () => { const o = b.matches("img") ? b : $("img", b); i.alt = o.alt; i.src = b.dataset.loupe; d.showModal(); d.scrollTo((d.scrollWidth - d.clientWidth) / 2, (d.scrollHeight - d.clientHeight) / 2); }));
    d.addEventListener("click", () => d.close());
  }

  /* ------------------------------------------------ Formulaire de contact (envoyé par Formspree) */
  const form = $("#formulaire");
  if (form) {
    const retour = $("#retour"), b = $("button", form);
    form.addEventListener("submit", async (ev) => {
      ev.preventDefault(); b.disabled = true; retour.textContent = T.envoi;
      try {
        const r = await fetch(form.action, { method: "POST", body: new FormData(form), headers: { Accept: "application/json" } }); if (!r.ok) throw 0;
        retour.textContent = T.envoye; form.reset();
      } catch { retour.textContent = T.rate(retour.dataset.mail); }
      b.disabled = false;
    });
  }
})();
