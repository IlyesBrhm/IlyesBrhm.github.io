/* Buvette associative : copie de démonstration, à visiter depuis le portfolio.
   L'application d'origine est écrite en PHP (MVC) avec une base MySQL : https://github.com/DUT-Info-Montreuil/Buvette-Associative
   Ici, les mêmes écrans et les mêmes règles sont réécrits en JavaScript. La « base » et la « session » restent dans l'onglet
   (sessionStorage), avec des données fictives, et rien ne part vers un serveur. Les adresses « index.php?… » deviennent « ?… ».
   Écarts voulus avec l'original : un produit créé est rattaché à l'association du gestionnaire et garde ses centimes, la cloche
   s'ouvre dès le premier clic, la page se met à jour après une réponse à une demande de paiement, le texte saisi n'est pas
   échappé deux fois et le code QR est dessiné dans la page. Ce qui est marqué « Démo » est ajouté pour la visite. */
(() => {
  "use strict";
  const EN = document.documentElement.lang === "en", t = (fr, en) => (EN ? en : fr);
  const CLE = `buvette-demo-${EN ? "en" : "fr"}-1`, CLE_RGPD = "buvette-demo-rgpd";
  const app = document.getElementById("app"), barre = document.getElementById("demo");

  /* ------------------------------------------------ Outils (équivalents de htmlspecialchars, number_format, date…) */
  const h = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" })[c]);
  const arrondi = (x) => Math.round((+x || 0) * 100) / 100;
  const nf = (x) => { const [e, d] = arrondi(x).toFixed(2).split("."); return e.replace(/\B(?=(\d{3})+(?!\d))/g, ",") + "." + d; };
  const phpFloat = (x) => String(parseFloat((+x || 0).toPrecision(14)));
  const int = (v) => { const n = parseInt(v, 10); return Number.isNaN(n) ? 0 : n; };
  const flt = (v) => { const n = parseFloat(v); return Number.isNaN(n) ? 0 : n; };
  const plein = (v) => v !== undefined && v !== null && v !== "" && v !== "0" && !(typeof v === "object" && !Object.keys(v).length);
  const deux = (n) => String(n).padStart(2, "0");
  const enDate = (s) => new Date(String(s).length <= 10 ? `${s}T00:00:00` : String(s).replace(" ", "T"));
  const jour = (s) => { const d = enDate(s); return `${deux(d.getDate())}/${deux(d.getMonth() + 1)}/${d.getFullYear()}`; };
  const heure = (s) => { const d = enDate(s); return `${deux(d.getHours())}:${deux(d.getMinutes())}`; };
  const sql = (d) => `${d.getFullYear()}-${deux(d.getMonth() + 1)}-${deux(d.getDate())} ${deux(d.getHours())}:${deux(d.getMinutes())}:${deux(d.getSeconds())}`;
  const maintenant = () => sql(new Date()), aujourdhui = () => maintenant().slice(0, 10);
  /* Les mots de passe ne sont gardés que sous forme d'empreinte, même dans la démo */
  const empreinte = (s) => { let x = 0x811c9dc5; for (const b of new TextEncoder().encode(String(s))) x = Math.imul(x ^ b, 0x01000193) >>> 0; return "fnv1a:" + x.toString(16); };
  const sansAccents = (s) => String(s).normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
  const triNom = (a, b) => a.nom.localeCompare(b.nom, EN ? "en" : "fr", { sensitivity: "base" });
  const somme = (liste, champ) => liste.reduce((m, x) => m + (+x[champ] || 0), 0);
  const pris = (objet, cle, defaut) => (Object.hasOwn(objet, cle) ? objet[cle] : defaut);

  /* ------------------------------------------------ La base de départ : tout est inventé pour la démo */
  function graines() {
    const ilYa = (j, hm = "18:00") => { const d = new Date(); d.setDate(d.getDate() - j); const [hh, mm] = hm.split(":"); d.setHours(+hh, +mm, 0, 0); return sql(d); };
    const demo = empreinte("demo");
    const db = {
      role: [[1, "Administrateur", "Administrator"], [2, "Gestionnaire", "Manager"], [3, "Client", "Customer"], [4, "Barman", "Bartender"]].map(([idRole, fr, en]) => ({ idRole, nomRole: t(fr, en) })),
      association: [[1, "Bureau des étudiants", "Student Union", "2019-09-16"], [2, "Ciné-club", "Film Club", "2021-10-04"], [3, "Club de basket", "Basketball Club", "2022-01-20"]]
        .map(([idAssociation, fr, en, date_creation]) => ({ idAssociation, nom: t(fr, en), date_creation })),
      utilisateur: [[1, "Lefèvre", "Hugo", "admin"], [2, "Petit", "Sarah", "gestion"], [3, "Bernard", "Lucas", "barman"], [4, "Martin", "Camille", "client"], [5, "Haddad", "Inès", "ines.haddad"], [6, "Moreau", "Tom", "tom.moreau"],
        [7, "Garnier", "Léa", "lea.garnier"], [8, "Roux", "Nathan", "nathan.roux"], [9, "Benali", "Yasmine", "yasmine.benali"], [10, "Fontaine", "Jules", "jules.fontaine"]]
        .map(([idUser, nom, prenom, mail]) => ({ idUser, nom, prenom, email: `${mail}@buvette.example`, telephone: "", motDePasse: demo, dateInscription: "2025-11-17", rgpd_accepte: 1, date_rgpd: "2025-11-17" })),
      /* Dans l'ordre où la connexion les lit : c'est la première ligne d'un utilisateur qui donne son rôle */
      associer: [[1, 1, 1, 25], [1, 2, 2, 14], [1, 3, 4, 6], [2, 3, 4, 0], [3, 3, 4, 2.5], [1, 4, 3, 12.5], [2, 4, 3, 4], [1, 5, 3, 3.2], [1, 6, 3, 18], [1, 7, 3, 7.4], [2, 7, 3, 10], [1, 8, 3, 0.6], [3, 9, 3, 9], [2, 10, 3, 5.5]]
        .map(([idAssociation, idUser, idRole, solde]) => ({ idAssociation, idUser, idRole, solde })),
      produit: [
        [1, 1, "Café", "Coffee", "Expresso ou allongé, au choix.", "Espresso or long, as you like.", 1, 34],
        [2, 1, "Thé", "Tea", "Noir, vert ou infusion.", "Black, green or herbal.", 1, 18],
        [3, 1, "Chocolat chaud", "Hot chocolate", "Au lait entier.", "Made with whole milk.", 1.5, 12],
        [4, 1, "Soda (canette 33 cl)", "Soda (33 cl can)", "Cola, citron ou orange.", "Cola, lemon or orange.", 1.5, 22],
        [5, 1, "Jus d'orange", "Orange juice", "Bouteille de 25 cl.", "25 cl bottle.", 1.5, 9],
        [6, 1, "Eau minérale", "Mineral water", "Bouteille de 50 cl.", "50 cl bottle.", 0.8, 27],
        [7, 1, "Croissant", "Croissant", "Livré le matin par la boulangerie.", "Delivered every morning by the bakery.", 1.2, 6],
        [8, 1, "Pain au chocolat", "Pain au chocolat", "Livré le matin par la boulangerie.", "Delivered every morning by the bakery.", 1.3, 2],
        [9, 1, "Cookie", "Cookie", "Aux pépites de chocolat.", "With chocolate chips.", 1, 0],
        [10, 1, "Sandwich jambon-beurre", "Ham and butter sandwich", "Baguette, jambon, beurre.", "Baguette, ham, butter.", 3.5, 5],
        [11, 1, "Chips", "Crisps", "Sachet de 45 g.", "45 g bag.", 1, 14],
        [12, 1, "Crêpe au sucre", "Sugar crêpe", "Faite sur place.", "Made on the spot.", 2, 0, 0],
        [13, 2, "Pop-corn", "Popcorn", "Sucré ou salé.", "Sweet or salted.", 2, 25],
        [14, 2, "Bonbons", "Sweets", "Sachet de 100 g.", "100 g bag.", 1.5, 16],
        [15, 2, "Soda (canette 33 cl)", "Soda (33 cl can)", "Cola, citron ou orange.", "Cola, lemon or orange.", 1.5, 20],
        [16, 3, "Eau minérale", "Mineral water", "Bouteille de 50 cl.", "50 cl bottle.", 0.8, 30],
        [17, 3, "Boisson isotonique", "Sports drink", "Bouteille de 50 cl.", "50 cl bottle.", 1.8, 12],
        [18, 3, "Barre de céréales", "Cereal bar", "Chocolat ou fruits rouges.", "Chocolate or red berries.", 1.2, 15]
      ].map(([idProduit, idAssociation, nfr, nen, dfr, den, prix, stock, actif = 1]) => ({ idProduit, idAssociation, nom: t(nfr, nen), description: t(dfr, den), prix, stock, actif })),
      vente: [], avoir: [], inventaire: [], posseder: [], releve_journalier: [], stocker: [],
      /* Une demande du barman attend Camille : la cloche la montre dès qu'elle ouvre son espace */
      paiements_attente: [{ id_paiement: 1, id_client: 4, idAssociation: 1, montant: 2.5, statut: "en_attente", description: "Commande Bar" }],
      fournisseur: [[1, "Boissons de l'Est", "Eastside Drinks", "Montreuil", "01 99 00 12 34", "contact@boissons-est.example", "contact@eastside-drinks.example"],
        [2, "Boulangerie du Marché", "Market Bakery", "Montreuil", "01 99 00 56 78", "commandes@boulangerie-marche.example", "orders@market-bakery.example"],
        [3, "Épicerie en gros Duval", "Duval Wholesale", "Bagnolet", "06 39 98 41 20", "pro@duval-gros.example", "pro@duval-wholesale.example"]]
        .map(([idFournisseur, fr, en, adresse, telephone, mfr, men]) => ({ idFournisseur, nom: t(fr, en), adresse, telephone, email: t(mfr, men) }))
    };
    /* Ventes passées : client, association, il y a combien de jours, à quelle heure, produits et quantités */
    [[4, 1, 20, "09:55", [[3, 1], [7, 1]]], [5, 1, 14, "12:20", [[10, 1], [6, 1]]], [4, 1, 12, "12:31", [[10, 1], [6, 1]]], [6, 1, 10, "10:05", [[1, 1], [8, 2]]],
      [4, 2, 9, "20:40", [[13, 1], [15, 1]]], [8, 1, 8, "15:40", [[11, 2], [4, 1], [9, 1]]], [7, 1, 6, "11:02", [[2, 1], [7, 1]]], [4, 1, 5, "10:12", [[1, 1], [7, 1]]],
      [9, 3, 4, "18:30", [[17, 1], [18, 1]]], [5, 1, 3, "13:15", [[10, 1], [5, 1]]], [6, 1, 2, "09:48", [[1, 2], [9, 1]]], [4, 1, 1, "16:05", [[4, 1], [11, 1]]]
    ].forEach(([idCompte, idAssociation, j, hm, lignes], i) => {
      const idVente = i + 1; let total = 0;
      lignes.forEach(([idProduit, quantite]) => { const prix = db.produit.find((p) => p.idProduit === idProduit).prix; total += prix * quantite; db.avoir.push({ idVente, idProduit, quantite, prixAuMomentDeLaVente: prix }); });
      db.vente.push({ idVente, idCompte, idBarman: 3, date: ilYa(j, hm), idAssociation, prixTotal: arrondi(total) });
    });
    /* Achats aux fournisseurs, puis deux inventaires : le dernier fait apparaître trois pertes */
    const PERTES = { 4: 1, 7: 2, 11: 3 }, CHEZ = [0, 3, 3, 3, 1, 1, 1, 2, 2, 2, 2, 3, 2, 3, 3, 1, 1, 1, 3];
    db.produit.forEach((p) => {
      const achete = p.stock + somme(db.avoir.filter((a) => a.idProduit === p.idProduit), "quantite") + (PERTES[p.idProduit] || 0);
      if (achete) db.stocker.push({ idProduit: p.idProduit, quantite: achete, prixAchat: arrondi(achete * p.prix * 0.45), idFournisseur: CHEZ[p.idProduit], date: ilYa(25).slice(0, 10) });
    });
    const AVANT = { 1: 41, 2: 22, 3: 15, 4: 28, 5: 12, 6: 33, 7: 10, 8: 6, 9: 3, 10: 8, 11: 19, 12: 0 };
    db.inventaire.push({ idInventaire: 1, date: ilYa(16).slice(0, 10), idGestionnaire: 2, idAssociation: 1 }, { idInventaire: 2, date: ilYa(2).slice(0, 10), idGestionnaire: 2, idAssociation: 1 });
    db.produit.filter((p) => p.idAssociation === 1).forEach((p) => db.posseder.push({ idInventaire: 1, idProduit: p.idProduit, quantite: AVANT[p.idProduit] }, { idInventaire: 2, idProduit: p.idProduit, quantite: p.stock }));
    return db;
  }

  /* ------------------------------------------------ État : la base, une session par compte, et où chaque compte en était */
  let S, affiche = null, minuteurs = [];
  function charger() {
    try { S = JSON.parse(sessionStorage.getItem(CLE)); } catch { S = null; }
    if (!S || !S.db) S = { db: graines(), sessions: { 0: {} }, courant: "0", places: {}, codes: [] };
  }
  function sauver() { try { sessionStorage.setItem(CLE, JSON.stringify(S)); } catch { /* stockage refusé : la démo marche, sans mémoire */ } }
  const T = (nom) => S.db[nom];
  const SES = () => S.sessions[S.courant] || (S.sessions[S.courant] = {});
  const connecte = () => SES().id_utilisateur != null;
  const nouvelId = (table, champ) => T(table).reduce((m, r) => Math.max(m, r[champ]), 0) + 1;
  const user = (id) => T("utilisateur").find((u) => u.idUser == id);
  const asso = (id) => T("association").find((a) => a.idAssociation == id);
  const produit = (id) => T("produit").find((p) => p.idProduit == id);
  const lien = (idUser, idAsso) => T("associer").find((a) => a.idUser == idUser && a.idAssociation == idAsso);
  const premiereAsso = (idUser) => T("associer").find((a) => a.idUser == idUser);
  const nomComplet = (u) => (u ? `${u.prenom} ${u.nom}` : "");

  /* Ce que renvoie une action : une page, une redirection (header Location) ou un arrêt (die) */
  const vue = (html, accroche) => (accroche ? { html, accroche } : { html });
  const vers = (aller) => ({ aller });
  const mort = (brut) => ({ brut });

  /* ------------------------------------------------ Aides de la démo (hors application) */
  const COMPTES = [[4, "client@buvette.example", "Client", "Customer"], [3, "barman@buvette.example", "Barman", "Bartender"], [2, "gestion@buvette.example", "Gestionnaire", "Manager"], [1, "admin@buvette.example", "Admin", "Admin"]];
  const aide = (texte, boutons = "") => `<aside class="demo-aide"><b>${t("Démo", "Demo")}</b><span>${texte}</span>${boutons ? `<span class="demo-boutons">${boutons}</span>` : ""}</aside>`;
  const boutonCompte = (id, url, texte) => `<button type="button" data-compte="${id}"${url ? ` data-vers="${h(url)}"` : ""}>${texte}</button>`;
  const codePaye = (c) => T("vente").some((v) => v.idCompte == c.idUser && v.idVente > c.dernier);

  /* ------------------------------------------------ Gabarit (template.php, composants/compMenu) */
  function menu() {
    const s = SES(), liens = [[t("Accueil", "Home"), "?module=accueil"]];
    if (!connecte()) liens.push([t("Se connecter", "Log in"), "?module=connexion&action=form_connexion"], [t("Inscription", "Sign up"), "?module=connexion&action=form_inscription"]);
    else {
      const role = s.id_role ?? 0;
      liens.push([t("Mon Espace", "My Account"), "?module=client"], [t("Commander", "Order"), "?module=produits"]);
      if (role == 4) liens.push([t("Interface Barman", "Bartender Area"), "?module=barman"]);
      if (role == 2) liens.push([t("Gestion Stock", "Stock Management"), "?module=gestion"]);
      if (role == 1) liens.push([t("Administration", "Administration"), "?module=gestion&action=dashboard_admin"]);
    }
    let html = "<nav>";
    for (const [titre, url] of liens) html += `<a href="${url}" ${url.includes("form_connexion") ? 'class="btn-connect"' : ""}>${titre}</a>`;
    if (connecte()) html += `<span class="nav-badge-asso">🏛️ ${s.nom_association ? h(s.nom_association) : t("Mon Asso", "My Club")}</span><span class="nav-user-name">👤 ${h(s.login ?? t("Membre", "Member"))}</span>`;
    return html + "</nav>";
  }
  const gabarit = (contenu) => `<div class="page-container">
        <header>
            <div class="header-left">
                <div class="logo">B</div>
                <div class="brand-name">
                    <a href="?" style="text-decoration: none; color: inherit;">Buvette</a>
                </div>
            </div>
            <div class="header-right">
                ${connecte() ? `<div class="notif-zone" style="position: relative;">
                    <button type="button" data-notifs class="notif-btn" aria-label="${t("Demandes de paiement", "Payment requests")}">
                        <span>🔔</span>
                        <span id="notif-badge" class="notif-badge-number">0</span>
                    </button>
                    <div id="dropdown-notif" class="notif-dropdown">
                        <div style="padding: 15px; background: #f8f9fa; border-bottom: 1px solid #eee; font-weight: bold; color: #2c2c2c;">${t("Demandes de paiement", "Payment requests")}</div>
                        <div id="liste-commandes-attente" style="max-height: 400px; overflow-y: auto;"></div>
                    </div>
                </div>` : ""}
                ${menu()}
            </div>
        </header>
        <div class="main-content">
            ${contenu}
        </div>
        <footer>
            <p>2026 Buvette Associative - IUT Montreuil</p>
        </footer>
    </div>`;
  const BANDEAU = `<div id="cookie-banner" class="cookie-banner">
        <p style="margin: 0; display: inline-block; font-size: 0.9rem;">
            🍪 <strong>${t("Respect de votre vie privée", "Your privacy")}</strong><br>
            ${t("Ce site utilise des cookies de session uniquement pour assurer son bon fonctionnement (connexion, panier). Aucune donnée n'est revendue à des tiers.", "This site only uses session cookies so that it works (login, basket). No data is sold to third parties.")}
        </p>
        <button type="button" data-cookies class="btn-primary" style="margin-left: 20px;">${t("J'ai compris", "Got it")}</button>
    </div>`;

  /* ------------------------------------------------ Accueil (index.php) */
  function accueil() {
    const s = SES(); let boutons;
    if (connecte()) {
      const role = s.id_role ?? 0;
      boutons = (role == 4 ? `<a href="?module=barman" class="btn-primary">${t("Accéder au Bar", "Go to the Bar")}</a>`
        : role == 1 || role == 2 ? `<a href="?module=gestion" class="btn-primary">${t("Espace Gestion", "Management Area")}</a>`
          : `<a href="?module=client" class="btn-primary">${t("Mon Espace", "My Account")}</a>`)
        + `\n<a href="?module=connexion&action=deconnexion" class="btn-secondary">${t("Se déconnecter", "Log out")}</a>`;
    } else boutons = `<a href="?module=connexion&action=form_inscription" class="btn-primary">${t("S'inscrire", "Sign up")}</a>
<a href="?module=connexion&action=form_connexion" class="btn-secondary">${t("Se connecter", "Log in")}</a>`;
    return vue(`<div class="hero-section">
               <h1 class="hero-title">${t("Bienvenue à la Buvette", "Welcome to the Buvette")}</h1>
               <p class="hero-text">${t("La plateforme de gestion associative moderne.", "The modern platform for running your club.")}</p>
               <div class="hero-actions">${boutons}</div>
           </div>` + (connecte() ? "" : aide(t("Choisissez un compte dans la barre du haut, ou connectez-vous : client, barman, gestionnaire et administrateur n'ont pas les mêmes écrans.", "Pick an account in the bar at the top, or log in: customer, bartender, manager and administrator each get their own screens."))));
  }

  /* ------------------------------------------------ Connexion / inscription (mod_connexion) */
  const vConnexion = (erreur) => `
    <h1 class="page-title">${t("Connexion", "Log in")}</h1>
    <p class="page-subtitle">${t("Accédez à votre espace personnel", "Access your personal area")}</p>
    <div class="form-container form-container-center">
        ${erreur ? `<div class="alert alert-error">${h(erreur)}</div>` : ""}
        <form method="POST" action="?module=connexion&action=connexion">
            <div>
                <label>Email</label>
                <input type="email" name="email" placeholder="${t("votre.email@exemple.com", "your.email@example.com")}" required>
            </div>
            <div>
                <label>${t("Mot de passe", "Password")}</label>
                <input type="password" name="mot_de_passe" placeholder="••••••••" required>
            </div>
            <button type="submit" class="btn-primary" style="width: 100%; margin-top: 20px;">${t("Se connecter", "Log in")}</button>
            <p style="text-align: center; margin-top: 20px; color: #666;">
                ${t("Pas encore de compte ?", "No account yet?")} <a href="?module=connexion&action=form_inscription" style="color: var(--primary-color);">${t("S'inscrire", "Sign up")}</a>
            </p>
        </form>
    </div>` + aide(t("Comptes de démo, mot de passe « demo » :", "Demo accounts, password “demo”:"), COMPTES.map(([, mail, fr, en]) => `<button type="button" data-remplir="${mail}">${t(fr, en)}</button>`).join(""));
  const vInscription = (assos, erreur) => `
      <div class="page-title">${t("Inscription", "Sign up")}</div>
      <p class="page-subtitle">${t("Création de votre compte adhérent", "Create your member account")}</p>
      <div class="form-container form-container-center">
          ${erreur ? `<div class="alert alert-error">${h(erreur)}</div>` : ""}
          <form method="POST" action="?module=connexion&action=inscription">
              <div class="alert alert-info" style="border-left: 5px solid var(--primary-color);">
                  <label style="font-weight: bold;">${t("De quelle association faites-vous partie ?", "Which club are you a member of?")}</label>
                  <select name="id_association" required>
                      <option value="">${t("-- Sélectionnez votre association --", "-- Select your club --")}</option>
                      ${assos.map((a) => `<option value="${a.idAssociation}">${h(a.nom)}</option>`).join("")}
                  </select>
              </div>
              <div><label>${t("Nom", "Last name")}</label><input type="text" name="nom" placeholder="${t("Votre nom", "Your last name")}" required></div>
              <div><label>${t("Prénom", "First name")}</label><input type="text" name="prenom" placeholder="${t("Votre prénom", "Your first name")}" required></div>
              <div><label>Email</label><input type="email" name="email" placeholder="${t("votre.email@exemple.com", "your.email@example.com")}" required></div>
              <div><label>${t("Mot de passe", "Password")}</label><input type="password" name="mot_de_passe" placeholder="••••••••" required></div>
              <div><label>${t("Confirmer le mot de passe", "Confirm password")}</label><input type="password" name="confirm_mdp" placeholder="••••••••" required></div>
              <div style="margin-top: 15px; display:flex; align-items:flex-start; gap:10px;">
                  <input type="checkbox" name="rgpd" required id="rgpd_check" style="width:auto; margin-top:5px;">
                  <label for="rgpd_check" style="font-size:0.85rem; color:#555; font-weight:normal;">
                      ${t("J'accepte que mes données soient traitées pour la gestion de mon compte, conformément au", "I agree that my data may be processed to manage my account, in line with the")}
                      <a href="#" data-alerte="${h(t("Politique RGPD : Données utilisées uniquement pour la buvette.", "GDPR policy: data is only used for the Buvette."))}">${t("Règlement RGPD", "GDPR rules")}</a>.
                  </label>
              </div>
              <button type="submit" class="btn-primary" style="width: 100%; margin-top: 20px;">${t("S'inscrire", "Sign up")}</button>
              <p style="text-align: center; margin-top: 20px; color: #666;">
                  ${t("Vous avez déjà un compte ?", "Already have an account?")} <a href="?module=connexion&action=form_connexion" style="color: var(--primary-color);">${t("Se connecter", "Log in")}</a>
              </p>
          </form>
      </div>` + aide(t("Une adresse inventée suffit : le compte reste dans votre navigateur.", "A made-up address is fine: the account stays in your browser."));

  /* La connexion ouvre une session pour ce compte ; chaque compte garde la sienne, pour passer de l'un à l'autre */
  function ouvrir(u) {
    const a = premiereAsso(u.idUser);
    if (!a) return false;
    const id = String(u.idUser);
    if (S.courant === "0") S.sessions[0] = {};
    S.sessions[id] = { id_utilisateur: u.idUser, login: `${u.prenom} ${u.nom}`, id_role: a.idRole, id_association: a.idAssociation, nom_association: asso(a.idAssociation).nom };
    S.courant = id;
    return true;
  }
  const assosTriees = () => T("association").slice().sort(triNom);
  const CONNEXION = {
    form_inscription: () => vue(vInscription(assosTriees())),
    form_connexion: () => vue(vConnexion()),
    inscription(g, p) {
      const assos = assosTriees();
      if (plein(p.nom) && plein(p.prenom) && plein(p.email) && plein(p.mot_de_passe) && plein(p.confirm_mdp) && plein(p.id_association)) {
        if (p.mot_de_passe !== p.confirm_mdp) return vue(vInscription(assos, t("Les mots de passe ne correspondent pas.", "The passwords do not match.")));
        if (T("utilisateur").some((u) => u.email.toLowerCase() === String(p.email).toLowerCase())) return vue(vInscription(assos, t("Cet email est déjà utilisé.", "This email is already in use.")));
        if (!asso(int(p.id_association))) return vue(vInscription(assos, t("Erreur lors de l'inscription.", "Sign-up failed.")));
        const idUser = nouvelId("utilisateur", "idUser"), d = aujourdhui();
        T("utilisateur").push({ idUser, nom: p.nom, prenom: p.prenom, email: p.email, telephone: "", motDePasse: empreinte(p.mot_de_passe), dateInscription: d, rgpd_accepte: 1, date_rgpd: d });
        T("associer").push({ idAssociation: int(p.id_association), idUser, idRole: 3, solde: 0 });
        return vers("?module=connexion&action=form_connexion");
      }
      return vue(vInscription(assos, t("Veuillez remplir tous les champs et choisir une association.", "Please fill in every field and choose a club.")));
    },
    connexion(g, p) {
      if (plein(p.email) && plein(p.mot_de_passe)) {
        const u = T("utilisateur").find((x) => x.email.toLowerCase() === String(p.email).toLowerCase());
        if (u && u.motDePasse === empreinte(p.mot_de_passe) && ouvrir(u)) return vers("?");
        return vue(vConnexion(t("Identifiant ou mot de passe incorrect.", "Wrong email or password.")));
      }
      return vue(vConnexion(t("Veuillez remplir tous les champs.", "Please fill in every field.")));
    },
    deconnexion() { delete S.sessions[S.courant]; delete S.places[S.courant]; S.courant = "0"; S.sessions[0] = {}; return vers("?"); }
  };

  /* ------------------------------------------------ Espace client (mod_client) */
  const vCodePaiement = (code, montant, idAsso) => {
    const dessin = window.QR ? window.QR.svg(code) : "", a = asso(idAsso);
    return `<div class="form-container form-container-center qr-container">
            <h2 class="text-primary mt-0">${t("Paiement QR Code", "QR Code Payment")}</h2>
            <p>${t("Montant à régler :", "Amount to pay:")} <strong class="text-bold">${nf(montant)} €</strong></p>
            <div class="text-center mt-20 mb-20">
                ${dessin ? `<img src="data:image/svg+xml,${encodeURIComponent(dessin)}" width="250" height="250" alt="${t("Code QR", "QR code")}">` : ""}
            </div>
            <div class="code-text">${h(code)}</div>
            <p class="text-muted mt-15" style="font-size: 0.8rem;">
                ${t("Montrez ce code au barman.<br>La page se rafraîchira automatiquement après validation.", "Show this code to the bartender.<br>This page will refresh on its own once the payment is approved.")}
            </p>
            <br>
            <a href="?module=client&action=accueil" class="btn-secondary">${t("Retour", "Back")}</a>
        </div>` + aide(t("Pour encaisser, passez sur le compte du barman, puis « Scanner Code ».", "To take the payment, switch to the bartender's account, then click “Scan Code”."),
      boutonCompte(3, a ? `?module=barman&action=fixer_asso&id_asso=${a.idAssociation}&nom_asso=${encodeURIComponent(a.nom)}` : "?module=barman", t("Passer sur le compte du barman", "Switch to the bartender's account")));
  };
  const vTicket = (infos, produits) => `<div class="ticket-container">
            <div class="mb-20">
                <a href="?module=client&action=historique" class="btn-secondary">⬅ ${t("Retour à l'historique", "Back to history")}</a>
            </div>
            <div class="form-container" style="border-top: 5px solid var(--primary-color);">
                <div class="text-center mb-20" style="border-bottom: 1px dashed #ccc; padding-bottom: 20px;">
                    <h2 class="mb-0 mt-0" style="color:#2c2c2c;">${t("Ticket de Caisse", "Receipt")}</h2>
                    <p class="text-muted mt-5 mb-0">
                        ${h(infos.nom_asso)}<br>
                        <small>${jour(infos.date)} ${t("à", "at")} ${heure(infos.date)}</small>
                    </p>
                    <div class="text-muted mt-5" style="font-family:monospace;">#CMD-${infos.idVente}</div>
                </div>
                <table class="w-100 mb-20" style="border-collapse:collapse;">
                    ${produits.map((p) => `<tr style="border-bottom: 1px solid #eee;">
                        <td style="padding: 10px 0;">
                            <div class="text-bold">${h(p.nom)}</div>
                            <div class="text-muted" style="font-size:0.85rem;">${p.quantite} x ${nf(p.prixAuMomentDeLaVente)} €</div>
                        </td>
                        <td class="text-right text-bold" style="vertical-align:top; padding-top:10px;">${nf(p.prixAuMomentDeLaVente * p.quantite)} €</td>
                    </tr>`).join("")}
                </table>
                <div class="d-flex flex-between flex-center bg-muted" style="padding:15px; border-radius:8px;">
                    <span class="text-bold" style="font-size:1.2rem;">${t("TOTAL PAYÉ", "TOTAL PAID")}</span>
                    <span class="text-bold text-primary" style="font-size:1.5rem;">${nf(infos.prixTotal)} €</span>
                </div>
                <div class="text-center mt-30">
                    <p class="text-muted" style="font-size:0.8rem;">${t("Merci de votre visite !", "Thank you for your visit!")}</p>
                </div>
            </div>
        </div>`;
  const vHistorique = (achats) => `<div style="padding-top: 80px; max-width: 900px; margin: 0 auto; padding-bottom: 50px;">
            <div class="d-flex flex-between flex-center mb-20">
                <h1 class="page-title mb-0">📜 ${t("Mon Historique", "My History")}</h1>
                <a href="?module=client" class="btn-secondary">${t("Retour", "Back")}</a>
            </div>
            ${!achats.length ? `<div class="form-container text-center" style="padding:30px;">
                    <p class="text-muted">${t("Vous n'avez pas encore d'achats enregistrés.", "You have no purchases yet.")}</p>
                </div>` : `<div class="form-container" style="padding: 0; overflow:hidden;">
                    <table class="table-standard">
                        <thead>
                            <tr>
                                <th>Date</th>
                                <th>${t("Association", "Club")}</th>
                                <th>${t("Montant", "Amount")}</th>
                                <th class="text-right">${t("Détails", "Details")}</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${achats.map((a) => `<tr>
                                <td>${jour(a.date)} ${heure(a.date)}</td>
                                <td class="text-bold">${h(a.nom_asso)}</td>
                                <td>${nf(a.prixTotal ?? 0)} €</td>
                                <td class="text-right">
                                    <a href="?module=client&action=details_commande&id=${a.idVente}" class="btn-secondary" style="font-size:0.8rem; padding:5px 10px;">📄 ${t("Voir le ticket", "View receipt")}</a>
                                </td>
                            </tr>`).join("")}
                        </tbody>
                    </table>
                </div>`}
        </div>`;
  const vChoixAsso = (assos) => `
        <h1 class="page-title">${t("Mes Associations", "My Clubs")}</h1>
        <p class="page-subtitle">${t("Choisissez l'association avec laquelle vous souhaitez commander.", "Choose the club you want to order from.")}</p>
        <div class="features-grid mt-30" style="justify-content:center;">
            ${!assos.length ? `<p>${t("Vous n'êtes inscrit dans aucune association.", "You are not a member of any club.")}</p>` : assos.map((a) => `<div class="feature-card text-center" style="border-top: 4px solid var(--primary-color); min-width: 250px;">
                        <div class="mb-10" style="font-size: 3rem;">🏛️</div>
                        <h3 class="mt-10 mb-10">${h(a.nom)}</h3>
                        <p class="text-muted mb-20" style="font-size: 1.2rem;">${t("Solde :", "Balance:")} <strong class="text-bold">${nf(a.solde)} €</strong></p>
                        <a href="?module=client&action=definir_asso&id=${a.idAssociation}" class="btn-primary" style="display: block;">${t("Accéder", "Open")}</a>
                    </div>`).join("")}
            <div class="feature-card text-center flex-column flex-center bg-muted" style="border: 2px dashed #ccc; min-width: 250px;">
                <h3 class="text-muted">${t("Rejoindre une autre asso ?", "Join another club?")}</h3>
                <a href="?module=connexion&action=form_inscription" class="btn-secondary mt-15">${t("S'inscrire", "Sign up")}</a>
            </div>
        </div>`;
  const vTableauClient = (infos) => `<div class="text-center" style="padding: 20px;">
            <h1 class="page-title">${t("Espace Personnel", "Personal Area")}</h1>
            <div class="m-auto text-white" style="background: var(--text-color); padding: 30px; border-radius: 15px; margin-top:20px; margin-bottom:20px; max-width: 500px; border-bottom: 5px solid var(--primary-color); position: relative;">
                <a href="?module=client&action=choisir_association" style="position: absolute; top: 15px; right: 15px; background: rgba(255,255,255,0.2); color: white; padding: 5px 10px; border-radius: 5px; text-decoration: none; font-size: 0.8rem;">🔁 ${t("Changer", "Change")}</a>
                <p style="opacity: 0.8; margin-bottom: 5px;">${t("Votre Association", "Your Club")}</p>
                <h2 class="text-primary mb-20 mt-0">${h(infos.nom_asso)}</h2>
                <p style="opacity: 0.8; margin-bottom: 5px;">${t("Solde du compte", "Account balance")}</p>
                <div class="text-bold" style="font-size: 3.5rem;">${nf(infos.solde)} €</div>
            </div>
            <div class="d-flex flex-center mt-30" style="gap: 20px; flex-wrap: wrap;">
                <a href="?module=panier" class="btn-primary" style="padding: 15px 30px;">🛒 ${t("Faire un achat", "Buy something")}</a>
                <a href="?module=client&action=recharger" class="btn-secondary" style="padding: 15px 30px;">💳 ${t("Recharger", "Top up")}</a>
                <a href="?module=client&action=historique" class="btn-secondary bg-muted" style="padding: 15px 30px; border-color:#ccc;">📜 ${t("Mes Commandes", "My Orders")}</a>
            </div>
            <div class="mt-40">
                <a href="?module=client&action=modifier_profil" class="text-muted" style="text-decoration: none; font-size: 0.9rem;">⚙️ ${t("Paramètres du profil", "Profile settings")}</a>
            </div>
        </div>` + (attentes().length ? aide(t("Le barman vous a envoyé une demande de paiement : ouvrez la cloche 🔔, en haut, pour l'accepter ou la refuser.", "The bartender sent you a payment request: open the bell 🔔 at the top to accept or decline it.")) : "");
  const vRecharge = () => `<div class="form-container form-container-center">
            <h2 class="mb-20 mt-0">${t("Recharger mon solde", "Top up my balance")}</h2>
            <form action="?module=client&action=valider_recharge" method="post">
                <div>
                    <label>${t("Montant à ajouter (€)", "Amount to add (€)")}</label>
                    <input type="number" name="montant" step="0.01" min="1" placeholder="${t("ex: 10.00", "e.g. 10.00")}" required autofocus>
                </div>
                <button type="submit" class="btn-primary w-100 mt-15">${t("Procéder au paiement", "Proceed to payment")}</button>
            </form>
            <p class="text-center mt-15">
                <a href="?module=client&action=accueil" class="text-muted">${t("Annuler", "Cancel")}</a>
            </p>
        </div>` + aide(t("Aucun paiement n'est demandé : le solde augmente tout de suite.", "No payment is taken: the balance goes up straight away."));
  const vProfil = (u) => `<div class="form-container form-container-center">
            <h2 class="mt-0">${t("Mise à jour du profil", "Update profile")}</h2>
            <form action="?module=client&action=enregistrer_profil" method="post">
                <div><label>${t("Nom", "Last name")}</label><input type="text" name="nom" value="${h(u.nom)}"></div>
                <div><label>${t("Prénom", "First name")}</label><input type="text" name="prenom" value="${h(u.prenom)}"></div>
                <div><label>Email</label><input type="email" name="email" value="${h(u.email)}"></div>
                <button type="submit" class="btn-primary w-100 mt-20">${t("Enregistrer les modifications", "Save changes")}</button>
            </form>
            <p class="text-center mt-15">
                <a href="?module=client&action=accueil" class="text-muted">${t("Annuler", "Cancel")}</a>
            </p>
        </div>`;

  const attentes = () => { const id = SES().id_utilisateur ?? 0; return T("paiements_attente").filter((x) => x.id_client == id && x.statut === "en_attente"); };
  function repondre(id, choix) {
    const c = T("paiements_attente").find((x) => x.id_paiement == id);
    if (!c || c.statut !== "en_attente") return false;
    if (choix === "validee") { const l = lien(SES().id_utilisateur ?? 0, c.idAssociation); if (l) l.solde = arrondi(l.solde - c.montant); }
    c.statut = choix;
    return true;
  }
  const exigeConnexion = (suite) => (g, p) => (connecte() ? suite(g, p) : vers("?module=connexion"));
  const CLIENT = {
    generer_paiement: exigeConnexion((g) => {
      const s = SES(), montant = flt(g.montant), panier = s.panier || {};
      if (montant <= 0 || !Object.keys(panier).length) return vers("?module=panier");
      const idAsso = s.id_association ?? 0;
      const dernier = T("vente").filter((v) => v.idCompte == s.id_utilisateur).reduce((m, v) => Math.max(m, v.idVente), 0);
      const jeton = [...crypto.getRandomValues(new Uint8Array(2))].map((b) => b.toString(16).padStart(2, "0")).join("").toUpperCase();
      const code = `${s.id_utilisateur}-${idAsso}-${phpFloat(montant)}-${jeton}-${Object.entries(panier).map(([id, q]) => `${id}:${q}`).join(",")}`;
      S.codes = [{ code, idUser: s.id_utilisateur, idAsso, dernier }, ...S.codes.filter((c) => c.idUser != s.id_utilisateur)].slice(0, 6);
      return vue(vCodePaiement(code, montant, idAsso), ["attentePaiement", dernier]);
    }),
    succes_paiement() { delete SES().panier; return vers("?module=client&action=historique"); },
    accueil: exigeConnexion(() => {
      const s = SES();
      if (s.id_association == null) return CLIENT.choisir_association();
      const l = lien(s.id_utilisateur, s.id_association), u = user(s.id_utilisateur);
      if (l && u) { const a = asso(l.idAssociation); s.nom_association = a.nom; return vue(vTableauClient({ nom_asso: a.nom, solde: l.solde })); }
      delete s.id_association;
      return CLIENT.choisir_association();
    }),
    choisir_association: exigeConnexion(() => vue(vChoixAsso(T("associer").filter((a) => a.idUser == SES().id_utilisateur).map((a) => ({ idAssociation: a.idAssociation, nom: asso(a.idAssociation).nom, solde: a.solde })).sort(triNom)))),
    definir_asso(g) {
      if (!connecte()) return vue("");
      const s = SES(), l = lien(s.id_utilisateur, int(g.id));
      if (!l) return vue("");
      s.id_association = l.idAssociation; s.nom_association = asso(l.idAssociation).nom; delete s.panier;
      return vers("?module=client&action=accueil");
    },
    details_commande: exigeConnexion((g) => {
      const v = T("vente").find((x) => x.idVente == int(g.id) && x.idCompte == SES().id_utilisateur);
      if (!v) return vers("?module=client&action=historique");
      const lignes = T("avoir").filter((a) => a.idVente == v.idVente).map((a) => ({ nom: produit(a.idProduit)?.nom ?? "", quantite: a.quantite, prixAuMomentDeLaVente: a.prixAuMomentDeLaVente }));
      return vue(vTicket({ ...v, nom_asso: asso(v.idAssociation)?.nom ?? "" }, lignes));
    }),
    historique: exigeConnexion(() => vue(vHistorique(T("vente").filter((v) => v.idCompte == SES().id_utilisateur).sort((a, b) => b.date.localeCompare(a.date)).map((v) => ({ ...v, nom_asso: asso(v.idAssociation)?.nom ?? "" }))))),
    recharger: exigeConnexion(() => vue(vRecharge())),
    valider_recharge: exigeConnexion((g, p) => {
      const s = SES(), montant = flt(p.montant);
      if (montant > 0 && s.id_association != null) { const l = lien(s.id_utilisateur, s.id_association); if (l) l.solde = arrondi(l.solde + montant); }
      return vers("?module=client&action=accueil");
    }),
    modifier_profil: exigeConnexion(() => vue(vProfil(user(SES().id_utilisateur)))),
    enregistrer_profil: exigeConnexion((g, p) => {
      const s = SES();
      if (plein(p.nom) && plein(p.prenom) && plein(p.email)) { Object.assign(user(s.id_utilisateur), { nom: p.nom, prenom: p.prenom, email: p.email }); s.login = `${p.prenom} ${p.nom}`; }
      return vers("?module=client&action=accueil");
    })
  };

  /* ------------------------------------------------ La carte et le panier (mod_produits, mod_panier) */
  const vCarte = (produits, nb) => `<div style="padding-bottom: 80px;">
            <div class="d-flex flex-between flex-center mb-20">
                <h1 class="page-title mb-0">${t("La Carte", "The Menu")}</h1>
            </div>
            ${!produits.length ? `<div class="text-center text-muted mt-40">
                    <p>${t("Aucun produit disponible pour le moment.", "No products available right now.")}</p>
                </div>` : `<div class="product-grid">
                    ${produits.map((p) => { const rupture = p.stock <= 0; return `<div class="product-card ${rupture ? "rupture" : ""}">
                            <div class="mb-10">
                                <div class="d-flex flex-between">
                                    <h3 class="mb-0 mt-0" style="font-size:1.1rem;">${h(p.nom)}</h3>
                                    ${rupture ? `<span class="rupture-badge">${t("ÉPUISÉ", "SOLD OUT")}</span>` : ""}
                                </div>
                                <p class="text-muted" style="font-size:0.85rem; line-height:1.2;">${h(p.description)}</p>
                            </div>
                            <div class="d-flex flex-between flex-center mt-10">
                                <span class="price-tag">${nf(p.prix)} €</span>
                                <button type="button" data-panier="${p.idProduit}" data-stock="${p.stock}" class="btn-primary btn-add-cart" aria-label="${h(t("Ajouter au panier : ", "Add to basket: ") + p.nom)}" ${rupture ? 'disabled style="background:#ccc; cursor:not-allowed;"' : ""}>+</button>
                            </div>
                        </div>`; }).join("")}
                </div>`}
        </div>
        <div id="cart-bar" class="floating-cart-bar ${nb > 0 ? "" : "hidden"}" data-aller="?module=panier">
            <div class="text-bold">${t("Voir mon panier", "View my basket")} <span id="cart-count" class="badge-count">${nb}</span></div>
            <div style="font-size:1.2rem;">🛒</div>
        </div>`;
  const vFormProduit = () => `<div style="margin-bottom:20px;"><a href="javascript:history.back()" class="btn-secondary">⬅ ${t("Retour", "Back")}</a></div>
            <h1 class="page-title">${t("Nouveau Produit", "New Product")}</h1>
            <div class="form-container form-container-center">
                <form method="POST" action="?module=produits&action=ajout">
                    <div><label>${t("Nom du produit", "Product name")}</label><input type="text" name="nom" required></div>
                    <div><label>Description</label><textarea name="description" style="width:100%; padding:10px;"></textarea></div>
                    <div><label>${t("Prix de vente (€)", "Selling price (€)")}</label><input type="number" step="0.01" name="prix" required></div>
                    <button type="submit" class="btn-primary" style="width:100%; margin-top:20px;">${t("Ajouter le produit", "Add product")}</button>
                </form>
            </div>`;
  const nbArticles = () => Object.values(SES().panier || {}).reduce((a, b) => a + b, 0);
  const PRODUITS = {
    liste() {
      const s = SES();
      if (s.id_association == null) return vers("?module=client&action=accueil");
      return vue(vCarte(T("produit").filter((p) => p.idAssociation == s.id_association && p.actif == 1).sort(triNom), nbArticles()));
    },
    form_ajout: () => vue(vFormProduit()),
    ajout(g, p) {
      const s = SES();
      if (s.id_role != 2) return mort(t("Accès interdit", "Access denied"));
      if (plein(p.nom) && plein(p.prix)) T("produit").push({ idProduit: nouvelId("produit", "idProduit"), idAssociation: s.id_association ?? 1, nom: p.nom, description: p.description ?? "", prix: arrondi(flt(p.prix)), stock: 0, actif: 1 });
      return vers("?module=produits");
    }
  };
  function ajouterAjax(id) {
    const p = produit(id);
    if (!p || p.actif == 0) return { success: false, message: t("Produit non disponible.", "Product not available.") };
    const s = SES(), deja = (s.panier || {})[id] || 0;
    if (deja + 1 > p.stock) return { success: false, message: t(`Stock insuffisant (restant : ${p.stock}).`, `Not enough stock (left: ${p.stock}).`) };
    s.panier = s.panier || {}; s.panier[id] = deja + 1;
    return { success: true, nb: nbArticles() };
  }
  const vPanier = (produits, total) => `<div class="form-container-center" style="max-width: 900px;">
            <h1 class="page-title">${t("Mon Panier", "My Basket")}</h1>
            ${!produits.length ? `<div class="text-center bg-muted mt-40" style="padding: 50px; border-radius: 10px;">
                    <p style="font-size: 1.2rem;">${t("Votre panier est vide.", "Your basket is empty.")}</p>
                    <a href="?module=produits" class="btn-primary mt-20">${t("Retourner à la carte", "Back to the menu")}</a>
                </div>` : `<div class="form-container">
                    <table class="table-standard">
                        <thead>
                            <tr>
                                <th>${t("Produit", "Product")}</th>
                                <th class="text-center">${t("Qté", "Qty")}</th>
                                <th class="text-right">Total</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${produits.map((p) => `<tr>
                                    <td>
                                        <div class="text-bold">${h(p.nom)}</div>
                                        <div class="text-muted" style="font-size:0.8rem;">${nf(p.prix)} € / ${t("u", "unit")}</div>
                                        <div class="text-muted" style="font-size:0.7rem;">${t("Stock dispo :", "In stock:")} ${p.stock}</div>
                                    </td>
                                    <td class="text-center">
                                        <div class="qty-selector m-auto">
                                            <a href="?module=panier&action=supprimer_produit&id_produit=${p.idProduit}" class="qty-btn" aria-label="${t("Retirer", "Remove")}">−</a>
                                            <span class="text-bold" style="font-size:1.1rem;">${p.quantite}</span>
                                            ${p.quantite < p.stock ? `<a href="?module=panier&action=ajouter&id_produit=${p.idProduit}" class="qty-btn" aria-label="${t("Un de plus", "One more")}">+</a>`
      : `<span class="qty-btn" style="color:#ccc; cursor:not-allowed;" title="${t("Stock maximum atteint", "Maximum stock reached")}">+</span>`}
                                        </div>
                                        ${p.quantite >= p.stock ? `<div class="text-danger text-bold mt-10" style="font-size:0.7rem;">${t("Max atteint", "Max reached")}</div>` : ""}
                                    </td>
                                    <td class="text-right text-bold">${nf(p.total_ligne)} €</td>
                                </tr>`).join("")}
                        </tbody>
                    </table>
                    <div class="text-right text-bold mt-30" style="font-size: 1.5rem;">
                        ${t("Total :", "Total:")} <span class="text-primary">${nf(total)} €</span>
                    </div>
                    <div class="d-flex flex-between flex-center mt-40">
                        <a href="?module=produits" class="btn-secondary">← ${t("Continuer mes achats", "Keep shopping")}</a>
                        <a href="?module=client&action=generer_paiement&montant=${phpFloat(total)}" class="btn-primary">💳 ${t("Payer (QR Code)", "Pay (QR code)")}</a>
                    </div>
                </div>`}
        </div>`;
  const PANIER = {
    ajouter(g) { if (plein(g.id_produit)) { const s = SES(); s.panier = s.panier || {}; s.panier[g.id_produit] = (s.panier[g.id_produit] || 0) + 1; } return vers("?module=panier"); },
    supprimer_produit(g) { const s = SES(); if (g.id_produit != null && s.panier && Object.hasOwn(s.panier, g.id_produit)) delete s.panier[g.id_produit]; return vers("?module=panier"); },
    afficher_panier() {
      const panier = SES().panier || {};
      const lignes = T("produit").filter((p) => Object.hasOwn(panier, p.idProduit)).map((p) => ({ ...p, quantite: panier[p.idProduit], total_ligne: p.prix * panier[p.idProduit] }));
      return vue(vPanier(lignes, lignes.reduce((m, l) => m + l.total_ligne, 0)));
    }
  };

  /* ------------------------------------------------ Les associations (mod_associations) */
  const vAssociations = (liste) => `
        <h1 class="page-title">${t("Nos Associations", "Our Clubs")}</h1>
        <p class="page-subtitle">${t("Découvrez la vie associative du campus", "Discover club life on campus")}</p>
        <div class="features-grid" style="justify-content: center;">
            ${liste.map((a) => `<div class="feature-card text-center" style="border-bottom: 4px solid var(--primary-color);">
                    <div class="mb-20" style="font-size: 3rem;">🏛️</div>
                    <h2 class="mt-10 mb-20" style="color: var(--text-color);">${h(a.nom)}</h2>
                    <div class="text-muted mb-20" style="font-size: 0.9rem;">
                        📅 ${t("Créée le :", "Founded on:")}
                        <strong class="text-bold">${a.date_creation ? jour(a.date_creation) : t("Date inconnue", "Unknown date")}</strong>
                    </div>
                    <a href="?module=produits" class="btn-primary w-100">${t("Voir la carte", "See the menu")}</a>
                </div>`).join("")}
        </div>
        ${!liste.length ? `<div class="text-center text-muted mt-40"><p>${t("Aucune association n'est enregistrée pour le moment.", "No club has been registered yet.")}</p></div>` : ""}`;

  /* ------------------------------------------------ Espace barman (mod_barman) */
  const vSucces = (msg) => `<div class='alert alert-info'>${msg}</div><a href='javascript:history.back()' class='btn-secondary'>${t("Retour", "Back")}</a>`;
  const vPertes = (produits, nomAsso) => `
        <div class="d-flex flex-between flex-center mb-20">
            <a href="?module=barman" class="btn-secondary">⬅ ${t("Retour", "Back")}</a>
            <a href="?module=barman&action=voir_historique" class="btn-secondary">📜 ${t("Historique Inventaires", "Inventory History")}</a>
        </div>
        <h1 class="page-title">${t("Déclaration de Pertes :", "Loss Report:")} <span class="text-primary">${h(nomAsso)}</span></h1>
        <form method="POST" action="?module=barman&action=valider_pertes">
            <div class="form-container w-100">
                <table class="table-standard table-barman w-100">
                    <thead>
                        <tr>
                            <th>${t("Disponibilité", "Availability")}</th>
                            <th>${t("Produit", "Product")}</th>
                            <th class="info text-center">Stock Info</th>
                            <th class="danger text-center">${t("Casse du jour", "Today's breakage")}</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${produits.map((p) => { const actif = p.actif == 1; return `<tr style="${!actif ? "background:#f0f0f0; color:#999;" : ""}">
                            <td><a href="?module=barman&action=toggle_produit&id=${p.idProduit}" class="status-tag ${actif ? "status-active" : "status-inactive"}">${actif ? t("🟢 EN VENTE", "🟢 ON SALE") : t("⚫ DÉSACTIVÉ", "⚫ DISABLED")}</a></td>
                            <td class="text-bold">${h(p.nom)}</td>
                            <td class="text-center" style="font-family:monospace; font-size:1.1rem;">${p.dernier_stock_connu !== null ? p.dernier_stock_connu : '<span class="text-muted">?</span>'}</td>
                            <td class="text-center"><input type="number" min="0" name="pertes[${p.idProduit}]" placeholder="0" aria-label="${h(t("Casse du jour : ", "Today's breakage: ") + p.nom)}" style="width:80px; text-align:center; border:2px solid var(--danger); color:var(--danger); font-weight:bold;"></td>
                        </tr>`; }).join("")}
                    </tbody>
                </table>
                <div class="text-right mt-30">
                    <button type="submit" class="btn-danger" style="padding:15px 30px; font-size:1.1rem;">🚨 ${t("Enregistrer les Pertes", "Save Losses")}</button>
                </div>
            </div>
        </form>`;
  const vHistoInventaires = (liste) => `
        <div class="mb-20"><a href="?module=barman&action=saisie_pertes" class="btn-secondary">⬅ ${t("Retour", "Back")}</a></div>
        <h1 class="page-title">${t("Historique Inventaires", "Inventory History")}</h1>
        <div class="form-container">
            ${!liste.length ? `<p class="text-muted">${t("Aucun historique disponible.", "No history available.")}</p>` : `<table class="table-standard w-100">
                    ${liste.map((x) => `<tr>
                        <td>📅 ${jour(x.date)}</td>
                        <td>${t("Par", "By")} <strong class="text-bold">${h(x.prenom + " " + x.nom)}</strong></td>
                        <td class="text-right"><a href="?module=barman&action=details_historique&id=${x.idInventaire}" style="color:#2980b9;">${t("Voir le contenu", "See contents")}</a></td>
                    </tr>`).join("")}
                </table>`}
        </div>`;
  const vDetailsHisto = (lignes) => `
        <div class="mb-20"><a href="?module=barman&action=voir_historique" class="btn-secondary">⬅ ${t("Retour Liste", "Back to list")}</a></div>
        <div class="form-container">
            <h3>${t("Détail Inventaire", "Inventory Details")}</h3>
            <table class="table-standard w-100">
                <thead><tr><th>${t("Produit", "Product")}</th><th>${t("Quantité", "Quantity")}</th></tr></thead>
                ${lignes.map((l) => `<tr><td>${h(l.nom)}</td><td class="text-bold">${l.quantite}</td></tr>`).join("")}
            </table>
        </div>`;
  const vBarman = (clients, nomAsso) => `
        <div class="d-flex flex-between flex-center mb-20">
            <h1 class="page-title mb-0">${t("Espace Barman :", "Bartender Area:")} <span class="text-primary">${h(nomAsso)}</span></h1>
            <div class="d-flex gap-10">
                <a href="?module=barman&action=saisie_pertes" class="btn-primary" style="background:#e67e22; border-color:#d35400;">📋 ${t("Pertes & Gestion", "Losses & Stock")}</a>
                <a href="?module=barman&action=scan" class="btn-primary">📷 ${t("Scanner Code", "Scan Code")}</a>
                <a href="?module=barman&action=choisir_asso" class="btn-secondary">${t("Changer d'asso", "Change club")}</a>
            </div>
        </div>
        <div class="form-container m-auto" style="max-width:800px;">
            <h3 class="mb-15">${t("Nouvelle Vente Directe", "New Direct Sale")}</h3>
            <form method="POST" action="?module=barman&action=selectionner_client" class="d-flex gap-10 mb-20">
                <input type="text" name="recherche" placeholder="${t("Rechercher un étudiant...", "Search for a student...")}" aria-label="${t("Rechercher un étudiant", "Search for a student")}" style="flex:1;">
                <button type="submit" class="btn-secondary">${t("Rechercher", "Search")}</button>
            </form>
            ${!clients.length ? `<p class="text-center text-muted" style="padding:20px;">${t("Aucun étudiant trouvé.", "No student found.")}</p>` : `<table class="table-standard w-100">
                    <thead>
                        <tr>
                            <th>${t("Étudiant", "Student")}</th>
                            <th class="text-center">${t("Solde", "Balance")}</th>
                            <th class="text-right">Action</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${clients.map((c) => `<tr>
                            <td><div class="text-bold">${h(c.nom + " " + c.prenom)}</div></td>
                            <td class="text-center"><span class="text-bold" style="color: ${c.solde < 5 ? "var(--danger)" : "var(--success)"};">${nf(c.solde)} €</span></td>
                            <td class="text-right">
                                <form method="POST" action="?module=barman&action=nouvelle_commande">
                                    <input type="hidden" name="id_client" value="${c.idUser}">
                                    <button type="submit" class="btn-primary" style="padding:8px 15px;">${t("Sélectionner", "Select")}</button>
                                </form>
                            </td>
                        </tr>`).join("")}
                    </tbody>
                </table>`}
        </div>` + aide(t("« Sélectionner » prépare une commande pour un étudiant : il reçoit une demande de paiement à accepter. « Scanner Code » encaisse un panier payé par code QR.", "“Select” prepares an order for a student, who gets a payment request to accept. “Scan Code” takes payment for a basket paid by QR code."));
  const vChoixCaisse = (assos) => `
        <h1 class="page-title">${t("Sélection de votre Association", "Choose your Club")}</h1>
        <div class="features-grid mt-30">
            ${assos.map((a) => `<div class="feature-card text-center">
                    <div style="font-size:2rem;">🏛️</div>
                    <h3 class="mt-10 mb-10">${h(a.nom)}</h3>
                    <a href="?module=barman&action=fixer_asso&id_asso=${a.idAssociation}&nom_asso=${encodeURIComponent(a.nom)}" class="btn-primary">${t("Ouvrir la caisse", "Open the till")}</a>
                </div>`).join("")}
        </div>`;
  const vCommande = (c, produits) => `
              <h1 class="page-title">${t("Vente :", "Sale:")} ${h(c.prenom + " " + c.nom)}</h1>
              <div class="d-flex flex-between flex-center mb-30 text-white" style="background:var(--text-color); padding:20px; border-radius:10px;">
                  <div>
                      <span style="opacity:0.8;">${t("Solde disponible :", "Available balance:")}</span>
                      <span class="text-bold text-primary" style="font-size:1.4rem; margin-left:10px;">${nf(c.solde)} €</span>
                  </div>
              </div>
              <form method="POST" action="?module=barman&action=valider_commande">
                  <input type="hidden" name="id_client" value="${c.idUser}">
                  <div class="features-grid">
                      ${produits.map((p) => `<div class="feature-card" style="padding:20px; opacity: ${p.stock <= 0 ? "0.5" : "1"};">
                          <h4 class="mt-0 mb-10">${h(p.nom)}</h4>
                          <div class="d-flex flex-between mb-10">
                              <span class="text-primary text-bold">${nf(p.prix)} €</span>
                              <span class="text-bold" style="color:${p.stock < 3 ? "var(--danger)" : "var(--success)"}; font-size:0.9rem;">Stock: ${p.stock}</span>
                          </div>
                          <input type="number" name="qte[${p.idProduit}]" value="0" min="0" max="${p.stock}" aria-label="${h(t("Quantité : ", "Quantity: ") + p.nom)}" style="width:100%; text-align:center; font-size:1.2rem;" ${p.stock <= 0 ? "disabled" : ""}>
                      </div>`).join("")}
                  </div>
                  <div class="text-center mt-40" style="padding:20px; border-top: 1px solid #eee;">
                      <button type="submit" class="btn-primary" style="font-size:1.3rem; padding:18px 60px;">💰 ${t("Valider et Encaisser", "Confirm and Charge")}</button>
                      <div class="mt-20">
                          <a href="?module=barman" class="text-muted" style="text-decoration: underline;">${t("Annuler la vente", "Cancel the sale")}</a>
                      </div>
                  </div>
              </form>`;
  const vScanner = (erreur) => {
    const c = S.codes.find((x) => x.idAsso == SES().id_asso_barman && !codePaye(x)), qui = c && nomComplet(user(c.idUser));
    return `
        <h1 class="page-title">${t("Paiement QR Code", "QR Code Payment")}</h1>
        <div class="form-container form-container-center qr-container">
            ${erreur ? `<div class="alert alert-error">${h(erreur)}</div>` : ""}
            <form method="POST" action="?module=barman&action=traiter_code">
                <input type="text" name="code_paiement" placeholder="Code..." aria-label="${t("Code de paiement", "Payment code")}" style="font-size: 1.6rem; text-align: center; width:100%; margin-bottom:20px;" required autofocus>
                <button type="submit" class="btn-primary w-100">${t("Valider", "Confirm")}</button>
            </form>
            <br><a href="?module=barman">${t("Retour", "Back")}</a>
        </div>` + (c ? aide(t(`Code affiché chez ${h(qui)} : <code>${h(c.code)}</code>`, `Code on ${h(qui)}'s screen: <code>${h(c.code)}</code>`), `<button type="button" data-code="${h(c.code)}">${t("Utiliser ce code", "Use this code")}</button>`)
      : aide(t("Un client obtient son code depuis son panier, avec « Payer (QR Code) ».", "A customer gets a code from their basket, with “Pay (QR code)”.")));
  };
  const vAttente = (id, client) => `<div class="text-center" style="padding: 50px;">
            <h2>⏳ ${t("En attente du client...", "Waiting for the customer...")}</h2>
            <div id="status-box" style="margin: 20px; padding: 20px; border: 2px dashed #ccc;">${t("En attente", "Pending")}</div>
            <a href="?module=barman" class="btn-secondary">${t("Annuler", "Cancel")}</a>
        </div>` + (client ? aide(t(`${h(nomComplet(client))} doit accepter ou refuser : passez sur son compte, puis ouvrez la cloche 🔔.`, `${h(nomComplet(client))} has to accept or decline: switch to their account, then open the bell 🔔.`),
      boutonCompte(client.idUser, "?module=client", t(`Passer sur le compte de ${h(nomComplet(client))}`, `Switch to ${h(nomComplet(client))}'s account`))) : "");

  function validerCode(code, idBarman) {
    const d = code.split("-");
    if (d.length < 5) return t("Code invalide.", "Invalid code.");
    const idUser = int(d[0]), idAsso = int(d[1]), chaine = d[4];
    if (idAsso != SES().id_asso_barman) return t("Association incorrecte.", "Wrong club.");
    const panier = {};
    if (chaine !== "") chaine.split(",").forEach((x) => { const q = x.split(":"); if (q.length === 2) panier[int(q[0])] = int(q[1]); });
    if (!Object.keys(panier).length) return t("Panier vide.", "Empty basket.");
    /* Comme la transaction d'origine : on vérifie tout avant de toucher à quoi que ce soit */
    let total = 0; const lignes = [];
    for (const [id, q] of Object.entries(panier)) {
      const p = produit(id);
      if (!p) return t("Erreur : Produit inconnu.", "Error: Unknown product.");
      if (p.stock < q) return t(`Erreur : Stock insuffisant: ${p.nom}`, `Error: Not enough stock: ${p.nom}`);
      total += p.prix * q; lignes.push([p, q]);
    }
    const l = lien(idUser, idAsso);
    if (!l || l.solde < total) return t("Erreur : Solde insuffisant.", "Error: Not enough balance.");
    l.solde = arrondi(l.solde - total);
    const idVente = nouvelId("vente", "idVente");
    T("vente").push({ idVente, idCompte: idUser, idBarman, date: maintenant(), idAssociation: idAsso, prixTotal: arrondi(total) });
    lignes.forEach(([p, q]) => { T("avoir").push({ idVente, idProduit: p.idProduit, quantite: q, prixAuMomentDeLaVente: p.prix }); p.stock -= q; });
    return true;
  }
  const derniereQuantite = (idProduit) => {
    const l = T("posseder").filter((x) => x.idProduit == idProduit).map((x) => ({ ...x, date: T("inventaire").find((i) => i.idInventaire == x.idInventaire)?.date })).filter((x) => x.date)
      .sort((a, b) => b.date.localeCompare(a.date) || b.idInventaire - a.idInventaire)[0];
    return l ? l.quantite : null;
  };
  const inventaires = (idAsso) => T("inventaire").filter((i) => i.idAssociation == idAsso && user(i.idGestionnaire)).sort((a, b) => b.date.localeCompare(a.date) || b.idInventaire - a.idInventaire)
    .map((i) => ({ ...i, nom: user(i.idGestionnaire).nom, prenom: user(i.idGestionnaire).prenom }));
  const exigeBarman = (suite) => (g, p) => (SES().id_role != 4 ? mort(t("Accès interdit.", "Access denied.")) : suite(g, p));
  const BARMAN = {
    saisie_pertes: exigeBarman(() => {
      const s = SES();
      if (s.id_asso_barman == null) return BARMAN.choisir_asso();
      return vue(vPertes(T("produit").filter((p) => p.idAssociation == s.id_asso_barman).sort(triNom).map((p) => ({ ...p, dernier_stock_connu: p.stock ?? derniereQuantite(p.idProduit) ?? 0 })), s.nom_asso_barman));
    }),
    toggle_produit: exigeBarman((g) => { if (plein(g.id)) { const p = produit(g.id); if (p) p.actif = p.actif == 1 ? 0 : 1; } return vers("?module=barman&action=saisie_pertes"); }),
    valider_pertes: exigeBarman((g, p) => {
      const donnees = Object.entries(p.pertes || {}).filter(([, v]) => flt(v) > 0);
      if (!donnees.length) return vers("?module=barman&action=saisie_pertes");
      donnees.forEach(([id, v]) => {
        const q = int(v); if (q <= 0) return;
        T("releve_journalier").push({ date: maintenant(), idBarman: SES().id_utilisateur, idProduit: int(id), pertes: q });
        const x = produit(id); if (x) x.stock -= q;
      });
      return vue(vSucces(t("Pertes enregistrées avec succès.", "Losses saved.")));
    }),
    voir_historique: exigeBarman(() => vue(vHistoInventaires(inventaires(SES().id_asso_barman).slice(0, 20)))),
    details_historique: exigeBarman((g) => vue(vDetailsHisto(T("posseder").filter((x) => x.idInventaire == int(g.id)).map((x) => ({ nom: produit(x.idProduit)?.nom ?? "", quantite: x.quantite }))))),
    tableau_bord: exigeBarman((g, p) => {
      const s = SES();
      if (s.id_asso_barman == null) return BARMAN.choisir_asso();
      const r = sansAccents(p.recherche ?? "");
      const clients = T("associer").filter((a) => a.idAssociation == s.id_asso_barman).map((a) => ({ ...user(a.idUser), solde: a.solde })).filter((u) => sansAccents(u.nom).includes(r) || sansAccents(u.prenom).includes(r));
      return vue(vBarman(clients, s.nom_asso_barman));
    }),
    choisir_asso: exigeBarman(() => vue(vChoixCaisse(T("associer").filter((a) => a.idUser == SES().id_utilisateur && a.idRole == 4).map((a) => ({ idAssociation: a.idAssociation, nom: asso(a.idAssociation).nom }))))),
    fixer_asso: exigeBarman((g) => {
      if (g.id_asso == null) return vers("?module=barman");
      const s = SES(); s.id_asso_barman = int(g.id_asso); s.nom_asso_barman = g.nom_asso ?? null;
      return vers("?module=barman&action=tableau_bord");
    }),
    scan: exigeBarman(() => vue(vScanner())),
    traiter_code: exigeBarman((g, p) => {
      const code = String(p.code_paiement ?? ""), r = validerCode(code, SES().id_utilisateur);
      if (r !== true) return vue(vScanner(r));
      const client = user(int(code.split("-")[0]));
      return vue(vSucces(t("Paiement validé !", "Payment approved!")) + (client ? aide(t(`Le code de ${h(nomComplet(client))} est encaissé : sa page passe toute seule à l'historique.`, `${h(nomComplet(client))}'s code has been charged: their page moves to the history on its own.`),
        boutonCompte(client.idUser, "", t(`Passer sur le compte de ${h(nomComplet(client))}`, `Switch to ${h(nomComplet(client))}'s account`))) : ""));
    }),
    selectionner_client: (g, p) => BARMAN.tableau_bord(g, p),
    nouvelle_commande: exigeBarman((g, p) => {
      const u = user(int(p.id_client)), a = u && premiereAsso(u.idUser);
      if (!u || !a) return vers("?module=barman");
      return vue(vCommande({ idUser: u.idUser, nom: u.nom, prenom: u.prenom, solde: a.solde }, T("produit").filter((x) => x.idAssociation == SES().id_asso_barman && x.actif == 1).sort(triNom)));
    }),
    valider_commande: exigeBarman((g, p) => {
      const client = user(int(p.id_client));
      if (!client) return vers("?module=barman");
      const total = arrondi(Object.entries(p.qte || {}).filter(([, q]) => flt(q) > 0).reduce((m, [id, q]) => m + (produit(id)?.prix ?? 0) * flt(q), 0));
      const id_paiement = nouvelId("paiements_attente", "id_paiement");
      T("paiements_attente").push({ id_paiement, id_client: client.idUser, idAssociation: SES().id_asso_barman, montant: total, statut: "en_attente", description: "Commande Bar" });
      return vue(vAttente(id_paiement, client), ["attenteBarman", id_paiement]);
    })
  };

  /* ------------------------------------------------ Administration et gestion des stocks (mod_gestion) */
  const retourVers = (action, texte = t("Retour", "Back")) => `<div style="margin-bottom:20px;"><a href="?module=gestion&action=${action}" class="btn-secondary">⬅ ${texte}</a></div>`;
  const vSuccesGestion = () => `<div class='alert alert-info'>${t("Opération réussie.", "Done.")}</div><a href='javascript:history.back()' class='btn-secondary'>${t("Retour", "Back")}</a>`;
  const carte = (couleur, titre, texte, url, bouton, primaire) => `<div class="feature-card" style="border-top: 4px solid ${couleur};">
                <h3>${titre}</h3>
                <p>${texte}</p>
                <a href="${url}" class="${primaire ? "btn-primary" : "btn-secondary"}">${bouton}</a>
            </div>`;
  const vAdmin = () => `
        <h1 class="page-title">Administration</h1>
        <div class="features-grid">
            ${carte("var(--primary-color)", `👥 ${t("Utilisateurs", "Users")}`, t("Gestion comptes & rôles.", "Accounts & roles."), "?module=gestion&action=liste_utilisateurs", t("Gérer", "Manage"), true)}
            ${carte("#34495e", `🏛️ ${t("Associations", "Clubs")}`, t("Création & Paramètres.", "Creation & settings."), "?module=gestion&action=gerer_assos", t("Gérer", "Manage"))}
            ${carte("#27ae60", `📦 ${t("Espace Gestionnaire", "Manager Area")}`, t("Stocks, Achats, Pertes...", "Stock, purchases, losses..."), "?module=gestion&action=dashboard_gestionnaire", t("Accéder", "Open"))}
            ${carte("#e74c3c", `🔒 ${t("Sécurité", "Security")}`, t("Mots de passe.", "Passwords."), "?module=gestion&action=securite", t("Paramètres", "Settings"))}
        </div>`;
  const vGestionnaire = (historique) => `
     <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:30px;">
         <h1 class="page-title" style="margin:0;">${t("Espace Gestionnaire", "Manager Area")}</h1>
         ${SES().id_role == 1 ? `<a href="?module=gestion&action=dashboard_admin" class="btn-secondary">⬅ Admin</a>` : ""}
     </div>
     <div class="features-grid" style="margin-bottom:40px;">
         ${carte("#f1c40f", `➕ ${t("Nouveauté", "New Item")}`, t("Créer un nouveau produit.", "Create a new product."), "?module=produits&action=form_ajout", t("Créer", "Create"), true)}
         ${carte("#27ae60", `📦 ${t("Inventaire", "Inventory")}`, t("Vérifier les stocks.", "Check the stock."), "?module=gestion&action=inventaire", t("Nouveau", "New"), true)}
         ${carte("#2980b9", `📥 ${t("Achats", "Purchases")}`, t("Saisir entrée stock.", "Record incoming stock."), "?module=gestion&action=achat_stock", t("Saisir", "Record"))}
         ${carte("#8e44ad", "💰 Finance", t("Trésorerie & Pertes.", "Cash flow & losses."), "?module=gestion&action=rapport_tresorerie", t("Rapports", "Reports"))}
         ${carte("#e67e22", `🚚 ${t("Fournisseurs", "Suppliers")}`, t("Carnet d'adresses.", "Address book."), "?module=gestion&action=gerer_fournisseurs", t("Gérer", "Manage"))}
     </div>
     <div class="form-container">
         <h3>📜 ${t("Historique Inventaires", "Inventory History")}</h3>
         ${!historique.length ? `<p>${t("Aucun inventaire.", "No inventory yet.")}</p>` : `<table class="table-standard">
             ${historique.map((x) => `<tr>
                 <td>${jour(x.date)}</td>
                 <td>${h(x.prenom + " " + x.nom)}</td>
                 <td><a href="?module=gestion&action=details_inventaire&id=${x.idInventaire}">${t("Voir", "View")}</a></td>
             </tr>`).join("")}
         </table>`}
     </div>`;
  const vGestionAssos = (assos) => `${retourVers("dashboard_admin")}
        <h1 class="page-title">${t("Gestion des Associations", "Club Management")}</h1>
        <div class="form-container">
            <h3>${t("Ajouter une association", "Add a club")}</h3>
            <form method="POST" action="?module=gestion&action=ajout_asso" style="display:flex; gap:10px; align-items:flex-end;">
                <div style="flex:1;"><label>${t("Nom", "Name")}</label><input type="text" name="nom" required></div>
                <div><label>${t("Date Création", "Founded")}</label><input type="date" name="date_creation" value="${aujourdhui()}"></div>
                <button type="submit" class="btn-primary" style="margin-bottom:15px;">${t("Créer", "Create")}</button>
            </form>
        </div>
        <div class="form-container" style="margin-top:20px;">
            <table class="table-standard">
                <thead><tr><th>ID</th><th>${t("Nom", "Name")}</th><th>${t("Date Création", "Founded")}</th></tr></thead>
                ${assos.map((a) => `<tr>
                    <td>#${a.idAssociation}</td>
                    <td style="font-weight:bold;">${h(a.nom)}</td>
                    <td>${a.date_creation ? jour(a.date_creation) : "-"}</td>
                </tr>`).join("")}
            </table>
        </div>`;
  const vFournisseurs = (liste) => `${retourVers("dashboard_gestionnaire")}
        <h1 class="page-title">${t("Fournisseurs", "Suppliers")}</h1>
        <div class="form-container">
            <form method="POST" action="?module=gestion&action=ajout_fournisseur" style="display:flex; gap:10px; align-items:flex-end; flex-wrap:wrap;">
                <div style="flex:1; min-width:200px;"><label>${t("Nom", "Name")}</label><input type="text" name="nom" required></div>
                <div style="flex:1; min-width:200px;"><label>${t("Adresse", "Address")}</label><input type="text" name="adresse"></div>
                <div style="flex:1; min-width:150px;"><label>${t("Téléphone", "Phone")}</label><input type="text" name="telephone"></div>
                <div style="flex:1; min-width:200px;"><label>Email</label><input type="email" name="email"></div>
                <button type="submit" class="btn-primary" style="margin-bottom:15px;">${t("Ajouter", "Add")}</button>
            </form>
        </div>
        <div class="form-container" style="margin-top:20px;">
            <table class="table-standard">
                <thead><tr><th>${t("Nom", "Name")}</th><th>Contact</th><th>Action</th></tr></thead>
                ${liste.map((f) => `<tr>
                    <td>${h(f.nom)}</td>
                    <td>${h(f.telephone + " " + f.email)}</td>
                    <td><a href="?module=gestion&action=suppression_fournisseur&id=${f.idFournisseur}" class="btn-danger" style="padding:5px 10px; font-size:0.8rem;">${t("Supprimer", "Delete")}</a></td>
                </tr>`).join("")}
            </table>
        </div>`;
  const vUtilisateurs = (liste, roles) => `${retourVers("dashboard_admin")}
        <h1 class="page-title">${t("Utilisateurs & Comptes", "Users & Accounts")}</h1>
        <div class="form-container">
            <table class="table-standard">
                <thead><tr><th>${t("Nom", "Name")}</th><th>${t("Solde", "Balance")}</th><th>${t("Rôle", "Role")}</th><th>${t("Ajuster Solde", "Set Balance")}</th></tr></thead>
                ${liste.map((u) => `<tr>
                    <td>${h(u.nom + " " + u.prenom)}</td>
                    <td style="font-weight:bold;">${nf(u.solde)} €</td>
                    <td>
                        <form method="POST" action="?module=gestion&action=modifier_role" style="display:inline;">
                            <input type="hidden" name="id_user" value="${u.idUser}">
                            <select name="id_role" data-soumettre aria-label="${h(t("Rôle de ", "Role of ") + u.prenom + " " + u.nom)}" style="margin:0;">
                                ${roles.map((r) => `<option value="${r.idRole}" ${r.idRole == u.idRole ? "selected" : ""}>${h(r.nomRole)}</option>`).join("")}
                            </select>
                        </form>
                    </td>
                    <td>
                        <form method="POST" action="?module=gestion&action=ajuster_solde" style="display:flex; gap:5px;">
                            <input type="hidden" name="id_user" value="${u.idUser}">
                            <input type="number" step="0.01" name="nouveau_solde" aria-label="${h(t("Nouveau solde de ", "New balance for ") + u.prenom + " " + u.nom)}" style="width:80px; margin:0;">
                            <button type="submit" class="btn-secondary" style="padding:5px 10px;">OK</button>
                        </form>
                    </td>
                </tr>`).join("")}
            </table>
        </div>`;
  const vTresorerie = (r) => `${retourVers("dashboard_gestionnaire")}
        <h1 class="page-title">${t("Trésorerie", "Cash Flow")}</h1>
        <div style="margin-bottom:20px;">
            <a href="?module=gestion&action=rapport_pertes" class="btn-danger">${t("Voir rapport des PERTES", "See the LOSSES report")}</a>
        </div>
        <div class="form-container" style="text-align:center; margin-bottom:20px;">
            <h2>${t("CA Total:", "Total revenue:")} ${nf(r.ca_total)} €</h2>
        </div>
        <div class="form-container">
            <h3>${t("Ventes par produit", "Sales by product")}</h3>
            <table class="table-standard">
                <thead><tr><th>${t("Produit", "Product")}</th><th>Volume</th><th>${t("Recette", "Revenue")}</th></tr></thead>
                ${r.ventes_produits.map((p) => `<tr><td>${h(p.nom)}</td><td>${p.volume_ventes}</td><td>${nf(p.ca_produit)} €</td></tr>`).join("")}
            </table>
        </div>`;
  const vRapportPertes = (pertes) => `${retourVers("rapport_tresorerie", t("Retour Trésorerie", "Back to Cash Flow"))}
        <h1 class="page-title" style="color:#c0392b;">${t("Pertes & Vols", "Losses & Theft")}</h1>
        ${!pertes.length ? `<div class="alert alert-info">${t("Aucune perte détectée.", "No losses found.")}</div>` : `<div class="form-container">
            <table class="table-standard">
                <thead><tr style="background:#ffebee; color:red;"><th>${t("Produit", "Product")}</th><th>${t("Ecart Stock", "Stock Gap")}</th><th>${t("Perte € Estimée", "Estimated Loss (€)")}</th></tr></thead>
                ${pertes.map((p) => `<tr><td>${h(p.nom)}</td><td>${p.ecart}</td><td>${nf(p.perte_estimee)} €</td></tr>`).join("")}
            </table>
        </div>`}`;
  const vInventaire = (produits) => `<div style="margin-bottom:20px;"><a href="?module=gestion&action=dashboard_gestionnaire" class="btn-secondary">${t("Annuler", "Cancel")}</a></div>
        <h1 class="page-title">${t("Saisie Inventaire", "Stock Count")}</h1>
        <form method="POST" action="?module=gestion&action=valider_inventaire">
            <div class="form-container">
                <label for="date-inventaire">${t("Date :", "Date:")}</label> <input type="date" id="date-inventaire" name="date_inventaire" value="${aujourdhui()}">
                <table class="table-standard" style="margin-top:15px;">
                    <thead><tr><th>${t("Produit", "Product")}</th><th>${t("Théorique", "Expected")}</th><th>${t("Réel", "Actual")}</th></tr></thead>
                    ${produits.map((p) => { const theo = p.total_achete - p.total_vendu; return `<tr>
                        <td>${h(p.nom)}</td>
                        <td>${theo}</td>
                        <td><input type="number" name="stock[${p.idProduit}]" value="${theo}" aria-label="${h(t("Réel : ", "Actual: ") + p.nom)}" style="width:80px;"></td>
                    </tr>`; }).join("")}
                </table>
                <button type="submit" class="btn-primary" style="margin-top:15px;">${t("Valider", "Confirm")}</button>
            </div>
        </form>`;
  const vDetailsInventaire = (infos, lignes) => `${retourVers("dashboard_gestionnaire")}
        <div class="form-container">
            <h2>${t("Détails Inventaire du", "Inventory of")} ${jour(infos.date)}</h2>
            <table class="table-standard">
                <thead><tr><th>${t("Produit", "Product")}</th><th>${t("Quantité", "Quantity")}</th></tr></thead>
                ${lignes.map((l) => `<tr><td>${h(l.nom)}</td><td>${l.quantite}</td></tr>`).join("")}
            </table>
        </div>`;
  const vAchat = (produits, fournisseurs) => `<div style="margin-bottom:20px;"><a href="javascript:history.back()" class="btn-secondary">⬅ ${t("Retour", "Back")}</a></div>
            <h1 class="page-title">${t("Saisir un Achat Fournisseur", "Record a Supplier Purchase")}</h1>
            <div class="form-container">
                <form method="POST" action="?module=gestion&action=valider_achat">
                    <label>${t("Fournisseur", "Supplier")}</label>
                    <select name="id_fournisseur" required>
                        <option value="">${t("-- Choisir le fournisseur --", "-- Choose the supplier --")}</option>
                        ${fournisseurs.map((f) => `<option value="${f.idFournisseur}">${h(f.nom)}</option>`).join("")}
                    </select>
                    <label>${t("Produit", "Product")}</label>
                    <select name="id_produit" required>
                        ${produits.map((p) => `<option value="${p.idProduit}">${h(p.nom)}</option>`).join("")}
                    </select>
                    <div style="display:flex; gap:20px;">
                        <div style="flex:1;">
                            <label>${t("Quantité", "Quantity")}</label>
                            <input type="number" name="quantite" required min="1">
                        </div>
                        <div style="flex:1;">
                            <label>${t("Coût Total (€)", "Total Cost (€)")}</label>
                            <input type="number" step="0.01" name="prix_achat" required min="0">
                        </div>
                    </div>
                    <button type="submit" class="btn-primary" style="width:100%; margin-top:20px;">${t("Enregistrer la facture", "Save the invoice")}</button>
                </form>
            </div>`;
  const vSecurite = () => `${retourVers("dashboard_admin")}
        <h1 class="page-title">${t("Sécurité", "Security")}</h1>
        <div class="form-container">
            <h3>${t("Changer Mot de Passe Utilisateur", "Change a User's Password")}</h3>
            <form method="POST" action="?module=gestion&action=valider_mdp">
                <label>${t("ID Utilisateur", "User ID")}</label><input type="number" name="id_user" required>
                <label>${t("Nouveau MDP", "New password")}</label><input type="password" name="nouveau_mdp" required>
                <button type="submit" class="btn-danger">${t("Changer", "Change")}</button>
            </form>
        </div>`;

  const idAssoGestion = () => SES().id_association ?? 1;
  const produitsAvecStock = () => T("produit").filter((p) => p.idAssociation == idAssoGestion()).sort(triNom).map((p) => ({
    idProduit: p.idProduit, nom: p.nom, prix: p.prix,
    total_achete: somme(T("stocker").filter((s) => s.idProduit == p.idProduit), "quantite"),
    total_vendu: somme(T("avoir").filter((a) => a.idProduit == p.idProduit), "quantite")
  }));
  const exigeStock = (suite) => (g, p) => { const r = SES().id_role; return r != 1 && r != 2 ? mort(t("Interdit", "Forbidden")) : suite(g, p); };
  const exigeAdmin = (suite) => (g, p) => (SES().id_role != 1 ? mort("Admin only") : suite(g, p));
  const GESTION = {
    dashboard_admin: exigeAdmin(() => vue(vAdmin())),
    gerer_assos: exigeAdmin(() => vue(vGestionAssos(assosTriees()))),
    ajout_asso: exigeAdmin((g, p) => {
      if (plein(p.nom)) T("association").push({ idAssociation: nouvelId("association", "idAssociation"), nom: p.nom, date_creation: plein(p.date_creation) ? p.date_creation : aujourdhui() });
      return vers("?module=gestion&action=gerer_assos");
    }),
    liste_utilisateurs: exigeAdmin(() => vue(vUtilisateurs(T("associer").filter((a) => a.idAssociation == idAssoGestion() && user(a.idUser))
      .map((a) => ({ ...user(a.idUser), idRole: a.idRole, solde: a.solde })).sort(triNom), T("role")))),
    modifier_role: exigeAdmin((g, p) => {
      if (p.id_user != null && p.id_user != SES().id_utilisateur) { const l = lien(p.id_user, idAssoGestion()); if (l) l.idRole = int(p.id_role); }
      return vers("?module=gestion&action=liste_utilisateurs");
    }),
    ajuster_solde: exigeAdmin((g, p) => {
      if (p.id_user != null && p.nouveau_solde !== undefined && p.nouveau_solde !== "") { const l = lien(p.id_user, idAssoGestion()); if (l) l.solde = arrondi(flt(p.nouveau_solde)); }
      return vers("?module=gestion&action=liste_utilisateurs");
    }),
    securite: exigeAdmin(() => vue(vSecurite())),
    valider_mdp: exigeAdmin((g, p) => { if (plein(p.id_user)) { const u = user(p.id_user); if (u) u.motDePasse = empreinte(p.nouveau_mdp ?? ""); } return vue(vSuccesGestion()); }),
    dashboard_gestionnaire: exigeStock(() => vue(vGestionnaire(inventaires(idAssoGestion())))),
    achat_stock: exigeStock(() => vue(vAchat(produitsAvecStock(), T("fournisseur").slice().sort(triNom)))),
    valider_achat: exigeStock((g, p) => {
      if (!(plein(p.id_produit) && plein(p.quantite) && plein(p.id_fournisseur))) return vers("?module=gestion&action=achat_stock");
      T("stocker").push({ idProduit: int(p.id_produit), quantite: int(p.quantite), prixAchat: arrondi(flt(p.prix_achat)), idFournisseur: int(p.id_fournisseur), date: aujourdhui() });
      return vue(vSuccesGestion());
    }),
    rapport_tresorerie: exigeStock(() => {
      const ventes = T("vente").filter((v) => v.idAssociation == idAssoGestion()), parProduit = new Map();
      T("avoir").forEach((a) => {
        if (!ventes.some((v) => v.idVente == a.idVente)) return;
        const p = produit(a.idProduit); if (!p) return;
        const x = parProduit.get(p.idProduit) || { nom: p.nom, volume_ventes: 0, ca_produit: 0 };
        x.volume_ventes += a.quantite; x.ca_produit += a.quantite * a.prixAuMomentDeLaVente; parProduit.set(p.idProduit, x);
      });
      return vue(vTresorerie({ ca_total: somme(ventes, "prixTotal"), ventes_produits: [...parProduit.values()].sort((a, b) => b.volume_ventes - a.volume_ventes) }));
    }),
    rapport_pertes: exigeStock(() => vue(vRapportPertes(T("produit").filter((p) => p.idAssociation == idAssoGestion()).map((p) => {
      const theorique = somme(T("stocker").filter((s) => s.idProduit == p.idProduit), "quantite") - somme(T("avoir").filter((a) => a.idProduit == p.idProduit), "quantite");
      const ecart = (derniereQuantite(p.idProduit) ?? theorique) - theorique;
      return ecart < 0 ? { nom: p.nom, ecart, perte_estimee: Math.abs(ecart) * (p.prix * 0.5) } : null;
    }).filter(Boolean)))),
    gerer_fournisseurs: exigeStock(() => vue(vFournisseurs(T("fournisseur").slice().sort(triNom)))),
    ajout_fournisseur: exigeStock((g, p) => {
      if (plein(p.nom)) T("fournisseur").push({ idFournisseur: nouvelId("fournisseur", "idFournisseur"), nom: p.nom, adresse: p.adresse ?? "", telephone: p.telephone ?? "", email: p.email ?? "" });
      return vers("?module=gestion&action=gerer_fournisseurs");
    }),
    suppression_fournisseur: exigeStock((g) => {
      const i = T("fournisseur").findIndex((f) => f.idFournisseur == g.id);
      if (i >= 0) T("fournisseur").splice(i, 1);
      return vers("?module=gestion&action=gerer_fournisseurs");
    }),
    inventaire: exigeStock(() => vue(vInventaire(produitsAvecStock()))),
    valider_inventaire: exigeStock((g, p) => {
      if (!p.stock) return vers("?module=gestion");
      const idInventaire = nouvelId("inventaire", "idInventaire");
      T("inventaire").push({ idInventaire, date: plein(p.date_inventaire) ? p.date_inventaire : aujourdhui(), idGestionnaire: SES().id_utilisateur, idAssociation: idAssoGestion() });
      Object.entries(p.stock).forEach(([idProduit, q]) => T("posseder").push({ idInventaire, idProduit: int(idProduit), quantite: Math.max(0, int(q)) }));
      return vue(vSuccesGestion());
    }),
    details_inventaire: exigeStock((g) => {
      const i = T("inventaire").find((x) => x.idInventaire == int(g.id ?? 0));
      if (!i || !user(i.idGestionnaire)) return vers("?module=gestion");
      return vue(vDetailsInventaire(i, T("posseder").filter((x) => x.idInventaire == i.idInventaire).map((x) => ({ nom: produit(x.idProduit)?.nom ?? "", quantite: x.quantite }))));
    })
  };

  /* ------------------------------------------------ index.php : un module, une action */
  const avec = (res, titre) => ({ ...res, titre, notif: true });
  function executer(search, post) {
    const g = Object.fromEntries(new URLSearchParams(search)), p = post || {}, module = g.module ?? "accueil";
    switch (module) {
      case "accueil": return { ...accueil(), titre: t("Bienvenue", "Welcome") };
      case "connexion": return avec(pris(CONNEXION, g.action ?? "bienvenue", CONNEXION.form_connexion)(g, p), t("Connexion / Inscription", "Log in / Sign up"));
      case "client": return avec(pris(CLIENT, g.action ?? "accueil", CLIENT.accueil)(g, p), t("Espace Client", "Customer Area"));
      case "produits": return avec(pris(PRODUITS, g.action ?? "liste", PRODUITS.liste)(g, p), t("La Carte", "The Menu"));
      case "associations": return avec(vue(vAssociations(assosTriees())), t("Les Associations", "The Clubs"));
      case "panier": return avec(pris(PANIER, g.action ?? "afficher_panier", PANIER.afficher_panier)(g, p), t("Mon Panier", "My Basket"));
      case "barman": return avec(pris(BARMAN, g.action ?? "tableau_bord", () => vue(""))(g, p), t("Espace Barman", "Bartender Area"));
      case "gestion": {
        const r = SES().id_role, defaut = r == 1 ? "dashboard_admin" : r == 2 ? "dashboard_gestionnaire" : "connexion";
        return avec(pris(GESTION, g.action ?? defaut, r == 1 ? GESTION.dashboard_admin : GESTION.dashboard_gestionnaire)(g, p), t("Gestion Stock", "Stock Management"));
      }
      default: return { html: "", titre: t("Accueil", "Home") };
    }
  }

  /* ------------------------------------------------ Affichage, navigation sans rechargement, scripts des pages */
  const nettoyer = () => { minuteurs.forEach(clearInterval); minuteurs = []; };
  const toutes = (f, ms) => minuteurs.push(setInterval(f, ms));
  function verifierCommandes() {
    const data = attentes(), badge = document.getElementById("notif-badge"), liste = document.getElementById("liste-commandes-attente");
    if (data.length) {
      if (badge) { badge.style.display = "flex"; badge.innerText = data.length; }
      if (liste) liste.innerHTML = data.map((c) => `
                <div style="padding:15px; border-bottom:1px solid #eee;">
                    <p style="font-size:0.9rem; margin-bottom:8px;">${t("Paiement :", "Payment:")} <b>${(+c.montant).toFixed(2)} €</b></p>
                    <div style="display:flex; gap:5px;">
                        <button type="button" data-repondre="${c.id_paiement}" data-choix="validee" style="flex:1; background:#27ae60; color:white; border:none; padding:5px; border-radius:4px; cursor:pointer;">${t("Valider", "Accept")}</button>
                        <button type="button" data-repondre="${c.id_paiement}" data-choix="refusee" style="flex:1; background:#e74c3c; color:white; border:none; padding:5px; border-radius:4px; cursor:pointer;">${t("Refuser", "Decline")}</button>
                    </div>
                </div>`).join("");
    } else {
      if (badge) badge.style.display = "none";
      if (liste) liste.innerHTML = `<p style='padding:15px; text-align:center; color:#999; font-size:0.8rem;'>${t("Aucune demande", "No requests")}</p>`;
    }
  }
  const ACCROCHES = {
    /* Le client attend que le barman encaisse son code */
    attentePaiement(dernier) {
      toutes(() => { const s = SES(); if (s.id_utilisateur != null && T("vente").some((v) => v.idCompte == s.id_utilisateur && v.idVente > dernier)) naviguer("?module=client&action=succes_paiement"); }, 2000);
    },
    /* Le barman attend la réponse du client */
    attenteBarman(id) {
      toutes(() => {
        const c = T("paiements_attente").find((x) => x.id_paiement == id), statut = c && c.statut;
        if (statut === "validee") naviguer("?module=barman");
        if (statut === "refusee") { const box = document.getElementById("status-box"); if (box) { box.innerHTML = t("REFUSÉ", "DECLINED"); box.style.color = "red"; box.style.borderColor = "red"; } }
      }, 2000);
    }
  };
  function afficher(res) {
    nettoyer(); affiche = res;
    if (res.brut != null) { document.title = "Buvette"; app.innerHTML = `<div class="arret">${h(res.brut)}</div>`; majBarre(); return; }
    document.title = `${res.titre} - Buvette`;
    app.innerHTML = gabarit(res.html);
    if (res.notif && connecte()) { toutes(verifierCommandes, 5000); verifierCommandes(); }
    if (res.accroche) ACCROCHES[res.accroche[0]](...res.accroche.slice(1));
    const auto = app.querySelector("[autofocus]");
    if (auto && matchMedia("(pointer: fine)").matches) auto.focus({ preventScroll: true });
    majBarre();
  }
  /* Où en est chaque compte, pour y revenir : une page qui attend (code QR, réponse du client) est reprise telle quelle */
  function memoriser(res, post) {
    S.places[S.courant] = { url: location.search, rendu: post || res.accroche ? res : null };
    sauver();
  }
  function suivre(url, post) {
    let cible = new URL(url, location.href), res = executer(cible.search, post), garder = !!post;
    for (let n = 0; res.aller !== undefined && n < 10; n++) { cible = new URL(res.aller, location.href); res = executer(cible.search, null); garder = false; }
    return { cible, res, garder };
  }
  /* Chaque entrée de l'historique retient le compte, pour que « Précédent » revienne aussi au bon compte */
  const entree = (rendu) => ({ i: (history.state?.i ?? 0) + 1, compte: S.courant, ...(rendu ? { rendu } : {}) });
  function naviguer(url, post = null) {
    const { cible, res, garder } = suivre(url, post);
    history.pushState(entree(garder && res), "", cible.pathname + cible.search);
    afficher(res); memoriser(res, garder); scrollTo(0, 0);
  }
  function rejouer() {
    const etat = history.state;
    if (etat?.compte != null && S.sessions[etat.compte]) S.courant = String(etat.compte);
    if (etat?.rendu) { afficher(etat.rendu); memoriser(etat.rendu, true); return; }
    const { cible, res } = suivre(location.href, null);
    history.replaceState({ i: etat?.i ?? 0, compte: S.courant }, "", cible.pathname + cible.search);
    afficher(res); memoriser(res, false);
  }
  function retour() {
    if ((history.state?.i ?? 0) > 0) history.back();
    else { const m = new URLSearchParams(location.search).get("module"); naviguer(m ? `?module=${encodeURIComponent(m)}` : "?"); }
  }
  function changerCompte(id, url) {
    id = String(id);
    if (id !== "0" && !S.sessions[id]) { const u = user(id); if (!u || !ouvrir(u)) return; }
    if (id === "0" && !S.sessions[0]) S.sessions[0] = {};
    S.courant = id;
    const place = S.places[id];
    if (url) return naviguer(url);
    if (place?.rendu) {
      history.pushState(entree(place.rendu), "", location.pathname + place.url);
      afficher(place.rendu); memoriser(place.rendu, true); scrollTo(0, 0); return;
    }
    naviguer(place?.url || "?");
  }
  function remettre() {
    nettoyer();
    try { sessionStorage.removeItem(CLE); } catch { /* rien à effacer */ }
    charger(); naviguer("?");
  }
  function ajouterPanier(id, stockMax) {
    if (stockMax <= 0) { alert(t("Ce produit est en rupture de stock !", "This product is out of stock!")); return; }
    try { if (navigator.vibrate) navigator.vibrate(50); } catch { /* pas de vibreur */ }
    const data = ajouterAjax(id); sauver();
    if (data.success) {
      document.getElementById("cart-count").innerText = data.nb;
      const bar = document.getElementById("cart-bar"); if (bar.classList.contains("hidden")) bar.classList.remove("hidden");
    } else alert(data.message);
  }
  function repondreClic(id, choix) {
    const dd = document.getElementById("dropdown-notif"); if (dd) dd.style.display = "none";
    repondre(id, choix); sauver(); verifierCommandes();
    if (!history.state?.rendu && !affiche?.accroche) rejouer();
  }

  /* La barre « Démo » : changer de compte, tout remettre à zéro */
  function majBarre() {
    const ids = ["0", ...COMPTES.map(([id]) => String(id))], avait = document.activeElement?.id === "compte";
    if (!ids.includes(S.courant)) ids.push(S.courant);
    const libelle = (id) => {
      if (id === "0") return t("Visiteur (non connecté)", "Visitor (logged out)");
      const u = user(id), a = u && premiereAsso(u.idUser), r = a && T("role").find((x) => x.idRole == a.idRole);
      return `${r ? r.nomRole + " · " : ""}${nomComplet(u)}`;
    };
    barre.innerHTML = `<b>${t("Démo", "Demo")}</b><span class="demo-texte">${t("Données fictives, rien n'est envoyé.", "Made-up data, nothing is sent.")}</span>`
      + (window.top === window ? `<a href="${EN ? "../../en/projects/buvette/" : "../../projets/buvette-associative/"}">← Portfolio</a>` : "")
      + `<label><span class="demo-mot">${t("Compte", "Account")}</span> <select id="compte">${ids.map((id) => `<option value="${id}"${id === S.courant ? " selected" : ""}>${h(libelle(id))}</option>`).join("")}</select></label>`
      + `<button type="button" data-remise>${t("Réinitialiser", "Reset")}</button>`;
    if (avait) document.getElementById("compte").focus();
  }

  document.addEventListener("click", (ev) => {
    if (ev.defaultPrevented || ev.button !== 0 || !(ev.target instanceof Element)) return;
    const d = ev.target.closest("[data-alerte], [data-notifs], [data-repondre], [data-cookies], [data-panier], [data-aller], [data-compte], [data-remplir], [data-code], [data-remise], a[href]");
    if (!d) return;
    const x = d.dataset;
    if (x.alerte !== undefined) { ev.preventDefault(); alert(x.alerte); }
    else if (x.notifs !== undefined) { const div = document.getElementById("dropdown-notif"); if (div) div.style.display = getComputedStyle(div).display === "none" ? "block" : "none"; }
    else if (x.repondre !== undefined) repondreClic(+x.repondre, x.choix);
    else if (x.cookies !== undefined) { try { localStorage.setItem(CLE_RGPD, "true"); } catch { /* tant pis */ } document.getElementById("cookie-banner").style.display = "none"; }
    else if (x.panier !== undefined) ajouterPanier(+x.panier, +x.stock);
    else if (x.aller !== undefined) naviguer(x.aller);
    else if (x.compte !== undefined) changerCompte(x.compte, x.vers);
    else if (x.remplir !== undefined) { const f = app.querySelector("form"); f.elements.email.value = x.remplir; f.elements.mot_de_passe.value = "demo"; f.requestSubmit(); }
    else if (x.code !== undefined) { const i = app.querySelector("[name=code_paiement]"); i.value = x.code; i.focus(); }
    else if (x.remise !== undefined) remettre();
    else if (!ev.metaKey && !ev.ctrlKey && !ev.shiftKey && !ev.altKey) {
      const href = d.getAttribute("href");
      if (href === "javascript:history.back()") { ev.preventDefault(); retour(); }
      else if (href.startsWith("?")) { ev.preventDefault(); naviguer(href); }
    }
  });
  document.addEventListener("change", (ev) => {
    const el = ev.target;
    if (el.matches("select[data-soumettre]")) { if (el.form.requestSubmit) el.form.requestSubmit(); else el.form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })); }
    else if (el.id === "compte") changerCompte(el.value);
  });
  document.addEventListener("submit", (ev) => {
    const f = ev.target; ev.preventDefault();
    const donnees = {};
    for (const [k, v] of new FormData(f)) { const m = /^([^[\]]+)\[([^[\]]*)\]$/.exec(k); if (m) (donnees[m[1]] = donnees[m[1]] || {})[m[2]] = v; else donnees[k] = v; }
    const action = f.getAttribute("action") || location.search || "?";
    if ((f.getAttribute("method") || "get").toLowerCase() === "post") naviguer(action, donnees);
    else naviguer("?" + new URLSearchParams(donnees).toString());
  });
  addEventListener("popstate", rejouer);

  /* ------------------------------------------------ Départ */
  history.scrollRestoration = "manual";
  charger();
  document.body.insertAdjacentHTML("beforeend", BANDEAU);
  let vu = null; try { vu = localStorage.getItem(CLE_RGPD); } catch { /* stockage refusé */ }
  if (!vu) document.getElementById("cookie-banner").style.display = "block";
  rejouer();
})();
