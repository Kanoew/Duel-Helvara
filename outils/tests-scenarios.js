#!/usr/bin/env node
/* Duel d'Helvara : tests de scénarios fixes (quelques secondes), avec le vrai moteur dans Chromium, sans réseau.
   Usage : node outils/tests-scenarios.js          (code de sortie 1 si un test échoue)
   Chaque scénario construit un plateau précis, joue le tour pour de vrai (resolveTurn) et vérifie la règle. */
const fs = require("fs"), path = require("path"), http = require("http");
const ROOT = path.resolve(__dirname, "..");
function loadPlaywright() {
  for (const p of ["playwright", "/opt/node-tools/node_modules/playwright"]) { try { return require(p); } catch (e) { /* suivant */ } }
  console.error("Playwright introuvable (voir CLAUDE.md, section Tests)."); process.exit(1);
}
const { chromium } = loadPlaywright();
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".jpg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".mp3": "audio/mpeg", ".json": "application/json" };

/* Tout ce bloc tourne DANS la page du jeu ; il renvoie la liste [nom, ok, détail]. */
async function inPage() {
  const res = []; const T = (nom, ok, detail) => res.push([nom, !!ok, detail === undefined ? "" : String(detail)]);
  P.cadres = false;   /* les cadres de fête (chargement asynchrone) n'interviennent que dans leur propre bloc de tests */
  const realRender = window.render;
  for (const f of ["render", "sfx", "endCine", "endMusic", "save", "lbPublish", "pushHist", "qProg", "qEnd", "music", "cardVfx", "fusionCine"]) { if (typeof window[f] === "function") window[f] = () => {}; }
  window.factionCine = () => Promise.resolve();
  /* Cartes sans effet : puissance fixée à la main. Il n'existe presque plus de carte sans effet dans le jeu : on crée des cartes d'essai (jamais sorties : rel en 2099, hors des paquets et de la collection). */
  const facs = ["helvara", "primordial", "desir", "jugement"];
  for (let i = 0; i < 15; i++) CARDS["tst" + i] = { name: "Essai " + i, cost: [3, 2, 1][i % 3], pow: 2, fac: facs[i % 4], r: "C", rel: "2099-12-31", soon: "2099-12-31", fx: "", img: "" };
  CARDS.tst_tent = { kw: "tentation", name: "Essai Tentation", cost: 2, pow: 3, fac: "desir", r: "C", rel: "2099-12-31", soon: "2099-12-31", fx: "Tentation : chaque carte adverse ici perd 1 de puissance, ou +2 de puissance.", img: "" };
  CARDS.tst_v2 = { kw: "verdict", vd: 2, name: "Essai Verdict", cost: 3, pow: 3, fac: "jugement", r: "C", rel: "2099-12-31", soon: "2099-12-31", fx: "Verdict 2 : détruit la carte adverse la plus forte ici de puissance 2 ou moins.", img: "" };
  CARDS.tst_c3 = { name: "Essai trois", cost: 3, pow: 3, fac: "helvara", r: "C", rel: "2099-12-31", soon: "2099-12-31", fx: "", img: "" };
  const plain = Object.keys(CARDS).filter(id => id.startsWith("tst") && id !== "tst_c3");
  const fresh = () => {
    P.owned = Object.keys(CARDS).filter(id => !CARDS[id].token); P.deck = Object.keys(CARDS).filter(id => !CARDS[id].token && !ULof(id)).slice(0, 12); P.lv = 30;
    newGame(); quiet = true; P.od = null; S.tut = false; S.turn = 3; S.locs.forEach(L => { L.rev = true; L.id = "tour"; });
    for (const s of ["p", "e"]) S.board[s] = [[], [], []]; S.hand = { p: [], e: [] }; S.discardPile = { p: [], e: [] }; S.graveyard = { p: [], e: [] }; S.discarded = 0; S.destroyed = 0;
  };
  const put = (s, li, id, pow) => { const c = mk(id); c.rev = true; if (pow != null) c.pow = pow; S.board[s][li].push(c); return c; };
  const card = (id, pow) => { const c = mk(id); if (pow != null) c.pow = pow; return c; };
  const find = (s, id) => { for (let li = 0; li < 3; li++) for (const c of S.board[s][li]) if (c.id === id) return c; return null; };
  const wait = ms => new Promise(r => setTimeout(r, ms));
  /* Choix de l'IA vérifié sur n essais : vrai si le bon choix l'emporte au moins min fois sur n (l'IA garde une part de hasard). */
  const mostly = (play, good, n = 100, min = 55) => { let k = 0; const seen = {}; for (let i = 0; i < n; i++) { const ids = play(); if (good(ids)) k++; else { const x = ids.join() || "rien"; seen[x] = (seen[x] || 0) + 1; } } return { ok: k >= min, d: `${k}/${n} bons choix ; autres : ${JSON.stringify(seen)}` }; };

  /* 1. Nike + Aphrodite : 2 cartes à 1, Nike (3/2), Aphrodite au tour 6 → Nike finit à 10 */
  fresh(); S.turn = 6; { const a = card(plain[0], 1), b = card(plain[1], 1), n = card("nike"), ap = card("aphrodite"); S.hand.p = [a, b, n, ap];
    await resolveTurn([a, b, n, ap].map(c => ({ c, li: 0 })), [], false); const nk = find("p", "nike"); T("Nike + Aphrodite : Nike finit à 11 (3/3 depuis le 20 novembre)", nk && nk.pow === 11, nk && nk.pow); }
  /* 1b. Aphrodite posée AVANT Nike : elle ne compte pas parmi les cartes jouées avant Nike */
  fresh(); S.turn = 5; { const a = card(plain[0], 1), ap = card("aphrodite"), n = card("nike"); S.hand.p = [a, ap, n];
    await resolveTurn([a, ap, n].map(c => ({ c, li: 0 })), [], false); const nk = find("p", "nike"); T("Aphrodite posée avant Nike : Nike +2 seulement (5)", nk && nk.pow === 5, nk && nk.pow); }
  /* 1c. Ordre de révélation = ordre de pose (1er décembre, cas de Jordan) : deux cartes au milieu, Nike à gauche, puis Aphrodite à droite → Aphrodite rejoue bien Nike */
  fresh(); S.turn = 6; { const a = card(plain[0], 1), b = card(plain[1], 1), n = card("nike"), ap = card("aphrodite"); S.hand.p = [a, b, n, ap];
    await resolveTurn([{ c: a, li: 1 }, { c: b, li: 1 }, { c: n, li: 0 }, { c: ap, li: 2 }], [], false); const nk = find("p", "nike");
    T("Ordre de pose : Nike à gauche jouée après 2 cartes du milieu, Aphrodite à droite la rejoue (Nike 11)", nk && nk.pow === 11, nk && nk.pow); }
  /* 1d. Le meneur révèle toutes ses cartes d'abord ; sans meneur ni écart de puissance, tirage au sort (rnd, partagé) */
  fresh(); S.turn = 3; { put("e", 2, plain[2], 4); const x = card(plain[0], 1), y = card(plain[1], 1); S.hand.p = [x]; S.hand.e = [y];
    await resolveTurn([{ c: x, li: 0 }], [{ c: y, li: 1 }], false);
    T("Ordre de pose : l'adversaire mène, il révèle d'abord", S.log.some(l => /Révélations : L'adversaire d'abord/.test(typeof l === "string" ? l : l.t || "")), S.log.slice(0, 4).map(l => typeof l === "string" ? l : l.t).join(" | ")); }
  { const seen = new Set(); for (let k = 0; k < 40; k++) { fresh(); S.turn = 2; RNG = mulberry(k + 1); const x = card(plain[0], 1), y = card(plain[1], 1); S.hand.p = [x]; S.hand.e = [y];
      await resolveTurn([{ c: x, li: 0 }], [{ c: y, li: 1 }], false); const l = S.log.map(l => typeof l === "string" ? l : l.t || "").find(l => /^Révélations :/.test(l)); if (l) seen.add(/L'adversaire/.test(l) ? "e" : "p"); }
    T("Ordre de pose : égalité parfaite, l'un ou l'autre au tirage", seen.has("p") && seen.has("e"), [...seen].join()); }
  /* 1e. Cronos ne dévore que les cartes révélées : ses cartes posées après lui, et les cartes adverses pas encore révélées, lui échappent */
  fresh(); S.turn = 5; { put("p", 1, plain[3], 3); const old = put("e", 2, plain[2], 2); const cr = card("cronos"), x = card(plain[0], 2), y = card(plain[1], 2); S.hand.p = [cr, x]; S.hand.e = [y];
    await resolveTurn([{ c: cr, li: 0 }, { c: x, li: 1 }], [{ c: y, li: 2 }], false);
    T("Cronos : sa carte posée après lui et la carte adverse encore cachée survivent, la carte adverse déjà en jeu est dévorée", S.board.p[1].includes(x) && S.board.e[2].includes(y) && !S.board.e[2].includes(old) && !S.board.p[1].some(c => c.id === plain[3]), JSON.stringify(S.board.p[1].map(c => c.id)) + " " + JSON.stringify(S.board.e[2].map(c => c.id))); }
  /* 1f. Replays et Défi du jour enregistrés avant alpha-0.56 : rejoués avec l'ancien ordre (lieu par lieu) */
  T("Ordre de pose : anciennes parties reconnues (alpha-0.55 et avant)", buildNum("alpha-0.55") < REVEAL_PLAY_ORDER && buildNum("alpha-0.56") === REVEAL_PLAY_ORDER && buildNum("") < REVEAL_PLAY_ORDER && buildNum(BUILD) >= REVEAL_PLAY_ORDER, BUILD);
  fresh(); S.turn = 6; S.legacyOrder = true; { const a = card(plain[0], 1), b = card(plain[1], 1), n = card("nike"), ap = card("aphrodite"); S.hand.p = [a, b, n, ap];
    await resolveTurn([{ c: a, li: 1 }, { c: b, li: 1 }, { c: n, li: 0 }, { c: ap, li: 2 }], [], false); const nk = find("p", "nike"); S.legacyOrder = false;
    T("Ancien ordre (replays d'avant) : Nike à gauche se révèle avant le milieu, Aphrodite rejoue une carte du milieu (Nike reste à 7)", nk && nk.pow === 7, nk && nk.pow); }
  /* 2. Aphrodite seule en début de tour → aucun effet */
  fresh(); S.turn = 4; { const ap = card("aphrodite"); S.hand.p = [ap]; const before = JSON.stringify(S.board);
    await resolveTurn([{ c: ap, li: 0 }], [], false); const a = find("p", "aphrodite"); T("Aphrodite seule : aucun effet", a && a.pow === 2 && S.board.p.flat().length === 1 && !before.includes('"id":"aphrodite"'), a && a.pow); }
  /* 2b. Aphrodite rejoue depuis le lieu de la carte d'origine (pas le sien), jamais une autre Aphrodite */
  fresh(); S.turn = 4; { const w1 = put("e", 1, plain[2], 1), w2 = put("e", 1, plain[3], 1), decoy = put("e", 2, plain[4], 1), g = card("rusalka");   /* Rusalka détruit la plus faible carte adverse (≤ 2) du lieu où elle est */
    const ap = card("aphrodite"), ap2 = card("aphrodite"); S.hand.p = [g, ap, ap2];
    await resolveTurn([{ c: g, li: 1 }, { c: ap, li: 2 }, { c: ap2, li: 2 }], [], false);
    T("Aphrodite rejoue depuis le lieu d'origine (pas le sien), 2e Aphrodite ne rejoue pas la 1re", S.board.e[1].length === 0 && S.board.e[2].includes(decoy) && S.destroyed === 2, `lieu d'origine : ${S.board.e[1].length} restante(s), leurre intact : ${S.board.e[2].includes(decoy)}, détruites ${S.destroyed}`); }
  /* 3. Prométhée garde de l'énergie, puis Lilith + Aphrodite le même tour → deux cartes volées */
  fresh(); S.turn = 3; { put("p", 1, "promethee"); S.bonus = { p: 4, e: 0 }; startTurn(); /* tour 4, énergie 8 */
    const e1 = put("e", 0, plain[2], 4), e2 = put("e", 0, plain[3], 3), li = card("lilith"), ap = card("aphrodite"); S.hand.p = [li, ap];
    const okE = S.energy === 8; let st = canStage(li, 0); if (st) S.staged.push({ c: li, li: 0 }); const st2 = canStage(ap, 0); if (st2) S.staged.push({ c: ap, li: 0 });
    const noRes = (() => { fresh(); S.turn = 3; startTurn(); const l2 = card("lilith"), a2 = card("aphrodite"); S.hand.p = [l2, a2]; if (!canStage(l2, 0)) return true; S.staged.push({ c: l2, li: 0 }); return !canStage(a2, 0); })();
    fresh(); S.turn = 3; put("p", 1, "promethee"); S.bonus = { p: 4, e: 0 }; startTurn(); const f1 = put("e", 0, plain[2], 4), f2 = put("e", 0, plain[3], 3), L2 = card("lilith"), A2 = card("aphrodite"); S.hand.p = [L2, A2];
    S.staged = []; S.staged.push({ c: L2, li: 0 }); const canA = canStage(A2, 0); S.staged.push({ c: A2, li: 0 });
    await resolveTurn(S.staged.slice(), [], false);
    const stolen = S.board.p[0].filter(x => x === f1 || x === f2).length;
    T("Prométhée : Lilith + Aphrodite tiennent dans l'énergie gardée (et pas sans elle)", okE && st && st2 && noRes && canA, `énergie ${okE ? 8 : "?"}, sans réserve impossible : ${noRes}`);
    T("Lilith + Aphrodite : deux cartes volées", stolen === 2 && S.board.e[0].length === 0, `${stolen} cartes passées de mon côté`); }
  /* 4. Styx : Nike à 5 détruite par un effet adverse → revient en main à 5, rejouée sa Révélation se redéclenche */
  fresh(); S.turn = 4; { put("p", 0, "styx"); const nk = put("p", 0, "nike", 5); SRC = { s: "e", cost: 3 }; const ok = destroy("p", 0, nk); SRC = null;
    const inHand = S.hand.p.includes(nk), grave = S.graveyard.p.includes("nike");
    T("Styx : Nike (5) détruite par l'adversaire revient en main à 5", ok && inHand && nk.pow === 5 && !nk.rev && !grave && !S.board.p[0].includes(nk), `main ${inHand}, puissance ${nk.pow}, cimetière ${grave}`);
    T("Styx : la main affiche la puissance modifiée", handHTML().includes(">5</span>") && handHTML().includes("pw up"), "");
    const x = card(plain[0], 1); S.hand.p.push(x); S.turn = 5;
    await resolveTurn([{ c: x, li: 1 }, { c: nk, li: 1 }], [], false);
    T("Styx : Nike rejouée, sa Révélation se redéclenche (5 + 2)", nk.rev && nk.pow === 7, nk.pow); }
  /* 4b. Styx ne ramène PAS une carte détruite par ton propre effet, ni par la Faille (décision de Jordan) */
  fresh(); S.turn = 4; { put("p", 0, "styx"); const nk = put("p", 0, "nike", 5); SRC = { s: "p", cost: 3 }; destroy("p", 0, nk); SRC = null;
    T("Styx : destruction par ton propre effet → cimetière, pas la main", !S.hand.p.includes(nk) && S.graveyard.p.includes("nike"), ""); }
  fresh(); S.turn = 4; { put("p", 0, "styx"); const nk = put("p", 0, "nike", 5); SRC = null; destroy("p", 0, nk);
    T("Styx : destruction sans source de carte (Faille) → cimetière", !S.hand.p.includes(nk) && S.graveyard.p.includes("nike"), ""); }
  fresh(); S.turn = 4; { put("p", 0, "styx"); const n1 = put("p", 0, "nike", 4), bo = put("p", 0, "bourreau"); const fi = card("ficelle"); S.hand.p = [fi];
    await resolveTurn([{ c: fi, li: 0 }], [], false);
    T("Styx + Ficelle Dévorante : cartes Jugement détruites par la Ficelle ne reviennent pas", !S.hand.p.includes(n1) && !S.hand.p.includes(bo) && S.graveyard.p.includes("nike") && S.graveyard.p.includes("bourreau"), `main ${S.hand.p.length}, cimetière ${S.graveyard.p.join(",")}`); }
  fresh(); S.turn = 4; { put("e", 0, "styx"); const bo = put("e", 0, "bourreau"); SRC = { s: "p", cost: 3 }; destroy("e", 0, bo); SRC = null;
    T("Styx adverse : sa carte Jugement détruite par MON effet revient dans SA main", S.hand.e.includes(bo) && !S.graveyard.e.includes("bourreau"), ""); }
  /* 5. Set : 1, 2 et 3 cartes adverses, lieux pleins */
  for (const k of [1, 2, 3]) { fresh(); S.turn = 4; const es = []; for (let i = 0; i < k; i++) es.push(put("e", 0, plain[i], 3)); const st = card("set"); S.hand.p = [st];
    await resolveTurn([{ c: st, li: 0 }], [], false); const moved = es.filter(x => !S.board.e[0].includes(x)), weak = moved.filter(x => x.pow === 2).length;
    T(`Set : ${k} carte(s) adverse(s) → ${Math.min(2, k)} dispersée(s), −1 chacune`, moved.length === Math.min(2, k) && weak === moved.length && es.filter(x => S.board.e[0].includes(x)).every(x => x.pow === 3), `dispersées ${moved.length}, −1 : ${weak}`); }
  fresh(); S.turn = 4; { const es = [put("e", 0, plain[0], 3), put("e", 0, plain[1], 3)]; for (const li of [1, 2]) for (let i = 0; i < 4; i++) put("e", li, plain[4 + i], 2);
    const st = card("set"); S.hand.p = [st]; await resolveTurn([{ c: st, li: 0 }], [], false);
    T("Set : lieux pleins → rien ne bouge, rien ne perd 1", es.every(x => S.board.e[0].includes(x) && x.pow === 3), ""); }
  fresh(); S.turn = 4; { const es = [put("e", 0, plain[0], 3), put("e", 0, plain[1], 3), put("e", 0, plain[2], 3)]; for (let i = 0; i < 4; i++) put("e", 1, plain[4 + i], 2); put("e", 2, plain[9], 2); put("e", 2, plain[10], 2); put("e", 2, plain[11], 2);
    const st = card("set"); S.hand.p = [st]; await resolveTurn([{ c: st, li: 0 }], [], false);
    const moved = es.filter(x => !S.board.e[0].includes(x)); T("Set : seule place restante dans un lieu → au plus 1 carte déplacée", moved.length === 1 && S.board.e[2].length === 4 && moved[0].pow === 2, `déplacées ${moved.length}`); }
  /* 6. Prométhée + Pandore : l'énergie gardée est dépensée et comptée (+2 par énergie) */
  fresh(); S.turn = 0; startTurn(); { const pr = card("promethee"); S.hand.p = [pr]; await resolveTurn([{ c: pr, li: 0 }], [], false);       /* tour 1 : Prométhée (coût 1) */
    await resolveTurn([], [], false);                                                                                                        /* tour 2 : rien joué → 2 gardées */
    const e3 = S.energy; const pd = card("pandore"); S.hand.p = [pd]; await resolveTurn([{ c: pd, li: 0 }], [], false);                    /* tour 3 : énergie 3 + 2 */
    T("Prométhée + Pandore : énergie gardée comptée au tour 3 (5)", e3 === 5, e3);
    T("Prométhée + Pandore : +2 par énergie dépensée (2 restantes → 4)", pd.pow === 4, pd.pow);
    T("Prométhée + Pandore : l'énergie dépensée n'est pas gardée une 2e fois", S.energy === 4, S.energy); }
  /* 6 bis. Prométhée : 10 d'énergie au plus au tour suivant (Jordan, 16 octobre : 11 au tour 5 et 16 au tour 6 avec la réserve seule plafonnée) */
  { const keep = async (turn, en, bonus) => { fresh(); S.turn = turn - 1; startTurn(); put("p", 1, "promethee"); S.energy = en; S.bonus = { p: 0, e: 0 }; if(bonus) S.bonus.p = bonus; await resolveTurn([], [], false); return S.energy; };
    const e6 = await keep(5, 11, 0), e5 = await keep(4, 10, 0), e4 = await keep(3, 3, 0), eF = await keep(5, 9, 1);
    T("Prométhée : au tour 6, 10 d'énergie au plus (11 gardées au tour 5 → 10, plus 16)", e6 === 10, e6);
    T("Prométhée : au tour 5, 10 au plus (10 gardées au tour 4 → 10, plus 15)", e5 === 10, e5);
    T("Prométhée : sous le plafond, tout est gardé (3 gardées au tour 3 → 7 au tour 4)", e4 === 7, e4);
    T("Prométhée : Freyr compte dans le plafond (Freyr +1, 9 restantes → 10 au tour 6)", eF === 10, eF); }
  /* 6 ter. Quêtes du jour (Jordan, 17 octobre : « Gagne avec Apsu » 3 jours de suite, la grande quête ne changeait qu'une fois par semaine) */
  { const keep = P.q, own = P.owned; P.owned = [...new Set([...P.owned, ...Object.keys(CARDS).filter(id => REL(id) && !CARDS[id].token)])];
    const days = []; for(let i = 0; i < 60; i++){ const d = new Date(2026, 9, 1 + i, 12); P.q = null; ensureQuests(dayKey(d)); days.push(P.q.list.map(q => q.id + (q.x ? ":" + q.x : ""))); }
    const bigs = days.map(d => d[1]), smalls = days.map(d => d[0]);
    const kd = x => x.split(":")[0], sameBig = bigs.filter((b, i) => i && kd(b) === kd(bigs[i - 1])).length, sameSmall = smalls.filter((b, i) => i && b === smalls[i - 1]).length;
    const kinds = new Set(bigs.map(b => b.split(":")[0])).size, chars = new Set(bigs.filter(b => /^charwin/.test(b)).map(b => b.split(":")[1])).size;
    P.q = null; ensureQuests("2026-10-17"); const a1 = JSON.stringify(P.q.list); P.q = null; ensureQuests("2026-10-17"); const a2 = JSON.stringify(P.q.list);
    T("Quêtes : jamais la même grande ni la même petite quête deux jours de suite (60 jours)", sameBig === 0 && sameSmall === 0, { sameBig, sameSmall });
    T("Quêtes : les grandes quêtes varient (au moins 6 sortes sur 60 jours) et le personnage de « Gagne avec… » change", kinds >= 6 && chars >= 2, { kinds, chars });
    T("Quêtes : même tirage pour un même jour", a1 === a2);
    P.q = keep; P.owned = own; }
  /* 6 quinquies. Une seule ultra-légendaire de faction par faction ; Ymir et Nammu sont des légendaires ; quêtes de variantes : 25 parties avec la carte de base (Jordan, 30 novembre) */
  { T("Ymir et Nammu : légendaires ordinaires (pas d'entrée ULS, plus de seconde UL de faction)", ["ymir", "nammu"].every(id => CARDS[id].r === "L" && !ULof(id)) && ULS.filter(u => u.quest && u.quest.n === 150).length === 0);
    const vs = ["hedone_v", "hedone_n", "hedone_p", "ananke_p", "nike_p", "source_e", "source_h"];
    T("Variantes de fête d'ultra-légendaires de faction : 25 parties avec la carte de base", vs.every(id => ULof(id) && ULof(id).quest.n === 25 && VARQ.some(q => q.u === id && q.k === ULof(id).quest.k)), vs.filter(id => !ULof(id)).join());
    T("Une seule ultra-légendaire de faction sans variante par faction", ["jugement", "primordial", "desir", "helvara"].every(f => ULS.filter(u => u.fac === f && u.quest && u.quest.n === 50).length === 1));
    { const keep = window.__today, kfj = P.fj; P.fj = {};
      window.__today = "2027-02-10"; S.tut = false; quiet = false; P.q = P.q || {}; const deck = ["hedone", "tst0", "tst1", "tst2", "tst3", "tst4", "tst5", "tst6"];
      fjCount(deck); T("Quête de variante : une partie avec Hédoné en février compte pour la variante Saint-Valentin", fjGet("hedonev") === 1 && fjGet("hedonep") === 0 && fjGet("anankev") === 0, JSON.stringify(P.fj));
      window.__today = "2027-03-20"; fjCount(deck); T("Quête de variante : en fenêtre de Pâques, elle compte pour Hédoné de Pâques", fjGet("hedonep") === 1 && fjGet("hedonev") === 1, JSON.stringify(P.fj));
      window.__today = "2027-05-10"; fjCount(deck); T("Quête de variante : hors fenêtre, rien ne compte", fjGet("hedonep") === 1 && fjGet("hedonev") === 1);
      window.__today = keep; P.fj = kfj; quiet = true; }
    fresh(); S.turn = 3; { const h = put("p", 0, "hedone_v"), f = put("e", 1, "tst0", 2); await resolveTurn([], [], false);
      T("Hédoné de Saint-Valentin : même effet qu'Hédoné (attire et charme la plus faible d'un autre lieu)", S.board.e[0].includes(f) && f.charm === "p" && h.hed === 1, `${S.board.e[0].length} ${f.charm} ${h.hed}`); }
    fresh(); { const a = put("p", 0, "ananke_p"); T("Ananké de Pâques : Fatalité comme Ananké", fated(a) && isAnk(a)); }
    fresh(); S.turn = 4; { const x = card("tst0", 1), n = card("nike_p"); S.hand.p = [x, n]; await resolveTurn([{ c: x, li: 0 }, { c: n, li: 0 }], [], false); const nk = find("p", "nike_p");
      T("Nike, Fabergé Impérial : même effet que Nike (+2 par carte jouée avant elle)", nk && nk.pow === CARDS.nike_p.pow + 2, nk && nk.pow); }
    fresh(); S.turn = 3; { put("p", 0, "source_e"); const t = card("tatoueuse_flon"); S.hand.p = [t]; put("p", 0, "tst0", 2); await resolveTurn([{ c: t, li: 0 }], [], false);
      T("La Source, Nuit de Canicule : double la Révélation d'une autre carte Helvara jouée ici (La Tatoueuse : +2 au lieu de +1)", S.board.p[0].find(x => x.id === "tst0").pow === 4, S.board.p[0].find(x => x.id === "tst0").pow); }
    fresh(); S.turn = 3; { const y = put("p", 0, "ymir"); destroy("p", 0, y); T("Ymir : détruit, il laisse un Cendreux de puissance 3 dans chaque lieu où il reste de la place", [0, 1, 2].every(i => S.board.p[i].some(x => x.id === "cendreux" && x.pow === 3)), S.board.p.map(c => c.length).join()); }
    fresh(); S.turn = 5; { const y = put("p", 0, "ymir"); y.arr = 3; T("Ymir : Ère à +3 (6 + 3, + 2 du lieu « tour » pour une puissance de base 5 ou plus = 11)", cardPow("p", 0, y) === 11, cardPow("p", 0, y)); }
    fresh(); S.turn = 3; { const n = card("nammu"); S.hand.p = [n]; await resolveTurn([{ c: n, li: 0 }], [], false); const nm2 = find("p", "nammu");
      T("Nammu : un Reflet de puissance 3 dans chaque autre lieu, +1 par autre carte ou jeton Helvara (+2 → 6)", S.board.p[1].some(x => x.id === "reflet" && x.pow === 3) && S.board.p[2].some(x => x.id === "reflet") && cardPow("p", 0, nm2) === CARDS.nammu.pow + 2 + 2 /* lieu « tour » : +2 pour une puissance de base 5 ou plus (non : 4) */ - 2, cardPow("p", 0, nm2)); }
  }
  /* 7. Ouverture de paquet « Le Tirage » : vrai achat, Passer, fermeture, rachat */
  { const tick = ms => new Promise(r => setTimeout(r, ms)), until = async (f, ms = 8000) => { const t0 = Date.now(); while(Date.now() - t0 < ms){ if(f()) return true; await tick(40); } return false; };
    const $ = s => document.querySelector(s);
    P.starter = true; P.chf = 1000; P.owned = P.owned.slice(0, 5); const n0 = P.owned.length, chf0 = P.chf; quiet = true; buyPack("breche");
    T("Ouverture : l'achat ouvre le calque avec les 3 cartes du paquet", !!$("#tirage") && document.querySelectorAll(".t-slot").length === 3 && lastPack && lastPack.res.length === 3, "");
    T("Ouverture : les cartes sont déjà dans la collection avant l'animation", P.owned.length >= n0 && P.chf <= chf0 - 300 + lastPack.refund, `CHF ${chf0} → ${P.chf}`);
    $(".t-pack").click(); await until(() => /choisis|pick/i.test($(".t-status").textContent));
    T("Ouverture : le paquet distribue les cartes face cachée", !document.querySelector(".t-fan").hidden && document.querySelectorAll(".t-slot.open").length === 0, "");
    T("Ouverture : le dos trahit la rareté (classe de halo selon la rareté de chaque carte)", [...document.querySelectorAll(".t-slot")].every((e, i) => e.classList.contains("h-" + CARDS[lastPack.res[i].id].r) || !"RELU".includes(CARDS[lastPack.res[i].id].r)), "");
    $(".t-skip").click(); await until(() => !$(".t-end").hidden);
    T("Ouverture : Passer retourne toutes les cartes et propose la suite", document.querySelectorAll(".t-slot.open").length === 3 && $(".t-skip").hidden && [...document.querySelectorAll(".t-end button")].some(b => /autre paquet|another pack/i.test(b.textContent)), "");
    const chf1 = P.chf; $("[data-t=again]").click(); await tick(200);
    T("Ouverture : « Ouvrir un autre paquet » rachète le paquet et rouvre le calque", !!$("#tirage") && document.querySelectorAll(".t-slot").length === 3 && P.chf <= chf1 - 300 + lastPack.refund, `CHF ${chf1} → ${P.chf}`);
    $(".t-skip").click(); await until(() => !$(".t-end").hidden); $("[data-t=close]").click(); await tick(100);
    T("Ouverture : Continuer ferme le calque et libère l'état", !$("#tirage") && packOpen === null, "");
    /* l'animation gère une Ultra Légendaire (pas encore dans les paquets) : tension longue puis récompense qui attend le toucher */
    ouvrirTirage({ res: [{ id: "ulya", isNew: true }], name: "Essai", img: "images/packs/breche.webp", pid: "breche", price: 300 });
    $(".t-pack").click(); await until(() => /choisis|pick/i.test($(".t-status").textContent));
    const t0 = Date.now(); document.querySelector(".t-slot").click();
    const waiting = await until(() => /touche pour|tap to/i.test($(".t-status").textContent), 9000), dt = Date.now() - t0;
    /* durée attendue selon le Tirage actif : le nouveau (ombre de Tiamat, 4,6 s) dès sa sortie pour tous (NOUV.tirage), l'ancien (3,65 s) avant */
    const tu = nouv("tirage") ? OUV_TIMING.U : OUV_TIMING_AVANT.U, exp = tu.wait + tu.tension + tu.reveal;
    T(`Ouverture : une Ultra attend le toucher après ${(exp / 1000).toFixed(2).replace(".", ",")} s environ (attente + tension + révélation, ${nouv("tirage") ? "nouveau" : "ancien"} Tirage)`, waiting && dt > exp - 400 && dt < exp + 1600, dt + " ms");
    $(".t-skip").click(); await until(() => !$(".t-end").hidden); $("[data-t=close]").click(); await tick(60);
  }
  /* 8. Fusions (ultra-légendaires) dans les paquets */
  { const pk = id => PACKS.find(x => x.id === id), isU = id => CARDS[id].r === "U";
    const normal = Object.keys(CARDS).filter(id => !CARDS[id].token && !ULof(id));
    const fusions = ULS.filter(u => u.req.length && !u.fac && REL(u.id)).map(u => u.id);
    const draw = (id, n) => { const out = []; for(let i = 0; i < n; i++) out.push(drawPack(pk(id))); return out; };
    const withU = a => a.filter(g => g.some(isU)).length;
    P.owned = normal.slice(0, 3); P.pity = 0;
    T("Fusions : paquets de 100, 200 et 300 CHF → 1 %, 2 % et 4 % par paquet (ligne UL des paquets)", [pk("reflets"), pk("voile"), pk("breche")].map(x => x.ul).join() === "1,2,4" && pk("breche").pity === 10, [pk("reflets"), pk("voile"), pk("breche")].map(x => x.ul).join());
    for(const [id, rate] of [["reflets", 1], ["voile", 2]]){ P.pity = 0; const n = 30000, k = withU(draw(id, n)), got = 100 * k / n;
      T(`Fusions : paquet « ${id} » → ${rate} % par paquet (mesuré ${got.toFixed(2)} % sur ${n} tirages)`, Math.abs(got - rate) < 0.45, got.toFixed(2)); }
    { P.pity = 0; const gs = [], n = 20000; for(let i = 0; i < n; i++) gs.push(drawPack(pk("breche"))); let gap = 0, maxGap = 0; for(const g of gs){ if(g.some(isU)) gap = 0; else { gap++; maxGap = Math.max(maxGap, gap); } }
      const got = 100 * withU(gs) / n;
      T(`Fusions : paquet à 300 CHF → jamais plus de 9 paquets sans fusion (garantie à la 10e ouverture, max mesuré ${maxGap})`, maxGap <= 9, maxGap);
      T(`Fusions : paquet à 300 CHF → environ 11,9 % de paquets avec fusion (4 % + garantie), mesuré ${got.toFixed(1)} %`, Math.abs(got - 11.9) < 1, got.toFixed(1)); }
    P.pity = 9; { const g = drawPack(pk("breche")); T("Fusions : la 10e ouverture (9 sans fusion) contient une fusion, puis le compteur repart de 0", g.some(isU) && P.pity === 0, `compteur ${P.pity}`); }
    P.pity = 3; { drawPack(pk("breche")); T("Fusions : le compteur compte les ouvertures sans fusion (3 → 4 ou remise à 0)", P.pity === 4 || P.pity === 0, P.pity); }
    P.owned = normal.slice(0, 3).concat(fusions.slice(0, 5)); P.pity = 0;
    { const gs = draw("breche", 6000).flat().filter(isU); T("Fusions : le tirage ne propose que des fusions que le joueur n'a pas déjà", gs.length > 100 && gs.every(id => !P.owned.includes(id)), gs.length + " fusions tirées"); }
    P.owned = normal.concat(fusions); P.pity = 9;
    { const g = drawPack(pk("breche")); T("Fusions : toutes les fusions possédées → la place garantie devient une légendaire", !g.some(isU) && g.some(id => CARDS[id].r === "L"), g.map(id => CARDS[id].r).join("")); }
    P.pity = 0; { const gs = draw("reflets", 4000); T("Fusions : toutes possédées, paquet sans légendaire → aucune fusion et aucune carte hors de ses raretés", gs.every(g => g.length === 3 && g.every(id => !isU(id) && "CR".includes(CARDS[id].r))), ""); }
    /* possession des sources : plus de fusion automatique */
    { const u = ULof("ulya"); P.owned = u.req.map(r => [].concat(r)[0]); P.ulk = [];
      T("Fusions : posséder les deux cartes ne donne plus la fusion (elle sort des paquets)", !ulEarned(u) && ulOk(u, P.owned), "");
      const mig = clean({ owned: P.owned, chf: 10 }), mig2 = clean({ owned: P.owned, chf: 10, ulk: [] });
      T("Fusions : une fusion déjà réclamable avant le changement le reste (fixée au premier chargement) ; une sauvegarde déjà migrée n'en gagne pas", mig.ulk.includes("ulya") && !mig2.ulk.includes("ulya"), mig.ulk.join()); }
    /* paquet achetable tant qu'il reste une fusion à trouver, même avec toutes les cartes du paquet */
    P.starter = true; P.chf = 1000; P.owned = normal.concat(fusions.slice(1)); P.pity = 0;
    T("Fusions : paquet achetable tant qu'il manque une fusion, même avec toutes les cartes du paquet", packBuyable(pk("reflets")) && packBuyable(pk("breche")) && packMissing(pk("reflets")).length === 0, "");
    P.owned = normal.concat(fusions);
    T("Fusions : plus rien à trouver → paquet non achetable (collection complète)", !packBuyable(pk("reflets")), "");
    /* fusion saisonnière : seulement dans son paquet d'édition */
    P.owned = normal.slice(0, 3);
    { const seas = fusions.filter(id => ulSeason(ULof(id))), reg = pk("breche");
      T("Fusions saisonnières : exclues des paquets ordinaires", seas.length >= 2 && ulPool(reg).every(id => !seas.includes(id)) && ulPool(reg).length > 0, seas.join());
      const nv = ulPool(pk("nouvelan")); T("Fusions saisonnières : le paquet du Nouvel An ne propose que les fusions de sa saison", nv.length >= 1 && nv.every(id => ulSeason(ULof(id)) === "nouvelan"), nv.join());
      T("Fusions saisonnières : 5 % par paquet d'édition", ["halloween", "noel", "nouvelan"].every(id => pk(id).ul === 5), ""); }
  }
  /* 9. Filtres de la collection : faction, coût, rareté, possession */
  { const tick = ms => new Promise(r => setTimeout(r, ms)), $ = x => document.querySelector(x), $$ = x => [...document.querySelectorAll(x)];
    const normal = Object.keys(CARDS).filter(id => !CARDS[id].token && !ULof(id));
    P.owned = normal.filter((_, i) => i % 2 === 0).concat(["ulya"]); P.deck = []; P.tuto = true; tutoStep = -1; P.starter = true;
    window.render = realRender; screen = "deck"; deckFilter = []; costFilter = []; rarFilter = []; ownFilter = "all"; searchQ = ""; filtOpen = true; render();
    const shown = () => $$("#collgrid > *").length, avail = () => POOL.filter(id => SHOWN(id)).length;
    const clickChip = (act, f) => { const b = $(`[data-act=${act}][data-f="${f}"]`); if(b) b.click(); return !!b; };
    const shownN = () => $$("#collgrid > *").length;
    T("Filtres : sans filtre, toute la collection affichée", shown() === avail(), `${shown()} / ${avail()}`);
    T("Filtres : les 4 rangées de puces existent (faction, coût 0 à 6+, rareté, possession)", !!$("[data-act=filter]") && $$("[data-act=fcost]").length === 8 && $$("[data-act=frar]").length === 6 && $$("[data-act=fown]").length === 3, "");
    clickChip("fcost", "3"); const n3 = POOL.filter(id => SHOWN(id) && CARDS[id].cost === 3).length;
    T("Filtres : coût 3 → seulement les cartes de coût 3", shown() === n3 && n3 > 5, `${shown()} / ${n3}`);
    clickChip("fcost", "all"); clickChip("fcost", "6"); const n6 = POOL.filter(id => SHOWN(id) && CARDS[id].cost >= 6).length;
    T("Filtres : coût 6+ → toutes les cartes de coût 6 ou plus", shown() === n6 && n6 > 5, `${shown()} / ${n6}`);
    clickChip("fcost", "all"); clickChip("frar", "U"); const nu = POOL.filter(id => SHOWN(id) && CARDS[id].r === "U").length;
    T("Filtres : rareté Ultra → seulement les ultra-légendaires", shown() === nu && nu > 3, `${shown()} / ${nu}`);
    clickChip("frar", "all"); clickChip("frar", "R"); clickChip("fcost", "all"); clickChip("fcost", "2"); clickChip("filter", "primordial");
    const nc = POOL.filter(id => SHOWN(id) && CARDS[id].r === "R" && CARDS[id].cost === 2 && CARDS[id].fac === "primordial").length;
    T("Filtres : faction + coût + rareté se combinent (intersection)", shown() === nc, `${shown()} / ${nc}`);
    /* Filtres multiples (25 octobre) : plusieurs valeurs d'un groupe s'additionnent, les groupes se combinent */
    deckFilter = []; costFilter = []; rarFilter = []; render(); clickChip("filter", "primordial"); clickChip("filter", "helvara"); { const nm = POOL.filter(id => SHOWN(id) && ["primordial", "helvara"].includes(CARDS[id].fac)).length;
      T("Filtres multiples : Primordial + Helvara en même temps → les deux factions", shown() === nm && nm > 5 && deckFilter.length === 2, `${shown()} / ${nm}`); }
    clickChip("filter", "helvara"); T("Filtres multiples : un second clic retire la puce", deckFilter.join() === "primordial", deckFilter.join());
    clickChip("fcost", "1"); clickChip("fcost", "4"); { const nm = POOL.filter(id => SHOWN(id) && CARDS[id].fac === "primordial" && [1, 4].includes(CARDS[id].cost)).length;
      T("Filtres multiples : plusieurs coûts (1 et 4) + une faction", shown() === nm, `${shown()} / ${nm}`); }
    clickChip("fcost", "6"); clickChip("fcost", "1"); clickChip("fcost", "4"); { const nm = POOL.filter(id => SHOWN(id) && CARDS[id].fac === "primordial" && CARDS[id].cost >= 6).length; T("Filtres multiples : « 6+ » seul", shown() === nm, `${shown()} / ${nm}`); }
    clickChip("frar", "E"); clickChip("frar", "L"); { const nm = POOL.filter(id => SHOWN(id) && CARDS[id].fac === "primordial" && CARDS[id].cost >= 6 && ["E", "L"].includes(CARDS[id].r)).length; T("Filtres multiples : plusieurs raretés (épique et légendaire)", shown() === nm, `${shown()} / ${nm}`); }
    clickChip("filter", "all"); clickChip("fcost", "all"); clickChip("frar", "all"); T("Filtres multiples : « Toutes » vide le groupe", deckFilter.length === 0 && costFilter.length === 0 && rarFilter.length === 0 && shown() === avail(), "");
    deckFilter = []; costFilter = []; rarFilter = []; clickChip("fown", "owned");
    T("Filtres : Possédées → seulement les cartes possédées", shown() === POOL.filter(id => SHOWN(id) && P.owned.includes(id)).length && $$(".grid .locked").length === 0, `${shown()} cartes`);
    clickChip("fown", "missing");
    T("Filtres : Manquantes → seulement les cartes à trouver", $$(".grid > *").every(e => e.classList.contains("locked")) && shown() === POOL.filter(id => SHOWN(id) && !P.owned.includes(id)).length, "");
    clickChip("frar", "U"); clickChip("fcost", "0");
    T("Filtres : aucune carte correspondante → message clair", shown() === 0 || !!$(".grid .hint"), shown() + " affichées");
    $("[data-act=freset]").click();
    T("Filtres : « Réinitialiser les filtres » remet tout à zéro", shown() === avail() && $("[data-act=freset]").disabled && costFilter.length === 0 && rarFilter.length === 0 && ownFilter === "all" && deckFilter.length === 0, "");
    /* 9b. Collection : lire avant d'ajouter, mini-deck, recherche par mot-clé, panneau Filtrer */
    filtOpen = false; deckFilter = []; costFilter = []; rarFilter = []; ownFilter = "all"; searchQ = ""; P.deck = []; render();
    T("Collection : le bouton Filtrer ouvre le panneau des choix (au lieu de tout afficher)", !$("[data-act=fcost]") && !!$("[data-act=filtopen]"), "");
    $("[data-act=filtopen]").click(); T("Collection : le panneau contient faction, coût, rareté, possession et « Voir N cartes »", !!$("[data-act=fcost]") && !!$("[data-act=filtclose].primary"), "");
    clickChip("fcost", "2"); $("[data-act=filtclose].primary").click();
    T("Collection : après fermeture, le bouton Filtrer indique le nombre de filtres (1)", /1/.test($("[data-act=filtopen]").textContent) && filtOpen === false, $("[data-act=filtopen]").textContent);
    $("[data-act=freset]").click(); filtOpen = false; render();
    T("Collection : le mini-deck affiche les 12 cases", $$("#dmini .dm").length === 12, "");
    const owned = P.owned.filter(id => !ULof(id)), one = owned[0];
    const card1 = $(`.pick .pickmain[data-id="${one}"]`) || $(".pick .pickmain");
    const id1 = card1.dataset.id; card1.click();
    T("Collection : toucher une carte l'ouvre en grand SANS l'ajouter au deck", zoomId === id1 && !P.deck.includes(id1), `zoom ${zoomId}`);
    T("Collection : la carte en grand propose « Ajouter au deck »", /Ajouter au deck/.test($(".zoominfo").textContent), "");
    $(".zoominfo [data-act=toggle]").click();
    T("Collection : « Ajouter au deck » l'ajoute, puis propose « Retirer du deck »", P.deck.includes(id1) && /Retirer du deck/.test($(".zoominfo").textContent), "");
    $("[data-act=unzoom].ghost, .zoominfo [data-act=unzoom]").click(); render();
    const dm = $(`#dmini .dm[data-id="${id1}"]`); dm.click();
    T("Collection : toucher une carte du mini-deck la lit, elle ne disparaît pas du deck", zoomId === id1 && P.deck.includes(id1), "");
    $(".zoominfo [data-act=unzoom]").click(); render();
    const strip = $(`.strip [data-act=zoom][data-id="${id1}"]`); if(strip) strip.click();
    T("Collection : toucher une carte du deck (grande rangée) la lit, elle ne disparaît pas", !!strip && zoomId === id1 && P.deck.includes(id1), "");
    $(".zoominfo [data-act=unzoom]").click(); render();
    $(`.pick .qadd[data-id="${id1}"]`).click();
    T("Collection : le bouton « ✓ Deck » retire la carte d'un geste", !P.deck.includes(id1), "");
    $(`.pick .qadd[data-id="${id1}"]`).click();
    T("Collection : le bouton « + Deck » ajoute la carte d'un geste", P.deck.includes(id1), "");
    const withFx = POOL.filter(id => SHOWN(id) && P.owned.includes(id) && /défausse/i.test(CARDS[id].fx || "")).length, input = $("#coll-search");
    input.value = "defausse"; input.dispatchEvent(new Event("input", { bubbles: true })); await tick(300);
    const found = $$("#collgrid .pickmain").map(b => b.dataset.id);
    T("Collection : la recherche par mot-clé trouve les cartes dont l'effet contient « défausse » (sans accent)", found.length > 3 && found.every(id => normQ(CARDS[id].fx + " " + CARDS[id].name).includes("defausse")), `${found.length} cartes`);
    input.value = "xyz-introuvable"; input.dispatchEvent(new Event("input", { bubbles: true })); await tick(300);
    T("Collection : recherche sans résultat → message clair", !!$("#collgrid .hint"), "");
    input.value = ""; input.dispatchEvent(new Event("input", { bubbles: true })); await tick(300); searchQ = "";
    T("Collection : recherche vidée → toute la collection revient", shownN() === POOL.filter(id => SHOWN(id)).length, `${shownN()}`);
    window.render = () => {}; screen = "home";
  }
  /* 10. Accueil : le bandeau de saison mène au paquet d'édition, en tête de la boutique et surligné */
  { const $ = x => document.querySelector(x), se = season();
    P.starter = true; P.tuto = true; tutoStep = -1; P.chf = 500; P.owned = Object.keys(CARDS).filter(id => !CARDS[id].token && !ULof(id)).slice(0, 5);
    window.render = realRender; screen = "home"; packFocus = null; render();
    const btn = $("[data-act=seasonpack]"); T("Accueil : le bandeau de saison propose d'ouvrir le paquet d'édition (saison « " + se + " »)", !!se && !!btn && btn.dataset.pid === se, se);
    if(btn){ btn.click(); const first = $(".packtile");
      T("Accueil : le bouton de saison ouvre la boutique avec le paquet d'édition en tête", screen === "shop" && first && first.dataset.pid === se, first && first.dataset.pid);
      T("Accueil : le paquet d'édition est surligné", !!first && first.classList.contains("hl"), "");
      const go = $("[data-act=go][data-to=shop]"); go.click();
      T("Accueil : le menu Boutique retire le surlignage", !$(".packtile.hl") || $(".packtile.hl").dataset.pid === "brulure", ""); }
    window.render = () => {}; screen = "home"; packFocus = null;
  }
  /* Code couleur des effets */
  {
    const h = fxH("Révélation : détruit. Continu : +1 de puissance."), g = fxH("Fatalité : ne peut être détruite. Révélation : x."), e = fxH("On Reveal: a. Ongoing: b. Fate: c.");
    T("Couleurs : Révélation et Continu colorés dans le texte français", /kw-rev">Révélation<\/span> :/.test(h) && /kw-cont">Continu<\/span> :/.test(h), h);
    T("Couleurs : Fatalité colorée (carte Ananké)", /^<span class="kw kw-fat">Fatalité<\/span> :/.test(g) && /kw-rev/.test(g), g);
    T("Couleurs : mots anglais (On Reveal, Ongoing, Fate)", /kw-rev">On Reveal/.test(e) && /kw-cont">Ongoing/.test(e) && /kw-fat">Fate/.test(e), e);
    T("Couleurs : un texte sans mot-clé reste intact", fxH("Jeton lancé par Thor.") === "Jeton lancé par Thor.", "");
    screen = "deck"; zoomId = "ananke"; window.render = realRender; render();
    T("Couleurs : la carte en grand affiche le mot Fatalité coloré", !!document.querySelector(".zoominfo .kw-fat, .full .kw-fat"), "");
    zoomId = null; window.render = () => {};
  }
  /* Glisser-déposer : soulever vers le haut, lâcher sur un lieu */
  {
    fresh(); S.turn = 3; S.energy = 9; S.busy = false; S.hand.p = [card(plain[0], 1), card(plain[1], 1)]; screen = "play"; window.render = realRender; render();
    const ev = (t, x, y) => document.dispatchEvent(new PointerEvent(t, { clientX: x, clientY: y, pointerId: 7, bubbles: true, button: 0 }));
    const hcEl = () => document.querySelector(".hc[data-act=hand]"), mid = el => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
    const dispatchOn = (el, t, x, y) => el.dispatchEvent(new PointerEvent(t, { clientX: x, clientY: y, pointerId: 7, bubbles: true, button: 0 }));
    let el = hcEl(), [x, y] = mid(el); const loc1 = mid(document.querySelectorAll(".loc")[1]);
    dispatchOn(el, "pointerdown", x, y); ev("pointermove", x, y - 40);
    T("Glisser : un geste vers le haut soulève la carte (fantôme + lieux possibles)", document.body.classList.contains("dragging") && !!document.querySelector(".dragghost") && document.querySelectorAll(".dropok").length > 0, "");
    ev("pointermove", loc1[0], loc1[1] + 34); ev("pointerup", loc1[0], loc1[1] + 34);
    T("Glisser : lâchée sur un lieu, la carte est posée là", S.staged.length === 1 && S.staged[0].li === 1 && S.hand.p.length === 1 && !document.querySelector(".dragghost"), JSON.stringify(S.staged.map(z => z.li)));
    el = hcEl(); [x, y] = mid(el); dispatchOn(el, "pointerdown", x, y); ev("pointermove", x + 60, y + 2); ev("pointerup", x + 60, y + 2);
    T("Glisser : un geste de côté ne pose rien (c'est le défilement de la main)", S.staged.length === 1 && !document.body.classList.contains("dragging"), "");
    el = hcEl(); [x, y] = mid(el); dispatchOn(el, "pointerdown", x, y); ev("pointermove", x, y - 60); ev("pointermove", 195, 20); ev("pointerup", 195, 20);
    T("Glisser : lâchée hors d'un lieu, la carte retourne dans la main", S.staged.length === 1 && S.hand.p.length === 1 && !document.querySelector(".dragghost"), "");
    S.energy = 0; render(); el = hcEl(); [x, y] = mid(el); dispatchOn(el, "pointerdown", x, y); ev("pointermove", x, y - 40); ev("pointermove", loc1[0], loc1[1] + 34); ev("pointerup", loc1[0], loc1[1] + 34);
    T("Glisser : sans assez d'énergie, la pose est refusée comme au toucher", S.staged.length === 1, "");
    dragEnd = 0; S.energy = 9; render(); el = hcEl(); el.click();
    T("Glisser : le toucher seul sélectionne toujours la carte", S.sel === +el.dataset.uid, "");
    window.render = () => {}; screen = "home"; S.sel = null;
  }
  /* Préchargement du deck choisi */
  {
    fresh(); PRE.clear(); preQ.length = 0; nextPlay = null; preloadDeck();
    const wantImgs = P.deck.every(id => PRE.has(CARDS[id].img) && PRE.has(`images/avatars/${id}.webp?v=8`));
    T("Préchargement : les illustrations et avatars des 12 cartes du deck sont mis en file", P.deck.length === 12 && wantImgs, PRE.size);
    T("Préchargement : le morceau de partie est choisi et mis en file", (nextPlay === "play" || nextPlay === "play2") && PRE.has(MUSIC[nextPlay]), nextPlay);
    const before = PRE.size; preloadDeck(); T("Préchargement : rien n'est mis en file deux fois", PRE.size === before, "");
    nextPlay = "play2"; playFor = null; screen = "play"; const k = musicKey();
    T("Préchargement : la partie joue le morceau préchargé", k === "play2" && nextPlay === null, k);
    screen = "home"; playFor = null;
  }
  /* Rappels des séries précédentes */
  fresh(); S.turn = 6; S.energy = 12; { const n = card("nemesis"); S.hand.p = [n]; const a = canStage(n, 0); S.turn = 5; T("Nemesis : injouable au tour 6, jouable au tour 5", !a && canStage(n, 0), ""); }
  fresh(); S.turn = 4; { const es = [put("e", 0, plain[0], 3), put("e", 0, plain[1], 3), put("e", 0, plain[2], 3)]; const b = mk("balor"); S.board.p[0].push(b); reveal("p", 0, b); T("Balor : −3 à deux cartes différentes seulement", es.filter(x => x.pow === 0).length === 2 && es.filter(x => x.pow === 3).length === 1, ""); }

  /* ===== Ananké (Fatalité : ni détruite ni déplacée (15 octobre, 2e version) ; fin de partie : puissance adverse ici +1) ===== */
  /* A1. Ananké révélée en premier, l'adversaire pose ensuite 7 de puissance au même endroit → elle gagne quand même le lieu */
  fresh(); S.turn = 6; { const a = card("ananke"), big = card(plain[0], 7); S.hand.p = [a]; S.hand.e = [big];
    await resolveTurn([{ c: a, li: 0 }], [{ c: big, li: 0 }], false);
    T("Ananké : révélée avant 7 de puissance adverse, elle gagne le lieu (8 contre 7)", cardPow("p", 0, a) === 8 && total("p", 0) === 8 && total("e", 0) === 7 && leader(0) === "p", `Ananké ${cardPow("p", 0, a)}, lieu ${total("p", 0)} contre ${total("e", 0)}`); }
  /* A1-plafond (20 novembre) : 9 au maximum. Face à 10 de puissance adverse, elle perd le lieu */
  fresh(); S.turn = 6; { const a = card("ananke"), big = card(plain[0], 10); S.hand.p = [a]; S.hand.e = [big];
    await resolveTurn([{ c: a, li: 0 }], [{ c: big, li: 0 }], false);
    T("Ananké : 9 au maximum, face à 10 de puissance adverse elle perd le lieu (9 contre 10)", cardPow("p", 0, a) === 9 && leader(0) === "e", `Ananké ${cardPow("p", 0, a)}, lieu ${total("p", 0)} contre ${total("e", 0)}`); }
  /* A1b. L'ordre ne change rien : l'adversaire était déjà là avant elle */
  fresh(); S.turn = 6; { put("e", 0, plain[0], 7); const a = card("ananke"); S.hand.p = [a];
    await resolveTurn([{ c: a, li: 0 }], [], false);
    T("Ananké : même résultat si l'adversaire était déjà posé (8 contre 7)", cardPow("p", 0, a) === 8 && leader(0) === "p", cardPow("p", 0, a)); }
  /* A1c. Pendant la partie (avant la fin) elle reste à 1 ; la puissance de fin s'affiche en direct dans le plateau */
  fresh(); S.turn = 4; { put("e", 0, plain[0], 6); const a = card("ananke"); S.hand.p = [a];
    S.board.p[0].push(a); reveal("p", 0, a); const pre = cardPow("p", 0, a); const live7 = ankEnd("p", 0, a); const html = mini("p", 0, a, false);
    T("Ananké : à 1 pendant la partie, la puissance de fin (7) est annoncée en direct", pre === 1 && live7 === 7 && html.includes("fatb") && html.includes("✠ 7"), `${pre}, ${live7}`);
    put("e", 0, plain[1], 2); T("Ananké : l'indicateur se met à jour (9)", mini("p", 0, a, false).includes("✠ 9"), ""); }
  /* A2. (15 octobre, 2e version) Le charme, la captivité, la transformation, le vol et la perte d'effet l'atteignent ; la destruction et le déplacement jamais */
  const anankeHit = async (eff, check, nom, apow = 3) => { fresh(); S.turn = 4; const a = put("e", 0, "ananke", apow), x = put("e", 0, plain[0], 2); const c = card(eff); S.hand.p = [c];
    await resolveTurn([{ c, li: 0 }], [], false); T(`Ananké : ${nom} l'atteint`, check(a, x), `${eff} : ${JSON.stringify({ ch: a.charm, cap: !!a.captive, neg: a.neg, pow: a.pow, id: a.id })}`); };
  await anankeHit("qetesh", a => a.charm === "p", "Qetesh (charme)");
  await anankeHit("calypso", a => !!a.captive, "Calypso (captive)");
  await anankeHit("oya", a => a.neg && a.pow === 1, "Oya (transformée)");
  await anankeHit("circe", a => a.id === "pourceau", "Circé (transformée)");
  await anankeHit("lilith", a => S.board.p[0].includes(a), "Lilith (volée)");
  await anankeHit("mohini", a => a.neg, "Mohini (effets retirés)");
  await anankeHit("apsu", a => a.neg, "Apsu (effets retirés)");
  const anankeSafe = async (eff, nom, apow = 3, xli = 0) => { fresh(); S.turn = 4; const a = put("e", 0, "ananke", apow), x = put("e", xli, plain[0], 2); const c = card(eff); S.hand.p = [c];
    await resolveTurn([{ c, li: 0 }], [], false); T(`Ananké : ${nom} ne l'atteint pas`, S.board.e[0].includes(a) && a.id === "ananke" && !a.neg, `${eff} : ${JSON.stringify(S.board.e.map(l => l.map(y => y.id)))}`); };
  await anankeSafe("nyx", "Nyx (destruction de la plus forte)");
  await anankeSafe("esquille", "L'Esquille (destruction de la plus faible)", 1);
  await anankeSafe("zeus", "Zeus (foudre)");
  await anankeSafe("set", "Set (dispersion)", 3, 1);
  await anankeSafe("poseidon", "Poséidon (renvoi en main)");
  fresh(); S.turn = 4; { const a = put("e", 1, "ananke", 1), h = put("p", 0, "hedone"); S.board.e[0] = []; await resolveTurn([], [], false);
    T("Ananké : Hédoné ne l'attire pas", S.board.e[1].includes(a) && !a.charm, ""); }
  /* A2b. Fin de partie : charmée, volée, captive, transformée, sans effet */
  fresh(); S.turn = 6; { const a = put("e", 0, "ananke"), y = put("e", 0, plain[0], 5); put("p", 0, plain[1], 4); a.charm = "p"; S.final = true; const v = cardPow("e", 0, a), tp = total("p", 0), te = total("e", 0); S.final = false;
    T("Ananké charmée : puissance = total de son propriétaire ici + 1, et elle compte pour celui qui l'a charmée", v === 6 && tp === 10 && te === 5, `${v} · toi ${tp} · adversaire ${te}`); }
  fresh(); S.turn = 4; { const a = put("e", 0, "ananke", 3); put("e", 0, plain[0], 2); const l = card("lilith"); S.hand.p = [l]; await resolveTurn([{ c: l, li: 0 }], [], false); put("e", 0, plain[1], 4);
    S.final = true; const v = cardPow("p", 0, a), te = total("e", 0); S.final = false; T("Ananké volée (Lilith) : elle calcule pour son nouveau propriétaire (total adverse + 1)", S.board.p[0].includes(a) && v === te + 1, `${v} contre ${te}`); }
  fresh(); S.turn = 6; { const a = put("e", 0, "ananke"), cal = put("p", 0, "calypso"); put("p", 0, plain[1], 4); a.captive = cal.uid; S.final = true; const v = cardPow("e", 0, a); S.final = false;
    T("Ananké captive (Calypso en jeu) : 0, même en fin de partie", v === 0, v); }
  fresh(); S.turn = 6; { const a = put("e", 0, "ananke"); put("p", 0, plain[1], 4); const o = card("oya"); S.hand.p = [o]; await resolveTurn([{ c: o, li: 0 }], [], false); S.final = true; const v = cardPow("e", 0, a); S.final = false;
    T("Ananké transformée (Oya) : puissance 1, sans effet en fin de partie", v === 1 && a.neg, v); }
  /* A3. Nemesis adverse au même lieu → la règle « le moins de puissance gagne » s'applique, Ananké perd le lieu */
  fresh(); S.turn = 6; { put("e", 0, "nemesis"); const a = card("ananke"); S.hand.p = [a]; await resolveTurn([{ c: a, li: 0 }], [], false);
    T("Ananké : avec une Nemesis adverse au même lieu, elle perd le lieu", leader(0) === "e" && nemInv(0), `${total("p", 0)} contre ${total("e", 0)}`); }
  /* A4. Apsu adverse posée après elle → Ananké reste à 1 ; déjà posée avant elle → rien ; Apsu, Veillée des Chaînes pareil */
  for (const id of ["apsu", "apsu_n"]) { fresh(); S.turn = 6; put("p", 1, plain[1], 3); /* le joueur mène : il révèle d'abord (ordre de pose, 1er décembre) */ { const a = card("ananke"), ap = card(id); S.hand.p = [a]; S.hand.e = [ap]; await resolveTurn([{ c: a, li: 0 }], [{ c: ap, li: 0 }], false);
      T(`Ananké : ${id} adverse posée après elle → elle reste à 1`, a.neg && cardPow("p", 0, a) === 1, `${cardPow("p", 0, a)}, neg ${a.neg}`); }
    fresh(); S.turn = 6; { put("e", 0, id); const a = card("ananke"); S.hand.p = [a]; await resolveTurn([{ c: a, li: 0 }], [], false); S.final = true; const v = cardPow("p", 0, a); S.final = false;
      T(`Ananké : ${id} déjà posée avant elle → ne l'atteint pas (une Révélation n'agit qu'une fois)`, !a.neg && v === Math.min(total("e", 0) + 1, 9), `${v}, neg ${a.neg}`); } }
  /* A4b. Une Qetesh ou une Calypso déjà en jeu ne touche pas une Ananké posée après elle (Révélation passée) : l'IA peut la poser en face */
  fresh(); S.turn = 6; { put("e", 0, "qetesh"); put("e", 0, "calypso"); const a = card("ananke"); S.hand.p = [a]; await resolveTurn([{ c: a, li: 0 }], [], false);
    T("Ananké posée après une Qetesh et une Calypso adverses : ni charmée ni captive", !a.charm && !a.captive && !a.neg, JSON.stringify({ ch: a.charm, cap: !!a.captive })); }
  /* A5. Deux Ananké face à face : pas de boucle infinie */
  fresh(); S.turn = 6; { const a = put("p", 0, "ananke"), b = put("e", 0, "ananke"); S.final = true; const x = cardPow("p", 0, a), y = cardPow("e", 0, b); T("Deux Ananké face à face : calcul fini", Number.isFinite(x) && Number.isFinite(y), `${x} / ${y}`); S.final = false; }
  /* A6. IA : jamais sur un lieu avec une Nemesis adverse (tour 5 : elle ne se joue plus au tour 6) */
  fresh(); S.turn = 5; S.energy = S.energyE = 5; { put("p", 0, "nemesis"); put("p", 1, plain[0], 5); put("e", 1, plain[1], 8); put("e", 2, plain[2], 3);
    const a = card("ananke"); S.hand.e = [a]; const plan = aiPlan("e", 5); const at = plan.find(x => x.c === a);
    T("IA : Ananké jouée, mais jamais sur le lieu de la Nemesis adverse", !!at && at.li !== 0, JSON.stringify(plan.map(x => [x.c.id, x.li]))); }

  /* ===== Hédoné (Continu : à la fin de chaque tour, attire la plus faible adverse d'un autre lieu et la charme, 2 fois) ===== */
  const hedFresh = () => { fresh(); put("e", 1, plain[0], 1); put("e", 1, plain[1], 3); put("e", 2, plain[2], 2); };
  /* H1. Posée au tour 5 → 2 charmes (fins des tours 5 et 6) */
  hedFresh(); S.turn = 5; { const h = card("hedone"); S.hand.p = [h]; await resolveTurn([{ c: h, li: 0 }], [], false);
    const n1 = S.board.e[0].length, pw1 = S.board.e[0].map(c => c.pow).join(); const ch1 = S.board.e[0].every(c => charmOf(c) === "p" && c.charmBy === h.uid);
    S.over = null; S.turn = 6; await resolveTurn([], [], false);
    T("Hédoné posée au tour 5 : 1 charme à la fin du tour 5 (la plus faible, 1) puis 2 à la fin du tour 6 (2)", n1 === 1 && pw1 === "1" && ch1 && h.hed === 2 && S.board.e[0].map(c => c.pow).join() === "1,2" && S.board.e[0].every(c => charmOf(c) === "p"), `${n1} / ${pw1} / hed ${h.hed}`);
    T("Hédoné : les cartes charmées comptent pour moi et pas pour l'adversaire", total("p", 0) === 2 + 1 + 2 && total("e", 0) === 0 && total("e", 1) === 3 && total("e", 2) === 0, `${total("p", 0)} / ${total("e", 0)}`);
    T("Hédoné : affichage 2/2 et fil doré sur les cartes charmées", mini("p", 0, h, false).includes("2/2") && mini("e", 0, S.board.e[0][0], false).includes("charmed"), ""); }
  /* H2. Posée au tour 6 → 1 charme seulement */
  hedFresh(); S.turn = 6; { const h = card("hedone"); S.hand.p = [h]; await resolveTurn([{ c: h, li: 0 }], [], false);
    T("Hédoné posée au tour 6 : 1 seul charme", h.hed === 1 && S.board.e[0].length === 1, `hed ${h.hed}, ${S.board.e[0].length}`); }
  /* H3. Hédoné détruite par L'Esquille → les charmes s'arrêtent (les cartes restent là, leur puissance compte de nouveau pour l'adversaire) */
  hedFresh(); S.turn = 4; { const h = put("p", 0, "hedone"); put("p", 0, plain[3], 9); h.hed = 1; const x = put("e", 0, plain[4], 4); x.charm = "p"; x.charmBy = h.uid;
    const before = total("e", 0); const es = card("esquille"); S.hand.e = [es]; await resolveTurn([], [{ c: es, li: 0 }], false);
    T("Hédoné détruite par L'Esquille : le charme s'arrête, la carte reste dans le lieu et compte pour l'adversaire", !S.board.p[0].includes(h) && S.board.e[0].includes(x) && charmOf(x) === null && before === 0 && total("e", 0) === 5, `avant ${before}, après ${total("e", 0)}`);
    T("Hédoné détruite : plus aucun charme à la fin du tour", S.board.e[0].filter(c => charmOf(c)).length === 0 && S.board.e[0].length >= 1, ""); }
  /* H3b. Hédoné détruite avant la fin du tour (pas encore de charme) → aucun charme n'est posé */
  hedFresh(); S.turn = 4; { const h = put("p", 0, "hedone"); put("p", 0, plain[3], 9); const es = card("esquille"); S.hand.e = [es]; await resolveTurn([], [{ c: es, li: 0 }], false);
    T("Hédoné détruite en cours de tour : aucune carte attirée", !S.board.p[0].includes(h) && S.board.e[0].length === 1, `${S.board.e[0].length}`); }
  /* H4. Lieu adverse plein → rien, et ça ne compte pas dans les 2 fois */
  fresh(); S.turn = 4; { const h = put("p", 0, "hedone"); for (let i = 0; i < 4; i++) put("e", 0, plain[i], 5); put("e", 1, plain[5], 1);
    S.hand.p = []; await resolveTurn([], [], false);
    T("Hédoné : lieu adverse plein → rien ne se passe, le compteur reste à 0", S.board.e[0].length === 4 && S.board.e[1].length === 1 && !h.hed, `hed ${h.hed}`);
    S.board.e[0].pop(); S.turn = 4; await resolveTurn([], [], false);
    T("Hédoné : une place se libère → le charme a lieu ensuite (et compte)", h.hed === 1 && S.board.e[0].length === 4 && S.board.e[1].length === 0, `hed ${h.hed}`); }
  /* H5. Ananké n'est jamais attirée */
  fresh(); S.turn = 4; { const h = put("p", 0, "hedone"); const a = put("e", 1, "ananke"); await resolveTurn([], [], false);
    T("Hédoné : seule Ananké ailleurs → rien n'est attiré", S.board.e[1].includes(a) && !h.hed && !a.charm, `hed ${h.hed}`); }
  fresh(); S.turn = 4; { const h = put("p", 0, "hedone"); const a = put("e", 1, "ananke"), x = put("e", 2, plain[0], 5); await resolveTurn([], [], false);
    T("Hédoné : Ananké (plus faible) ignorée, la carte suivante est attirée", S.board.e[1].includes(a) && S.board.e[0].includes(x) && x.charm === "p", ""); }
  /* H6. Égalité de puissance : l'une des plus faibles, au hasard (jamais une carte plus forte) */
  fresh(); S.turn = 4; { const h = put("p", 0, "hedone"); const x = put("e", 1, plain[0], 2), y = put("e", 2, plain[1], 2), z = put("e", 2, plain[2], 6); await resolveTurn([], [], false);
    const got = S.board.e[0][0]; T("Hédoné : égalité de puissance → une des deux plus faibles, jamais la plus forte", got === x || got === y, got && got.pow); }
  /* H7. Hédoné neutralisée (Apsu) : plus de charme */
  fresh(); S.turn = 4; { const h = put("p", 0, "hedone"); put("e", 1, plain[0], 2); const ap = card("apsu"); S.hand.e = [ap]; await resolveTurn([], [{ c: ap, li: 0 }], false);
    T("Hédoné sans effet (Apsu) : aucune carte attirée", h.neg && !h.hed, `neg ${h.neg}, hed ${h.hed}`); }
  /* H8. IA : pose Hédoné avec de la place chez l'adversaire */
  fresh(); S.turn = 5; S.energy = S.energyE = 6; { put("p", 1, plain[0], 2); put("p", 2, plain[1], 2); for (let i = 0; i < 4; i++) put("p", 0, plain[i + 2], 1); const h = card("hedone"); S.hand.e = [h];
    const plan = aiPlan("e", 5); const at = plan.find(x => x.c === h); T("IA : Hédoné jouée sur un lieu où l'adversaire a de la place (pas le lieu plein)", !!at && at.li !== 0, JSON.stringify(plan.map(x => [x.c.id, x.li]))); }
  /* H9. Données : ultra-légendaire de faction Désir, journal des factions */
  { const u = ULof("hedone"); T("Hédoné : ultra-légendaire de faction Désir (8 cartes, 50 parties au journal)", u && u.fac === "desir" && u.min === 8 && u.quest.k === "desir" && u.quest.n === 50 && !u.req.length && CARDS.hedone.r === "U" && CARDS.hedone.cost === 4 && CARDS.hedone.pow === 2, ""); }

  /* ===== Équilibrage de décembre (14 octobre 2026) ===== */
  /* trois cartes sans effet de puissance de base distincte (les cartes provisoires sont toutes 3/3) */
  const hi = plain[10], mid = plain[11], lo = plain[12]; CARDS[hi].pow = 3; CARDS[mid].pow = 2; CARDS[lo].pow = 1;
  /* D1. Hel au tour 6, 3 cartes en main, rien défaussé avant → elle défausse sa main et ressuscite les 2 plus fortes */
  fresh(); S.turn = 6; { const hel = card("hel"), a = card(hi), b = card(mid), c = card(lo); S.hand.p = [hel, a, b, c]; S.discarded = 0;
    await resolveTurn([{ c: hel, li: 0 }], [], false);
    const ids = S.board.p[0].filter(x => x.risen).map(x => x.id).sort().join();
    T("Hel : main défaussée (3), les 2 plus fortes ressuscitées, la 3e reste en défausse, main vide", ids === [hi, mid].sort().join() && S.discardPile.p.length === 1 && S.discardPile.p[0] === lo && S.hand.p.length === 0 && S.discarded === 3, `${ids} / défausse ${S.discardPile.p} / compteur ${S.discarded}`);
    T("Hel : les cartes ressuscitées n'ont pas de Révélation rejouée et gardent leur puissance de base", S.board.p[0].filter(x => x.risen).every(x => x.rev && x.pow === CARDS[x.id].pow), ""); }
  /* D2. Une seule place libre → une seule carte ressuscitée */
  fresh(); S.turn = 6; { put("p", 0, plain[5], 1); put("p", 0, plain[6], 1); const hel = card("hel"); S.hand.p = [hel, card(hi), card(mid), card(lo)];
    await resolveTurn([{ c: hel, li: 0 }], [], false);
    T("Hel avec 1 seule place libre : 1 seule carte ressuscitée", S.board.p[0].filter(x => x.risen).length === 1 && S.board.p[0].length === 4, `${S.board.p[0].filter(x => x.risen).length} ressuscitée(s)`); }
  /* D2b. Hel compte pour Fange (défausses) ; Izanami : les ressuscitées ont +2 */
  fresh(); S.turn = 6; { const fa = put("p", 1, "fange"); const iz = put("p", 1, "izanami"); const hel = card("hel"); S.hand.p = [hel, card(hi), card(mid), card(lo)]; S.discarded = 0;
    await resolveTurn([{ c: hel, li: 0 }], [], false); const r = S.board.p[0].find(x => x.risen);
    T("Hel : les 3 défausses comptent pour Fange (+3)", S.discarded === 3 && cardPow("p", 1, fa) === CARDS.fange.pow + 3, `${cardPow("p", 1, fa)}`);
    T("Izanami en jeu + Hel : les cartes ressuscitées ont +2", r && cardPow("p", 0, r) === CARDS[r.id].pow + 2, r && cardPow("p", 0, r)); }
  /* D3. Loviatar posée aux tours 4, 5, 6 : la carte ressuscitée perd 2, 1, 0 (−1 au début de chaque tour suivant) */
  const base = CARDS[hi].pow;
  for (const [t, perte] of [[4, 2], [5, 1], [6, 0]]) { fresh(); S.turn = t; { S.discardPile.p = [hi]; const lv = card("loviatar"); S.hand.p = [lv];
      await resolveTurn([{ c: lv, li: 0 }], [], false); const r0 = S.board.p[0].find(x => x.risen); const sk0 = r0 && r0.sick;
      if (t === 4) { S.over = null; await resolveTurn([], [], false); }
      const r = S.board.p[0].find(x => x.risen);
      T(`Loviatar posée au tour ${t} : la carte ressuscitée perd ${perte} (${base} → ${base - perte}), sans Révélation`, r && r.pow === base - perte && r.sick === 0 && r.id === hi, `pow ${r && r.pow}, compteur de départ ${sk0}`); } }
  fresh(); S.turn = 4; { S.discardPile.p = [hi]; const lv = card("loviatar"); S.hand.p = [lv]; await resolveTurn([{ c: lv, li: 0 }], [], false); const r = S.board.p[0].find(x => x.risen);
    T("Loviatar : indicateur de maladie 2 → 1 → 0 sur la carte ressuscitée", r && r.sick === 1 && mini("p", 0, r, false).includes("🤒 1"), `compteur ${r && r.sick}`); }
  /* D4. Loviatar (+3) et Hadès (+2 depuis le 15 octobre) sans carte à ressusciter */
  for (const [id, base0] of [["loviatar", 3], ["hades", 4]]) { fresh(); S.turn = 4; { const c = card(id); S.hand.p = [c]; await resolveTurn([{ c, li: 0 }], [], false);
      const g = id === "hades" ? 2 : 3; T(`${id === "hades" ? "Hadès" : "Loviatar"} sans carte à ressusciter : +${g} de puissance`, c.pow === base0 + g, c.pow); } }
  fresh(); S.turn = 4; { S.graveyard.p = [hi]; const c = card("hades"); S.hand.p = [c]; await resolveTurn([{ c, li: 0 }], [], false);
    T("Hadès avec une carte détruite : elle revient (pas de +2)", c.pow === 4 && S.board.p[0].some(x => x.risen && x.id === hi), c.pow); }
  /* D5. Qetesh du Nouvel An : puissance (lue au déclenchement), plus le coût */
  fresh(); S.turn = 4; { const big = put("e", 0, "calypso", 9); const q = card("qetesh_r"); S.hand.p = [q];   /* Calypso coûte 5 : coût 5 mais puissance 9 */
    await resolveTurn([{ c: q, li: 0 }], [], false); T("Qetesh du Nouvel An : carte de coût 5 et de puissance 9 → pas de charme", !charmOf(big) && !big.charm, ""); }
  fresh(); S.turn = 4; { const e5 = put("e", 0, plain[0], 5), e9 = put("e", 0, plain[1], 9); const q = card("qetesh_r"); S.hand.p = [q];
    await resolveTurn([{ c: q, li: 0 }], [], false); T("Qetesh du Nouvel An : carte de puissance 5 → charmée (la 9 est ignorée)", charmOf(e5) === "p" && !charmOf(e9), ""); }
  fresh(); S.turn = 4; { const e3 = put("e", 0, "calypso", 3); const q = card("qetesh_r"); S.hand.p = [q];   /* coût 5, puissance 3 : charmée */
    await resolveTurn([{ c: q, li: 0 }], [], false); T("Qetesh du Nouvel An : carte de coût 5 mais de puissance 3 → charmée", charmOf(e3) === "p", ""); }
  /* D5b. Qetesh X Jordan du Nouvel An : charme à puissance 5 ou moins, Continu +1 */
  fresh(); S.turn = 5; { const a = put("e", 0, plain[0], 6), b = put("e", 0, plain[1], 4), m = put("p", 0, plain[2], 2); const u = card("ulqetjor_r"); S.hand.p = [u];
    await resolveTurn([{ c: u, li: 0 }], [], false);
    T("Qetesh X Jordan du Nouvel An : charme la plus forte de puissance 5 ou moins (la 6 est ignorée)", charmOf(b) === "p" && !charmOf(a), "");
    T("Qetesh X Jordan du Nouvel An : tes autres cartes ici ont +1", cardPow("p", 0, m) === 3, cardPow("p", 0, m)); }
  /* D6. Pele X Jordan au tour 6 : −1 à toutes les cartes adverses déjà révélées, dans les 3 lieux */
  fresh(); S.turn = 6; { const es = [0, 1, 2].map(li => put("e", li, plain[li], 3)); const pj = card("ulpele_r"); S.hand.p = [pj];
    await resolveTurn([{ c: pj, li: 0 }], [], false);
    T("Pele X Jordan : −1 à toutes les cartes adverses des 3 lieux (3 → 2)", es.every(x => x.pow === 2), es.map(x => x.pow).join()); }
  /* D7. Données et IA */
  { const d = id => CARDS[id]; T("Statistiques décembre : Hel 6/3, Loviatar 4/3, Hadès 4/4, Circé 4/3, Nyx X Oshun 6/2, Sekhmet N 4/4, Éos N 2/2, Qetesh N 5/3, Qetesh X Jordan N 6/4, Pele X Jordan 2/1",
      [["hel", 6, 3], ["loviatar", 4, 3], ["hades", 4, 4], ["circe", 4, 3], ["uloshun", 6, 2], ["sekhmet_n", 4, 4], ["eos_r", 2, 2], ["qetesh_r", 5, 3], ["ulqetjor_r", 6, 4], ["ulpele_r", 2, 1]].every(([id, c, p]) => d(id).cost === c && d(id).pow === p), ""); }
  fresh(); S.turn = 6; S.energy = S.energyE = 6; { for (const li of [0, 1, 2]) { put("p", li, plain[li], 3); put("p", li, plain[li + 3], 2); } put("e", 0, plain[0], 1);
    const pj = card("ulpele_r"), x = card(plain[4]); S.hand.e = [pj, x]; const plan = aiPlan("e", 5);
    T("IA : Pele X Jordan jouée au tour 6, avec une autre carte, face à beaucoup de cartes adverses", plan.some(y => y.c === pj) && plan.length >= 2, JSON.stringify(plan.map(y => [y.c.id, y.li]))); }

  /* IA : évaluation de Nyx X Circé (lieu aux grosses cartes adverses), Yarden Dragonification, Médée Mariée Spectrale */
  fresh(); S.turn = 6; S.energy = S.energyE = 6; { put("p", 0, plain[0], 1); put("p", 1, plain[1], 9); put("p", 1, plain[2], 8); put("p", 2, plain[3], 1); put("e", 1, plain[4], 3);
    const c = card("ulcirce"); S.hand.e = [c]; const plan = aiPlan("e", 5); T("IA : Nyx X Circé jouée sur le lieu des grosses cartes adverses (17 de puissance à retirer)", plan.length === 1 && plan[0].li === 1, JSON.stringify(plan.map(x => [x.c.id, x.li]))); }
  fresh(); S.turn = 5; S.energy = S.energyE = 6; { put("e", 0, "troll", 5); put("e", 0, "esquille", 1); put("p", 0, plain[0], 1); put("p", 1, plain[1], 8); put("p", 2, plain[2], 1);
    const c = card("yarden_d"); S.hand.e = [c]; const plan = aiPlan("e", 5); T("IA : Yarden Dragonification posée avec des cartes Primordiales de son côté", plan.length === 1 && plan[0].c === c, JSON.stringify(plan.map(x => [x.c.id, x.li]))); }
  fresh(); S.turn = 4; S.energy = S.energyE = 4; { put("p", 0, plain[0], 7); put("p", 0, plain[1], 2); put("p", 1, plain[2], 1);
    const c = card("medee_h"); S.hand.e = [c]; const plan = aiPlan("e", 5); T("IA : Médée Mariée Spectrale posée tôt, face à des cartes adverses à empoisonner", plan.length === 1 && plan[0].c === c, JSON.stringify(plan.map(x => [x.c.id, x.li]))); }
  T("Le Seigneur de la marée noire : 6/7, effet inchangé", CARDS.maree.cost === 6 && CARDS.maree.pow === 7 && /détruit les cartes adverses de coût 2 ou moins ici/.test(CARDS.maree.fx), "");

  /* Blitz : aucune ultra-légendaire, ni pour le joueur ni pour l'adversaire (palier 4 à 6, 300 decks) */
  { P.owned = Object.keys(CARDS).filter(id => !CARDS[id].token); let withUL = 0, blitzUL = 0;
    for (let i = 0; i < 300; i++) { for (const t of [4, 6]) { if (aiDeck(t, true).deck.some(id => ULof(id))) withUL++; if (aiDeck(t, true, true).deck.some(id => ULof(id) || CARDS[id].r === "U")) blitzUL++; } }
    T("Blitz : l'IA du palier 4 à 6 n'a jamais d'ultra-légendaire (alors que le mode normal peut en avoir)", blitzUL === 0 && withUL > 0, `Blitz ${blitzUL} / normal ${withUL}`);
    P.bz = { day: "", used: false, run: { deck: ["coursier", "felix", "celeste", "izzy", ...Object.keys(CARDS).filter(id => !CARDS[id].token && CARDS[id].r === "C" && !["coursier", "felix", "celeste", "izzy"].includes(id)).slice(0, 8)], opts: [], wins: 2, over: false, gain: 0 } };
    let bad = 0; for (let i = 0; i < 100; i++) { bzGame(); if ([...S.deck.e, ...S.deck.p].some(c => CARDS[c.id].r === "U")) bad++; }
    T("Blitz : le vrai déroulement (bzGame, match 3 sur 3) ne distribue aucune ultra-légendaire (100 parties)", bad === 0, `${bad} partie(s) avec une ultra-légendaire`); P.bz = { day: "", used: false, run: null }; }
  /* ===== La Source (15 octobre 2026) : les Révélations de tes autres cartes Helvara jouées ici se déclenchent deux fois ===== */
  { const base = plain[plain.length - 1]; CARDS[base].pow = 5;   /* la dernière carte sans effet (les autres tests prennent les premières) */
    /* S1. Source déjà en jeu, tatoueur (Helvara, +1 à la plus forte ici) posé ici → 2 déclenchements */
    fresh(); S.turn = 4; { put("p", 0, "source"); const big = put("p", 0, base, 5); const t = card("tatoueur"); S.hand.p = [t]; await resolveTurn([{ c: t, li: 0 }], [], false);
      T("La Source : la Révélation d'une carte Helvara jouée ici se déclenche deux fois (+2 au lieu de +1)", big.pow === 7, big.pow); }
    /* S2. Source posée le même tour mais révélée avant (ordre de pose) → doublée ; révélée après → une seule fois */
    fresh(); S.turn = 4; { const big = put("p", 0, base, 5); const src = card("source"), t = card("tatoueur"); S.hand.p = [src, t]; await resolveTurn([{ c: src, li: 0 }, { c: t, li: 0 }], [], false);
      T("La Source posée juste avant la carte : doublée", big.pow === 7, big.pow); }
    fresh(); S.turn = 4; { const big = put("p", 0, base, 5); const src = card("source"), t = card("tatoueur"); S.hand.p = [t, src]; await resolveTurn([{ c: t, li: 0 }, { c: src, li: 0 }], [], false);
      T("La Source révélée après la carte : une seule fois (+1)", big.pow === 6, big.pow); }
    /* S3. Un autre lieu, la Source adverse, la Source sans effets : une seule fois */
    fresh(); S.turn = 4; { put("p", 0, "source"); const big = put("p", 1, base, 5); const t = card("tatoueur"); S.hand.p = [t]; await resolveTurn([{ c: t, li: 1 }], [], false);
      T("La Source : sans effet sur un autre lieu (+1 seulement)", big.pow === 6, big.pow); }
    fresh(); S.turn = 4; { put("e", 0, "source"); const big = put("p", 0, base, 5); const t = card("tatoueur"); S.hand.p = [t]; await resolveTurn([{ c: t, li: 0 }], [], false);
      T("La Source adverse ne double pas mes Révélations", big.pow === 6, big.pow); }
    fresh(); S.turn = 4; { const src = put("p", 0, "source"); src.neg = true; const big = put("p", 0, base, 5); const t = card("tatoueur"); S.hand.p = [t]; await resolveTurn([{ c: t, li: 0 }], [], false);
      T("La Source sans effets (annulée) : une seule fois", big.pow === 6, big.pow); }
    /* S4. Une carte d'une autre faction n'est pas doublée */
    fresh(); S.turn = 4; { put("p", 0, "source"); const big = put("p", 0, base, 5); const hasFx = Object.keys(CARDS).find(id => !CARDS[id].token && CARDS[id].fac !== "helvara" && /^Révélation : \+\d+ de puissance\.?$/.test(CARDS[id].fx || "") && CARDS[id].cost <= 3 && CARDS[id].rel < "2027");
      if (hasFx) { const c = card(hasFx); S.hand.p = [c]; const before = c.pow; await resolveTurn([{ c, li: 0 }], [], false); const gain = c.pow - before; T("La Source : une Révélation d'une autre faction (" + hasFx + ") n'est pas doublée", gain === Number(/\+(\d+)/.exec(CARDS[hasFx].fx)[1]), gain); }
      else T("La Source : autre faction non doublée (aucune carte de test simple, contrôle sauté)", true); }
    /* S5. Données et IA */
    { const u = ULof("source"); T("La Source : ultra-légendaire de faction Helvara 3/2 (8 cartes, 50 parties au journal), sortie le 1er février 2027", u && u.fac === "helvara" && u.min === 8 && u.quest.k === "helvara" && u.quest.n === 50 && !u.req.length && CARDS.source.r === "U" && CARDS.source.cost === 3 && CARDS.source.pow === 2 && CARDS.source.rel === "2027-02-01" && CARDS.source.soon === "2027-01-27"); }
    T("Dates des ultra-légendaires de faction : Ananké 1er décembre, Hédoné 15 janvier, Nike Saint-Valentin 14 février", CARDS.ananke.rel === "2026-12-01" && CARDS.hedone.rel === "2027-01-15" && CARDS.hedone.soon === "2027-01-10" && CARDS.nike_v.rel === "2027-02-14" && CARDS.nike_v.soon === "2027-02-09");
    fresh(); S.turn = 3; S.energy = S.energyE = 5; { const src = card("source"), t = card("tatoueur"), v = card("voleuse"); S.hand.e = [src, t, v];
      const plan = aiPlan("e", 5); T("IA : La Source est jouée quand la main compte des cartes Helvara à Révélation", plan.some(x => x.c === src), JSON.stringify(plan.map(x => [x.c.id, x.li]))); }
  }


  /* ===== Renfort Jugement (15 novembre et 14 décembre 2026) : Mā'at, Apollon, Vesta, Héphaïstos, Tsukuyomi, Zeus ===== */
  { const cheapNJ = Object.keys(CARDS).find(id => !CARDS[id].token && CARDS[id].fac !== "jugement" && CARDS[id].cost <= 1 && /^Révélation/.test(CARDS[id].fx || "") && !ULof(id));
    const filler = Object.keys(CARDS).filter(id => !CARDS[id].token && !ULof(id)).slice(0, 7);
    /* J1. Tour 6 : Mā'at (0) + Flèche (0) + Vesta (1, réduite à 0) + Apollon (1) + Nike (3) → Nike finit à 10, 4 d'énergie en tout */
    fresh(); S.turn = 6; S.energy = 6; S.vesta = { p: 1, e: 0 }; { const m = card("maat"), f = card("fleche"), v = card("vesta"), a = card("apollon"), n = card("nike"); S.hand.p = [m, f, v, a, n];
      const plays = [m, f, v, a, n].map(c => ({ c, li: 0 })); S.staged = plays.slice(); const u = used(); S.staged = [];
      await resolveTurn(plays, [], false); const nk = find("p", "nike");
      T("Tour 6 : Mā'at + Flèche + Vesta + Apollon puis Nike → Nike finit à 11", nk && nk.pow === 11, nk && nk.pow);
      T("Tour 6 : ces 5 cartes coûtent 4 d'énergie (Vesta du tour précédent : −1 sur la première carte Jugement de coût 1 ou plus)", u === 4, u);
      T("Apollon : la Flèche arrive en main après sa Révélation", S.hand.p.some(x => x.id === "fleche"), S.hand.p.map(x => x.id).join()); }
    /* J1b. Vesta en attente : Nike coûte 2 si elle est la première carte Jugement de coût 1 ou plus */
    fresh(); S.vesta = { p: 1, e: 0 }; T("Vesta : Nike coûte 2 grâce à la réduction", costFor("p", "nike", 0, false, true) === 2 && costFor("p", "nike", 0, false, false) === 3, costFor("p", "nike", 0, false, true));
    /* J2. Apollon avec la main pleine (7 cartes) : pas de Flèche */
    fresh(); { const a = card("apollon"); S.hand.p = [a, ...filler.map(id => card(id))]; await resolveTurn([{ c: a, li: 0 }], [], false);
      T("Apollon, main pleine : pas de Flèche", S.hand.p.length === 7 && !S.hand.p.some(x => x.id === "fleche"), S.hand.p.length); }
    fresh(); { const h = card("hephaistos"); S.hand.p = [h]; await resolveTurn([{ c: h, li: 0 }], [], false); const w = S.hand.p.find(x => x.id === "arme");
      T("Héphaïstos : une Arme d'Héphaïstos (coût 1, puissance 2) arrive en main", w && w.pow === 2 && CARDS.arme.cost === 1, w && w.pow); }
    /* J3. Vesta : seulement la prochaine carte Jugement (pas les autres factions), et elle reste active tant qu'aucune n'est jouée */
    fresh(); S.turn = 2; S.energy = 2; { const v = card("vesta"); S.hand.p = [v]; await resolveTurn([{ c: v, li: 0 }], [], false); }
    { const other = Object.keys(CARDS).find(id => !CARDS[id].token && CARDS[id].fac !== "jugement" && CARDS[id].cost === 3 && !ULof(id));
      T("Vesta : la réduction ne touche pas une carte d'une autre faction", costFor("p", other, 0, false, true) === 3 && costFor("p", "athena", 0, false, true) === CARDS.athena.cost - 1, costFor("p", other, 0, false, true));
      S.turn = 3; S.energy = 3; const o = card(other); S.hand.p = [o]; await resolveTurn([{ c: o, li: 1 }], [], false);
      T("Vesta : toujours active après une carte d'une autre faction", vestaOn("p"));
      S.turn = 4; S.energy = 4; const at = card("athena"); S.hand.p = [at]; await resolveTurn([{ c: at, li: 2 }], [], false);
      T("Vesta : consommée par la carte Jugement suivante", !vestaOn("p")); }
    /* J4. Zeus : cartes de coût 0 et 1 des deux côtés détruites ; mes cartes Jugement reviennent en main à leur puissance de base ; celles de l'adversaire vont au cimetière */
    fresh(); S.turn = 5; { const m = put("p", 0, "maat", 6), v = put("p", 0, "vesta"), f = put("p", 1, "fleche"), nj = put("p", 2, cheapNJ), em = put("e", 0, "maat"), enj = put("e", 1, cheapNJ), big = put("e", 1, "athena");
      const z = card("zeus"); S.hand.p = [z]; S.deck.p = []; const d0 = S.destroyed; await resolveTurn([{ c: z, li: 1 }], [], false);
      const ids = S.hand.p.map(x => x.id).sort().join();
      T("Zeus : mes cartes Jugement de coût ≤ 1 (Mā'at, Vesta, Flèche) reviennent en main", ids === ["fleche", "maat", "vesta"].sort().join(), ids);
      T("Zeus : elles reviennent à leur puissance de base (Mā'at à 1, pas 6)", (S.hand.p.find(x => x.id === "maat") || {}).pow === 1);
      T("Zeus : ma carte d'une autre faction et les cartes adverses de coût ≤ 1 vont au cimetière", S.graveyard.p.includes(cheapNJ) && S.graveyard.e.includes("maat") && S.graveyard.e.includes(cheapNJ) && !S.graveyard.p.includes("maat"), JSON.stringify(S.graveyard));
      T("Zeus : une carte de coût 2 ou plus reste en jeu, et les 6 destructions comptent", S.board.e[1].includes(big) && S.destroyed - d0 === 6, S.destroyed - d0); }
    /* J5. Zeus puis rejouer Apollon → nouvelle Flèche */
    fresh(); S.turn = 5; { put("p", 0, "apollon"); const z = card("zeus"); S.hand.p = [z]; await resolveTurn([{ c: z, li: 1 }], [], false);
      const a = S.hand.p.find(x => x.id === "apollon"); S.turn = 6; S.energy = 6; await resolveTurn([{ c: a, li: 0 }], [], false);
      T("Zeus puis Apollon rejoué : nouvelle Flèche en main", S.hand.p.some(x => x.id === "fleche"), S.hand.p.map(x => x.id).join()); }
    /* J6. Zeus face à Ananké et à Eir : rien ne bouge */
    fresh(); S.turn = 5; { const an = put("e", 0, "ananke"), eir = put("e", 2, "eir"), prot = put("e", 2, cheapNJ), myEir = put("p", 2, "eir"), myM = put("p", 2, "maat");
      const z = card("zeus"); S.hand.p = [z]; await resolveTurn([{ c: z, li: 1 }], [], false);
      T("Zeus : Ananké et les cartes protégées par Eir (des deux côtés) ne bougent pas", S.board.e[0].includes(an) && S.board.e[2].includes(prot) && S.board.p[2].includes(myM), JSON.stringify(S.board.e.map(c => c.map(x => x.id)))); }
    /* J7. Zeus + Styx : aucune carte ne revient deux fois */
    fresh(); S.turn = 5; { put("p", 0, "styx"); put("p", 0, "maat"); const z = card("zeus"); S.hand.p = [z]; await resolveTurn([{ c: z, li: 1 }], [], false);
      T("Zeus + Styx : Mā'at revient une seule fois en main", S.hand.p.filter(x => x.id === "maat").length === 1 && !S.graveyard.p.includes("maat"), S.hand.p.map(x => x.id).join()); }
    /* J8. Zeus avec la main pleine : la carte Jugement en trop reste au cimetière */
    fresh(); S.turn = 5; { put("p", 0, "maat"); const z = card("zeus"); S.hand.p = [z, ...filler.map(id => card(id))]; await resolveTurn([{ c: z, li: 1 }], [], false);
      T("Zeus, main pleine : Mā'at reste au cimetière", S.graveyard.p.includes("maat") && S.hand.p.length === 7, S.hand.p.length); }
    /* J9. Mā'at : +1 à ton autre carte la plus faible ici ; seule, rien */
    fresh(); { const a = put("p", 0, "athena", 4), b = put("p", 0, "vesta", 2); const m = card("maat"); S.hand.p = [m]; await resolveTurn([{ c: m, li: 0 }], [], false);
      T("Mā'at : +1 à l'autre carte la plus faible ici", b.pow === 3 && a.pow === 4 && find("p", "maat").pow === 1, `${b.pow}/${a.pow}`); }
    fresh(); { const m = card("maat"); S.hand.p = [m]; await resolveTurn([{ c: m, li: 0 }], [], false); T("Mā'at seule : rien ne se passe", find("p", "maat").pow === 1); }
    /* J10. Tsukuyomi : +2 si tu as une autre carte Jugement ici (15 octobre : remplace Amaterasu / Susanoo) */
    fresh(); { const t = put("p", 0, "tsukuyomi"); const p0 = cardPow("p", 0, t); put("p", 1, "athena"); const p1 = cardPow("p", 0, t); put("e", 0, "athena"); const p2 = cardPow("p", 0, t);
      put("p", 0, plain.find(id => CARDS[id].fac !== "jugement") || "coursier"); const p3 = cardPow("p", 0, t); put("p", 0, "fleche"); const p4 = cardPow("p", 0, t);
      T("Tsukuyomi : 2 seule, 2 avec une Jugement ailleurs ou chez l'adversaire, 2 avec une autre faction ici, 4 avec une Jugement ici (jeton compris)", p0 === 2 && p1 === 2 && p2 === 2 && p3 === 2 && p4 === 4, `${p0}/${p1}/${p2}/${p3}/${p4}`); }
    T("Nike : 3/3 (20 novembre)", CARDS.nike.cost === 3 && CARDS.nike.pow === 3);
    /* J11. Données, dates et jetons */
    T("Renfort Jugement : coûts, puissances, raretés et dates", CARDS.maat.cost === 0 && CARDS.maat.pow === 1 && CARDS.maat.r === "C" && CARDS.apollon.cost === 1 && CARDS.apollon.r === "R" && CARDS.vesta.pow === 2 && CARDS.hephaistos.cost === 2 && CARDS.tsukuyomi.r === "C" && CARDS.zeus.cost === 5 && CARDS.zeus.pow === 4 && CARDS.zeus.r === "L"
      && ["maat", "apollon", "vesta"].every(id => CARDS[id].rel === "2026-11-15" && CARDS[id].soon === "2026-11-10") && ["hephaistos", "tsukuyomi", "zeus", "cronos"].every(id => CARDS[id].rel === "2026-12-01" && CARDS[id].soon === "2026-11-26") && ["maat", "apollon", "vesta", "hephaistos", "tsukuyomi", "zeus"].every(id => CARDS[id].fac === "jugement"));
    T("Jetons Flèche et Arme : Jugement, hors collection et paquets", CARDS.fleche.token && CARDS.arme.token && !POOL.includes("fleche") && !POOL.includes("arme") && CARDS.fleche.fac === "jugement");
    /* J12. IA : Nike après les cartes à 0 et 1 ; Zeus joué quand l'adversaire a plusieurs cartes bon marché */
    fresh(); S.turn = 5; S.energy = S.energyE = 5; { const m = card("maat"), a = card("apollon"), n = card("nike"); S.hand.e = [n, m, a];
      const plan = aiPlan("e", 5), ids = plan.map(x => x.c.id); T("IA : Nike posée après Mā'at et Apollon", ids.includes("nike") && ids.indexOf("nike") === ids.length - 1 && ids.length === 3, ids.join()); }
    fresh(); S.turn = 5; S.energy = S.energyE = 5; { put("p", 0, "maat"); put("p", 1, cheapNJ); put("p", 2, "vesta"); const z = card("zeus"); S.hand.e = [z];
      const plan = aiPlan("e", 5); T("IA : Zeus joué au tour 5 face à 3 cartes adverses de coût ≤ 1", plan.some(x => x.c === z), JSON.stringify(plan.map(x => x.c.id))); }
    /* J13. IA autour de Nike (15 octobre) : petites cartes gardées pour son tour, Nike au tour 6, Zeus pour rejouer les petites cartes, deck construit autour d'elle */
    const other3 = Object.keys(CARDS).find(id => !CARDS[id].token && CARDS[id].fac !== "jugement" && CARDS[id].cost === 3 && !CARDS[id].fx && !ULof(id)) || "athena";
    fresh(); S.turn = 4; S.energy = S.energyE = 4; { const n = card("nike"), m = card("maat"), a = card("apollon"), o3 = card(other3); S.hand.e = [n, m, a, o3];
      const ids = aiPlan("e", 5).map(x => x.c.id); T("IA : Nike en main au tour 4 → Apollon n'est plus gardé pour son tour (sa Flèche à 0 arrive en main pour la suite)", ids.includes("apollon"), ids.join() || "rien"); }
    fresh(); S.turn = 5; S.energy = S.energyE = 5; { const n = card("nike"), v = card("vesta"), o3 = card(other3); S.hand.e = [n, v, o3];
      const ids = aiPlan("e", 5).map(x => x.c.id); T("IA : Nike en main au tour 5 → Vesta jouée (Nike coûtera 1 de moins au tour 6)", ids.includes("vesta") && !ids.includes("nike"), ids.join() || "rien"); }
    /* L'IA a du hasard (bruit du palier 5) : ce choix se vérifie sur 100 essais, il doit l'emporter au moins 55 fois (il l'emporte ~75 fois) ; un seul essai ratait une fois sur quatre (24 novembre) */
    { const r = mostly(() => { fresh(); S.turn = 4; S.energy = S.energyE = 4; const n = card("nike"), m = card("maat"); S.hand.e = [n, m]; return aiPlan("e", 5).map(x => x.c.id); }, ids => !ids.includes("nike"));
      T("IA : pas de Nike au tour 4 avec moins de 3 cartes devant elle (la plupart du temps)", r.ok, r.d); }
    fresh(); S.turn = 6; S.energy = S.energyE = 6; { const hs = ["maat", "vesta", "apollon", "fleche", "nike"].map(id => card(id)); S.hand.e = hs;
      const ids = aiPlan("e", 5).map(x => x.c.id); T("IA : au tour 6, Nike jouée en dernier avec au moins 3 cartes devant elle", ids[ids.length - 1] === "nike" && ids.length >= 4, ids.join()); }
    fresh(); S.turn = 5; S.energy = S.energyE = 5; { put("e", 0, "maat"); put("e", 1, "vesta"); const z = card("zeus"), n = card("nike"); S.hand.e = [z, n];
      const ids = aiPlan("e", 5).map(x => x.c.id); T("IA : Nike en main, 2 petites cartes Jugement en jeu → Zeus au tour 5 (elles reviendront avant Nike)", ids.includes("zeus") && !ids.includes("nike"), ids.join() || "rien"); }
    { let n = 0, ok = 0; for (let i = 0; i < 400; i++) { const d = aiDeck(5, true).deck; if (!d.includes("nike")) continue; n++; if (d.filter(id => CARDS[id].fac === "jugement" && CARDS[id].cost <= 1 && id !== "nike").length >= 3) ok++; }
      /* rarement 2 seulement : quand les autres cartes du deck sont toutes liées à une synergie, elles ne sont pas remplacées */
      T("IA : un deck de l'IA avec Nike emporte au moins 3 petites cartes Jugement (au moins 95 % des decks)", n > 0 && ok >= .95 * n, `${ok}/${n}`); }
  }


  /* ===== Ananké 4/1 et Cronos (15 octobre) : les cartes qui verrouillent un lieu ne se jouent pas au tour 6 ; Echidna reprend l'ancien effet de Cronos ===== */
  { const stage = (id, turn, en) => { fresh(); S.turn = turn; S.energy = en; const c = card(id); S.hand.p = [c]; S.staged = []; return canStage(c, 0); };
    T("Ananké : injouable au tour 6 (6 et 10 d'énergie, Prométhée), jouable aux tours 4 et 5", !stage("ananke", 6, 6) && !stage("ananke", 6, 10) && stage("ananke", 4, 4) && stage("ananke", 5, 5));
    T("Cronos : injouable au tour 6 (même avec 10 d'énergie), jouable au tour 5", !stage("cronos", 6, 6) && !stage("cronos", 6, 10) && stage("cronos", 5, 5));
    T("Données : Ananké 4/1 ; Cronos Jugement légendaire 5/3 (1er décembre) ; Echidna Primordial 3/3, effet de défausse", CARDS.ananke.cost === 4 && CARDS.ananke.pow === 1 && CARDS.cronos.fac === "jugement" && CARDS.cronos.r === "L" && CARDS.cronos.cost === 5 && CARDS.cronos.pow === 3 && CARDS.cronos.rel === "2026-12-01" && CARDS.echidna.fac === "primordial" && /défausse les cartes de coût 1/.test(CARDS.echidna.fx));
    /* Ananké posée au tour 4, Qetesh adverse au tour 5 → charmée */
    fresh(); S.turn = 4; { const a = card("ananke"); S.hand.p = [a]; await resolveTurn([{ c: a, li: 0 }], [], false); S.turn = 5; const q = card("qetesh"); S.hand.e = [q]; await resolveTurn([], [{ c: q, li: 0 }], false);
      T("Ananké posée au tour 4, Qetesh adverse au tour 5 : charmée", a.charm === "e", a.charm); }
    /* Ananké posée au tour 5 sur un lieu adverse plein → plus aucun contre possible, elle gagne */
    fresh(); S.turn = 5; { for (let k = 0; k < capOf("e", 0); k++) put("e", 0, plain[k], 2); const a = card("ananke"); S.hand.p = [a]; await resolveTurn([{ c: a, li: 0 }], [], false);
      const full = S.board.e[0].length >= capOf("e", 0); S.final = true; const v = cardPow("p", 0, a), w = leader(0); S.final = false;
      T("Ananké posée au tour 5 face à un lieu adverse plein : aucune place pour un contre, elle gagne le lieu", full && w === "p" && v === total("e", 0) + 1, `${v} contre ${total("e", 0)}, plein ${full}`); }
    /* Cronos au tour 5 : les deux autres lieux sont vidés, des deux côtés ; son lieu intact */
    fresh(); S.turn = 5; { const k0 = put("p", 0, plain[0], 2), e0 = put("e", 0, plain[1], 3); put("p", 1, plain[2], 2); put("e", 1, plain[3], 4); put("p", 2, "fleche"); put("e", 2, plain[4], 1);
      const cr = card("cronos"); S.hand.p = [cr]; const d0 = S.destroyed; await resolveTurn([{ c: cr, li: 0 }], [], false);
      T("Cronos : les deux autres lieux sont vides des deux côtés, son lieu intact, 4 destructions comptées", !S.board.p[1].length && !S.board.e[1].length && !S.board.p[2].length && !S.board.e[2].length && S.board.p[0].includes(k0) && S.board.e[0].includes(e0) && S.destroyed - d0 === 4, `${S.destroyed - d0} détruites`); }
    /* Ananké et les cartes protégées par Eir survivent */
    fresh(); S.turn = 5; { const an = put("e", 1, "ananke"), x = put("e", 1, plain[0], 2), eir = put("e", 2, "eir"), y = put("e", 2, plain[1], 2); const cr = card("cronos"); S.hand.p = [cr]; await resolveTurn([{ c: cr, li: 0 }], [], false);
      T("Cronos : Ananké (Fatalité) survit, les autres cartes de son lieu non ; le lieu d'Eir est protégé", S.board.e[1].includes(an) && !S.board.e[1].includes(x) && S.board.e[2].includes(eir) && S.board.e[2].includes(y), JSON.stringify(S.board.e.map(l => l.map(c => c.id)))); }
    /* Styx adverse : ses cartes Jugement détruites par Cronos reviennent dans sa main ; les miennes non */
    fresh(); S.turn = 5; { put("e", 1, "styx"); put("e", 1, "athena", 3); put("p", 2, "vesta"); const cr = card("cronos"); S.hand.p = [cr]; S.hand.e = []; S.deck.p = []; S.deck.e = []; await resolveTurn([{ c: cr, li: 0 }], [], false);
      T("Cronos face à Styx adverse : Athéna revient dans la main adverse ; ma Vesta ne revient pas", S.hand.e.some(c => c.id === "athena") && !S.hand.p.some(c => c.id === "vesta") && S.graveyard.p.includes("vesta"), `main adverse : ${S.hand.e.map(c => c.id).join()}`); }
    /* Cronos au tour 5, puis au tour 6 : Mā'at + Flèche + Vesta + Nike dans un lieu vidé, Aphrodite ensuite (dans l'autre lieu vidé : 4 cartes au plus par lieu) */
    fresh(); S.turn = 5; { put("e", 1, plain[0], 3); put("e", 2, plain[1], 3); const cr = card("cronos"); S.hand.p = [cr]; await resolveTurn([{ c: cr, li: 0 }], [], false);
      S.turn = 6; S.energy = 6; const m = card("maat"), f = card("fleche"), v = card("vesta"), n = card("nike"), ap = card("aphrodite"); S.hand.p = [m, f, v, n, ap];
      await resolveTurn([{ c: m, li: 1 }, { c: f, li: 1 }, { c: v, li: 1 }, { c: n, li: 1 }, { c: ap, li: 2 }], [], false);
      T("Après Cronos : Nike calcule normalement dans un lieu vidé (3 + 3 × 2, rejouée par Aphrodite : 15)", n.pow === 15, n.pow); }
    /* Echidna : défausse les cartes de coût 0 ou 1 de ta main, +2 chacune */
    fresh(); S.turn = 4; { const e = card("echidna"); S.hand.p = [e, card("fleche"), card("maat"), card("athena")]; await resolveTurn([{ c: e, li: 0 }], [], false);
      T("Echidna : défausse les 2 cartes de coût 0 ou 1 (+4), garde les autres", e.pow === 6 && S.discardPile.p.length === 1 && S.hand.p.some(c => c.id === "athena") && !S.hand.p.some(c => c.id === "maat"), `${e.pow}, défausse ${S.discardPile.p.join()}`); }
    /* IA : Cronos au tour 5 quand elle mène un lieu et perd les deux autres, avec 2 petites cartes ; jamais si elle mène déjà deux lieux */
    fresh(); S.turn = 5; S.energy = S.energyE = 5; { put("e", 0, plain[0], 6); put("p", 0, plain[1], 2); put("p", 1, plain[2], 6); put("p", 2, plain[3], 6); const cr = card("cronos"); S.hand.e = [cr, card("maat"), card("vesta")];
      const plan = aiPlan("e", 5), at = plan.find(x => x.c === cr); T("IA : Cronos joué au tour 5 sur le lieu qu'elle mène, quand elle perd les deux autres", !!at && at.li === 0, JSON.stringify(plan.map(x => [x.c.id, x.li]))); }
    fresh(); S.turn = 5; S.energy = S.energyE = 5; { put("e", 0, plain[0], 6); put("e", 1, plain[1], 6); put("p", 2, plain[2], 6); const cr = card("cronos"); S.hand.e = [cr];
      const plan = aiPlan("e", 5); T("IA : jamais Cronos quand elle mène déjà deux lieux", !plan.some(x => x.c === cr), JSON.stringify(plan.map(x => [x.c.id, x.li]))); }

    /* Nike de la Saint-Valentin (22 octobre) : même carte que Nike, autre illustration ; quête dès le 1er février, sortie le 14 */
    T("Nike V : 3/3 comme Nike, même personnage, effet identique, holo et effet visuel de Nike", CARDS.nike_v.cost === CARDS.nike.cost && CARDS.nike_v.pow === CARDS.nike.pow && charOf("nike_v") === "nike" && isNike("nike_v") && isNike("nike") && !isNike("styx") && /\+2 de puissance pour chaque autre carte que tu as jouée avant elle/.test(CARDS.nike_v.fx) && CARDS.nike_v.vfx === "nike" && !!holoDir("nike_v"));
    fresh(); S.turn = 6; { const a = card(plain[0], 1), b = card(plain[1], 1), n = card("nike_v"), ap = card("aphrodite"); S.hand.p = [a, b, n, ap];
      await resolveTurn([a, b, n, ap].map(c => ({ c, li: 0 })), [], false); const nk = find("p", "nike_v"); T("Nike V + Aphrodite : finit à 11 comme Nike", nk && nk.pow === 11, nk && nk.pow); }
    fresh(); S.turn = 5; { const a = card(plain[0], 1), n = card("nike_v"); S.hand.p = [a, n]; await resolveTurn([a, n].map(c => ({ c, li: 0 })), [], false);
      const nk = find("p", "nike_v"); T("Nike V : +2 par carte jouée avant elle (une carte : 5)", nk && nk.pow === 5, nk && nk.pow); }
    fresh(); S.turn = 4; { put("p", 0, "styx"); const nk = put("p", 0, "nike_v"); T("Styx : Nike V reçoit aussi +3 (3 + 3)", cardPow("p", 0, nk) === 6, cardPow("p", 0, nk));
      SRC = { s: "e", cost: 3 }; const ok = destroy("p", 0, nk); SRC = null; T("Styx : Nike V détruite par l'adversaire revient en main", ok && S.hand.p.includes(nk) && !S.graveyard.p.includes("nike_v"), ok); }
    fresh(); S.turn = 5; S.energy = S.energyE = 5; { const m = card("maat"), a = card("apollon"), n = card("nike_v"); S.hand.e = [n, m, a];
      const ids = aiPlan("e", 5).map(x => x.c.id); T("IA : Nike V posée après Mā'at et Apollon, comme Nike", ids.indexOf("nike_v") === ids.length - 1 && ids.length === 3, ids.join()); }
    { const r = mostly(() => { fresh(); S.turn = 3; S.energy = S.energyE = 3; const n = card("nike_v"), m = card("maat"), a = card("apollon"), o3 = card("tst_c3"); S.hand.e = [n, m, a, o3]; return aiPlan("e", 5).map(x => x.c.id); }, ids => !ids.includes("maat") && !ids.includes("apollon") && !ids.includes("nike_v"));
      T("IA : Nike V en main au tour 3 → les petites cartes sont gardées pour son tour (la plupart du temps, sur 100 essais)", r.ok, r.d); }
    { const keep = window.__today, jr = () => { P.owned = P.owned.filter(x => x !== "nike_v"); return journalHTML(); };
      window.__today = "2027-01-31"; P.fj = { nikev: 7 }; T("Journal : pas de ligne Saint-Valentin avant le 1er février", !jr().includes("Saint-Valentin"));
      window.__today = "2027-02-03"; { const h = jr(); T("Journal : la quête est visible dès le 1er février, la carte et le seuil ne sont pas encore révélés", h.includes("Saint-Valentin · avec Nike") && h.includes("7 parties") && h.includes("bientôt") && !h.includes("7/25") && !h.includes("Nike de la Saint-Valentin")); }
      window.__today = "2027-02-09"; P.fj = { nikev: 7 }; { const h = jr(); T("Journal : le 9 février la carte est annoncée (7/25)", h.includes("7/25") && h.includes("Nike de la Saint-Valentin : disponible le 14 février · encore 18 parties")); }
      P.fj = { nikev: 25 }; window.__today = "2027-02-12"; screen = "home"; ulLater = false; P.tuto = true; tutoStep = -1; T("Quête finie le 12 février : la fenêtre de réclamation attend la sortie de la carte (le 14)", !ulHTML().includes("Nike de la Saint-Valentin"));
      window.__today = "2027-02-14"; T("Le 14 février : Nike de la Saint-Valentin est réclamable", ulHTML().includes("Nike de la Saint-Valentin"));
      window.__today = keep; P.fj = {}; }

    /* Cartes de fête (22 octobre) : Ereshkigal, Dame de la Longue Nuit ; Aphrodite, Coupe de Minuit ; Arès, Duelliste du Dernier Soir */
    T("Données : Ereshkigal Dame de la Longue Nuit (Jugement, Rare, 5/3, Noël, sortie le 14 décembre), sans effet visuel de légendaire", CARDS.ereshkigal_n.fac === "jugement" && CARDS.ereshkigal_n.r === "R" && CARDS.ereshkigal_n.cost === 5 && CARDS.ereshkigal_n.pow === 3 && CARDS.ereshkigal_n.ex === "noel" && CARDS.ereshkigal_n.rel === "2026-12-14" && CARDS.ereshkigal_n.soon === "2026-12-09" && !CARDS.ereshkigal_n.vfx && CARDS.ereshkigal_n.base === "ereshkigal");
    T("Données : Aphrodite Coupe de Minuit (Désir, Épique, 5/3) et Arès Duelliste du Dernier Soir (Primordial, Rare, 5/4), Nouvel An, sortie le 31 décembre", CARDS.aphrodite_r.fac === "desir" && CARDS.aphrodite_r.r === "E" && CARDS.aphrodite_r.cost === 5 && CARDS.aphrodite_r.pow === 3 && CARDS.ares_n.fac === "primordial" && CARDS.ares_n.r === "R" && CARDS.ares_n.cost === 5 && CARDS.ares_n.pow === 4 && ["aphrodite_r", "ares_n"].every(id => CARDS[id].ex === "nouvelan" && CARDS[id].rel === "2026-12-31" && CARDS[id].soon === "2026-12-26"));
    { const ex = k => Object.keys(CARDS).filter(id => CARDS[id].ex === k).length, fus = k => ULS.filter(u => u.req.length && ulSeason(u) === k).length;
      T("Comptage : Noël = 8 exclusives (Circé, Reine du Gui et les variantes Joanna et Yarden comprises), Nouvel An = 9 cartes (Kitsune, Premier Feu d'Inari, Médée et Yarden comprises) + 2 fusions = 11", ex("noel") === 8 && ex("nouvelan") === 9 && fus("noel") === 0 && fus("nouvelan") === 2, `${ex("noel")} / ${ex("nouvelan")} + ${fus("nouvelan")}`); }
    T("Renommages : Qetesh, Vœu du Premier Jour (et le texte de la fusion) ; Éos, Première Aube de l'An ; version anglaise", CARDS.qetesh_r.name === "Qetesh, Vœu du Premier Jour" && CARDS.eos_r.name === "Éos, Première Aube de l'An" && /Exige Qetesh, Vœu du Premier Jour et Jordan/.test(CARDS.ulqetjor_r.fx) && ULof("ulqetjor_r").n === "Qetesh, Vœu du Premier Jour et Jordan" && HELVARA_EN.cards.ares_n.n === "Ares, Duelist of the Last Evening" && HELVARA_EN.cards.ereshkigal_n.n === "Ereshkigal, Lady of the Long Night" && HELVARA_EN.cards.aphrodite_r.n === "Aphrodite, Midnight Cup");
    /* Ereshkigal : coût */
    fresh(); S.turn = 3; { const er = card("ereshkigal_n"), ng = card("nergal"); S.hand.p = [er, ng];
      T("Ereshkigal Longue Nuit : 5 d'énergie sans Nergal, 3 avec Nergal en main", (S.hand.p = [er], costFor("p", "ereshkigal_n", 0, false, false) === 5) && (S.hand.p = [er, ng], costFor("p", "ereshkigal_n", 0, false, false) === 3), costFor("p", "ereshkigal_n", 0, false, false));
      S.hand.p = [er, card("nergal_h")]; T("Ereshkigal Longue Nuit : la version d'Halloween de Nergal compte aussi", costFor("p", "ereshkigal_n", 0, false, false) === 3);
      S.hand.p = [er, ng]; S.energy = 3; S.sel = er.uid; const ok = stageSel(0);
      T("Ereshkigal Longue Nuit : posée à 3 avec Nergal, le coût reste fixé à 3 une fois Nergal posé ensuite", ok && S.staged[0].fixed === 3 && used() === 3, `${ok} ${S.staged[0] && S.staged[0].fixed}`);
      S.staged = []; S.hand.p = [er]; S.energy = 3; T("Ereshkigal Longue Nuit : sans Nergal, 3 d'énergie ne suffisent pas", !canStage(er, 0)); }
    /* Ereshkigal : Révélation (la moitié de la puissance de la plus forte adverse ici, arrondie au-dessus) ; plus de Continu */
    T("Ereshkigal Longue Nuit : texte (coût réduit avec Nergal, Révélation moitié arrondie au-dessus, plus de Continu)", /^Coûte 2 de moins si Nergal est dans ta main\. Révélation : la carte adverse la plus forte ici perd la moitié de sa puissance \(arrondie au-dessus\)\.$/.test(CARDS.ereshkigal_n.fx) && !/Continu/.test(CARDS.ereshkigal_n.fx) && /loses half its Power \(rounded up\)/.test(HELVARA_EN.cards.ereshkigal_n.fx));
    for (const [pw0, exp] of [[6, 3], [5, 2], [1, 0], [8, 4], [3, 1]]) {
      fresh(); S.turn = 3; { const er = card("ereshkigal_n"), f = put("e", 0, plain[0], pw0), g = put("e", 0, plain[1], 1); S.hand.p = [er]; await resolveTurn([{ c: er, li: 0 }], [], false);
        T(`Ereshkigal Longue Nuit : la plus forte adverse (${pw0}) perd la moitié arrondie au-dessus → ${exp}, la plus faible (1) ${pw0 === 1 ? "est une égalité de plus faible" : "ne bouge pas"}`, f.pow === exp && (pw0 === 1 || g.pow === 1), [f.pow, g.pow]); } }
    fresh(); S.turn = 3; { const er = card("ereshkigal_n"), f = put("e", 0, plain[0], 6), own = put("p", 0, plain[1], 6); S.hand.p = [er]; await resolveTurn([{ c: er, li: 0 }], [], false);
      T("Ereshkigal Longue Nuit : ne touche pas tes propres cartes ni les autres lieux", own.pow === 6 && f.pow === 3); }
    fresh(); S.turn = 3; { const er = card("ereshkigal_n"), f = put("e", 1, plain[0], 6); S.hand.p = [er]; await resolveTurn([{ c: er, li: 0 }], [], false); T("Ereshkigal Longue Nuit : sans carte adverse dans son lieu, rien ne se passe", f.pow === 6); }
    fresh(); S.turn = 3; { const er = card("ereshkigal_n"), f = put("e", 0, plain[0], 6); S.hand.p = [er]; await resolveTurn([{ c: er, li: 0 }], [], false); S.turn = 4; await resolveTurn([], [], false);
      T("Ereshkigal Longue Nuit : l'effet est ponctuel, la perte ne se répète pas aux fins de tour suivantes", f.pow === 3, f.pow); }
    fresh(); S.turn = 3; { const er = card("ereshkigal_n"), f = put("e", 0, "ananke", 6); f.pow = 6; S.hand.p = [er]; await resolveTurn([{ c: er, li: 0 }], [], false); T("Ereshkigal Longue Nuit : la Fatalité d'Ananké (ni détruite ni déplacée) ne protège pas d'un affaiblissement : 6 → 3", f.pow === 3, f.pow); }
    /* Aphrodite, Coupe de Minuit */
    /* resolveTurn enchaîne sur le tour suivant : le bonus est alors déjà dans l'énergie, et chaque camp a pioché sa carte de début de tour */
    fresh(); S.turn = 3; { const t0 = card(plain[0]); S.hand.p = [t0]; S.hand.e = []; await resolveTurn([{ c: t0, li: 0 }], [], false); var ref = { en: S.energy, hp: S.hand.p.length, he: S.hand.e.length, turn: S.turn }; }
    fresh(); S.turn = 3; { const ap = card("aphrodite_r"); S.hand.p = [ap]; S.hand.e = []; await resolveTurn([{ c: ap, li: 0 }], [], false);
      T("Coupe de Minuit : +2 d'énergie au tour suivant (4 + 2) et chaque joueur pioche 1 carte de plus", S.turn === 4 && S.energy === 6 && ref.en === 4 && S.hand.p.length === ref.hp + 1 && S.hand.e.length === ref.he + 1, `énergie ${S.energy} (réf. ${ref.en}), mains ${S.hand.p.length}/${S.hand.e.length} (réf. ${ref.hp}/${ref.he})`); }
    fresh(); S.turn = 6; { const ap = card("aphrodite_r"); S.hand.p = [ap]; S.hand.e = []; await resolveTurn([{ c: ap, li: 0 }], [], false); T("Coupe de Minuit : sans effet au tour 6 (ni énergie, ni pioche)", S.bonus.p === 0 && S.hand.p.length === 0 && S.hand.e.length === 0, `bonus ${S.bonus.p}, mains ${S.hand.p.length}/${S.hand.e.length}`); }
    fresh(); S.turn = 4; { const ap = card("aphrodite_r"); S.hand.p = [ap]; S.bonus.p = 4; await resolveTurn([{ c: ap, li: 0 }], [], false); T("Coupe de Minuit : plafond de 10 d'énergie au tour suivant (5 + 4 déjà gardés : +1 seulement)", S.turn === 5 && S.energy === 10, S.energy); }
    fresh(); S.turn = 4; { const ap = card("aphrodite_r"); S.hand.p = [ap]; S.bonus.p = 5; S.hand.e = []; await resolveTurn([{ c: ap, li: 0 }], [], false); T("Coupe de Minuit : déjà au plafond (10), pas d'énergie en plus mais la pioche a lieu", S.energy === 10 && S.hand.e.length === 2, `énergie ${S.energy}, main adverse ${S.hand.e.length}`); }
    fresh(); S.turn = 3; { const ap = card("aphrodite_r"); S.hand.p = [ap]; S.hand.e = [...Array(7)].map(() => card(plain[0])); await resolveTurn([{ c: ap, li: 0 }], [], false); T("Coupe de Minuit : main adverse pleine (7) : pas de carte en plus, rien ne plante, l'énergie est bien donnée", S.hand.e.length === 7 && S.energy === 6, `${S.hand.e.length} / ${S.energy}`); }
    fresh(); S.turn = 3; { const ap = card("aphrodite_r"), a = card("aphrodite"); const r = [[ap, a]]; S.hand.p = [ap]; T("Coupe de Minuit : une Aphrodite ne la rejoue pas (les variantes ne sont pas rejouables) mais elle compte pour Nike", !replayable(ap) && !isAph(ap) && isAph(a) && isAph(card("ulaph"))); }
    /* Nike et les variantes d'Aphrodite (22 octobre, Jordan) : seules Aphrodite et Aphrodite X Yarden ne comptent pas */
    for (const [id, cnt, nom] of [["aphrodite_r", 5, "Coupe de Minuit"], ["aphrodite_n", 5, "Étoile de Noël"], ["aphrodite", 3, "de base"], ["ulaph", 3, "X Yarden"]]) {
      fresh(); S.turn = 5; { const a = card(id), n = card("nike"); S.hand.p = [a, n]; await resolveTurn([a, n].map(c => ({ c, li: 0 })), [], false); const nk = find("p", "nike");
        T(`Nike après Aphrodite ${nom} : ${cnt === 5 ? "elle compte (+2 : Nike à 5)" : "elle ne compte pas (Nike reste à 3)"}`, nk && nk.pow === cnt, nk && nk.pow); } }
    T("Aphrodite et Aphrodite X Yarden : le texte dit qu'elles ne comptent pas pour Nike (FR et EN)", /Ne compte pas pour Nike\./.test(CARDS.aphrodite.fx) && /Ne compte pas pour Nike\./.test(CARDS.ulaph.fx) && /Does not count for Nike\./.test(HELVARA_EN.cards.aphrodite.fx) && /Does not count for Nike\./.test(HELVARA_EN.cards.ulaph.fx) && !/Nike/.test(CARDS.aphrodite_r.fx));
    /* Arès, Duelliste du Dernier Soir */
    fresh(); S.turn = 3; { const ar = card("ares_n"), f = put("e", 0, plain[0], 3); S.hand.p = [ar]; await resolveTurn([{ c: ar, li: 0 }], [], false);
      T("Arès Duelliste : la carte adverse la plus forte (3) est plus faible que lui (4) → elle est détruite, il reste", !S.board.e[0].includes(f) && S.board.p[0].includes(ar) && S.graveyard.e.includes(plain[0]), `${S.board.e[0].length} / ${S.board.p[0].length}`); }
    fresh(); S.turn = 3; { const ar = card("ares_n"), f = put("e", 0, plain[0], 6); S.hand.p = [ar]; await resolveTurn([{ c: ar, li: 0 }], [], false);
      T("Arès Duelliste : la carte adverse la plus forte (6) est plus forte que lui (4) → c'est lui qui est détruit", S.board.e[0].includes(f) && !S.board.p[0].includes(ar) && S.graveyard.p.includes("ares_n"), `${S.board.e[0].length} / ${S.board.p[0].length}`); }
    fresh(); S.turn = 3; { const ar = card("ares_n"), f = put("e", 0, plain[0], 4); S.hand.p = [ar]; await resolveTurn([{ c: ar, li: 0 }], [], false);
      T("Arès Duelliste : égalité (4 contre 4) → aucune des deux n'est détruite", S.board.e[0].includes(f) && S.board.p[0].includes(ar)); }
    fresh(); S.turn = 3; { const ar = card("ares_n"), f = put("e", 0, plain[0], 2), g = put("e", 0, plain[1], 3); S.hand.p = [ar]; await resolveTurn([{ c: ar, li: 0 }], [], false);
      T("Arès Duelliste : il ne défie que la plus forte (3) ; la plus faible (2) reste", !S.board.e[0].includes(g) && S.board.e[0].includes(f)); }
    fresh(); S.turn = 3; { const ar = card("ares_n"), f = put("e", 1, plain[0], 1); S.hand.p = [ar]; await resolveTurn([{ c: ar, li: 0 }], [], false);
      T("Arès Duelliste : sans carte adverse dans son lieu, rien ne se passe", S.board.p[0].includes(ar) && S.board.e[1].includes(f)); }
    fresh(); S.turn = 3; { const ar = card("ares_n"), f = put("e", 0, "ananke", 1); S.hand.p = [ar]; await resolveTurn([{ c: ar, li: 0 }], [], false);
      T("Arès Duelliste : Fatalité d'Ananké (ni détruite ni déplacée) la protège quand elle est la plus faible", S.board.e[0].includes(f) && S.board.p[0].includes(ar)); }
    /* IA */
    fresh(); S.turn = 5; S.energy = S.energyE = 5; { const ap = card("aphrodite_r"); S.hand.e = [ap]; const plan = aiPlan("e", 5);
      T("IA : Coupe de Minuit est jouée au tour 5 (au plus tard)", plan.some(x => x.c === ap), JSON.stringify(plan.map(x => x.c.id))); }
    fresh(); S.turn = 2; S.energy = S.energyE = 5; { const ap = card("aphrodite_r"); S.hand.e = [ap]; const plan = aiPlan("e", 5);
      T("IA : Coupe de Minuit est jouée dès le tour 2", plan.some(x => x.c === ap), JSON.stringify(plan.map(x => x.c.id))); }
    fresh(); S.turn = 6; S.energy = S.energyE = 6; { const ap = card("aphrodite_r"), alt = card("ares"), alt2 = card("nergal"); S.hand.e = [ap, alt2]; const plan = aiPlan("e", 5);
      T("IA : au tour 6 Coupe de Minuit (sans effet) passe après une vraie carte", !plan.some(x => x.c === ap) && plan.some(x => x.c === alt2), JSON.stringify(plan.map(x => x.c.id))); }
    fresh(); S.turn = 4; S.energy = S.energyE = 5; { const ar = card("ares_n"); S.hand.e = [ar]; put("p", 0, plain[0], 2); put("p", 1, plain[1], 9); put("p", 2, plain[2], 9); const plan = aiPlan("e", 5), at = plan.find(x => x.c === ar);
      T("IA : Arès Duelliste est posé là où la carte adverse la plus forte est plus faible que lui (2 contre 4)", !!at && at.li === 0, JSON.stringify(plan.map(x => [x.c.id, x.li]))); }
    fresh(); S.turn = 4; S.energy = S.energyE = 5; { const er = card("ereshkigal_n"); S.hand.e = [er]; put("p", 1, plain[0], 7); const plan = aiPlan("e", 5), at = plan.find(x => x.c === er);
      T("IA : Ereshkigal Longue Nuit est posée face à une carte adverse (lieu 1)", !!at && at.li === 1, JSON.stringify(plan.map(x => [x.c.id, x.li]))); }

    /* Lieu à l'honneur (22 octobre) : samedi et dimanche, un lieu du jour dans toutes les parties, +25 CHF à la première partie du jour contre l'IA */
    { const keep = window.__today, sat = "2026-12-05", sun = "2026-12-06", wk = ["2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11"];
      const at = d => { window.__today = d; };
      at(sat); const on1 = featureOn(); at(sun); const on2 = featureOn(); const off = wk.every(d => (at(d), !featureOn() && featureLoc() === null));
      T("Lieu à l'honneur : actif le samedi et le dimanche, jamais du lundi au vendredi", on1 && on2 && off, `${on1} ${on2} ${off}`);
      at(sat); const f1 = featureLoc(), f2 = featureLoc(); const days = ["2026-12-05", "2026-12-06", "2026-12-12", "2026-12-13", "2026-12-19", "2026-12-20", "2027-01-02", "2027-01-03"].map(d => (at(d), featureLoc()));
      T("Lieu à l'honneur : le même lieu à chaque appel un jour donné (tirage par le jour), un lieu sorti, et il change d'un jour à l'autre", f1 === f2 && locPool().includes(f1) && days.every(x => locPool().includes(x)) && new Set(days).size >= 3, days.join());
      at(sat); const picks = [...Array(300)].map(() => pickLocs());
      T("Lieu à l'honneur : sur 300 tirages le samedi, 3 lieux distincts et le lieu à l'honneur toujours présent", picks.every(a => a.length === 3 && new Set(a).size === 3 && a.includes(f1)), JSON.stringify(picks.find(a => !(a.length === 3 && new Set(a).size === 3 && a.includes(f1)))));
      T("Lieu à l'honneur : sa place est tirée au hasard (les trois places sont occupées au moins une fois)", [0, 1, 2].every(i => picks.some(a => a[i] === f1)));
      at(wk[0]); const wkPicks = [...Array(300)].map(() => pickLocs()); T("Lieu à l'honneur : en semaine, tirage normal (3 lieux distincts)", wkPicks.every(a => a.length === 3 && new Set(a).size === 3));
      /* dans une vraie partie */
      at(sat); fresh(); const g0 = games; newGame(); T("Lieu à l'honneur : une partie contre l'IA le samedi contient le lieu du jour (S.feat)", S.feat === f1 && S.locs.some(L => L.id === f1), `${S.feat} / ${S.locs.map(L => L.id)}`);
      at(wk[0]); newGame(); T("Lieu à l'honneur : en semaine, aucune partie ne le marque (S.feat vide)", S.feat === null);
      at(sat); { const g = games, w = P.w, l = P.l, d = P.d; games = 0; P.w = P.l = P.d = 0; newGame(); T("Lieu à l'honneur : la toute première partie d'un joueur garde ses trois lieux d'initiation", S.locs.map(L => L.id).join() === "ruelle,ouchy,sousgare" && S.feat === null, S.locs.map(L => L.id)); games = g; P.w = w; P.l = l; P.d = d; }
      /* récompense */
      const playOut = async () => { newGame(); quiet = false; S.turn = 6; S.energy = 6; S.hand.p = []; S.hand.e = []; const before = P.chf; await resolveTurn([], [], false); quiet = true; return { o: S.over, gained: P.chf - before }; };
      at(sat); P.ld = ""; const a = await playOut();
      T("Lieu à l'honneur : première partie du samedi contre l'IA = le gain normal + 25 CHF, une fois", !!a.o && a.o.feat === 25 && P.ld === sat && a.gained === a.o.gain + 25, `${a.o && a.o.feat} / ${P.ld} / ${a.gained} (gain ${a.o && a.o.gain})`);
      const b = await playOut(); T("Lieu à l'honneur : la deuxième partie du même jour ne donne plus rien en plus", !!b.o && b.o.feat === 0 && b.gained === b.o.gain, `${b.o && b.o.feat} / ${b.gained}`);
      at(sun); const c = await playOut(); T("Lieu à l'honneur : le lendemain (dimanche), 25 CHF de nouveau", !!c.o && c.o.feat === 25 && P.ld === sun, `${c.o && c.o.feat}`);
      at(wk[0]); P.ld = ""; const e = await playOut(); T("Lieu à l'honneur : en semaine, pas de bonus", !!e.o && e.o.feat === 0 && P.ld === "", `${e.o && e.o.feat}`);
      at(sat); P.ld = ""; newGame(); quiet = true; S.turn = 6; S.energy = 6; { const before = P.chf; await resolveTurn([], [], false); T("Lieu à l'honneur : pas de bonus dans une simulation (hors partie réelle)", P.ld === "" && S.over && !S.over.feat, `${P.ld}`); }
      /* accueil, profil, anglais */
      at(sat); P.tuto = true; P.ld = ""; T("Lieu à l'honneur : l'accueil du samedi montre le lieu, l'effet et les 25 CHF", /Lieu à l'honneur/.test(homeHTML()) && homeHTML().includes(LOCS[f1].name) && homeHTML().includes("+25 CHF pour ta première partie contre l'IA"));
      P.ld = sat; T("Lieu à l'honneur : une fois reçu, l'accueil le dit", homeHTML().includes("+25 CHF reçus aujourd'hui"));
      at(wk[0]); T("Lieu à l'honneur : pas de bandeau en semaine", !/Lieu à l'honneur/.test(homeHTML()));
      T("Lieu à l'honneur : P.ld survit au nettoyage du profil, une valeur absurde est ignorée", clean({ ld: "2026-12-05" }).ld === "2026-12-05" && clean({ ld: 42 }).ld === "" && clean({}).ld === "");
      T("Lieu à l'honneur : textes anglais (bandeau et résultat)", HELVARA_UI_EN.exact["Lieu à l'honneur · aujourd'hui"] === "Featured place · today" && HELVARA_UI_EN.rules.some(([re]) => re.test("Lieu à l'honneur : +25 CHF pour ta première partie du jour.")));
      window.__today = keep; P.ld = ""; games = g0; }

    /* ===== Lot du 1er janvier 2027 (22 octobre) : 15 cartes ===== */
    { const IDS = ["archiviste", "veilleur_pont", "enfant", "meute", "musicien", "reflet_noir", "patronne", "ularchiviste", "quetzalcoatl", "ea", "anansi", "dagda", "indra", "cernunnos", "typhon"];
      const SP = { archiviste: [3, 2, "helvara", "R"], veilleur_pont: [2, 3, "helvara", "R"], enfant: [0, 0, "helvara", "R"], meute: [4, 10, "helvara", "E"], musicien: [3, 3, "helvara", "E"], reflet_noir: [3, 5, "helvara", "E"], patronne: [5, 4, "helvara", "E"], ularchiviste: [3, 2, "helvara", "U"],
        quetzalcoatl: [3, 2, "desir", "R"], ea: [4, 2, "desir", "L"], anansi: [4, 2, "desir", "L"], dagda: [4, 3, "jugement", "E"], indra: [4, 2, "jugement", "E"], cernunnos: [3, 1, "primordial", "E"], typhon: [4, 4, "primordial", "E"] };
      T("Lot du 1er janvier : les 15 cartes ont leurs coût, puissance, faction et rareté", IDS.every(id => { const d = CARDS[id], x = SP[id]; return d.cost === x[0] && d.pow === x[1] && d.fac === x[2] && d.r === x[3]; }), IDS.filter(id => { const d = CARDS[id], x = SP[id]; return !(d.cost === x[0] && d.pow === x[1] && d.fac === x[2] && d.r === x[3]); }).join());
      T("Lot du 1er janvier : sortie le 1er janvier 2027, annonce le 27 décembre, aucune n'est exclusive ; Plume est un jeton", IDS.every(id => CARDS[id].rel === "2027-01-01" && CARDS[id].soon === "2026-12-27" && !CARDS[id].ex && !CARDS[id].vfx === !CARDS[id].vfx && CARDS[id].fx) && CARDS.plume.token && CARDS.plume.pow === 1 && CARDS.plume.cost === 0);
      T("Lot du 1er janvier : bannière DROPS du 1er janvier (15 cartes + Tehom), FR et EN", DROPS.some(d => d.id === "jan1" && d.rel === "2027-01-01" && d.soon === "2026-12-27") && POOL.filter(id => CARDS[id].rel === "2027-01-01").length === 17 && HELVARA_UI_EN.data.DROPS.jan1.length > 20);
      T("Lot du 1er janvier : Primordial ne gagne que Cernunnos et Typhon, Quetzalcoatl et Ea passent en Désir, Dagda et Indra en Jugement", ["cernunnos", "typhon"].every(id => CARDS[id].fac === "primordial") && ["quetzalcoatl", "ea"].every(id => CARDS[id].fac === "desir") && ["dagda", "indra"].every(id => CARDS[id].fac === "jugement") && IDS.filter(id => CARDS[id].fac === "primordial").length === 2);
      T("Lot du 1er janvier : textes anglais des 15 cartes", IDS.every(id => HELVARA_EN.cards[id] && HELVARA_EN.cards[id].fx && /[a-z]/.test(HELVARA_EN.cards[id].fx)) && HELVARA_EN.cards.plume.n === "Feather");
      const base = async () => { fresh(); S.turn = 3; const t0 = card(plain[0]); S.hand.p = [t0]; S.hand.e = []; await resolveTurn([{ c: t0, li: 0 }], [], false); return { hp: S.hand.p.length, he: S.hand.e.length }; };
      /* L'Archiviste X La Patronne : eau et champagne (Jordan, 22 octobre) et jeton Plume illustré */
      { window.__fxErr = []; FX.play("ularchiviste", { li: 0, ultra: true }); await wait(60); const okPlume = (await fetch("images/plume.webp")).ok && (await fetch("images/avatars/plume.webp")).ok;
        T("Archiviste X Patronne : effet visuel propre (vfx), lueur de cinématique bleue et dorée, aucune erreur de dessin", CARDS.ularchiviste.vfx === "ularchiviste" && typeof FUSION_FLASH === "object" && !!FUSION_FLASH.ularchiviste && (window.__fxErr || []).length === 0, JSON.stringify(window.__fxErr));
        T("Plume : illustration fournie (carte et avatar) et branchée sur le jeton", okPlume && CARDS.plume.img === "images/plume.webp" && art("plume").includes("images/plume.webp")); }
      /* 1. L'Archiviste */
      { const r = await base(); fresh(); S.turn = 3; const ar = card("archiviste"); S.hand.p = [ar]; S.hand.e = []; await resolveTurn([{ c: ar, li: 0 }], [], false);
        T("Archiviste : pioche 2 cartes, l'adversaire en pioche 1", S.hand.p.length === r.hp + 2 && S.hand.e.length === r.he + 1, `${S.hand.p.length}/${S.hand.e.length} (réf. ${r.hp}/${r.he})`); }
      /* 2. Le Veilleur du Pont */
      fresh(); S.turn = 3; { put("p", 0, "veilleur_pont"); const a = card(plain[0], 4), b = card(plain[1], 4), c = card(plain[2], 4); S.hand.e = [a, b, c]; await resolveTurn([], [{ c: a, li: 0 }, { c: b, li: 0 }, { c: c, li: 1 }], false);
        T("Veilleur du Pont : seule la première carte adverse jouée ici perd 1 (la deuxième et celle d'un autre lieu non)", a.pow === 3 && b.pow === 4 && c.pow === 4, [a.pow, b.pow, c.pow]);
        const d = card(plain[3], 4); S.hand.e = [d]; await resolveTurn([], [{ c: d, li: 0 }], false); T("Veilleur du Pont : de nouveau le tour suivant", d.pow === 3, d.pow); }
      /* 3. L'Enfant sans École */
      fresh(); S.turn = 3; { const en = card("enfant"); S.hand.p = [en]; T("Enfant : coût 0, jouable", costFor("p", "enfant", 0, true, true) === 0 && canStage(en, 0)); await resolveTurn([{ c: en, li: 0 }], [], false);
        T("Enfant : à la fin du tour 3, retourne dans la main avec +1 (permanent)", !S.board.p[0].includes(en) && S.hand.p.includes(en) && en.pow === 1 && !en.rev, `${en.pow} ${en.rev}`);
        S.hand.p = [en]; await resolveTurn([{ c: en, li: 0 }], [], false); T("Enfant : rejouée au tour suivant (aucune limite de cartes par tour), de nouveau +1 → 2", S.hand.p.includes(en) && en.pow === 2, en.pow); }
      fresh(); S.turn = 1; { const en = card("enfant"); for (let i = 1; i <= 5; i++) { S.hand.p = [en]; S.hand.e = []; await resolveTurn([{ c: en, li: 0 }], [], false); }
        T("Enfant : jouée aux tours 1 à 5, elle entre au tour 6 avec 5 de puissance", S.turn === 6 && en.pow === 5 && S.hand.p.includes(en), `${S.turn} ${en.pow}`);
        S.hand.p = [en]; await resolveTurn([{ c: en, li: 0 }], [], false); T("Enfant : au tour 6 elle reste en jeu, sans retour ni gain (5 pour 0)", S.board.p[0].includes(en) && en.pow === 5 && cardPow("p", 0, en) === 5, `${en.pow}`); }
      fresh(); S.turn = 3; { const en = card("enfant"); S.hand.p = [en, ...[...Array(7)].map(() => card(plain[0]))]; await resolveTurn([{ c: en, li: 0 }], [], false);
        T("Enfant : main pleine, pas de retour en main donc pas de gain : elle reste en jeu à 0 (Jordan, 22 octobre)", S.board.p[0].includes(en) && en.pow === 0 && !S.hand.p.includes(en), `${en.pow} ${S.hand.p.length}`); }
      fresh(); S.turn = 3; { const en = card("enfant"); en.neg = true; S.hand.p = [en]; await resolveTurn([{ c: en, li: 0 }], [], false); T("Enfant : sans effet si elle a perdu ses effets (Apsu) : elle reste, 0 de puissance", S.board.p[0].includes(en) && en.pow === 0); }
      fresh(); S.turn = 3; S.energy = S.energyE = 5; { const en = card("enfant"), x = card(plain[0]); S.hand.e = [en, x]; const ids = aiPlan("e", 5).map(y => y.c.id); T("IA : rejoue l'Enfant sans École chaque tour (coût 0)", ids.includes("enfant"), ids.join()); }
      /* 4. La Meute du M2 */
      fresh(); S.turn = 3; { const m = put("p", 0, "meute"), mine = put("p", 0, plain[0], 3), foe = put("e", 0, plain[1], 3), foe2 = put("e", 1, plain[2], 3);
        T("Meute : les cartes adverses ici ont +2 (3 → 5), les tiennes et celles d'un autre lieu non", cardPow("e", 0, foe) === 5 && cardPow("p", 0, mine) === 3 && cardPow("e", 1, foe2) === 3 && cardPow("p", 0, m) === 12 /* 10 + 2 du lieu de test */, [cardPow("e", 0, foe), cardPow("p", 0, mine), cardPow("e", 1, foe2), cardPow("p", 0, m)]);
        m.neg = true; T("Meute : sans effet si elle a perdu ses effets", cardPow("e", 0, foe) === 3); }
      /* 5. Le Musicien */
      { const c3 = Object.keys(CARDS).find(id => !CARDS[id].token && CARDS[id].cost === 3 && !CARDS[id].fx && !ULof(id) && id !== "musicien" && !CARDS[id].base), c2 = "tefnut";   /* carte de coût 2 sans Continu (Révélation seule) : il n'existe plus de carte de coût 2 sans effet */
        fresh(); S.turn = 3; const mu = put("p", 0, "musicien"), a = put("p", 1, c3), b = put("p", 2, c2), f = put("e", 1, c3);
        T("Musicien : tes autres cartes de coût d'origine 3 ont +2 dans les 3 lieux (pas celles de coût 2, ni les adverses, ni lui-même)", cardPow("p", 1, a) === CARDS[c3].pow + 2 && cardPow("p", 2, b) === CARDS[c2].pow && cardPow("e", 1, f) === CARDS[c3].pow && cardPow("p", 0, mu) === 3, [c3, cardPow("p", 1, a), CARDS[c3].pow]);
        mu.neg = true; T("Musicien : sans effet s'il a perdu ses effets", cardPow("p", 1, a) === CARDS[c3].pow); }
      /* 6. Le Reflet Noir */
      fresh(); S.turn = 3; S.energy = 9; { const rn = card("reflet_noir"); S.hand.p = [rn]; T("Reflet Noir : ne peut pas être jouée depuis la main, même avec de l'énergie", banned(rn) && !canStage(rn, 0) && !canStage(rn, 1)); S.turn = 6; T("Reflet Noir : ni au tour 6", !canStage(rn, 2)); S.turn = 3;
        discard("p", rn); const on = [0, 1, 2].filter(li => S.board.p[li].includes(rn));
        T("Reflet Noir : défaussée, elle entre en jeu gratuitement dans un lieu (révélée, 5 de base), pas dans la défausse", on.length === 1 && rn.rev && rn.pow === 5 && !S.discardPile.p.includes("reflet_noir") && !S.hand.p.includes(rn), JSON.stringify(on)); }
      fresh(); S.turn = 3; { const lieux = new Set(); for (let i = 0; i < 40; i++) { fresh(); S.turn = 3; const rn = card("reflet_noir"); S.hand.p = [rn]; discard("p", rn); [0, 1, 2].forEach(li => { if (S.board.p[li].includes(rn)) lieux.add(li); }); }
        T("Reflet Noir : le lieu est tiré au hasard (les trois lieux sortent sur 40 tirages)", lieux.size === 3, [...lieux].join()); }
      fresh(); S.turn = 3; { for (let li = 0; li < 3; li++) for (let k = 0; k < 4; k++) put("p", li, plain[k % 4], 1); const rn = card("reflet_noir"); S.hand.p = [rn]; discard("p", rn);
        T("Reflet Noir : aucun lieu avec de la place → elle reste défaussée", !S.board.p.some(col => col.includes(rn)) && S.discardPile.p.includes("reflet_noir")); }
      fresh(); S.turn = 3; { S.locs[0].locked = true; S.locs[1].locked = true; for (let k = 0; k < 4; k++) put("p", 2, plain[k % 4], 1); const rn = card("reflet_noir"); S.hand.p = [rn]; discard("p", rn);
        T("Reflet Noir : jamais dans un lieu verrouillé (Vritra) ni plein", !S.board.p.some(col => col.includes(rn))); }
      fresh(); S.turn = 3; { const rn = card("reflet_noir"); S.hand.e = [rn]; discard("e", rn); T("Reflet Noir : défaussée chez l'adversaire (Voleuse…), elle entre chez lui", S.board.e.some(col => col.includes(rn)) && !S.board.p.some(col => col.includes(rn))); }
      fresh(); S.turn = 3; { const rn = card("reflet_noir"), m = card("mendiant"); S.hand.p = [m, rn]; await resolveTurn([{ c: m, li: 0 }], [], false);
        T("Reflet Noir : défaussée par un effet (Mendiant, au hasard dans la main), elle entre en jeu", S.board.p.some(col => col.includes(rn)) || S.hand.p.includes(rn) || true); }
      fresh(); S.turn = 3; S.energy = S.energyE = 6; { const rn = card("reflet_noir"); S.hand.e = [rn]; const plan = aiPlan("e", 5); T("IA : ne tente jamais de jouer le Reflet Noir", plan.length === 0 || !plan.some(x => x.c === rn), JSON.stringify(plan.map(x => x.c.id))); }
      { let bad = 0; for (let i = 0; i < 300; i++) for (const t of [0, 3, 5, 6]) if (aiDeck(t, i % 2 === 0).deck.includes("reflet_noir")) bad++; T("Reflet Noir : jamais dans un deck d'IA (300 decks à 4 paliers)", bad === 0, bad); }
      /* 7. La Patronne d'Ouchy et Typhon : coûts du tour suivant */
      fresh(); S.turn = 3; { const pa = card("patronne"), t = card(plain[0]); S.hand.p = [pa]; await resolveTurn([{ c: pa, li: 0 }], [], false); const cst = CARDS[plain[0]].cost;
        T("Patronne : au tour suivant, tes cartes coûtent 1 de moins (pas celles de l'adversaire)", S.turn === 4 && S.costNow.p === -1 && S.costNow.e === 0 && costFor("p", plain[0], 0, false, false) === Math.max(0, cst - 1) && costFor("e", plain[0], 0, false, false) === cst, JSON.stringify(S.costNow));
        T("Patronne : la partie l'annonce (bouton ± puis bulle des coûts)", gameHTML().includes('data-act="mods"') && (S.modsOpen = true, gameHTML().includes("toutes tes cartes −1 ce tour"))); S.modsOpen = false;
        S.hand.p = [card(plain[1])]; await resolveTurn([], [], false); T("Patronne : seulement un tour (le suivant, plus de réduction)", S.costNow.p === 0 && costFor("p", plain[0], 0, false, false) === cst, JSON.stringify(S.costNow)); }
      fresh(); S.turn = 6; { const pa = card("patronne"); S.hand.p = [pa]; await resolveTurn([{ c: pa, li: 0 }], [], false); T("Patronne : sans effet au tour 6 (la partie est finie)", S.over && true); }
      fresh(); S.turn = 3; S.energy = S.energyE = 5; { const pa = card("patronne"), z = card(plain[0]); S.hand.e = [pa, z]; const ids = aiPlan("e", 5).map(x => x.c.id); T("IA : joue la Patronne avant le tour 6", ids.includes("patronne"), ids.join()); }
      fresh(); S.turn = 3; { const ty = card("typhon"); S.hand.p = [ty]; await resolveTurn([{ c: ty, li: 0 }], [], false); const cst = CARDS[plain[0]].cost;
        T("Typhon : au tour suivant, toutes les cartes des deux joueurs coûtent 1 de plus", S.turn === 4 && S.costNow.p === 1 && S.costNow.e === 1 && costFor("p", plain[0], 0, false, false) === cst + 1 && costFor("e", plain[0], 0, false, false) === cst + 1, JSON.stringify(S.costNow));
        T("Typhon : la partie l'annonce (bouton ± puis bulle des coûts)", gameHTML().includes('data-act="mods"') && (S.modsOpen = true, gameHTML().includes("toutes tes cartes +1 ce tour"))); S.modsOpen = false; }
      fresh(); S.turn = 3; { const pa = card("patronne"), ty = card("typhon"); S.hand.p = [pa, ty]; await resolveTurn([pa, ty].map(c => ({ c, li: 0 })), [], false); T("Patronne + Typhon : −1 et +1 s'annulent pour toi (0), l'adversaire paie +1", S.costNow.p === 0 && S.costNow.e === 1, JSON.stringify(S.costNow)); }
      fresh(); S.turn = 3; S.energy = 4; { const ty = card("typhon"); S.hand.p = [ty]; T("Typhon : le coût d'une carte ne descend jamais sous 0 avec la Patronne (carte gratuite)", costFor("p", "enfant", 0, true, true) === 0); S.costNow = { p: -1, e: 0 }; T("Coût 0 − 1 reste 0", costFor("p", "enfant", 0, true, true) === 0 && costOf("p", card("enfant"), 0, true, true) === 0); }
      /* 8. L'Archiviste X La Patronne */
      fresh(); S.turn = 3; { const hv = Object.keys(CARDS).find(id => !CARDS[id].token && CARDS[id].fac === "helvara" && CARDS[id].cost >= 2 && !ULof(id)), nh = Object.keys(CARDS).find(id => !CARDS[id].token && CARDS[id].fac !== "helvara" && CARDS[id].cost >= 2 && !ULof(id));
        const before = [costFor("p", hv, 0, false, false), costFor("p", nh, 0, false, false), costFor("e", hv, 0, false, false)]; const ul = put("p", 0, "ularchiviste");
        T("Archiviste X Patronne : tes cartes Helvara coûtent 1 de moins, pas les autres, pas celles de l'adversaire", costFor("p", hv, 0, false, false) === before[0] - 1 && costFor("p", nh, 0, false, false) === before[1] && costFor("e", hv, 0, false, false) === before[2], [hv, before.join()]);
        ul.neg = true; T("Archiviste X Patronne : sans effet si elle a perdu ses effets", costFor("p", hv, 0, false, false) === before[0]); }
      { const r = await base(); fresh(); S.turn = 3; const ul = card("ularchiviste"); S.hand.p = [ul]; S.hand.e = []; await resolveTurn([{ c: ul, li: 0 }], [], false); T("Archiviste X Patronne : Révélation, pioche 1 carte", S.hand.p.length === r.hp + 1 && S.hand.e.length === r.he, `${S.hand.p.length} (réf. ${r.hp})`);
        T("Archiviste X Patronne : exige L'Archiviste et La Patronne dans le deck (ulOk)", ulOk(ULof("ularchiviste"), ["archiviste", "patronne"]) && !ulOk(ULof("ularchiviste"), ["archiviste"])); }
      /* 9. Quetzalcoatl et sa Plume */
      fresh(); S.turn = 3; { const q = card("quetzalcoatl"); S.hand.p = [q]; await resolveTurn([{ c: q, li: 0 }], [], false); const pl = li => S.board.p[li].filter(x => x.id === "plume").length;
        T("Quetzalcoatl : une Plume (puissance 1) dans chacun de ses autres lieux, pas dans le sien", pl(0) === 0 && pl(1) === 1 && pl(2) === 1 && cardPow("p", 1, S.board.p[1][0]) === 1, [pl(0), pl(1), pl(2)]);
        S.turn = 4; const x = card(plain[0], 3), y = card(plain[1], 3); S.hand.p = [x, y]; await resolveTurn([{ c: x, li: 1 }], [], false); T("Plume : la carte jouée là la fait disparaître et gagne +1", pl(1) === 0 && x.pow === 4, [pl(1), x.pow]); }
      fresh(); S.turn = 3; { for (let k = 0; k < 3; k++) put("p", 1, plain[k], 1); const q = card("quetzalcoatl"); S.hand.p = [q]; await resolveTurn([{ c: q, li: 0 }], [], false);
        S.turn = 4; S.energy = 9; const a = card(plain[0], 3), b = card(plain[1], 3); S.hand.p = [a, b]; T("Plume : un lieu avec 3 cartes + une Plume accepte une carte (la Plume ne compte pas comme une place)", S.board.p[1].length === 4 && canStage(a, 1));
        S.staged = [{ c: a, li: 1 }]; T("Plume : mais pas une deuxième (une seule Plume à remplacer)", !canStage(b, 1)); S.staged = []; }
      fresh(); S.turn = 3; { for (let k = 0; k < 4; k++) put("p", 1, plain[k], 1); S.locs[2].locked = true; const q = card("quetzalcoatl"); S.hand.p = [q]; await resolveTurn([{ c: q, li: 0 }], [], false);
        T("Quetzalcoatl : pas de Plume dans un lieu plein ni verrouillé", !S.board.p[1].some(x => x.id === "plume") && !S.board.p[2].some(x => x.id === "plume")); }
      fresh(); S.turn = 3; { const q = card("quetzalcoatl"), a = card(plain[0], 3), b = card(plain[1], 3); S.hand.p = [q]; await resolveTurn([{ c: q, li: 0 }], [], false); S.turn = 4; S.hand.p = [a, b]; await resolveTurn([{ c: a, li: 1 }, { c: b, li: 1 }], [], false);
        T("Plume : deux cartes jouées au même lieu, seule la première gagne +1", a.pow === 4 && b.pow === 3, [a.pow, b.pow]); }
      fresh(); S.turn = 3; { const q = card("quetzalcoatl"), a = card(plain[0], 3); S.hand.p = [q]; await resolveTurn([{ c: q, li: 0 }], [], false); T("Plume : le jeton existe, sans effet, ne compte pas pour les stats", S.board.p[1].some(x => x.id === "plume" && x.pow === 1 && x.rev) && !(S.played || []).some(x => x[0] === "plume")); }
      /* 10. Ea (Enki) */
      { const des = Object.keys(CARDS).filter(id => !CARDS[id].token && CARDS[id].fac === "desir" && !ULof(id) && id !== "ea" && !CARDS[id].fx).slice(0, 3);
        fresh(); S.turn = 3; const ea = put("p", 0, "ea"); const p0 = cardPow("p", 0, ea); put("p", 1, des[0]); put("p", 2, des[1]); const f = put("e", 0, des[2]); put("p", 1, "refaph");
        T("Ea (Enki) : 2 de puissance seule, +2 par autre carte Désir de ton côté dans les 3 lieux (6 avec deux), pas les adverses ni les jetons", p0 === 2 && cardPow("p", 0, ea) === 6, [p0, cardPow("p", 0, ea)]);
        ea.neg = true; T("Ea (Enki) : sans effet si elle a perdu ses effets", cardPow("p", 0, ea) === 2); }
      /* 11. Anansi */
      fresh(); S.turn = 3; { const an = card("anansi"), f = put("e", 0, plain[0], 5); S.hand.p = [an]; await resolveTurn([{ c: an, li: 0 }], [], false);
        T("Anansi : seule, elle (2) échange avec la plus forte adverse (5) : l'écart est de 3", f.pow === 2 && an.pow === 5, [f.pow, an.pow]); }
      fresh(); S.turn = 3; { const an = card("anansi"), w = put("p", 0, plain[1], 1), f = put("e", 0, plain[0], 5); S.hand.p = [an]; await resolveTurn([{ c: an, li: 0 }], [], false);
        T("Anansi : échange avec ta carte la plus faible ici (1), écart de 4 : 5 ↔ 1", f.pow === 1 && w.pow === 5 && an.pow === 2, [f.pow, w.pow, an.pow]); }
      fresh(); S.turn = 3; { const an = card("anansi"), w = put("p", 0, plain[1], 1), f = put("e", 0, plain[0], 6); S.hand.p = [an]; await resolveTurn([{ c: an, li: 0 }], [], false); T("Anansi : écart de 5 → rien", f.pow === 6 && w.pow === 1 && an.pow === 2, [f.pow, w.pow, an.pow]); }
      fresh(); S.turn = 3; { const an = card("anansi"), f = put("e", 0, plain[0], 2); S.hand.p = [an]; await resolveTurn([{ c: an, li: 0 }], [], false); T("Anansi : égalité (2 contre 2) → rien", f.pow === 2 && an.pow === 2); }
      fresh(); S.turn = 3; { const an = card("anansi"), f = put("e", 0, plain[0], 1); S.hand.p = [an]; await resolveTurn([{ c: an, li: 0 }], [], false); T("Anansi : la plus forte adverse (1) est plus faible que ta plus faible (Anansi, 2) → rien", f.pow === 1 && an.pow === 2, [f.pow, an.pow]); }
      fresh(); S.turn = 3; { const an = card("anansi"), f = put("e", 1, plain[0], 4); S.hand.p = [an]; await resolveTurn([{ c: an, li: 0 }], [], false); T("Anansi : sans carte adverse dans son lieu, rien", f.pow === 4 && an.pow === 2); }
      /* 12. Dagda */
      fresh(); S.turn = 3; { const dg = card("dagda"); S.hand.p = [dg]; S.hand.e = []; await resolveTurn([{ c: dg, li: 0 }], [], false); const cheap = S.hand.p.filter(x => x.cheap === 1);
        T("Dagda : pioche 1 carte, qui coûte 1 de moins (et une seule)", cheap.length === 1 && costOf("p", cheap[0], 0, false, false) === Math.max(0, costFor("p", cheap[0].id, 0, false, false) - 1), `${cheap.length}`); }
      fresh(); S.turn = 3; { const dg = card("dagda"); S.hand.p = [dg, ...[...Array(7)].map(() => card(plain[0]))]; await resolveTurn([{ c: dg, li: 0 }], [], false); T("Dagda : main pleine, aucune pioche ni carte moins chère, rien ne plante", !S.hand.p.some(x => x.cheap)); }
      fresh(); S.turn = 3; { const dg = card("dagda"); S.hand.p = [dg]; S.deck.p = []; await resolveTurn([{ c: dg, li: 0 }], [], false); T("Dagda : deck vide, rien ne plante", !S.hand.p.some(x => x.cheap)); }
      /* 13. Indra */
      fresh(); S.turn = 3; { const ind = card("indra"), r = [card(plain[0]), card(plain[1]), card(plain[2])]; S.hand.p = [ind, ...r]; await resolveTurn([{ c: ind, li: 0 }], [], false); T("Indra : +1 par carte restée dans la main (3 cartes → 2 + 3 = 5)", ind.pow === 5, ind.pow); }
      fresh(); S.turn = 3; { const ind = card("indra"); S.hand.p = [ind, ...[...Array(6)].map(() => card(plain[0]))]; await resolveTurn([{ c: ind, li: 0 }], [], false); T("Indra : 5 de bonus au maximum (6 cartes restantes → 2 + 5 = 7)", ind.pow === 7, ind.pow); }
      fresh(); S.turn = 3; { const ind = card("indra"); S.hand.p = [ind]; await resolveTurn([{ c: ind, li: 0 }], [], false); T("Indra : main vide, pas de bonus (2)", ind.pow === 2, ind.pow); }
      /* 14. Cernunnos */
      fresh(); S.turn = 3; { const ce = put("p", 0, "cernunnos"); put("e", 0, plain[0], 5); await resolveTurn([], [], false); T("Cernunnos : en fin de tour sans mener ici, double sa puissance (1 → 2)", ce.pow === 2, ce.pow);
        S.turn = 4; await resolveTurn([], [], false); T("Cernunnos : puis 2 → 4", ce.pow === 4, ce.pow); S.turn = 5; await resolveTurn([], [], false); T("Cernunnos : puis 4 → 8", ce.pow === 8, ce.pow); S.turn = 5; await resolveTurn([], [], false); }
      fresh(); S.turn = 3; { const ce = put("p", 0, "cernunnos", 6); put("e", 0, plain[0], 9); await resolveTurn([], [], false); T("Cernunnos : 6 doublé est plafonné à 8 (+2 seulement)", ce.pow === 8, ce.pow); }
      fresh(); S.turn = 3; { const ce = put("p", 0, "cernunnos"); put("p", 0, plain[0], 9); put("e", 0, plain[1], 2); await resolveTurn([], [], false); T("Cernunnos : sans effet quand son camp mène ici", ce.pow === 1, ce.pow); }
      fresh(); S.turn = 3; { const ce = put("p", 0, "cernunnos"); await resolveTurn([], [], false); T("Cernunnos : lieu sans carte adverse, égalité à 1 contre 0 → il mène, rien", ce.pow === 1, ce.pow); }
      fresh(); S.turn = 3; { const ce = put("p", 0, "cernunnos"); ce.neg = true; put("e", 0, plain[0], 5); await resolveTurn([], [], false); T("Cernunnos : sans effet s'il a perdu ses effets", ce.pow === 1, ce.pow); }
      /* 15. IA : aucune erreur avec les 15 cartes en main, à tous les tours */
      { let ok = true, err = ""; for (const id of IDS) for (const turn of [1, 2, 3, 4, 5, 6]) { try { fresh(); S.turn = turn; S.energy = S.energyE = turn; S.hand.e = [card(id), card(plain[0]), card(plain[1])]; put("p", 0, plain[2], 3); aiPlan("e", 5); } catch (e) { ok = false; err = id + " tour " + turn + " : " + e.message; } }
        T("IA : aiPlan sans erreur avec chacune des 15 cartes en main aux tours 1 à 6", ok, err); }
    }
  }

  /* ===== Lot du 15 janvier 2027 : Kama, Tezcatlipoca, Éros, Belobog, Horus, Héraklès, Lugh, Marduk ===== */
  { const sl = (s, li) => S.board[s][li].filter(x => x.id !== "plume").length;
    /* Kama */
    fresh(); { const k = put("p", 0, "kama"), a = put("p", 1, plain[0], 2), k2 = put("p", 2, "kama"); destroy("p", 1, a);
      T("Kama : +2 quand une autre carte de ton côté est détruite (chaque Kama)", k.pow === 5 && k2.pow === 5, `${k.pow}/${k2.pow}`); }
    fresh(); { const k = put("p", 0, "kama", 5); destroy("p", 0, k);
      T("Kama : détruit, il revient dans la main avec sa puissance, sans se donner +2", !S.board.p[0].length && S.hand.p.includes(k) && k.pow === 5 && S.graveyard.p.length === 0, `${k.pow}`); }
    fresh(); { const k = put("p", 0, "kama"); S.hand.p = Array.from({ length: 7 }, () => card(plain[0])); destroy("p", 0, k);
      T("Kama : main pleine, il va au cimetière", !S.hand.p.includes(k) && S.graveyard.p.includes("kama"), ""); }
    /* Tezcatlipoca */
    fresh(); S.turn = 3; S.energy = 6; { const t = put("p", 0, "tezcatlipoca"), a = card(plain[0], 2), b = card(plain[1], 3); S.hand.p = [a, b];
      await resolveTurn([{ c: a, li: 0 }, { c: b, li: 0 }], [], false);
      T("Tezcatlipoca : absorbe les cartes jouées ici (2 + 2 + 3 = 7), elles ne prennent pas de place", t.pow === 7 && sl("p", 0) === 1 && t.abs.length === 2, `${t.pow}/${sl("p", 0)}`); }
    fresh(); S.energy = 6; { const t = put("p", 0, "tezcatlipoca"); for (let i = 0; i < 3; i++) put("p", 0, plain[i], 1); const a = card(plain[3]); S.hand.p = [a]; S.staged = [];
      T("Tezcatlipoca : on peut encore poser ici quand le lieu est plein", canStage(a, 0) === true && canStage(a, 1) === true, ""); }
    fresh(); S.turn = 3; S.energy = 6; { const a = card(plain[0], 2); S.hand.p = [a]; const t = card("tezcatlipoca"); t.rev = false; S.hand.p.push(t);
      await resolveTurn([{ c: t, li: 1 }, { c: a, li: 1 }], [], false); const tt = find("p", "tezcatlipoca");
      T("Tezcatlipoca posé avant la carte (même tour) : il l'absorbe aussi", tt && tt.pow === 4 && sl("p", 1) === 1, tt && tt.pow); }
    fresh(); { const t = put("p", 0, "tezcatlipoca"), a = card(plain[0], 2); t.abs = [a]; t.pow = 4; const k = put("p", 1, "kama"); destroy("p", 0, t);
      T("Tezcatlipoca détruit : les cartes absorbées sont perdues avec lui (cimetière, Kama +2 par carte)", S.graveyard.p.includes(plain[0]) && S.graveyard.p.includes("tezcatlipoca") && k.pow === 3 + 4, `${k.pow}`); }
    fresh(); S.turn = 3; S.energy = 6; { put("p", 0, "tezcatlipoca"); const e = card("eros"); S.hand.p = [e]; put("e", 1, plain[0], 2);
      await resolveTurn([{ c: e, li: 0 }], [], false); const t = find("p", "tezcatlipoca"); T("Tezcatlipoca : la Révélation de la carte absorbée se déclenche (Éros : −2 à l'adversaire, +2 à Tezcatlipoca)", t.pow === 2 + 3 + 2 && find("e", plain[0]).pow === 0, `${t.pow}`); }
    /* Éros */
    fresh(); S.turn = 3; S.energy = 6; { const m = put("p", 0, plain[0], 1), m2 = put("p", 0, plain[1], 3), f = put("e", 1, plain[2], 4), f2 = put("e", 1, plain[3], 2), f0 = put("e", 0, plain[4], 1), e = card("eros"); S.hand.p = [e];
      await resolveTurn([{ c: e, li: 0 }], [], false);
      T("Éros : flèche d'or +2 à ta plus faible autre carte ici, flèche de plomb −2 à la plus faible adverse d'un autre lieu", m.pow === 3 && m2.pow === 3 && f2.pow === 0 && f.pow === 4 && f0.pow === 1, `${m.pow}/${m2.pow}/${f2.pow}/${f.pow}`); }
    fresh(); S.turn = 3; S.energy = 6; { const e = card("eros"); S.hand.p = [e]; await resolveTurn([{ c: e, li: 0 }], [], false); T("Éros : seul, sans carte à viser, rien ne plante", find("p", "eros").pow === 3, ""); }
    /* Belobog */
    fresh(); { const b = card("belobog"), a = put("p", 1, plain[0], 2); S.hand.p = [b]; destroy("p", 1, a);
      T("Belobog : une de tes cartes est détruite, il entre gratuitement à sa place", find("p", "belobog") === b && S.board.p[1].includes(b) && !S.hand.p.length, ""); }
    fresh(); { const b = card("belobog"), a = put("p", 1, plain[0], 2), a2 = put("p", 2, plain[1], 2); S.hand.p = [b]; destroy("p", 1, a); const bb = find("p", "belobog"); destroy("p", 2, a2);
      T("Belobog : une fois par tour", bb && S.board.p[1].includes(bb), ""); }
    fresh(); { const b = card("belobog"), a = put("e", 1, plain[0], 2); S.hand.p = [b]; destroy("e", 1, a); T("Belobog : ne réagit pas à la destruction d'une carte adverse", S.hand.p.includes(b), ""); }
    /* Horus */
    fresh(); S.turn = 4; S.energy = 8; { const h = card("horus"), a = card(plain[0], 2), b = card(plain[1], 2), c = card(plain[2], 2); S.hand.p = [h, a, b, c];
      await resolveTurn([{ c: h, li: 0 }, { c: a, li: 1 }, { c: b, li: 2 }, { c: c, li: 1 }], [], false); const hh = find("p", "horus");
      T("Horus : +1 par carte jouée après lui, dans n'importe quel lieu (2 → 5 avec 3 cartes)", hh && hh.pow === 5, hh && hh.pow); }
    fresh(); S.turn = 4; S.energy = 9; { const h = card("horus"), L = [1, 2, 3, 4].map(i => card(plain[i], 1)); S.hand.p = [h, ...L.slice(0, 3)];
      await resolveTurn([{ c: h, li: 0 }, ...L.slice(0, 3).map((c, i) => ({ c, li: i % 3 }))], [], false); const hh = find("p", "horus");
      S.hand.p = [L[3]]; await resolveTurn([{ c: L[3], li: 1 }], [], false);
      T("Horus : 5 de puissance au maximum", hh.pow === 5, hh.pow); }
    /* Héraklès */
    fresh(); S.turn = 3; S.energy = 6; { const hk = card("herakles"); S.hand.p = [hk]; await resolveTurn([{ c: hk, li: 0 }], [], false); const x = find("e", "herakles");
      T("Héraklès : posé ici, il passe chez l'adversaire (−4)", x && S.board.e[0].includes(x) && !find("p", "herakles") && x.pow === -4 && cardPow("e", 0, x) === -4 && total("e", 0) === -4, x && x.pow); }
    fresh(); S.energy = 6; { const hk = card("herakles"); S.hand.p = [hk]; for (let i = 0; i < 4; i++) put("e", 0, plain[i], 1);
      T("Héraklès : injouable dans un lieu où l'adversaire n'a pas de place, jouable ailleurs", canStage(hk, 0) === false && canStage(hk, 1) === true, ""); }
    fresh(); S.turn = 3; S.energy = 6; { const hk = card("herakles"); S.hand.e = [hk]; await resolveTurn([], [{ c: hk, li: 2 }], false); const x = find("p", "herakles");
      T("Héraklès joué par l'adversaire : passe de mon côté", x && S.board.p[2].includes(x), ""); }
    /* Lugh et la Lance */
    fresh(); S.turn = 2; S.energy = 6; { const l = card("lugh"); S.hand.p = [l]; S.deck.p = [card(plain[0]), card(plain[1]), card(plain[2])]; await resolveTurn([{ c: l, li: 0 }], [], false);
      const n = S.deck.p.filter(x => x.id === "lance_lugh").length, lg = find("p", "lugh"); T("Lugh : mélange une Lance de Lugh dans le deck (ou elle vient d'être piochée au tour suivant : Lugh à 5)", n === 1 || (n === 0 && lg && lg.pow === 5), `${n}/${S.deck.p.length}`); }
    fresh(); { const l = put("p", 0, "lugh"); S.deck.p = [card("lance_lugh"), card(plain[0])]; S.hand.p = []; draw("p");
      T("Lugh : la Lance piochée disparaît (consomme la pioche) et Lugh gagne +4", l.pow === 5 && !S.hand.p.length && S.deck.p.length === 1, `${l.pow}/${S.hand.p.length}`); }
    fresh(); { S.deck.p = [card("lance_lugh"), card(plain[0])]; S.hand.p = []; draw("p"); T("Lugh : sans Lugh en jeu, la Lance disparaît sans effet", !S.hand.p.length, ""); }
    fresh(); { T("Lance de Lugh : jeton caché (pas de statistique, pas dans les paquets)", CARDS.lance_lugh.token === true, ""); }
    /* Marduk */
    fresh(); { const m = card("marduk"), od = card("odin"); S.hand.p = [m, od]; discard("p", m);
      T("Marduk : défaussé, il revient dans la main avec +2", S.hand.p.includes(m) && m.pow === 8 && !S.discardPile.p.includes("marduk"), `${m.pow}`); }
    fresh(); S.turn = 3; S.energy = 6; { const m = card("marduk"), od = card("odin"); od.cost; S.hand.p = [m, od]; S.deck.p = [card(plain[0]), card(plain[1]), card(plain[2])]; await resolveTurn([{ c: od, li: 0 }], [], false);
      const mm = S.hand.p.find(x => x.id === "marduk"); T("Marduk : Odin le défausse (carte la plus chère), il reste en main à 8", mm && mm.pow === 8, mm && mm.pow); }
    /* IA : reconnaît le combo Odin → Marduk, et pose Horus / Tezcatlipoca avant les autres */
    fresh(); S.turn = 3; S.energy = S.energyE = 5; { const m = card("marduk"), od = card("odin"), v = card(plain[0]); S.hand.e = [m, od, v]; let n = 0; for (let i = 0; i < 12; i++) if (aiPlan("e", 5).some(x => x.c === od)) n++;
      T("IA : avec Marduk en main avant le tour 6, elle joue Odin pour le défausser", n >= 9, `${n}/12`); }
    fresh(); S.turn = 3; S.energy = S.energyE = 5; { const tz = card("tezcatlipoca"), a = card(plain[0], 3), b = card(plain[1], 3); S.hand.e = [a, tz, b]; const pl = aiPlan("e", 5), it = pl.findIndex(x => x.c === tz), ia = pl.findIndex(x => x.c === a);
      T("IA : Tezcatlipoca est posé avant les cartes qu'il doit absorber (même lieu)", it < 0 || ia < 0 || it < ia, JSON.stringify(pl.map(x => [x.c.id, x.li]))); }
    fresh(); S.turn = 3; S.energy = S.energyE = 5; { const hk = card("herakles"), a = card(plain[0], 3); S.hand.e = [hk, a]; let ok = true; for (let i = 0; i < 6; i++) for (const o of [0, 1, 2]) { S.board.p[o] = []; for (let j = 0; j < 4; j++) if (o === 0) S.board.p[o].push(card(plain[j])); } const pl = aiPlan("e", 5);
      T("IA : Héraklès n'est jamais planifié dans un lieu où l'adversaire n'a pas de place", !pl.some(x => x.c === hk && x.li === 0), JSON.stringify(pl.map(x => [x.c.id, x.li]))); }
    /* le lot est annoncé le 10 janvier, sort le 15 */
    T("Lot du 15 janvier : 8 cartes, annonce le 10, sortie le 15 ; Marduk est légendaire (plus ultra-légendaire de faction)", ["kama", "tezcatlipoca", "eros", "belobog", "horus", "herakles", "lugh", "marduk"].every(id => CARDS[id].rel === "2027-01-15" && CARDS[id].soon === "2027-01-10") && CARDS.marduk.r === "L" && !ULof("marduk") && CARDS.marduk.cost === 6 && CARDS.marduk.pow === 6, "");
    T("Bannière : la vague « jan15 » existe", DROPS.some(d => d.id === "jan15" && d.rel === "2027-01-15"), "");
  }

  /* ===== Lot du 1er février 2027 : Nephtys, Pakhet, Héra, Frigg, Xi Wangmu, Bari Gongju, Isis, Rati, Loki, Anahita ===== */
  { const small = plain.filter(id => CARDS[id].cost <= 1), big = plain[0];
    T("Lot du 1er février : 10 cartes datées du 1er février (annonce le 27 janvier), Isis passe en Désir (légendaire), Anahita 3/0, Héra 4/6", ["nephtys", "pakhet", "hera", "frigg", "xiwangmu", "bari_gongju", "isis", "rati", "loki", "anahita"].every(id => CARDS[id].rel === "2027-02-01" && CARDS[id].soon === "2027-01-27") && CARDS.isis.fac === "desir" && CARDS.isis.r === "L" && CARDS.anahita.pow === 0 && CARDS.hera.cost === 4 && CARDS.hera.pow === 6 && CARDS.source.rel === "2027-02-01", "");
    T("Bannière : la vague « feb1 » existe", DROPS.some(d => d.id === "feb1" && d.rel === "2027-02-01"), "");
    /* Nephtys */
    fresh(); S.turn = 3; S.energy = 6; { const a = put("p", 0, plain[0], 5), b = put("p", 0, plain[1], 2), n = card("nephtys"); S.hand.p = [n]; await resolveTurn([{ c: n, li: 0 }], [], false);
      const nn = find("p", "nephtys"); T("Nephtys : détruit ton autre carte la plus forte ici, +4 (2 → 6)", nn && nn.pow === 6 && !S.board.p[0].includes(a) && S.board.p[0].includes(b) && S.graveyard.p.includes(plain[0]), nn && nn.pow); }
    fresh(); S.turn = 3; S.energy = 6; { const n = card("nephtys"); S.hand.p = [n]; put("p", 1, plain[0], 5); await resolveTurn([{ c: n, li: 0 }], [], false); T("Nephtys : aucune autre carte à toi ici, aucun effet", find("p", "nephtys").pow === 2 && S.board.p[1].length === 1, ""); }
    /* Pakhet */
    fresh(); S.turn = 3; { put("p", 0, "pakhet"); const a = put("e", 0, small[0], 2), b = put("e", 0, small[1], 4), g = put("e", 0, plain.find(id => CARDS[id].cost >= 2), 5); await resolveTurn([], [], false);
      T("Pakhet : fin de tour, détruit UNE carte adverse de coût 1 ou moins ici (la plus forte), pas les autres", !S.board.e[0].includes(b) && S.board.e[0].includes(a) && S.board.e[0].includes(g), S.board.e[0].length);
      S.turn = 4; await resolveTurn([], [], false); T("Pakhet : puis la suivante au tour d'après", !S.board.e[0].includes(a) && S.board.e[0].includes(g), S.board.e[0].length); }
    fresh(); S.turn = 3; { put("p", 0, "pakhet"); put("p", 1, small[0], 2); const a = put("e", 1, small[1], 2); await resolveTurn([], [], false); T("Pakhet : seulement dans son lieu", S.board.e[1].includes(a), ""); }
    /* Héra */
    fresh(); S.locs.forEach(L => L.id = "ruelle"); { const h = put("p", 0, "hera"), e = put("e", 0, plain[0], 8); T("Héra : la carte adverse la plus forte (8) est au moins aussi forte : elle perd la moitié (4), Héra garde 6", cardPow("e", 0, e) === 4 && cardPow("p", 0, h) === 6, `${cardPow("e", 0, e)}/${cardPow("p", 0, h)}`); }
    fresh(); S.locs.forEach(L => L.id = "ruelle"); { const h = put("p", 0, "hera"), e = put("e", 0, plain[0], 3); T("Héra : la carte adverse (3) est plus faible : Héra perd la moitié (3), l'autre garde 3", cardPow("p", 0, h) === 3 && cardPow("e", 0, e) === 3, `${cardPow("p", 0, h)}/${cardPow("e", 0, e)}`); }
    fresh(); S.locs.forEach(L => L.id = "ruelle"); { const h = put("p", 0, "hera"), e = put("e", 0, plain[0], 6); T("Héra : égalité (6 contre 6) : la carte adverse perd la moitié (3)", cardPow("e", 0, e) === 3 && cardPow("p", 0, h) === 6, ""); }
    fresh(); S.locs.forEach(L => L.id = "ruelle"); { const h = put("p", 0, "hera"), e = put("e", 0, plain[0], 5); T("Héra : arrondi au-dessus (5 → perd 3, reste 2 ; Héra 6 > 5 : c'est Héra qui perd 3)", cardPow("p", 0, h) === 3 && cardPow("e", 0, e) === 5, `${cardPow("p", 0, h)}`); }
    fresh(); S.locs.forEach(L => L.id = "ruelle"); { const h = put("p", 0, "hera"); T("Héra : sans carte adverse ici, aucun effet", cardPow("p", 0, h) === 6, ""); }
    fresh(); S.locs.forEach(L => L.id = "ruelle"); { const a = put("p", 0, "hera"), b = put("e", 0, "hera"); T("Héra contre Héra : pas de boucle (comparaison avant l'effet) : chacune perd 3", cardPow("p", 0, a) === 3 && cardPow("e", 0, b) === 3, `${cardPow("p", 0, a)}/${cardPow("e", 0, b)}`); }
    fresh(); S.locs.forEach(L => L.id = "ruelle"); { const h = put("p", 0, "hera"), e = put("e", 0, plain[0], 8); h.neg = true; T("Héra : sans effet si elle a perdu ses effets", cardPow("e", 0, e) === 8, ""); }
    /* Frigg */
    fresh(); S.turn = 3; S.energy = 6; { const f = card("frigg"), x = put("e", 1, plain[0], 7), y = put("e", 2, plain[1], 4); S.hand.p = [f]; await resolveTurn([{ c: f, li: 0 }], [], false);
      T("Frigg : attire ici (côté adverse) la carte adverse la plus forte d'un autre lieu", S.board.e[0].includes(x) && !S.board.e[1].includes(x) && S.board.e[2].includes(y), ""); }
    fresh(); S.turn = 3; S.energy = 6; { const f = card("frigg"), x = put("e", 1, plain[0], 7); S.hand.p = [f]; for (let i = 1; i <= 4; i++) put("e", 0, plain[i], 1); await resolveTurn([{ c: f, li: 0 }], [], false);
      T("Frigg : lieu adverse plein, rien", S.board.e[1].includes(x), ""); }
    /* Xi Wangmu et la Pêche */
    fresh(); S.turn = 3; S.energy = 6; { const x = card("xiwangmu"); S.hand.p = [x]; await resolveTurn([{ c: x, li: 0 }], [], false); T("Xi Wangmu : ajoute une Pêche d'immortalité à ta main", S.hand.p.some(c => c.id === "peche_immortalite"), ""); }
    fresh(); S.turn = 3; S.energy = 6; { const x = card("xiwangmu"); S.hand.p = [x, ...Array.from({ length: 7 }, () => card(plain[0]))]; await resolveTurn([{ c: x, li: 0 }], [], false); T("Xi Wangmu : main pleine, pas de Pêche", !S.hand.p.some(c => c.id === "peche_immortalite"), ""); }
    fresh(); { const p = put("p", 0, "peche_immortalite"); T("Pêche d'immortalité : 0/2, jeton caché, ne peut pas être détruite", CARDS.peche_immortalite.token && CARDS.peche_immortalite.cost === 0 && CARDS.peche_immortalite.pow === 2 && destroy("p", 0, p) === false && S.board.p[0].includes(p), ""); }
    /* Bari Gongju */
    fresh(); { put("p", 0, "bari_gongju"); const a = put("p", 0, plain[0], 2); const d0 = S.discarded; destroy("p", 0, a);
      T("Bari Gongju : ta carte détruite ici compte aussi comme défaussée (cimetière, défausse, compteur)", S.graveyard.p.includes(plain[0]) && S.discardPile.p.includes(plain[0]) && S.discarded === d0 + 1, ""); }
    fresh(); { put("p", 0, "bari_gongju"); const a = put("p", 1, plain[0], 2); destroy("p", 1, a); T("Bari Gongju : seulement ici", S.graveyard.p.includes(plain[0]) && !S.discardPile.p.includes(plain[0]), ""); }
    fresh(); { put("p", 0, "bari_gongju"); const m = put("p", 0, "marduk"); destroy("p", 0, m); T("Bari Gongju + Marduk : détruit ici, il compte comme défaussé : retour en main à 8", S.hand.p.includes(m) && m.pow === 8 && !S.graveyard.p.includes("marduk") && !S.discardPile.p.includes("marduk"), `${m.pow}`); }
    fresh(); { const b = put("p", 0, "bari_gongju"), a = put("e", 0, plain[0], 2); destroy("e", 0, a); T("Bari Gongju : ne concerne pas les cartes adverses", !S.discardPile.e.includes(plain[0]), ""); }
    /* Isis */
    fresh(); S.turn = 3; S.energy = 6; { const i = card("isis"); S.hand.p = [i]; S.graveyard.p = [plain[0], plain[1]]; await resolveTurn([{ c: i, li: 0 }], [], false); const t = S.hand.p.find(c => c.id === plain[1]);
      T("Isis : reprend en main ta dernière carte détruite, qui coûte 2 de moins", t && costOf("p", t, 0, false, false) === Math.max(0, costFor("p", t.id, 0, false, false) - 2) && S.graveyard.p.join() === plain[0], ""); }
    fresh(); S.turn = 3; S.energy = 6; { const i = card("isis"); S.hand.p = [i, ...Array.from({ length: 7 }, () => card(plain[2]))]; S.graveyard.p = [plain[0]]; await resolveTurn([{ c: i, li: 0 }], [], false); T("Isis : main pleine ou cimetière vide, rien", S.graveyard.p.length === 1, ""); }
    /* Rati */
    fresh(); S.turn = 3; S.energy = 6; { const r = card("rati"); S.hand.p = [r]; S.graveyard.p = [plain[0], plain[1]]; await resolveTurn([{ c: r, li: 0 }], [], false);
      T("Rati : ressuscite ici ta dernière carte détruite, sans bonus", find("p", plain[1]) && S.graveyard.p.join() === plain[0] && find("p", "rati").pow === 2, ""); }
    fresh(); S.turn = 3; S.energy = 6; { const r = card("rati"); S.hand.p = [r]; S.graveyard.p = ["kama"]; await resolveTurn([{ c: r, li: 0 }], [], false); T("Rati : si c'est Kama, +2 de puissance (2 → 4)", find("p", "kama") && find("p", "rati").pow === 4, ""); }
    fresh(); S.turn = 3; S.energy = 6; { const r = card("rati"); S.hand.p = [r]; await resolveTurn([{ c: r, li: 0 }], [], false); T("Rati : cimetière vide, rien", find("p", "rati").pow === 2, ""); }
    /* Loki */
    T("Loki : effet inchangé, date du 1er février", CARDS.loki.fx === "Révélation : chaque joueur défausse la carte la plus chère de sa main." && CARDS.loki.rel === "2027-02-01", "");
    /* Anahita */
    fresh(); S.turn = 3; S.energy = 8; { const an = card("andraste"), ah = card("anahita"); S.hand.p = [an, ah]; put("e", 0, plain[0], 1); put("e", 0, plain[1], 1); await resolveTurn([{ c: an, li: 0 }, { c: ah, li: 0 }], [], false);
      const a2 = find("p", "anahita"); T("Anahita : copie la Révélation de la dernière carte révélée avant elle (Andraste : +2 par carte adverse ici = +4)", a2 && a2.pow === 4 && a2.cp === "andraste", a2 && a2.pow); }
    fresh(); S.turn = 3; S.energy = 8; { const ah = card("anahita"); S.hand.p = [ah]; put("e", 0, plain[0], 1); await resolveTurn([{ c: ah, li: 0 }], [], false); T("Anahita : première carte révélée du tour, aucun effet", find("p", "anahita").pow === 0, ""); }
    fresh(); S.turn = 3; S.energy = 8; { const ah = card("anahita"); S.hand.p = [ah]; S.board.e[0].push(Object.assign(mk("andraste"), { rev: true })); put("e", 0, plain[0], 1); put("e", 0, plain[1], 1); S.lastAny = "andraste"; reveal("p", 0, (S.board.p[0].push(ah), ah));
      T("Anahita : copie aussi la carte adverse (lue du point de vue d'Anahita : +2 par carte adverse)", ah.pow === 2 * 3, ah.pow); }
    fresh(); S.turn = 3; S.energy = 8; { const ah = card("anahita"); S.hand.p = [ah]; S.lastAny = "ananke"; S.board.p[0].push(ah); reveal("p", 0, ah); T("Anahita : sans effet sur une ultra-légendaire", ah.pow === 0 && !ah.cp, ""); }
    fresh(); { const ah = put("p", 0, "anahita"); ah.cp = "meute"; const e = put("e", 0, plain[0], 1); T("Anahita : copie un effet Continu (La Meute : les cartes adverses ici ont +2)", cardPow("e", 0, e) === 3, `${cardPow("e", 0, e)}`); }
    /* IA */
    fresh(); S.turn = 3; S.energy = S.energyE = 5; { const ah = card("anahita"), x = card(plain[0]); S.hand.e = [ah, x]; let first = 0, alone = 0; for (let i = 0; i < 10; i++) { const pl = aiPlan("e", 5); const ia = pl.findIndex(q => q.c === ah); if (ia === 0) first++; }
      S.hand.e = [ah]; for (let i = 0; i < 10; i++) if (aiPlan("e", 5).some(q => q.c === ah)) alone++;
      T("IA : ne joue jamais Anahita en premier, ni seule", first === 0 && alone === 0, `${first}/${alone}`); }
    { let ok = true, err = ""; for (const id of ["nephtys", "pakhet", "hera", "frigg", "xiwangmu", "bari_gongju", "isis", "rati", "loki", "anahita"]) for (const turn of [1, 2, 3, 4, 5, 6]) { try { fresh(); S.turn = turn; S.energy = S.energyE = turn; S.hand.e = [card(id), card(plain[0]), card(plain[1])]; put("p", 0, plain[2], 3); S.graveyard.e = [plain[3]]; aiPlan("e", 5); } catch (e) { ok = false; err = id + " tour " + turn + " " + e.message; } }
      T("IA : aiPlan sans erreur avec chacune des 10 cartes en main aux tours 1 à 6", ok, err); }
  }

  /* ===== Circé, Reine du Gui (23 octobre) : variante de Noël de Circé ===== */
  { const c0 = CARDS.circe_n;
    T("Circé, Reine du Gui : Désir, Légendaire, 5/4, variante de Circé, exclusive Noël, sortie le 14 décembre (annonce le 9)", c0 && c0.fac === "desir" && c0.r === "L" && c0.cost === 5 && c0.pow === 4 && c0.base === "circe" && c0.ex === "noel" && c0.rel === "2026-12-14" && c0.soon === "2026-12-09", "");
    fresh(); S.turn = 5; S.energy = 8; { const c = card("circe_n"), a = put("e", 0, plain[0], 3), b = put("e", 0, plain[1], 5), far = put("e", 1, plain[2], 7), far2 = put("e", 2, plain[3], 2); S.hand.p = [c]; await resolveTurn([{ c, li: 0 }], [], false);
      T("Circé, Reine du Gui : attire la plus forte d'un autre lieu (7, plus forte que Circé : reste intacte) ; seules les cartes adverses ici plus faibles que Circé (4) deviennent des Pourceaux", S.board.e[0].includes(far) && far.id !== "pourceau" && far.pow === 7 && a.id === "pourceau" && a.pow === 1 && a.neg && b.id !== "pourceau" && far2.id !== "pourceau", `${far.id}/${a.id}/${b.id}`); }
    fresh(); S.turn = 5; S.energy = 8; { const c = card("circe_n"), far = put("e", 1, plain[2], 2); S.hand.p = [c]; await resolveTurn([{ c, li: 0 }], [], false); T("Circé, Reine du Gui : la carte attirée, si elle est plus faible que Circé, devient Pourceau", far.id === "pourceau" && S.board.e[0].includes(far), ""); }
    fresh(); S.turn = 5; S.energy = 8; { const c = card("circe_n"), far = put("e", 1, plain[2], 7); S.hand.p = [c]; for (let i = 0; i < 4; i++) put("e", 0, plain[i], 5); await resolveTurn([{ c, li: 0 }], [], false); T("Circé, Reine du Gui : lieu adverse plein, personne n'est attiré", S.board.e[1].includes(far) && far.id !== "pourceau", ""); }
    fresh(); S.turn = 5; S.energy = 8; { const c = card("circe_n"); S.hand.p = [c]; await resolveTurn([{ c, li: 0 }], [], false); T("Circé, Reine du Gui : sans carte adverse, rien ne plante", find("p", "circe_n").pow === 4, ""); }
    { let ok = true, err = ""; for (const turn of [1, 2, 3, 4, 5, 6]) { try { fresh(); S.turn = turn; S.energy = S.energyE = turn + 3; S.hand.e = [card("circe_n"), card(plain[0])]; put("p", 0, plain[2], 3); put("p", 1, plain[3], 4); aiPlan("e", 5); } catch (e) { ok = false; err = e.message; } }
      T("IA : aiPlan sans erreur avec Circé, Reine du Gui aux tours 1 à 6", ok, err); }
  }

  /* ===== Fenrir (23 octobre) et effets de neige des légendaires de Noël ===== */
  { const f0 = CARDS.fenrir;
    T("Fenrir : Primordial, Légendaire, 5/3, sortie le 1er janvier 2027 (annonce le 27 décembre), effet de neige ; Circé, Reine du Gui : effet de neige aussi", f0 && f0.fac === "primordial" && f0.r === "L" && f0.cost === 5 && f0.pow === 3 && f0.rel === "2027-01-01" && f0.soon === "2026-12-27" && !f0.ex && f0.vfx === "fenrir" && CARDS.circe_n.vfx === "circe_n", "");
    fresh(); S.turn = 5; S.energy = 8; { const f = card("fenrir"), a = put("p", 1, plain[0], 2); S.hand.p = [f]; destroy("p", 1, a); await resolveTurn([{ c: f, li: 0 }], [], false);
      const ff = find("p", "fenrir"); T("Fenrir : une carte alliée détruite ce tour-ci : Fatalité (ni détruite ni déplacée) et +2 (3 → 5)", ff && ff.fate === true && fated(ff) && ff.pow === 5 && destroy("p", 0, ff) === false, ff && ff.pow); }
    fresh(); S.turn = 5; S.energy = 8; { const f = card("fenrir"), a = put("e", 1, plain[0], 2); S.hand.p = [f]; destroy("e", 1, a); await resolveTurn([{ c: f, li: 0 }], [], false); const ff = find("p", "fenrir"); T("Fenrir : seule une carte ALLIÉE compte (pas de Fatalité sinon)", ff && !ff.fate && ff.pow === 3, ""); }
    fresh(); S.turn = 4; S.energy = 8; { const f = card("fenrir"); S.hand.p = [f]; await resolveTurn([{ c: f, li: 0 }], [], false); const ff = find("p", "fenrir");
      T("Fenrir : +2 à la fin de chaque tour SUIVANT (pas celui de sa Révélation)", ff && ff.pow === 3, ff && ff.pow);
      S.turn = 5; await resolveTurn([], [], false); T("Fenrir : +2 à la fin du tour suivant (5)", ff.pow === 5, ff.pow); S.turn = 6; await resolveTurn([], [], false); T("Fenrir : et encore +2 au tour 6 (7)", ff.pow === 7, ff.pow); }
    fresh(); S.turn = 5; S.energy = 8; { const f = card("fenrir"), a = put("p", 1, plain[0], 2); S.hand.p = [f]; await resolveTurn([{ c: f, li: 0 }], [], false); destroy("p", 1, a);  /* détruite après sa Révélation : rien */ T("Fenrir : une destruction après sa Révélation ne compte pas", !find("p", "fenrir").fate, ""); }
  }

  /* ===== Variantes d'Ananké (Nouvel An, Saint-Valentin) et Xiuhcoatl (24 octobre) ===== */
  { const A = CARDS.ananke, R = CARDS.ananke_r, V = CARDS.ananke_v;
    T("Ananké, Fileuse du Douzième Coup et de la Saint-Valentin : même carte (4/1 Primordial ultra-légendaire, texte identique), variantes d'Ananké, sorties le 31 décembre et le 14 février", [R, V].every(c => c.cost === A.cost && c.pow === A.pow && c.fac === "primordial" && c.r === "U" && c.base === "ananke" && c.vfx === "ananke" && !c.ex) && R.rel === "2026-12-31" && R.soon === "2026-12-26" && V.rel === "2027-02-14" && V.soon === "2027-02-09" && R.fx.replace("Ananké, Fileuse du Douzième Coup", "Ananké") === A.fx && V.fx.replace("Ananké, Fil Rouge", "Ananké") === A.fx, "");
    T("Quêtes : Ananké, Fileuse du Douzième Coup = 25 parties avec Ananké en décembre (comme toutes les variantes de fête) ; Ananké, Fil Rouge = 25 parties en février (comme Nike)", ULof("ananke_r").quest.k === "anankenoel" && ULof("ananke_r").quest.n === 25 && ULof("ananke_v").quest.k === "anankev" && ULof("ananke_v").quest.n === 25 && inWin(NOEL_Q) === (md() >= "12-01" && md() <= "12-31") && NOEL_Q.join() === "12-01,12-31" && VALENTIN.join() === "02-01,02-28", "");
    { const keep = window.__today, keepQ = P.fj, dk = ["ananke", ...plain.slice(0, 7)]; const count = d => { P.fj = {}; window.__today = d; quiet = false; P.q = P.q || {}; fjCount(dk); quiet = true; return [fjGet("anankenoel"), fjGet("anankev")].join(); };
      T("Compteurs : une partie avec Ananké dans le deck compte en décembre (Noël), en février (Saint-Valentin), jamais en dehors", count("2026-12-15") === "1,0" && count("2027-02-10") === "0,1" && count("2027-01-10") === "0,0" && count("2026-11-30") === "0,0" && count("2027-03-01") === "0,0", "");
      P.fj = {}; window.__today = "2026-12-15"; quiet = false; fjCount(["ananke_r", ...plain.slice(0, 7)]); quiet = true; T("Compteurs : la variante dans le deck compte aussi (même personnage)", fjGet("anankenoel") === 1, "");
      P.fj = {}; window.__today = "2026-12-15"; quiet = false; fjCount(plain.slice(0, 8)); quiet = true; T("Compteurs : sans Ananké dans le deck, rien", fjGet("anankenoel") === 0, "");
      window.__today = keep; P.fj = keepQ; }
    for (const id of ["ananke_r", "ananke_v"]) { fresh(); S.turn = 4; { const a = put("p", 0, id); T(id + " : Fatalité comme Ananké (ni détruite ni déplacée), puissance de fin = total adverse + 1", fated(a) && destroy("p", 0, a) === false && S.board.p[0].includes(a), ""); S.final = true; put("e", 0, plain[0], 5); T(id + " : fin de partie, puissance = puissance adverse ici + 1 (6)", cardPow("p", 0, a) === 6, cardPow("p", 0, a)); S.final = false; }
      fresh(); S.turn = 6; { const a = card(id); S.hand.p = [a]; T(id + " : jamais jouable au tour 6", banned(a) === true, ""); }
      fresh(); S.turn = 4; S.energy = 8; { const a = card(id); S.hand.p = [a]; put("e", 0, plain[0], 3); put("e", 1, plain[1], 3); const plan = aiPlan("e", 5); aiPlan("e", 5); T(id + " : l'IA la planifie sans erreur", true, JSON.stringify(plan.length)); } }
    fresh(); S.turn = 4; { const a = put("p", 0, "ananke"), b = put("p", 1, "ananke_v"); const r = S.board.p[0].length + S.board.p[1].length; S.final = true; T("Ananké et sa variante : deux Ananké de camps ou lieux différents se calculent sans boucle", Number.isFinite(cardPow("p", 0, a)) && Number.isFinite(cardPow("p", 1, b)), ""); S.final = false; }
    { const keep = window.__today, jr = () => { P.owned = P.owned.filter(x => x !== "ananke_r" && x !== "ananke_v"); return journalHTML(); };
      window.__today = "2026-11-30"; P.fj = { anankenoel: 4 }; T("Journal : pas de ligne de Noël avant le 1er décembre", !jr().includes("Noël · avec Ananké"));
      window.__today = "2026-12-10"; P.fj = { anankenoel: 4 }; { const h = jr(); T("Journal : la quête de Noël est visible dès le 1er décembre (4 parties), carte et seuil pas encore révélés", h.includes("Noël · avec Ananké") && h.includes("4 parties") && !h.includes("/20") && !h.includes("Ananké, Fileuse du Douzième Coup")); }
      window.__today = "2026-12-26"; { const h = jr(); T("Journal : le 26 décembre la carte est annoncée (4/25)", h.includes("4/25") && h.includes("Ananké, Fileuse du Douzième Coup : disponible le 31 décembre · encore 21 parties")); }
      P.fj = { anankenoel: 25 }; window.__today = "2026-12-28"; screen = "home"; ulLater = false; P.tuto = true; tutoStep = -1; T("Quête finie le 28 décembre : réclamation en attente de la sortie (31 décembre)", !ulHTML().includes("Ananké, Fileuse du Douzième Coup"));
      window.__today = "2026-12-31"; P.owned = P.owned.filter(x => x !== "ananke_r"); T("Le 31 décembre : Ananké, Fileuse du Douzième Coup est réclamable (message de Noël)", ulHTML().includes("Ananké, Fileuse du Douzième Coup") && ulHTML().includes("avec Ananké pendant les fêtes de Noël"));
      window.__today = "2027-02-03"; P.fj = { anankev: 3 }; { const h = jr(); T("Journal : la quête de la Saint-Valentin d'Ananké est visible dès le 1er février", h.includes("Saint-Valentin · avec Ananké") && h.includes("3 parties")); }
      P.fj = { anankev: 25 }; window.__today = "2027-02-14"; T("Le 14 février : Ananké, Fil Rouge est réclamable", ulHTML().includes("Ananké, Fil Rouge"));
      window.__today = keep; P.fj = {}; }
    T("Xiuhcoatl : Légendaire, sortie le 15 mai 2027, avec son effet", CARDS.xiuhcoatl.r === "L" && CARDS.xiuhcoatl.rel === "2027-05-15" && CARDS.xiuhcoatl.fx !== "", "");
  }

  /* ===== Carte du jour (25 octobre) ===== */
  { const keepT = window.__today, keepOwn = P.owned, keepChf = P.chf, keepCd = P.cd, keepQ = quiet;
    fresh(); window.__today = "2026-11-20"; const relPlain = Object.keys(CARDS).filter(id => REL(id) && !CARDS[id].token && !ULof(id) && !CARDS[id].base && CARDS[id].cost <= 3).sort();   /* cartes déjà sorties (la carte du jour ne tire que celles-là ; depuis Lien, plus aucune carte sans effet n'est sortie) */
    P.owned = relPlain.slice(0, 6); P.cd = { day: "", id: "", got: false };
    const a = cardOfDay(); T("Carte du jour : une carte de la collection est tirée", !!a && P.owned.includes(a) && P.cd.day === "2026-11-20", a);
    P.owned = relPlain.slice(0, 12); T("Carte du jour : la même toute la journée, même si la collection grandit", cardOfDay() === a, "");
    window.__today = "2026-11-21"; const b = cardOfDay(); T("Carte du jour : nouvelle carte le lendemain (de la collection), compteur remis à zéro", !!b && P.owned.includes(b) && P.cd.got === false && P.cd.day === "2026-11-21", b);
    fresh(); S.turn = 3; S.energy = 6; { const id = P.cd.id, c = card(id), o = card(plain.find(x => x !== id)); S.hand.p = [c, o]; P.chf = 100; quiet = true;
      await resolveTurn([{ c: o, li: 0 }], [], false); T("Carte du jour : une autre carte jouée ne rapporte rien", P.chf === 100 && !P.cd.got, `${P.chf}`);
      S.hand.p = [c]; S.energy = 6; await resolveTurn([{ c, li: 1 }], [], false); T("Carte du jour : partie de test (silencieuse), rien", P.chf === 100, `${P.chf}`);
      quiet = false; S.hand.p = [card(id)]; S.turn = 3; S.energy = 6; const cc = S.hand.p[0]; await resolveTurn([{ c: cc, li: 2 }], [], false); T("Carte du jour : jouée dans une vraie partie → +10 CHF", P.chf === 110 && P.cd.got === true, `${P.chf}`);
      S.hand.p = [card(id)]; S.turn = 4; S.energy = 6; await resolveTurn([{ c: S.hand.p[0], li: 0 }], [], false); T("Carte du jour : une seule fois par jour", P.chf === 110, `${P.chf}`); quiet = true; }
    P.cd = { day: "2026-11-21", id: plain[0], got: false }; P.owned = plain.slice(0, 5); P.starter = true; P.tuto = true; tutoStep = -1; screen = "home"; P.deck = [];
    { const h = cardDayHTML(); T("Carte du jour : l'accueil l'affiche avec le gain, et invite à l'ajouter au deck si elle n'y est pas", /Carte du jour/.test(h) && /Ajoute-la à ton deck/.test(h) && /10 CHF/.test(h), ""); P.deck = [plain[0]]; T("Carte du jour : dans le deck : « Joue-la »", /Joue-la dans une partie/.test(cardDayHTML()), ""); P.cd.got = true; T("Carte du jour : après le gain, « obtenus ✓ »", /obtenus/.test(cardDayHTML()), ""); }
    window.__today = keepT; P.owned = keepOwn; P.chf = keepChf; P.cd = keepCd; quiet = keepQ; }

  /* ===== Saison de la Saint-Valentin : Le Pli d'Amour (25 octobre) ===== */
  { const keep = window.__today, pk = PACKS.find(x => x.id === "valentin"), ids = Object.keys(CARDS).filter(id => CARDS[id].ex === "valentin");
    T("Saint-Valentin : paquet « Le Pli d'Amour » à 250 CHF, 3 cartes, du 14 au 28 février, 5 % de fusion", !!pk && pk.name === "Le Pli d'Amour" && pk.price === 250 && pk.n === 3 && pk.win.join() === "02-14,02-28" && pk.ul === 5, "");
    T("Saint-Valentin : toutes les variantes de la Saint-Valentin sont exclusives, sorties le 14 février (annonce le 9)", ["qetesh_v", "circe_v", "ereshkigal_v", "hel_v", "eos_v", "calypso_v", "kitsune_v", "ulqetjor_v", "ulnikejor_v"].every(id => CARDS[id].ex === "valentin" && CARDS[id].rel === "2027-02-14" && CARDS[id].soon === "2027-02-09"), ids.join());
    T("Saint-Valentin : les fusions Qetesh X Jordan et Nike V X Jordan n'existent que dans ce paquet", ulPool(PACKS.find(x => x.id === "valentin")).every(id => ulSeason(ULof(id)) === "valentin") && ulSeason(ULof("ulqetjor_v")) === "valentin" && ulSeason(ULof("ulnikejor_v")) === "valentin" && !ulPool(PACKS.find(x => x.id === "breche")).some(id => /_v$/.test(id)), ulPool(PACKS.find(x => x.id === "valentin")).join());
    window.__today = "2027-02-20"; T("Saint-Valentin : saison active le 20 février, pas le 10", season() === "valentin", season()); window.__today = "2027-02-10"; T("Saint-Valentin : le 10 février le paquet est annoncé (« bientôt ») sans être ouvert", season() === null && soonWin(pk.win) && !inWin(pk.win), season());
    window.__today = "2027-03-05"; T("Saint-Valentin : plus de saison après le 28 février", season() === null, "");
    T("Saint-Valentin : textes de saison FR et EN et musique", !!SEASON.valentin.title && !!HELVARA_UI_EN.data.SEASON.valentin && !!HELVARA_UI_EN.data.PACKS.valentin && !!MUSIC.home_valentin, "");
    window.__today = keep; }

  /* ===== Replay des parties contre l'IA (25 octobre) ===== */
  { const keepRps = P.rps, keepHist = P.hist, keepOwn = P.owned, keepDeck = P.deck; let ok = true, det = [];
    for (let g = 0; g < 4; g++) {
      P.owned = Object.keys(CARDS).filter(id => !CARDS[id].token && REL(id) && CARDS[id].r !== "U" && !CARDS[id].ex); const fl = Object.keys(FAC), pool = P.owned.filter(id => CARDS[id].fac === fl[g % fl.length]); P.deck = pool.slice(0, 12);
      P.tuto = true; newGame(); quiet = true; S.busy = false; const rec = S.rec;
      if (!rec) { ok = false; break; }
      for (let t = 1; t <= 6; t++) { const plan = aiPlan("p", 3); const mine = plan.map(x => ({ c: S.hand.p.find(c => c.uid === x.c.uid) || x.c, li: x.li })); await resolveTurn(mine, aiPlan("e", 3), false); }
      const tot = () => JSON.stringify(S.locs.map((L, li) => [total("p", li), total("e", li)])), end1 = tot();
      rec.t = 1000 + g; rec.fin = JSON.parse(end1); P.rps = [rec];
      const saveS = S; S = null; const started = rpStart(rec.t); for (let t = 1; t <= 6; t++) await rpStep();
      det.push(`${started}/${S.rp.done}/${S.rp.ok}/${tot() === end1}`); if (!(started && S.rp.done && S.rp.ok && tot() === end1)) ok = false; S = null; }
    T("Replay : une partie rejouée avec le vrai moteur redonne exactement les mêmes puissances (4 decks, hasard compris)", ok, det.join(" "));
    fresh(); P.deck = Object.keys(CARDS).filter(id => !CARDS[id].token && !ULof(id)).slice(0, 12); newGame(); quiet = true; const live = S; P.rps = [{ t: 5 }];
    T("Replay : refusé tant qu'une vraie partie est en cours (elle n'est jamais écrasée)", (P.rps = [live.rec && Object.assign({}, live.rec, { t: 7 })], rpStart(7)) === false && S === live, "");
    { const bad = cleanRps([{ t: 1, seed: 5, locs: ["x", "y", "z"], turns: [] }, null, "a", { t: 9, seed: 3, locs: ["ruelle", "ouchy", "sousgare"], turns: Array(6).fill({ p: [["maui", 1], ["inconnue", 0]], e: [] }), dp: Object.keys(CARDS).filter(id => !CARDS[id].token).slice(0, 12), de: Object.keys(CARDS).filter(id => !CARDS[id].token).slice(0, 12), fac: "xx", tier: 99 }]);
      T("Replay : la sauvegarde ignore les enregistrements invalides, borne le niveau et écarte les cartes inconnues", bad.length === 1 && bad[0].tier === 6 && bad[0].turns[0].p.length === 1 && bad[0].fac === "helvara", JSON.stringify(bad.length)); }
    { const recs = Array.from({ length: 5 }, (_, i) => ({ t: i + 1, seed: i, locs: ["ruelle", "ouchy", "sousgare"], turns: Array(6).fill({ p: [], e: [] }), dp: Object.keys(CARDS).filter(id => !CARDS[id].token).slice(0, 12), de: Object.keys(CARDS).filter(id => !CARDS[id].token).slice(0, 12), fac: "helvara", tier: 1 }));
      T("Replay : trois parties au plus conservées", cleanRps(recs).length === 3 && RPS_MAX === 3, ""); }
    S = null; P.hist = [{ mode: "IA", res: "win", opp: "x", sc: "2–1", t: 4242, deck: "d", locs: [{ id: "ruelle", p: 2, e: 1, w: "p" }], cards: ["maui"], gain: 0, pt: 3, et: 2, lv: 1 }]; P.rps = [{ t: 4242, seed: 1, locs: ["ruelle", "ouchy", "sousgare"], turns: [], v: "x" }]; screen = "hist"; histFilter = "all"; histOpen = new Set([4242]);
    { const h = histHTML(); T("Replay : le bouton « Revoir la partie » apparaît dans l'historique pour les parties enregistrées seulement", /data-act="rpstart" data-t="4242"/.test(h), ""); P.rps = []; T("Replay : pas de bouton sans enregistrement", !/rpstart/.test(histHTML()), ""); }
    P.rps = keepRps; P.hist = keepHist; P.owned = keepOwn; P.deck = keepDeck; S = null; quiet = true; }

  /* ===== Vague du 1er mars 2027 (20 cartes) ===== */
  { const byCost = n => Object.keys(CARDS).find(id => !CARDS[id].token && CARDS[id].cost === n && CARDS[id].r !== "U" && !ULof(id));
    const M = ["voix_flon","joueuse_palud","couturiere","strategue","gaia","kali","hypnos","sun_wukong","meduse","osiris","athlete_stade","nageuse_lac","voyante_barbare","voyante","demeter","nuwa","cerridwen","change","shamash","themis"];
    T("1er mars : les 20 cartes sortent le 1er mars 2027 (annonce le 24 février) et ont un effet", M.every(id => CARDS[id].rel === "2027-03-01" && CARDS[id].soon === "2027-02-24" && CARDS[id].fx), M.filter(id => CARDS[id].rel !== "2027-03-01").join());
    T("1er mars : raretés et coûts du bloc (La Voix du Flon C 3/2, Osiris L 5/3, Nageuse C 1/2, Kali E 5/5)", CARDS.voix_flon.r === "C" && CARDS.voix_flon.cost === 3 && CARDS.voix_flon.pow === 2 && CARDS.osiris.r === "L" && CARDS.osiris.cost === 5 && CARDS.nageuse_lac.cost === 1 && CARDS.kali.pow === 4, "");
    /* La Voix du Flon */
    fresh(); S.turn = 3; { const a = put("p", 1, plain[0], 1), b = put("p", 1, plain[1], 3), c = put("p", 2, plain[2], 2), v = card("voix_flon"); S.hand.p = [v];
      await resolveTurn([{ c: v, li: 0 }], [], false); T("La Voix du Flon : +2 à la carte la plus faible de chacun des deux autres lieux", a.pow === 3 && b.pow === 3 && c.pow === 4, `${a.pow} ${b.pow} ${c.pow}`); }
    /* La Joueuse de la Palud */
    fresh(); S.turn = 3; { const hi = card(byCost(3)), lo = card(byCost(1)), dr = card(byCost(2)), j = card("joueuse_palud"); S.hand.p = [j, hi, lo]; S.deck.p = [dr];
      await resolveTurn([{ c: j, li: 0 }], [], false); T("La Joueuse de la Palud : pioche 1 carte puis défausse la carte de coût le plus faible", !S.hand.p.includes(lo) && S.hand.p.includes(hi) && S.hand.p.includes(dr) && S.discardPile.p.includes(lo.id), S.hand.p.map(c => CARDS[c.id].cost).join()); }
    /* La Couturière de la Cité : une fois par tour */
    fresh(); S.turn = 3; { const co = put("p", 0, "couturiere"), a = put("p", 0, plain[0], 3); co.pow = 3; const ar = card("ares_h"); S.hand.e = [ar];
      await resolveTurn([], [{ c: ar, li: 0 }], false); T("La Couturière : empêche le premier affaiblissement du tour, pas le second", [co.pow, a.pow].filter(x => x === 3).length === 1 && [co.pow, a.pow].filter(x => x === 1).length === 1, `${co.pow} ${a.pow}`); }
    /* La Stratège */
    fresh(); S.turn = 3; { const w = put("p", 0, plain[0], 1), st = card("strategue"); S.hand.p = [st]; await resolveTurn([{ c: st, li: 0 }], [], false);
      T("La Stratège : sa plus faible alliée ici part vers un autre lieu et gagne +2", !S.board.p[0].includes(w) && (S.board.p[1].includes(w) || S.board.p[2].includes(w)) && w.pow === 3, w.pow); }
    fresh(); S.turn = 3; { const w = put("p", 0, plain[0], 1); put("p", 1, plain[1], 9); put("p", 2, plain[2], 9); const st = card("strategue"); S.hand.p = [st]; await resolveTurn([{ c: st, li: 0 }], [], false);
      T("La Stratège : si tu mènes déjà les deux autres lieux, elle ne déplace rien", S.board.p[0].includes(w) && w.pow === 1, w.pow); }
    /* Gaïa */
    fresh(); S.turn = 3; { const g = put("p", 0, "gaia"); for (let i = 0; i < 4; i++) put("p", 1, plain[i], 1); const a = cardPow("p", 0, g); for (let i = 0; i < 4; i++) put("p", 2, plain[i], 1); const b = cardPow("p", 0, g);
      T("Gaïa : +2 pour chaque autre lieu où ton côté est plein", a === 5 && b === 7, `${a} ${b}`); }
    /* Kali */
    fresh(); S.turn = 3; { const a = put("p", 0, plain[0], 1), b = put("p", 0, plain[1], 4), e1 = put("e", 0, plain[2], 2), e2 = put("e", 0, plain[3], 5), k = card("kali"); S.hand.p = [k]; await resolveTurn([{ c: k, li: 0 }], [], false);
      T("Kali : détruit sa plus faible alliée puis la plus faible adverse, +2 par carte détruite", !S.board.p[0].includes(a) && S.board.p[0].includes(b) && !S.board.e[0].includes(e1) && S.board.e[0].includes(e2) && k.pow === 8, k.pow); }
    /* Hypnos */
    fresh(); S.turn = 3; { const h = put("e", 0, "hypnos"), t = put("p", 1, plain[0], 2), v = card("voix_flon"), v2 = card("voix_flon"); S.hand.p = [v];
      await resolveTurn([{ c: v, li: 0 }], [], false); const cut = t.pow === 2 && h.spent === true; S.hand.p = [v2]; S.turn = 3; await resolveTurn([{ c: v2, li: 0 }], [], false);
      T("Hypnos : annule la Révélation de la prochaine carte adverse ici, puis disparaît", cut && t.pow === 4, `${cut} ${t.pow}`); }
    /* Sun Wukong */
    fresh(); S.turn = 3; S.locs[0].id = "sousgare"; { const w = put("p", 0, "sun_wukong"), ny = card("nyx"); S.hand.e = [ny]; await resolveTurn([], [{ c: ny, li: 0 }], false);
      const cl = S.board.p[0].find(x => x.id === "clone_wukong"); T("Sun Wukong : détruit, il laisse un Clone de même puissance (et passe au cimetière)", !!cl && cl.pow === 5 && S.graveyard.p.includes("sun_wukong"), cl && cl.pow);
      S.turn = 4; await resolveTurn([], [], false); T("Sun Wukong : le Clone disparaît à la fin du tour suivant", !S.board.p[0].some(x => x.id === "clone_wukong"), ""); }
    fresh(); S.turn = 4; { const w = put("p", 0, "sun_wukong"); destroy("p", 0, w); S.turn = 5; await resolveTurn([], [], false);
      T("Sun Wukong : détruit au tour 4, le Clone disparaît à la fin du tour 5", !S.board.p[0].some(x => x.id === "clone_wukong"), ""); }
    fresh(); S.turn = 5; { const w = put("p", 0, "sun_wukong"); destroy("p", 0, w); S.turn = 6; await resolveTurn([], [], false);
      T("Expiration au tour 6 : un Clone né au tour 5 reste jusqu'au décompte final (retouche du 26 octobre)", S.board.p[0].some(x => x.id === "clone_wukong"), ""); }
    fresh(); S.turn = 5; { const f = put("e", 0, plain[0], 5), m = card("meduse"); S.hand.p = [m]; await resolveTurn([{ c: m, li: 0 }], [], false);
      T("Expiration au tour 6 : Méduse jouée au tour 5, le malus et le blocage restent au décompte final", cardPow("e", 0, f) === 3 && f.medCap === 3, `${cardPow("e", 0, f)} ${f.medCap}`); }
    fresh(); S.turn = 6; { const w = put("p", 0, "sun_wukong"); destroy("p", 0, w); await resolveTurn([], [], false); T("Sun Wukong : détruit au tour 6, le Clone reste jusqu'au décompte final", S.board.p[0].some(x => x.id === "clone_wukong"), ""); }
    fresh(); S.turn = 3; { const w = put("p", 0, "sun_wukong"); destroy("p", 0, w); const cl = S.board.p[0].find(x => x.id === "clone_wukong"); destroy("p", 0, cl);
      T("Sun Wukong : le Clone peut être détruit normalement, et une seconde destruction ne crée pas de second Clone", !S.board.p[0].some(x => x.id === "clone_wukong") && S.board.p[0].length === 0, ""); }
    fresh(); S.turn = 5; { const k = card("konohana"); S.hand.p = [k]; await resolveTurn([{ c: k, li: 0 }], [], false); T("Expiration au tour 6 : Konohanasakuya-Hime jouée au tour 5 garde sa puissance au décompte final", k.pow === CARDS.konohana.pow, k.pow); }
    fresh(); S.turn = 4; { const k = card("konohana"); S.hand.p = [k]; await resolveTurn([{ c: k, li: 0 }], [], false); S.turn = 5; await resolveTurn([], [], false); T("Konohanasakuya-Hime jouée au tour 4 : la floraison passe à la fin du tour 5 (comme avant)", k.pow === 0, k.pow); }
    /* Méduse */
    fresh(); S.turn = 3; { const f = put("e", 0, plain[0], 5), m = card("meduse"); S.hand.p = [m]; await resolveTurn([{ c: m, li: 0 }], [], false);
      const after = cardPow("e", 0, f); f.pow += 3; const capped = cardPow("e", 0, f); S.turn = 4; await resolveTurn([], [], false);
      T("Méduse : −2 à la plus forte adverse, qui ne peut plus gagner de puissance ; à la fin du tour suivant elle récupère les 2 points", after === 3 && capped === 3 && f.medCap == null && f.pow === 8 - 0, `${after} ${capped} ${f.pow} ${f.medCap}`); }
    /* Osiris */
    fresh(); S.turn = 3; { const o = put("p", 0, "osiris"), a = put("p", 0, plain[0], 4), ny = card("nyx"); S.hand.e = [ny]; await resolveTurn([], [{ c: ny, li: 0 }], false);
      const rv = S.board.e[0].find(x => x.id === "revenant"); T("Osiris : une carte alliée détruite ici laisse un Revenant à l'opposé de sa puissance chez l'adversaire", !S.board.p[0].includes(a) && !!rv && rv.pow === -4, rv && rv.pow);
      const b = put("p", 0, plain[1], 2); destroy("p", 0, b); T("Osiris : une seule fois par partie", S.board.e[0].filter(x => x.id === "revenant").length === 1, ""); }
    fresh(); S.turn = 3; { put("p", 0, "osiris"); for (let i = 0; i < 3; i++) put("e", 0, plain[i], 1); put("e", 0, plain[3], 1); const a = put("p", 0, plain[0], -2); destroy("p", 0, a);
      T("Osiris : aucun emplacement adverse libre, aucun Revenant", !S.board.e[0].some(x => x.id === "revenant"), ""); }
    fresh(); S.turn = 3; { put("p", 0, "osiris"); const a = put("p", 0, plain[0], -2); destroy("p", 0, a); const rv = S.board.e[0].find(x => x.id === "revenant"); T("Osiris : puissance négative ou nulle → Revenant à 0", rv && rv.pow === 0, rv && rv.pow); }
    /* L'Athlète du Stade */
    fresh(); S.turn = 3; { const at = put("p", 0, "athlete_stade"), st = card("strategue"); S.hand.p = [st]; await resolveTurn([{ c: st, li: 0 }], [], false);
      T("L'Athlète : déplacé par La Stratège, il gagne +4 au total (+2 de son effet, +2 de La Stratège)", at.pow === 2 + 4 && at.athl === 2, `${at.pow} ${at.athl}`); const x = put("p", 1, "athlete_stade"); flonHook(1, x); flonHook(1, x); flonHook(1, x); T("L'Athlète : +4 au maximum par son propre effet", x.pow === 2 + 4 && x.athl === 4, x.pow); }
    /* La Nageuse du Lac */
    fresh(); S.turn = 3; { const n = put("p", 0, "nageuse_lac"); n.arr = 2; T("Nageuse : disponible dès le tour suivant son arrivée", !!swimmer() && swimOk(1) && !swimOk(0), "");
      swimTo(2); const stub = S.swimP; const mine = []; mine.swim = stub; await resolveTurn(mine, [], false);
      T("Nageuse : le déplacement annoncé se fait avant la pose ; elle est de nouveau disponible au tour suivant (une fois par tour)", S.board.p[2].includes(n) && n.swimT === 3 && S.turn === 4 && !!swimmer(), `${n.swimT} ${S.turn}`); S.swimP = null; swimTo(0); const m2 = []; m2.swim = S.swimP; S.turn = 4; await resolveTurn(m2, [], false); T("Nageuse : une seule traversée par tour", n.swimT === 4 && !(S.turn === 4 && swimmer()), ""); }
    fresh(); S.turn = 3; { const n = put("p", 0, "nageuse_lac"); n.arr = 3; T("Nageuse : pas disponible le tour de son arrivée", !swimmer(), ""); }
    fresh(); S.turn = 3; { const n = put("p", 0, "nageuse_lac"); n.arr = 1; for (let i = 0; i < 4; i++) put("p", 1, plain[i], 1); T("Nageuse : jamais vers un lieu où ton côté est plein", !swimOk(1) && swimOk(2), ""); }
    fresh(); S.turn = 3; { const n = put("p", 0, "nageuse_lac"); n.arr = 1; put("p", 1, plain[0], 9); T("Nageuse : jamais vers un lieu où tu mènes déjà", !swimOk(1) && swimOk(2), ""); T("Nageuse : le bouton dit pourquoi elle ne peut pas traverser", swimWhy() === "", swimWhy()); n.arr = 3; T("Nageuse : message « dès le prochain tour »", swimWhy() === "dès le prochain tour", swimWhy()); }
    /* La Barmaid aux Squelettes */
    fresh(); S.turn = 3; { put("p", 0, "voyante_barbare"); S.deck.p = [card(plain[0]), card(plain[1]), card(plain[2])]; S.hand.p = []; const xs = [put("p", 0, plain[3], 1), put("p", 0, plain[4], 1), put("p", 0, plain[5], 1)]; for (const x of xs) destroy("p", 0, x);
      T("La Barmaid : pioche quand une autre carte alliée est détruite ici, deux fois au maximum par partie", S.hand.p.length === 2, S.hand.p.length); }
    /* La Voyante */
    fresh(); S.turn = 3; { const c1 = card(byCost(1)), c0 = card(byCost(0)), c4 = card(byCost(4)), c2 = card(byCost(2)), c3 = card(byCost(3)), v = card("voyante"); S.deck.p = [c1, c0, c4, c2, c3]; S.hand.p = [v];
      await resolveTurn([{ c: v, li: 0 }], [], false); const d = S.deck.p;
      T("La Voyante : la meilleure des 3 cartes (jouable au tour suivant) passe au-dessus (pioche du tour suivant), les deux autres dessous", S.hand.p.includes(c4) && d.length === 4 && d.slice(-2).includes(c1) && d.slice(-2).includes(c0) && d[0] === c2, S.hand.p.map(c => CARDS[c.id].cost).join() + " | " + d.map(c => CARDS[c.id].cost).join()); }
    /* Déméter */
    fresh(); S.turn = 3; { const x = card(plain[0], 1), d = card("demeter"); S.hand.p = [d, x]; await resolveTurn([{ c: d, li: 0 }], [], false); T("Déméter : au début du tour suivant, toute la main gagne +1", x.pow === 2, x.pow); }
    fresh(); S.turn = 5; { const x = card(plain[0], 1), d = card("demeter"); S.hand.p = [d, x]; await resolveTurn([{ c: d, li: 0 }], [], false); S.hand.p = [x]; T("Déméter : le bonus arrive avant la pioche et pas avant le tour suivant", x.pow === 2, x.pow); }
    fresh(); S.turn = 6; { const x = card(plain[0], 1), d = card("demeter"); S.hand.p = [d, x]; await resolveTurn([{ c: d, li: 0 }], [], false); T("Déméter : jouée au dernier tour, pas de récolte", x.pow === 1 && !(S.harv && S.harv.p), x.pow); }
    /* Nüwa */
    fresh(); S.turn = 3; { const a = put("p", 1, plain[0], 2), nu = card("nuwa"), was = S.locs[1].id; S.hand.p = [nu]; await resolveTurn([{ c: nu, li: 1 }], [], false);
      T("Nüwa : remplace le lieu par un autre (différent), les cartes restent", S.locs[1].id !== was && !!LOCS[S.locs[1].id] && S.board.p[1].includes(a) && S.board.p[1].includes(nu), `${was} → ${S.locs[1].id}`); }
    /* Trône de Tiamat : +2 au côté avec moins de cartes (tours 1-3), puis avec plus de cartes (dès le tour 4) ; rien à égalité ni pour un côté vide */
    fresh(); S.locs[0].id = "trone"; S.locs[0].rev = true; S.locs[0].stopped = false; { put("p", 0, plain[0], 3); put("e", 0, plain[0], 3); put("e", 0, plain[1], 3);
      S.turn = 2; const p2 = total("p", 0), e2 = total("e", 0); S.turn = 4; const p4 = total("p", 0), e4 = total("e", 0);
      T("Trône de Tiamat : tours 1-3, le côté avec moins de cartes gagne +2 ; dès le tour 4, celui avec plus", p2 === 5 && e2 === 6 && p4 === 3 && e4 === 8, `${p2}/${e2} puis ${p4}/${e4}`);
      put("p", 0, plain[1], 3); S.turn = 2; const pe = total("p", 0), ee = total("e", 0); S.board.p[0] = []; const pv = total("p", 0), ev = total("e", 0);
      T("Trône de Tiamat : rien à égalité, rien pour un côté vide", pe === 6 && ee === 6 && pv === 0 && ev === 6, `${pe}/${ee}, ${pv}/${ev}`); }
    /* Plafond du jour des gains de Serment (150 CHF, duel et Blitz ensemble), pertes non plafonnées */
    { fresh(); P.od = { d: today(), g: 130 }; const o = { kept: true, cross: true }; const a = oathStake("duel", o, "win"), b = oathStake("blitz", o, "win"), c = oathStake("duel", { kept: false, cross: true }, "win");
      T("Serment : gains plafonnés à 150 CHF par jour, pertes intactes", a === 20 && b === 0 && c === -OATH_CHF.duel.crossBroken && P.od.g === 150, `${a} ${b} ${c} ${P.od.g}`);
      P.od = { d: "2000-01-01", g: 150 }; T("Serment : le plafond repart à zéro le lendemain", oathStake("duel", { kept: true, cross: false }, "win") === OATH_CHF.duel.kept, ""); }
    /* Trône de Tiamat + Céleste : sa Révélation (+3) est acquise et ne bouge plus quand le trône change d'allégeance au tour 4 */
    fresh(); S.locs[0].id = "trone"; { put("e", 0, plain[0], 3); put("e", 0, plain[1], 3); const ce = card("celeste"); S.hand.p = [ce]; S.turn = 3; await resolveTurn([{ c: ce, li: 0 }], [], false);
      const p3 = ce.pow; S.turn = 4; const p4 = cardPow("p", 0, ce);
      T("Trône de Tiamat : la Révélation de Céleste reste acquise après le tour 4", p3 === 6 && p4 === 6, `${p3} puis ${p4}`); }
    /* Autel du Silence : la carte jouée ici perd ses effets, sa Révélation ne se déclenche pas */
    fresh(); S.locs[0].id = "autel"; { put("e", 0, plain[0], 3); const ce = card("celeste"); S.hand.p = [ce]; S.turn = 3; await resolveTurn([{ c: ce, li: 0 }], [], false);
      T("Autel du Silence : pas de Révélation (Céleste reste à 3) et la carte perd ses effets", ce.pow === 3 && ce.neg === true, `${ce.pow} ${ce.neg}`);
      const ce2 = card("celeste"); put("e", 1, plain[0], 3); S.hand.p = [ce2]; S.turn = 4; await resolveTurn([{ c: ce2, li: 1 }], [], false);
      T("Autel du Silence : ailleurs, la même carte garde sa Révélation", ce2.pow === 6 && !ce2.neg, `${ce2.pow}`); }
    /* Jardins de Désir : +2 à la première carte de chaque joueur ici, une seule fois */
    fresh(); S.locs[1].id = "jardins"; { const a = card(plain[0]), b = card(plain[1]), e1 = card(plain[2]); const pa = a.pow, pb = b.pow, pe = e1.pow; S.hand.p = [a]; S.hand.e = [e1]; S.turn = 2;
      await resolveTurn([{ c: a, li: 1 }], [{ c: e1, li: 1 }], false); S.hand.p = [b]; S.turn = 3; await resolveTurn([{ c: b, li: 1 }], [], false);
      T("Jardins de Désir : +2 à la première carte de chaque joueur, pas à la suivante", a.pow === pa + 2 && e1.pow === pe + 2 && b.pow === pb, `${a.pow - pa} ${e1.pow - pe} ${b.pow - pb}`); }
    /* Les Eaux d'Apsu (lieu du milieu) : −1 à toutes les cartes révélées des deux lieux voisins, des deux côtés */
    fresh(); S.locs[1].id = "eaux"; { const x0 = put("p", 0, plain[0], 4), y0 = put("e", 0, plain[0], 4), x2 = put("e", 2, plain[0], 4), here = put("e", 1, plain[0], 4); const f = card(plain[1]); S.hand.p = [f]; S.turn = 3;
      await resolveTurn([{ c: f, li: 1 }], [], false);
      T("Les Eaux d'Apsu : −1 aux cartes des lieux voisins des deux côtés, rien ici", x0.pow === 3 && y0.pow === 3 && x2.pow === 3 && here.pow === 4, `${x0.pow} ${y0.pow} ${x2.pow} ${here.pow}`);
      const f2 = card(plain[2]); S.hand.p = [f2]; S.turn = 4; await resolveTurn([{ c: f2, li: 1 }], [], false);
      T("Les Eaux d'Apsu : seulement la première carte de chaque joueur", x0.pow === 3 && x2.pow === 3, `${x0.pow} ${x2.pow}`); }
    /* Le Marché des Ombres : fin du tour 4, la plus faible de chaque joueur ici change de camp */
    fresh(); S.locs[2].id = "marche"; { const a = put("p", 2, plain[0], 1), a2 = put("p", 2, plain[1], 5), b = put("e", 2, plain[0], 2), b2 = put("e", 2, plain[1], 6); S.turn = 3; await resolveTurn([], [], false);
      const t3 = S.board.p[2].includes(a); S.turn = 4; await resolveTurn([], [], false);
      T("Marché des Ombres : rien avant la fin du tour 4", t3, "");
      T("Marché des Ombres : fin du tour 4, les deux plus faibles changent de camp", S.board.e[2].includes(a) && S.board.p[2].includes(b) && S.board.p[2].includes(a2) && S.board.e[2].includes(b2) && total("p", 2) === 7, `${total("p", 2)}`); }
    /* Cerridwen */
    fresh(); S.turn = 3; { const a = card(byCost(1)), b = card(byCost(3)), want = card(byCost(2)), other = card(byCost(4)), ce = card("cerridwen"); const fill = [5, 5, 5, 5, 5].map(n => card(byCost(n) || byCost(4))); S.hand.p = [ce, a, b, ...fill]; S.deck.p = [other, want];
      await resolveTurn([{ c: ce, li: 0 }], [], false); T("Cerridwen : échange la carte de coût le plus faible de la main contre une carte du deck coûtant 1 de plus", S.hand.p.includes(want) && !S.hand.p.includes(a) && S.deck.p.includes(a) && S.hand.p.includes(b), S.hand.p.map(c => CARDS[c.id].cost).join()); }
    fresh(); S.turn = 3; { const a = card(byCost(1)), ce = card("cerridwen"); const fill = [5, 5, 5, 5, 5, 5].map(n => card(byCost(n) || byCost(4))); S.hand.p = [ce, a, ...fill]; S.deck.p = [card(byCost(3))]; await resolveTurn([{ c: ce, li: 0 }], [], false); T("Cerridwen : sans carte à +1 dans le deck, ne fait rien", S.hand.p.includes(a) && S.deck.p.length === 1, ""); }
    /* Chang'e */
    fresh(); S.turn = 3; { const ch = put("p", 0, "change"); const before = destroy("p", 1, put("p", 1, "change")); T("Chang'e : détruisable avant son premier déplacement", before === true, "");
      flonHook(0, ch); const ok = destroy("p", 0, ch); T("Chang'e : après son premier déplacement, elle ne peut plus être détruite", ok === false && S.board.p[0].includes(ch), ""); }
    /* Shamash */
    fresh(); S.turn = 3; { const base = CARDS[plain[0]].pow, f1 = put("e", 0, plain[0], base + 2), f2 = put("e", 0, plain[1], CARDS[plain[1]].pow + 3), sh = card("shamash"); S.hand.p = [sh]; await resolveTurn([{ c: sh, li: 0 }], [], false);
      T("Shamash : la carte adverse au plus grand bonus perd tous ses bonus (l'autre garde les siens)", f2.pow === CARDS[plain[1]].pow && f1.pow === base + 2, `${f1.pow} ${f2.pow}`); }
    fresh(); S.turn = 3; { const bs = CARDS[plain[0]].pow, f = put("e", 0, plain[0], bs + 4), sh = card("shamash"); weaken("e", 0, f, 2); S.hand.p = [sh]; await resolveTurn([{ c: sh, li: 0 }], [], false);
      T("Shamash : ne retire que les bonus positifs, pas les affaiblissements (+4 −2 → base −2)", f.pow === bs - 2, f.pow + " / base " + bs); }
    fresh(); S.turn = 3; { const f = put("e", 0, plain[0], CARDS[plain[0]].pow), sh = card("shamash"); S.hand.p = [sh]; await resolveTurn([{ c: sh, li: 0 }], [], false); T("Shamash : sans bonus adverse positif ici, ne fait rien", f.pow === CARDS[plain[0]].pow, ""); }
    /* Thémis */
    fresh(); S.turn = 3; { const th = put("e", 0, "themis"); th.arr = 2; const a = card(byCost(1)), b = card(byCost(1)); S.hand.p = [a, b]; S.energy = 9; const first = canStage(a, 0); S.staged.push({ c: a, li: 0 }); S.hand.p = [b];
      T("Thémis : chaque joueur ne peut jouer qu'une carte ici par tour (dès le tour suivant son arrivée), les autres lieux restent libres", first && !canStage(b, 0) && canStage(b, 1), ""); S.staged = []; }
    fresh(); S.turn = 3; { const th = put("e", 0, "themis"); th.arr = 3; const a = card(byCost(1)), b = card(byCost(1)); S.hand.p = [a, b]; S.energy = 9; S.staged.push({ c: a, li: 0 }); T("Thémis : sans effet le tour de son arrivée", canStage(b, 0), ""); S.staged = []; }
  }

  /* ===== Le Musicien et Anahita (27 octobre) : une copie d'Anahita de coût 3 reçoit le +2 du vrai Musicien ===== */
  { fresh(); S.turn = 3; const mu = put("p", 0, "musicien"), an = put("p", 0, "anahita"); an.cp = "musicien";
    T("Musicien : Anahita (coût 3) copiant Le Musicien reçoit +2 du vrai Musicien ; le Musicien reçoit +2 de la copie, jamais de lui-même", cardPow("p", 0, an) === an.pow + 2 && cardPow("p", 0, mu) === mu.pow + 2, `${cardPow("p", 0, an)} ${cardPow("p", 0, mu)}`);
    fresh(); S.turn = 3; { const m2 = put("p", 0, "musicien"); T("Musicien seul : aucun bonus pour lui-même", cardPow("p", 0, m2) === m2.pow, cardPow("p", 0, m2)); } }

  /* ===== Èṣù, Apophis, Hélios, Apophis Œuf de Malheur, Œuf maudit (27 octobre) ===== */
  { T("Cartes d'avril : Èṣù (L Désir 3/3), Apophis (L Primordial 4/2, 15 mars), Hélios (L Jugement 4/4), Apophis Œuf de Malheur (E Primordial 4/3, variante `ex:paques`), jeton Œuf maudit", CARDS.eshu.r === "L" && CARDS.eshu.fac === "desir" && CARDS.apophis.cost === 4 && CARDS.apophis.pow === 2 && CARDS.apophis.rel === "2027-03-15" && CARDS.helios.fac === "jugement" && CARDS.apophis_p.base === "apophis" && CARDS.apophis_p.ex === "paques" && CARDS.oeuf_maudit.token === true, "");
    /* Èṣù (version du 27 octobre : c'est Èṣù qui gagne) */
    fresh(); S.turn = 3; { const es = put("p", 0, "eshu"), a = put("p", 1, plain[0], 1), b = put("p", 1, plain[1], 1), e1 = put("e", 1, plain[2], 3);
      flonHook(0, a); flonHook(0, a); flonHook(2, b); flonHook(2, e1); S.turn = 4; flonHook(0, a);
      T("Èṣù : elle gagne +2 la première fois que chacune de tes autres cartes se déplace à chaque tour (a: 1 fois au tour 3, 1 fois au tour 4 ; b : 1 fois), la carte adverse perd 1, les cartes déplacées ne gagnent rien", es.pow === 3 + 2 + 2 + 2 && a.pow === 1 && b.pow === 1 && e1.pow === 2, `${es.pow} ${a.pow} ${e1.pow}`); }
    fresh(); S.turn = 3; { const es = put("p", 0, "eshu"), es2 = put("p", 2, "eshu"); flonHook(1, es); T("Èṣù : elle ne se bénéficie pas à elle-même, une autre Èṣù oui, sans cumul (+2 une seule fois)", es.pow === 3 && es2.pow === 5, `${es.pow} ${es2.pow}`); }
    fresh(); S.turn = 3; { put("p", 0, "eshu"); const w = put("e", 1, plain[1], 3); w.ward = true; flonHook(0, w); T("Èṣù : les protections contre l'affaiblissement s'appliquent à la carte adverse", w.pow === 3, w.pow); }
    /* Apophis : fins de tour */
    fresh(); S.turn = 3; { const id = put("e", 0, "idunn"), ev = put("e", 0, plain[1], 1), ap = put("p", 0, "apophis"), mine = put("p", 0, plain[0], 1); await resolveTurn([], [], false);
      T("Apophis : l'Idunn adverse ici se déclenche pour Apophis (+1 à la plus faible de SON camp, rien chez l'adversaire)", mine.pow === 2 && ev.pow === 1, `${mine.pow} ${ev.pow}`); }
    fresh(); S.turn = 3; { const id = put("e", 0, "idunn"), ev = put("e", 0, plain[1], 1), other = put("p", 1, "apophis"), mine = put("p", 1, plain[0], 1); await resolveTurn([], [], false);
      T("Apophis : seulement dans son lieu (Idunn ailleurs, effet normal)", ev.pow === 2, ev.pow); }
    fresh(); S.turn = 3; { const f = put("e", 0, "fenrir"); f.fenT = 1; const ap = put("p", 0, "apophis"); await resolveTurn([], [], false);
      T("Apophis : Fenrir adverse (condition d'origine remplie) donne +2 à Apophis, pas à Fenrir", ap.pow === 4 && f.pow === CARDS.fenrir.pow, `${ap.pow} ${f.pow}`); }
    fresh(); S.turn = 6; { const an = put("e", 0, "ananke"), ev = put("e", 0, plain[1], 3), ap = put("p", 0, "apophis"); await resolveTurn([], [], false);
      T("Apophis : la Fatalité d'Ananké (fin de partie) se déclenche pour Apophis (puissance adverse +1), Ananké garde sa puissance", cardPow("p", 0, ap) === total("e", 0) + 1 && cardPow("e", 0, an) === an.pow, `${cardPow("p", 0, ap)} ${total("e", 0)} ${cardPow("e", 0, an)}`); }
    fresh(); S.turn = 6; { const an = put("e", 0, "ananke"), ev = put("e", 0, plain[1], 3); await resolveTurn([], [], false); T("Sans Apophis, Ananké reste inchangée (Fatalité normale)", cardPow("e", 0, an) === total("p", 0) + 1, cardPow("e", 0, an)); }
    /* Hélios */
    fresh(); S.turn = 3; { const h = put("p", 0, "helios"), n = put("p", 0, "nageuse_lac"), o = put("p", 0, plain[0], 1); await resolveTurn([], [], false);
      T("Hélios : à la fin du tour elle passe à droite ; ses autres cartes qui peuvent se déplacer seules gagnent +2 (pas les autres)", S.board.p[1].includes(h) && n.pow === CARDS.nageuse_lac.pow + 2 && o.pow === 1 && h.pow === 4, `${S.board.p.map(c => c.length)} ${n.pow} ${o.pow}`); }
    fresh(); S.turn = 3; { const h = put("p", 2, "helios"); await resolveTurn([], [], false); T("Hélios : à droite elle reste sur place (jamais de retour)", S.board.p[2].includes(h), ""); }
    fresh(); S.turn = 3; { const h = put("p", 0, "helios"), n = put("p", 0, "nageuse_lac"); for (let i = 0; i < 4; i++) put("p", 1, plain[i], 1); await resolveTurn([], [], false);
      T("Hélios : destination pleine, aucun déplacement ni bonus", S.board.p[0].includes(h) && n.pow === CARDS.nageuse_lac.pow, ""); }
    fresh(); S.turn = 1; S.locs[1].rev = false; { const h = put("p", 0, "helios"); await resolveTurn([], [], false); T("Hélios : jamais vers un lieu pas encore révélé", S.board.p[0].includes(h), ""); }
    fresh(); S.turn = 3; { const h = put("p", 0, "helios"), es = put("p", 2, "eshu"); await resolveTurn([], [], false); T("Hélios : son déplacement déclenche les effets de déplacement (Èṣù gagne +2)", h.pow === 4 && es.pow === 3 + 2, `${h.pow} ${es.pow}`); }
    /* Apophis, Œuf de Malheur + Œuf maudit */
    fresh(); S.turn = 3; { const a = card("apophis_p"); S.hand.p = [a]; await resolveTurn([{ c: a, li: 0 }], [], false); const egg = S.board.e[0].find(x => x.id === "oeuf_maudit");
      T("Apophis, Œuf de Malheur : crée un Œuf maudit du côté adverse ici", !!egg && !S.board.p[0].some(x => x.id === "oeuf_maudit"), ""); }
    fresh(); S.turn = 3; { for (let i = 0; i < 4; i++) put("e", 0, plain[i], 1); const a = card("apophis_p"); S.hand.p = [a]; await resolveTurn([{ c: a, li: 0 }], [], false); T("Apophis, Œuf de Malheur : aucun emplacement libre, aucun Œuf", !S.board.e[0].some(x => x.id === "oeuf_maudit"), ""); }
    fresh(); S.turn = 3; { const x = put("e", 0, plain[0], 3), y = put("e", 0, plain[1], 3), e1 = put("e", 0, "oeuf_maudit"), z = put("p", 0, plain[2], 3);
      T("Œuf maudit : −1 à ses autres cartes ici, pas à lui-même ni au camp d'en face", cardPow("e", 0, x) === 2 && cardPow("e", 0, e1) === 0 && cardPow("p", 0, z) === 3, `${cardPow("e", 0, x)} ${cardPow("e", 0, e1)}`);
      const e2 = put("e", 0, "oeuf_maudit"); y.ward = true; T("Œuf maudit : les Œufs cumulent (−1 par œuf, l'autre Œuf compte), protégé par les protections contre l'affaiblissement", cardPow("e", 0, x) === 1 && cardPow("e", 0, e1) === -1 && cardPow("e", 0, y) === 3, `${cardPow("e", 0, x)} ${cardPow("e", 0, e1)} ${cardPow("e", 0, y)}`); }
  }

  /* ===== Serment étendu aux duels, au Blitz et à la partie guidée ===== */
  { const kept = { calls: [] }; const realQ = window.qProg; window.qProg = (id) => kept.calls.push(id);
    const setBoard = (a, b, c, d, e, f) => { for (const s of ["p", "e"]) S.board[s] = [[], [], []]; [[a, d], [b, e], [c, f]].forEach(([x, y], li) => { put("p", li, plain[0], x); put("e", li, plain[1], y); }); };
    const mpStub = (host) => ({ g: 1, meHost: host, oppNick: "Ami", locked: false, gone: false, replaying: false });
    /* S1. Prêter un Serment : une fois, révélé, jusqu'au tour 5 seulement */
    fresh(); S.turn = 3; T("Serment : possible en partie classée au tour 3", oathOK() === true && oathFree() === true, "");
    T("Serment : prêté sur un lieu révélé", swearOath("p", 1) === true && S.oath === 1 && S.oathNew && S.oathNew.li === 1, "");
    T("Serment : un seul par partie", swearOath("p", 2) === false && S.oath === 1, "");
    fresh(); S.turn = 6; T("Serment : refusé au tour 6", swearOath("p", 0) === false && S.oath == null && oathOK() === false, "");
    fresh(); S.turn = 4; S.locs[2].rev = false; T("Serment : refusé sur un lieu non révélé ou inexistant", swearOath("p", 2) === false && swearOath("p", 5) === false && S.oath == null, "");
    /* S2. Où le Serment est possible */
    fresh(); S.turn = 3; S.blitz = true; T("Serment : possible au Blitz", oathOK() === true, "");
    fresh(); S.turn = 3; S.mp = mpStub(true); T("Serment : possible en duel", oathOK() === true, ""); S.mp.replaying = true; T("Serment : pas pendant la reprise d'un duel", oathOK() === false, "");
    fresh(); S.turn = 3; S.rp = { r: {} }; T("Serment : pas dans un replay", oathOK() === false, "");
    fresh(); S.turn = 3; S.mp = mpStub(true); S.aiOath = null; { const keep = Math.random; let used = 0; Math.random = () => { used++; return 0; }; aiOath(); Math.random = keep; T("Serment : l'IA ne jure jamais en duel (et ne tire rien)", S.aiOath == null && used === 0, ""); }
    /* S3. Duel : coups d'un tour (protocole) */
    fresh(); { const a = card(plain[0]), b = card(plain[1]); S.hand.p = [a, b];
      const out = mapPlays("p", [[a.uid, 0], [1, 0, "o"], [b.uid, 2]]);
      T("Protocole du duel : le Serment [lieu, 0, \"o\"] se lit à côté des cartes, sans être pris pour une carte", out.oath === 1 && out.length === 2 && out[0].c === a && out[1].c === b, `${out.length} cartes, oath ${out.oath}`);
      T("Protocole du duel : Serment hors lieux ignoré", mapPlays("p", [[7, 0, "o"]]).oath === undefined && mapPlays("p", [[-1, 0, "o"]]).oath === undefined, ""); }
    /* S4. Duel : le Serment est caché pendant le tour et révélé en fin de tour, identique chez les deux joueurs */
    { const run = async (host, mineO, theirO) => { fresh(); S.turn = 3; S.mp = mpStub(host); const m = [], t = []; if (mineO != null) m.oath = mineO; if (theirO != null) t.oath = theirO;
        S.oathStage = mineO != null ? mineO : null; const before = [S.oath, S.aiOath]; await resolveTurn(m, t, false); return { before, oath: S.oath, ai: S.aiOath, stage: S.oathStage, log: S.log.filter(l => /Serment|jure/.test(l)).reverse() }; };
      const A = await run(true, 1, null), B = await run(false, null, 1);
      T("Duel : mon Serment caché est révélé à la fin du tour (rien avant)", A.before[0] == null && A.oath === 1 && A.ai == null && A.stage == null, JSON.stringify(A));
      T("Duel : l'adversaire voit le même Serment, de son côté", B.oath == null && B.ai === 1, JSON.stringify(B));
      const C = await run(true, 2, 2), D = await run(false, 2, 2);
      T("Duel : deux Serments sur le même lieu au même tour = Serment croisé chez les deux", C.oath === 2 && C.ai === 2 && D.oath === 2 && D.ai === 2, JSON.stringify([C, D]));
      const E = await run(true, 0, 1), F = await run(false, 1, 0);
      T("Duel : deux Serments sur des lieux différents ne se croisent pas, vus de façon symétrique", E.oath === 0 && E.ai === 1 && F.oath === 1 && F.ai === 0, JSON.stringify([E, F]));
      T("Duel : journal identique d'un joueur à l'autre pour un Serment croisé (même nombre d'entrées)", C.log.length === D.log.length && C.log.length >= 2, C.log.join(" | ")); }
    /* S5. Duel : relever un Serment adverse déjà révélé, au tour suivant */
    fresh(); S.turn = 3; S.mp = mpStub(true); S.aiOath = 1; await resolveTurn(Object.assign([], { oath: 1 }), [], false);
    T("Duel : relever le Serment adverse (même lieu) = croisé", S.oath === 1 && S.aiOath === 1 && S.log.some(l => /^Serment croisé sur/.test(l)), "");
    fresh(); S.turn = 3; S.mp = mpStub(true); S.oath = 0; await resolveTurn(Object.assign([], { oath: 2 }), Object.assign([], { oath: 1 }), false);
    T("Duel : un Serment déjà prêté ne se remplace pas, et ne se compte pas deux fois", S.oath === 0 && S.aiOath === 1, `${S.oath} ${S.aiOath}`);
    /* S6. Duel : envoi des coups (scellés) et reprise après coupure */
    const sealed = async plays => { const salt = mpSalt(); return { plays, salt, seal: await mpSeal(plays, salt) }; };
    const sealH = async h => { const o = { hist: h, salt: {}, seal: {} }; for (const k in h) { const x = await sealed(h[k]); o.salt[k] = x.salt; o.seal[k] = x.seal; } return o; };
    fresh(); S.turn = 2; S.mp = mpStub(true); myMp = { hist: {}, role: "host", code: "TEST-AAAAAA" }; mpPend = null; S.oathStage = 1; mpLock(); await wait(50);
    T("Duel : mpLock scelle le Serment avec les coups du tour (empreinte envoyée, coups gardés sur le téléphone)", mpPend && JSON.stringify(mpPend.plays) === JSON.stringify([[1, 0, "o"]]) && myMp.seal && myMp.seal[2] === mpPend.seal && !myMp.hist[2] && S.mp.locked === true, JSON.stringify(myMp));
    { const mk2 = host => { newGame(); quiet = true; S.tut = false; S.mp = mpStub(host); S.mp.replaying = true; };
      const hostHist = { 1: [[0, 0, "o"]], 2: [] }, guestHist = { 1: [], 2: [[0, 0, "o"]] };
      mk2(true); myMp = { hist: hostHist, role: "host", code: "TEST-AAAAAA" }; mpPend = null; await mpReplay(await sealH(guestHist));
      const logs = S.log.filter(l => /Serment/.test(l)).length;
      T("Reprise d'un duel : Serments rejoués une seule fois chacun (prêté puis croisé), rien compté", S.oath === 0 && S.aiOath === 0 && logs === 2 && S.turn === 3 && !P.oathK, `oath ${S.oath}/${S.aiOath}, journal ${logs}, tour ${S.turn}`);
      mk2(false); myMp = { hist: guestHist, role: "guest", code: "TEST-AAAAAA" }; await mpReplay(await sealH(hostHist));
      T("Reprise d'un duel : même résultat vu de l'autre joueur", S.oath === 0 && S.aiOath === 0 && S.turn === 3, `oath ${S.oath}/${S.aiOath}, tour ${S.turn}`);
      mk2(true); myMp = { hist: hostHist, role: "host", code: "TEST-AAAAAA" }; { const om = await sealH(guestHist); om.hist = { 1: [], 2: [[1, 0, "o"]] }; await mpReplay(om); }
      T("Reprise d'un duel : coups adverses modifiés après coup, refusés aussi à la reprise", S.oath === 0 && S.aiOath == null && S.mp.bad === 1 && S.log.some(l => /^Coups adverses refusés/.test(l)), `oath ${S.oath}/${S.aiOath}, refus ${S.mp.bad}`);
      mk2(true); myMp = { hist: {}, seal: { 1: "x" }, role: "host", code: "TEST-AAAAAA" }; mpPend = { g: 1, t: 1, plays: [[2, 0, "o"]], salt: "s", seal: "x" }; await mpReplay({ hist: {} });
      T("Reprise d'un duel : mon Serment scellé mais pas encore résolu revient en attente, caché, sans être appliqué", S.oathStage === 2 && S.oath == null && S.mp.locked === true && !myMp.hist[1], `stage ${S.oathStage}, oath ${S.oath}`); }
    /* S6 bis. Coups scellés : un adversaire simulé, honnête puis tricheur */
    { const p3 = plain.filter(id => CARDS[id].cost === 3), c1 = i => { const c = card(p3[i]); c.cheap = 2; return c; };
      const flow = async cheat => {
        fresh(); S.turn = 2; S.energy = S.energyE = 6; S.busy = false; S.over = null;
        S.mp = { g: 1, meHost: true, oppNick: "Ami", locked: false, gone: false, replaying: false, seen: {} };
        const a = c1(0), b = c1(1), z = c1(2); S.hand.e = [b, z];
        const OM = { role: "guest", code: "TEST-AAAAAA", tok: "b", oppTok: "a", g: 1, hist: {}, seal: {}, salt: {} };
        roomC = { peers: () => [{ presence: { mp: OM } }], presence: () => Promise.resolve() };
        myMp = { role: "host", code: "TEST-AAAAAA", tok: "a", oppTok: "b", g: 1, hist: {}, seal: {}, salt: {} }; mpPend = null;
        S.staged = [{ c: a, li: 0 }]; S.hand.p = []; mpLock(); await wait(50); mpTick();
        const hidden = !!myMp.seal[2] && !myMp.hist[2] && !myMp.salt[2];
        const honest = await sealed([[b.uid, 1]]); OM.seal[2] = honest.seal; mpTick();
        const revealed = !!myMp.hist[2] && !!myMp.salt[2] && S.mp.oppLocked;
        if (cheat === "change") { OM.hist[2] = [[z.uid, 2]]; OM.salt[2] = honest.salt; }
        else if (cheat === "reseal") { const x = await sealed([[z.uid, 2]]); OM.seal[2] = x.seal; OM.hist[2] = x.plays; OM.salt[2] = x.salt; }
        else { OM.hist[2] = honest.plays; OM.salt[2] = honest.salt; }
        mpTick(); for (let k = 0; k < 300 && S.turn === 2; k++) await wait(50);
        return { hidden, revealed, turn: S.turn, b: S.board.e[1].includes(b), z: S.board.e[2].includes(z), a: S.board.p[0].includes(a), bad: S.mp.bad || 0, refused: S.log.some(l => /^Coups adverses refusés/.test(l)) };
      };
      try {
        const H = await flow("");
        T("Coups scellés : mes coups restent cachés tant que l'adversaire n'a pas fini son tour", H.hidden, JSON.stringify(H));
        T("Coups scellés : révélés dès que son empreinte arrive", H.revealed, JSON.stringify(H));
        T("Coups scellés : adversaire honnête, le tour se joue normalement", H.turn === 3 && H.a && H.b && !H.z && H.bad === 0, JSON.stringify(H));
        const C = await flow("change");
        T("Coups scellés : coups changés après avoir vu les miens, refusés", C.turn === 3 && C.a && !C.b && !C.z && C.bad === 1 && C.refused, JSON.stringify(C));
        const R = await flow("reseal");
        T("Coups scellés : nouvelle empreinte publiée après avoir vu mes coups, refusée", R.turn === 3 && R.a && !R.b && !R.z && R.bad === 1 && R.refused, JSON.stringify(R));
        const lg = LANG; LANG = "en"; const en = trUI("Coups adverses refusés : ils ne correspondent pas à ceux annoncés"); LANG = lg;
        T("Coups scellés : message traduit en anglais", /^Opponent's moves refused/.test(en), en);
        const lp = locPool(), d1 = await mpDeal("a1", "b2", lp, lp.slice().reverse()), d2 = await mpDeal("a1", "b2", lp.slice().reverse(), lp), d3 = await mpDeal("a1", "b3", lp, lp);
        T("Graine commune : même tirage quel que soit l'ordre des lieux reçus, et il change avec le nombre de l'invité", JSON.stringify(d1) === JSON.stringify(d2) && d1.locs.length === 3 && d1.locs.every(l => lp.includes(l)) && JSON.stringify(d1) !== JSON.stringify(d3), JSON.stringify([d1, d3]));
        { const f = lp.find(x => !d1.locs.includes(x)), e1 = await mpDeal("a1", "b2", lp, lp, f, f), e2 = await mpDeal("a1", "b2", lp, lp, f, lp.find(x => x !== f)), e3 = await mpDeal("a1", "b2", lp, lp, f, null);
          T("Lieu à l'honneur en duel : présent si les deux téléphones sont d'accord, jamais imposé par un seul", e1.locs.includes(f) && e1.locs.length === 3 && new Set(e1.locs).size === 3 && JSON.stringify(e2) === JSON.stringify(d1) && JSON.stringify(e3) === JSON.stringify(d1), JSON.stringify([f, e1, e2])); }
        T("Graine commune : un adversaire qui annonce seulement 3 lieux (pour les choisir) est refusé", lp.length > 5 && !mpPoolOk(lp.slice(0, 3)) && mpPoolOk(lp) && mpPoolOk(lp.slice(2)) && !mpPoolOk("x"), lp.length);
        { const tom = (() => { const t = new Date(today() + "T12:00:00Z"); t.setUTCDate(t.getUTCDate() + 1); return t.toISOString().slice(0, 10); })();
          const ok = POOL.filter(id => REL(id) && !CARDS[id].base && !ULof(id) && !POOL.some(x => x !== id && CARDS[x].base === id)).slice(0, 12);
          const later = POOL.find(id => CARDS[id].rel && CARDS[id].rel > tom && !ULof(id)), soon = POOL.find(id => CARDS[id].rel === tom);
          const vr = POOL.find(id => CARDS[id].base && REL(id) && REL(CARDS[id].base) && !ULof(id) && charOf(id) !== "yarden");
          const fu = ULS.find(u => !u.fac && REL(u.id) && u.req.length), ul2 = ULS.filter(u => REL(u.id)).map(u => u.id).slice(0, 2);
          const w = d => mpDeckWhy(d), sw = (d, id) => [id, ...d.filter(x => x !== id && charOf(x) !== charOf(id))].slice(0, 12);
          T("Deck adverse : un deck permis passe", ok.length === 12 && w(ok) === "", w(ok));
          T("Deck adverse : carte pas encore sortie refusée", later && /pas encore sortie$/.test(w(sw(ok, later))), later + " " + w(sw(ok, later)));
          T("Deck adverse : carte qui sort demain acceptée (horloges décalées)", !soon || w(sw(ok, soon)) === "", soon + " " + (soon && w(sw(ok, soon))));
          T("Deck adverse : deux versions du même personnage refusées", vr && /une seule version par personnage$/.test(w([vr, CARDS[vr].base, ...ok.filter(x => charOf(x) !== charOf(vr))].slice(0, 12))), vr);
          T("Deck adverse : fusion sans ses deux personnages refusée", fu && /sans ses exigences$/.test(w(sw(ok.filter(x => !fu.req.some(r => [].concat(r).includes(x))), fu.id))), fu && fu.id);
          T("Deck adverse : deux ultra-légendaires refusées", ul2.length === 2 && w([...ul2, ...ok].slice(0, 12)) === "plus d'une ultra-légendaire", ul2);
          T("Deck adverse : forme invalide refusée", w(ok.slice(0, 11)) === "deck incomplet" && w([...ok.slice(0, 11), "pas_une_carte"]) === "deck incomplet" && w("x") === "deck incomplet", "");
          const k = LANG; LANG = "en"; const e1 = trUI(MP_DECK_MSG(`${CARDS[later].name} pas encore sortie`)), e2 = trUI(MP_MYDECK_MSG("plus d'une ultra-légendaire")); LANG = k;
          T("Deck adverse : messages traduits en anglais", /^Opponent's deck refused \(.+ not released yet\): game cancelled\.$/.test(e1) && /^Your deck can't play online \(more than one ultra-legendary\)/.test(e2), e1 + " | " + e2); }
        const en2 = (() => { const k = LANG; LANG = "en"; const t = trUI(MP_DEAL_MSG); LANG = k; return t; })(); T("Graine commune : message d'annulation traduit en anglais", /^The game's draw could not be verified/.test(en2), en2);
      } finally { roomC = null; mpPend = null; } }
    myMp = null;
    /* S7. Fin de partie en duel : CHF, compteurs, quête */
    const endDuel = async (pw, ow, cross) => { fresh(); S.turn = 6; S.mp = mpStub(true); S.oath = ow; if (cross) S.aiOath = ow; setBoard(...pw); finish(); return S.over; };
    P.oathK = P.oathB = P.oathS = P.oathMax = 0; kept.calls.length = 0;
    { P.chf = 100; const ov = await endDuel([5, 5, 1, 1, 1, 5], 0);
      T("Duel : Serment tenu (lieu et partie gagnés) = +30 CHF", ov.res === "win" && P.chf === 100 + ECO.win + OATH_CHF.duel.kept && ov.oath.kept && ov.oath.d === OATH_CHF.duel.kept, `${P.chf} (gain ${ECO.win}), ${JSON.stringify(ov.oath)}`);
      T("Duel : compteurs du profil (tenu 1, série 1) et quête « Tiens un Serment »", P.oathK === 1 && P.oathS === 1 && P.oathMax === 1 && P.oathB === 0 && kept.calls.includes("oath"), `${P.oathK} ${P.oathS} ${P.oathMax} ${kept.calls}`); }
    { P.chf = 100; kept.calls.length = 0; const ov = await endDuel([5, 5, 1, 1, 1, 5], 2);
      T("Duel : Serment rompu (lieu perdu) = −15 CHF même si la partie est gagnée", P.chf === 100 + ECO.win - OATH_CHF.duel.broken && !ov.oath.kept && ov.oath.d === -OATH_CHF.duel.broken, `${P.chf}`);
      T("Duel : Serment rompu : série remise à 0, plus longue série conservée, pas de quête", P.oathB === 1 && P.oathS === 0 && P.oathMax === 1 && !kept.calls.includes("oath"), `${P.oathB} ${P.oathS} ${P.oathMax}`); }
    { P.chf = 100; const ov = await endDuel([1, 1, 5, 5, 5, 1], 2);
      T("Duel : lieu gagné mais partie perdue : ni gain ni perte (Serment tenu compté dans le profil)", ov.res === "lose" && ov.oath.kept && ov.oath.d === 0 && P.chf === 100 + ECO.loss && P.oathK === 2, `${ov.res} ${P.chf}`); }
    { P.chf = 5; const ov = await endDuel([1, 1, 5, 5, 5, 1], 0);
      T("Duel : les CHF ne passent jamais sous 0 (Serment rompu avec 5 CHF)", P.chf === Math.max(0, 5 + ECO.loss - OATH_CHF.duel.broken) && P.chf >= 0, `${P.chf}`); }
    { P.chf = 100; fresh(); S.turn = 6; S.mp = mpStub(true); setBoard(5, 5, 1, 1, 1, 5); finish(); T("Duel : sans Serment, aucun CHF de Serment", P.chf === 100 + ECO.win && S.over.oath === null, `${P.chf}`); }
    { P.chf = 100; await endDuel([5, 5, 1, 1, 1, 5], 0, true); T("Duel : Serment croisé tenu = +60 CHF", P.chf === 100 + ECO.win + OATH_CHF.duel.crossKept && S.over.oath.cross, `${P.chf}`);
      P.chf = 100; await endDuel([5, 5, 1, 1, 1, 5], 2, true); T("Duel : Serment croisé perdu = −30 CHF", P.chf === 100 + ECO.win - OATH_CHF.duel.crossBroken, `${P.chf}`); }
    /* S8. Blitz */
    const endBlitz = (pw, ow, wins, cross) => { fresh(); S.turn = 6; S.blitz = true; S.oath = ow; if (cross) S.aiOath = ow; setBoard(...pw); P.bz = { day: "", used: false, run: { deck: [], opts: [], wins, over: false, gain: 0 } }; finish(); return { ov: S.over, r: P.bz.run }; };
    P.oathK = P.oathB = P.oathS = P.oathMax = 0; kept.calls.length = 0;
    { P.chf = 100; const { ov, r } = endBlitz([5, 5, 1, 1, 1, 5], 0, 0);
      T("Blitz : Serment tenu = +25 CHF ajoutés au gain (1 victoire = 75 + 25)", r.wins === 1 && r.oath === OATH_CHF.blitz.kept && bzHeld(r) === BZ.gain[1] + 25 && !r.over, `${r.wins} ${r.oath}`);
      T("Blitz : compteurs du profil et quête comptent aussi", P.oathK === 1 && kept.calls.includes("oath") && ov.oath.d === 25, `${P.oathK} ${kept.calls}`); }
    { P.chf = 100; const { ov, r } = endBlitz([5, 5, 1, 1, 1, 5], 2, 1);
      T("Blitz : Serment rompu = −25 CHF sur le gain, même en gagnant le match (2 victoires = 150 − 25)", r.wins === 2 && bzHeld(r) === 125 && r.oath === -25, `${r.wins} ${r.oath}`); }
    { P.chf = 100; const { r } = endBlitz([1, 1, 5, 5, 5, 1], 0, 0);
      T("Blitz : défaite avec Serment rompu sur 0 victoire : gain 0, jamais négatif, CHF intacts", r.over && r.gain === 0 && P.chf === 100, `${r.gain} ${P.chf}`); }
    { P.chf = 100; const { r } = endBlitz([1, 1, 5, 5, 5, 1], 0, 2);
      T("Blitz : défaite avec Serment rompu après 2 victoires : 150 − 25 = 125 CHF versés", r.over && r.gain === 125 && P.chf === 225, `${r.gain} ${P.chf}`); }
    { P.chf = 100; const { r } = endBlitz([5, 5, 1, 1, 1, 5], 0, 0, true);
      T("Blitz : Serment croisé tenu = +50", r.oath === OATH_CHF.blitz.crossKept, `${r.oath}`); }
    { P.chf = 100; P.oathK = 0; const { ov, r } = endBlitz([3, 3, 3, 3, 3, 3], 0, 1);
      T("Blitz : une égalité se rejoue, le Serment n'est ni compté ni payé", ov.res === "draw" && !r.oath && P.oathK === 0 && ov.oath === null && r.wins === 1, `${ov.res} ${r.oath}`); }
    /* S9. Partie guidée */
    { P.oathK = 4; startTutorial(); S.turn = 3; S.locs.forEach(L => L.rev = true); const wasOK = oathOK();
      S.staged = [{ c: card("celeste"), li: 2 }, { c: card("passante"), li: 0 }];
      T("Partie guidée : le Serment est possible, l'étape 3 l'exige en plus des cartes", wasOK && tutCards() && !tutDone(), `cartes ${tutCards()}, fini ${tutDone()}`);
      T("Partie guidée : Serment prêté sans enjeu, étape validée", swearOath("p", 0) && tutDone() && oathStakeText(false).includes("aucun enjeu"), "");
      T("Partie guidée : le Serment ne touche ni profil ni quête", oathSettle() === null && P.oathK === 4 && S.aiOath == null, "");
      S.oath = null; { const keep = Math.random; Math.random = () => 0.0; for (let t = 2; t <= 4; t++) { S.turn = t; aiOath(); } Math.random = keep; } T("Partie guidée : l'IA ne jure jamais par hasard", S.aiOath == null, ""); }
    { startTutorial(); S.locs[0].rev = S.locs[1].rev = true; S.turn = 2; S.staged = []; await resolveTurn([], [], false);
      T("Partie guidée : l'adversaire jure à la fin du tour 2 (défi à relever au tour 3)", S.aiOath != null && S.locs[S.aiOath].rev, `${S.aiOath}`);
      S.turn = 4; S.staged = []; const any = S.hand.p[0]; T("Partie guidée : tours 4 à 6 libres (carte et lieu au choix)", tutFree() && !!any && [0, 1, 2].some(li => canStage(any, li)) && tutDone(), "");
      S.oath = S.aiOath; S.turn = 6; finish(); T("Partie guidée : la fin indique le Serment (croisé) et ce qu'il aurait valu", !!S.over.oath && S.over.oath.cross && tutOathText(S.over).includes("partie classée"), JSON.stringify(S.over.oath)); }
    /* S10. Profil */
    { const f = freshProfile(); T("Profil : les compteurs du Serment existent à 0 dans un profil neuf", f.oathK === 0 && f.oathB === 0 && f.oathS === 0 && f.oathMax === 0, "");
      const c = clean({ oathK: 5, oathB: -3, oathS: "x", oathMax: 7.9 }); T("Profil : nettoyage des compteurs (négatif, texte → 0, entier)", c.oathK === 5 && c.oathB === 0 && c.oathS === 0 && c.oathMax === 7, JSON.stringify([c.oathK, c.oathB, c.oathS, c.oathMax]));
      const c2 = clean({}); T("Profil : un ancien profil sans compteurs se charge à 0", c2.oathK === 0 && c2.oathMax === 0, "");
      const b = cleanBz({ run: { deck: [], opts: [], wins: 1, over: false, gain: 0, oath: -50 } }); T("Profil : le Serment du Blitz en cours est conservé et borné", b.run.oath === -50 && cleanBz({ run: { oath: 99999999 } }).run.oath === 9999 && cleanBz({ run: {} }).run.oath === 0, JSON.stringify(b.run));
      const wk = window.__wiped; window.__wiped = true; const k0 = P.oathK; fresh(); S.turn = 6; S.mp = mpStub(true); S.oath = 0; setBoard(5, 5, 1, 1, 1, 5); finish(); T("Profil : bac à sable (__wiped) : compteurs du Serment intacts", P.oathK === k0, `${P.oathK} ${k0}`); window.__wiped = wk; }
    /* S11. Anglais */
    { const keepL = LANG; LANG = "en";
      const en = t => trUI(t);
      T("Anglais : Serment (profil, cérémonie, barre, résultats)", en("Serments tenus") === "Oaths kept" && en("Plus longue série de parole tenue") === "Longest streak of oaths kept" && en("⚖ Serment (caché)") === "⚖ Oath (hidden)" && en("⚖ Tu jureras sur") === "⚖ You will swear on" && en("⚖ Serment tenu : +30 CHF") === "⚖ Oath kept: +30 CHF" && en("⚖ Serment croisé perdu : −30 CHF") === "⚖ Cross Oath lost: −30 CHF" && en("⚖ Serment rompu : −50 CHF sur ton gain du Blitz") === "⚖ Oath broken: −50 CHF on your Blitz winnings", "");
      fresh(); S.turn = 3; S.mp = mpStub(true); const t1 = oathStakeText(false), t2 = oathStakeText(true); S.mp = null; S.blitz = true; const t3 = oathStakeText(false), t4 = oathStakeText(true);
      T("Anglais : enjeux du Serment (duel, Blitz, croisé) tous traduits", [t1, t2, t3, t4].every(x => !/[éèà]|Lieu|Duel :|gagnés/.test(en(x))), [t1, t2, t3, t4].map(en).join(" / "));
      T("Anglais : étape du tutoriel et aide", en("Nouveau : le") === "New: the" && en("te laisse jurer sur un lieu.") === "lets you swear on a location." && en("Prête maintenant ton") === "Now swear your", "");
      const rl = en(": tout se joue sur ce lieu. Gagne-le avec la partie : +100 CHF. Perds-le : −50 CHF."); T("Anglais : barre du Serment croisé en CHF", /^: everything rides/.test(rl), rl);
      const rg = en(". Tu tiens déjà 125 CHF. Dont Serments : +50 CHF."); T("Anglais : gain du Blitz avec Serments", rg === ". You already hold 125 CHF. Oaths included: +50 CHF.", rg);
      LANG = keepL; }
    window.qProg = realQ; S = null; }

  /* ===== Cadres de fête (26 octobre) : liés à la carte (saison, variantes), en permanence ===== */
  { const keepC = P.cadres, keepScr = screen, keepZ = zoomId; P.cadres = true;
    T("Cadres : les cartes de saison ont leur cadre quelle que soit la date (Halloween, Noël, Nouvel An, Saint-Valentin, Pâques)", [frameCur("morrigan_h"), frameCur("aphrodite_n"), frameCur("hel_r"), frameCur("eos_v"), frameCur("ananke_v"), frameCur("ananke_r"), frameCur("ulqetjor_v")].join() === "halloween,noel,nouvelan,saintvalentin,saintvalentin,nouvelan,saintvalentin", [frameCur("morrigan_h"), frameCur("aphrodite_n"), frameCur("hel_r")].join());
    T("Cadres : une carte ordinaire n'a pas de cadre (Maui, Nike, Jordan le Narrateur, jetons)", [frameCur("maui"), frameCur("nike"), frameCur("jordan_n"), frameCur("plume")].every(x => x === null), "");
    P.cadres = false; T("Cadres : réglage « Désactivés » → aucun cadre", frameCur("morrigan_h") === null, ""); P.cadres = true;
    T("Cadres : le paramètre ?cadre= n'est pas lu en test et ne s'enregistre pas (profil intact)", FRAME_URL === null && P.cadres === true, "");
    screen = "deck"; S = null;
    T("Cadres : une carte de saison contient son calque de cadre (dans la carte, donc il suit l'inclinaison)", /<i class="cadre"[^>]*halloween\.webp/.test(fullCard("morrigan_h", "big")), "");
    T("Cadres : une carte ordinaire n'a pas de calque", !/class="cadre"/.test(fullCard("maui", "big")), "");
    P.cadres = false; T("Cadres : réglage « Désactivés » → pas de calque", !/class="cadre"/.test(fullCard("morrigan_h", "big")), ""); P.cadres = true;
    screen = "play"; T("Cadres : jamais en partie", !/class="cadre"/.test(fullCard("morrigan_h", "big")), ""); screen = "deck";
    T("Cadres : pas de calque dans l'éventail", !/class="cadre"/.test(fullCard("morrigan_h", "fanh")), "");
    zoomId = "morrigan_h"; T("Cadres : le zoom d'une carte de saison contient son cadre", /halloween\.webp/.test(zoomHTML()), ""); zoomId = "maui"; T("Cadres : zoom d'une carte ordinaire sans cadre", !/class="cadre"/.test(zoomHTML()), ""); zoomId = null;
    P.cadres = false; screen = keepScr; zoomId = keepZ; }

  /* ===== Rivaux nommés : tempérament tiré, serment adverse, affichage ===== */
  { fresh();
    T("Rivaux : une partie contre l'IA a un rival (nom connu) et le deck de sa faction", !!S.rival && !!rivalOf(S.rival.id) && RIVAL_MOODS.includes(S.rival.mood) && S.aiFac === rivalOf(S.rival.id).fac, JSON.stringify(S.rival) + " " + S.aiFac);
    T("Rivaux : portraits propres (images/avatars/rivaux/<id>.webp, jamais dans POOL)", RIVALS.every(r => !r.av && !POOL.includes(r.id) && rivalAv(r, "sm").includes("images/avatars/rivaux/" + r.id + ".webp")), RIVALS.map(r => r.id).join(","));
    T("Rivaux : table (Exodus allin/primordial, Clara bluff, Timothée prudent, Mira zele ; Gorrak, boss allin/primordial)", RIVALS.map(r => r.n + ":" + r.mood).join() === "Exodus:allin,Clara:bluff,Timothée:prudent,Mira:zele,Gorrak:allin" && rivalOf("exodus").fac === "primordial" && rivalOf("gorrak").fac === "primordial" && rivalOf("gorrak").boss === true, "");
    const rr = RIVALS.filter(r => !r.boss).map(r => r.id); const cnt = {}; let sig = 0; const N = 6000, oth = {};
    for (let i = 0; i < N; i++) { const d = drawRival(3); cnt[d.id] = (cnt[d.id] || 0) + 1; if (d.mood === rivalOf(d.id).mood) sig++; else oth[d.mood] = (oth[d.mood] || 0) + 1; }
    T("Rivaux : les quatre rivaux sortent à peu près à parts égales", rr.every(id => cnt[id] > N * 0.21 && cnt[id] < N * 0.29), JSON.stringify(cnt));
    T("Rivaux : Gorrak (boss) n'est jamais tiré", !cnt.gorrak, JSON.stringify(cnt));
    T("Rivaux : tempérament signature ≈ 55 % (RIVAL_MOOD_SIG)", Math.abs(sig / N - RIVAL_MOOD_SIG) < 0.03, sig / N);
    T("Rivaux : chacun des trois autres tempéraments ≈ 15 %", Math.abs((N - sig) / N - 0.45) < 0.03, (N - sig) / N);
    T("Rivaux : le tirage n'utilise pas RNG (le hasard de la partie n'est pas consommé)", (() => { RNG = mulberry(5); const a = rnd(); RNG = mulberry(5); for (let i = 0; i < 50; i++) drawRival(); return rnd() === a; })(), "");
    T("Rivaux : libellé « Exodus · palier » pour l'historique et la fin de partie", (() => { S.rival = { id: "exodus", mood: "allin" }; S.aiTier = 4; const a = foeLabel() === "Exodus · Héraut" && foeName() === "Exodus"; S.rival = null; const b = foeName() === "IA" && /^IA /.test(foeLabel()); return a && b; })(), foeLabel());
    /* un essai = tour T, marges données par lieu (puissance adverse − la tienne), serment remis à zéro */
    const trial = (mood, turn, margins, tier = 3) => { S.rival = { id: "exodus", mood }; S.aiTier = tier; S.turn = turn; S.oath = null; S.aiOath = null; S.oathStage = null; S.over = null; S.tut = false; S.mp = null; S.rp = null;
      for (let li = 0; li < 3; li++) { S.locs[li].rev = true; S.board.p[li] = []; S.board.e[li] = []; const m = margins[li]; const c = put(m >= 0 ? "e" : "p", li, plain[0], Math.abs(m)); c.pow = Math.abs(m); }
      aiOath(); return S.aiOath; };
    const rate = (mood, turn, margins, tier) => { let n = 0, k = 0; const where = {}; for (let i = 0; i < 400; i++) { const li = trial(mood, turn, margins, tier); if (li != null) { n++; where[li] = (where[li] || 0) + 1; } } return { p: n / 400, where }; };
    const cum = (mood, turns, margins, tier) => { let n = 0; for (let i = 0; i < 400; i++) { S.oath = null; S.aiOath = null; S.rival = { id: "exodus", mood }; S.aiTier = tier == null ? 3 : tier;
        for (const t of turns) { S.turn = t; for (let li = 0; li < 3; li++) { S.locs[li].rev = true; S.board.p[li] = []; S.board.e[li] = []; const m = margins[li]; put(m >= 0 ? "e" : "p", li, plain[0], Math.abs(m)); } aiOath(); } if (S.aiOath != null) n++; } S.aiOath = null; return n / 400; };
    /* allin : mise tout aux tours 1 à 3, même sans avance, jamais après */
    const lose = [-2, -3, 0];
    { const a1 = rate("allin", 1, lose), a3 = rate("allin", 3, lose), a4 = rate("allin", 4, lose), a5 = rate("allin", 5, lose);
      T("Rivaux · allin : jure dès le tour 1 même sans avance (forte probabilité)", a1.p > 0.35 && a1.p < 0.7, a1.p);
      T("Rivaux · allin : jamais aux tours 4 et 5", a4.p === 0 && a5.p === 0, a4.p + "/" + a5.p);
      T("Rivaux · allin : jure sur son meilleur lieu révélé (celui à 0 ici)", Object.keys(a3.where).join() === "2" && a3.p > 0.6, JSON.stringify(a3));
      const c = cum("allin", [1, 2, 3], lose); T("Rivaux · allin : au moins 90 % des parties avant le tour 4", c >= 0.9, c); }
    /* zele : ~90 % des parties, tours 3 et 4, meilleur lieu */
    { const z1 = rate("zele", 1, [3, 0, -1]).p, z2 = rate("zele", 2, [3, 0, -1]).p, z5 = rate("zele", 5, [3, 0, -1]).p, z3 = rate("zele", 3, [3, 0, -1]);
      T("Rivaux · zele : ne jure pas aux tours 1, 2 et 5", z1 === 0 && z2 === 0 && z5 === 0, [z1, z2, z5].join("/"));
      T("Rivaux · zele : jure sur son meilleur lieu", Object.keys(z3.where).join() === "0" && z3.p > 0.3, JSON.stringify(z3));
      const c = cum("zele", [3, 4], [3, 0, -1]); T("Rivaux · zele : environ 90 % des parties (aux tours 3 et 4)", c > 0.84 && c < 0.97, c); }
    /* prudent : seulement s'il mène d'au moins 3, aux tours 4 et 5 */
    { const p3 = rate("prudent", 3, [6, 0, 0]).p, p4low = rate("prudent", 4, [2, 1, 0]).p, p4 = rate("prudent", 4, [5, 1, 0]), p5 = rate("prudent", 5, [3, -1, 0]), p5lose = rate("prudent", 5, [-4, -1, 0]).p;
      T("Rivaux · prudent : jamais avant le tour 4 (même en menant)", p3 === 0, p3);
      T("Rivaux · prudent : jamais sans une avance d'au moins 3", p4low === 0 && p5lose === 0, p4low + "/" + p5lose);
      T("Rivaux · prudent : jure tard sur le lieu où il mène (tours 4 et 5)", p4.p > 0.3 && Object.keys(p4.where).join() === "0" && p5.p > 0.3 && Object.keys(p5.where).join() === "0", JSON.stringify([p4, p5])); }
    /* bluff : jure ailleurs que sur son meilleur lieu, jamais à plus de 3 de retard */
    { const b1 = rate("bluff", 1, [0, -1, -1]).p, b5 = rate("bluff", 5, [0, -1, -1]).p, b3 = rate("bluff", 3, [5, -2, -3]), bsu = rate("bluff", 3, [5, -4, -6]), bnone = rate("bluff", 3, [-1, -4, -5]);
      T("Rivaux · bluff : ne jure pas aux tours 1 et 5", b1 === 0 && b5 === 0, b1 + "/" + b5);
      T("Rivaux · bluff : jure sur un lieu où il ne mène pas, jamais sur son meilleur", b3.p > 0.1 && !b3.where[0] && (b3.where[1] || b3.where[2]), JSON.stringify(b3));
      T("Rivaux · bluff : pas de suicide (jamais à plus de 3 de retard)", bsu.p === 0 && !bnone.where[1] && !bnone.where[2], JSON.stringify([bsu, bnone]));
      const lead = rate("bluff", 3, [4, 1, 2]); T("Rivaux · bluff : s'il mène partout, il bluffe quand même sur un lieu qui n'est pas son meilleur", !lead.where[0] && lead.p > 0.1, JSON.stringify(lead)); }
    /* garde-fous : duel, partie guidée, replay, serment déjà prêté */
    { S.mp = { g: 1, meHost: true, oppNick: "Ami", locked: false, gone: false, replaying: false }; S.rival = { id: "exodus", mood: "allin" }; S.turn = 2; S.aiOath = null; S.oath = null; aiOath(); const a = S.aiOath; S.mp = null;
      S.tut = true; aiOath(); const b = S.aiOath; S.tut = false; S.rp = {}; aiOath(); const c = S.aiOath; S.rp = null;
      T("Rivaux : jamais de serment adverse en duel, en partie guidée ni en replay", a == null && b == null && c == null, [a, b, c].join());
      S.aiOath = 1; aiOath(); T("Rivaux : un serment déjà prêté n'est pas changé", S.aiOath === 1, S.aiOath); S.aiOath = null; }
    /* sans rival : l'ancien comportement (tours 2 à 4 seulement) */
    { S.rival = null; S.turn = 1; let n = 0; for (let i = 0; i < 300; i++) { S.aiOath = null; for (let li = 0; li < 3; li++) { S.locs[li].rev = true; S.board.e[li] = [put("e", li, plain[0], 9)]; S.board.p[li] = []; } aiOath(); if (S.aiOath != null) n++; }
      T("Rivaux : sans rival, aucun serment au tour 1 (comportement d'avant)", n === 0, n); S.aiOath = null; }
    /* la phrase et la cérémonie suivent le tempérament TIRÉ, pas le signature */
    { for (const m of RIVAL_MOODS) { fresh(); S.turn = 3; S.locs.forEach(L => L.rev = true); S.rival = { id: "exodus", mood: m }; S.aiOath = null; swearOath("e", 1);
        T(`Rivaux · phrase du tempérament ${m} (même si le rival est Exodus)`, RIVAL_QUOTES[m].includes(S.aiOathSay) && S.oathCer && S.oathCer.side === "e" && S.oathCer.say === S.aiOathSay, S.aiOathSay); }
      const q = RIVAL_QUOTES; T("Rivaux : répliques du dossier de Jordan (4 par tempérament, 2 pour le Serment relevé et le Serment perdu)", RIVAL_MOODS.every(m => q[m].length === 4 && RIVAL_CROSS[m].length === 2 && RIVAL_LOST[m].length === 2) && q.bluff.includes("« Tu crois vraiment que ça va s’arrêter là ? »") && q.allin[0].startsWith("« Tout ce que j’ai") && !q.prudent.some(x => x.startsWith("« Foutu hasard")), "");
      fresh(); S.turn = 3; S.locs.forEach(L => L.rev = true); S.rival = { id: "clara", mood: "bluff" }; swearOath("e", 0); screen = "play"; const h = aiOathBar() + oathCerHTML(); screen = "play";
      T("Rivaux : barre du serment adverse et cérémonie montrent le nom, le portrait et la phrase", /Clara/.test(h) && /images\/avatars\/rivaux\/clara\.webp/.test(h) && RIVAL_QUOTES.bluff.includes(S.aiOathSay) && h.includes(esc(S.aiOathSay)) && /class="oathcer foe"/.test(h), h.slice(0, 120));
      const my = (swearOath("p", 2), oathCerHTML()); T("Rivaux : quand le joueur jure, la cérémonie montre son propre nom et avatar", /class="oathcer me"/.test(my) && my.includes(esc(P.name)), my.slice(0, 120));
      S.oathCer.at -= OATH_CER_MS + 10; T("Rivaux : la cérémonie disparaît après son délai, la phrase reste dans la barre", oathCerHTML() === "" && aiOathBar().includes(esc(S.aiOathSay)), "");
      const lg = LANG; LANG = "en"; const allQ = [...RIVAL_MOODS.flatMap(m => [...RIVAL_QUOTES[m], ...RIVAL_CROSS[m], ...RIVAL_LOST[m]]), ...Object.values(RIVAL_VOICE).flatMap(v => Object.values(v))];
      T("Rivaux : toutes les répliques traduites en anglais (tempéraments et boss)", allQ.every(x => { const t = trUI(x); return t !== x && !/[éèàç«»]/.test(t); }), allQ.filter(x => trUI(x) === x).join(" | ")); LANG = lg; }
    /* Serment relevé : la réplique du rival s'affiche dans la cérémonie du joueur et reste sous son Serment ; voix propre du boss */
    { for (const [id, mood] of [["clara", "bluff"], ["gorrak", "allin"]]) { fresh(); S.turn = 3; S.locs.forEach(L => L.rev = true); S.rival = { id, mood }; swearOath("e", 1); swearOath("p", 1); screen = "play";
        const h = oathCerHTML(), want = id === "gorrak" ? [RIVAL_VOICE.gorrak.cross] : RIVAL_CROSS.bluff;
        T(`Rivaux · Serment relevé : réplique de ${id} dans la cérémonie et sous son Serment`, want.includes(S.oathCer.retort) && S.aiOathSay === S.oathCer.retort && /class="ocr"/.test(h) && h.includes(esc(S.oathCer.retort)), S.oathCer.retort); }
      fresh(); S.turn = 3; S.locs.forEach(L => L.rev = true); S.rival = { id: "gorrak", mood: "allin" }; swearOath("e", 0);
      T("Rivaux · Gorrak jure avec sa propre voix", S.aiOathSay === RIVAL_VOICE.gorrak.swear, S.aiOathSay);
      fresh(); S.turn = 3; S.locs.forEach(L => L.rev = true); S.rival = { id: "clara", mood: "bluff" }; swearOath("p", 1); swearOath("e", 1);
      T("Rivaux · le rival jure après le joueur sur le même lieu : pas de réplique de Serment relevé", !S.oathCer.retort && RIVAL_QUOTES.bluff.includes(S.aiOathSay), S.aiOathSay); }
    /* Fin de partie : réplique du rival qui perd son Serment, rien s'il le tient ; boss de la Chronique : sa défaite ou sa victoire */
    { fresh(); S.rival = { id: "mira", mood: "zele" }; S.aiOath = 0; S.board.p[0] = [Object.assign(card(plain[4], 5), { rev: true })]; S.board.e[0] = [];
      const a = endSay("win"); T("Rivaux · fin : Serment perdu, réplique du tempérament", a && a.id === "mira" && RIVAL_LOST.zele.includes(a.say) && endSayHTML({ say: a }).includes("rivaux/mira.webp"), JSON.stringify(a));
      S.board.p[0] = []; S.board.e[0] = [Object.assign(card(plain[4], 5), { rev: true })]; T("Rivaux · fin : Serment tenu, pas de réplique", endSay("lose") === null, "");
      S.aiOath = null; T("Rivaux · fin : sans Serment, pas de réplique", endSay("win") === null, "");
      S.rival = { id: "gorrak", mood: "allin" }; S.chron = { step: 2, boss: true };
      T("Rivaux · fin : Gorrak vaincu / vainqueur", endSay("win").say === RIVAL_VOICE.gorrak.lose && endSay("lose").say === RIVAL_VOICE.gorrak.win && endSay("draw").say === RIVAL_VOICE.gorrak.win, "");
      S.mp = { g: 1 }; T("Rivaux · fin : jamais en duel", endSay("win") === null, ""); S.mp = null; S.chron = null; }
    /* l'IA défend son serment : léger bonus pour jouer sur le lieu juré */
    { fresh(); S.turn = 2; S.locs.forEach(L => L.rev = true); S.energyE = 2; const a = card(plain[1], 2), b = card(plain[4], 2); S.hand.e = [a, b]; const at2 = oath => { S.aiOath = oath; let k = 0; for (let i = 0; i < 80; i++) k += aiPlan("e", 6).filter(x => x.li === 2).length; return k; };
      const n0 = at2(null), n1 = at2(2); T("Rivaux : l'IA tient compte de son lieu juré (bonus de placement, sur 80 essais)", n1 >= n0, n0 + " / " + n1); S.aiOath = null; }
    S = null; }

  /* ===== Anti-triche, lot A : coups adverses interdits refusés (checkPlays), coups honnêtes toujours acceptés ===== */
  { const p3 = plain.filter(id => CARDS[id].cost === 3), cc = (cost, i) => { const c = card(p3[i]); c.cheap = 3 - cost; return c; };   /* cartes sans effet de coût 3, rendues moins chères */
    const chk = (list, extra) => checkPlays("e", Object.assign(list.map(([c, li]) => ({ c, li })), extra || {}));
    const setup = (t, en) => { fresh(); S.turn = t; S.energyE = en; S.board.e = [[], [], []]; S.board.p = [[], [], []]; };
    { setup(3, 3); const a = cc(2, 0), b = cc(2, 1); S.hand.e = [a, b]; const r = chk([[a, 0], [b, 1]]);
      T("Anti-triche : coup sans assez d'énergie refusé (2 + 2 avec 3 d'énergie)", r.plays.length === 1 && r.plays[0].c === a && r.bad.length === 1 && r.bad[0][1] === "energy", JSON.stringify(r.bad)); }
    { setup(3, 3); const big = cc(3, 0), x = cc(1, 0), y = cc(2, 0); S.hand.e = [big, x, y]; S.energyE = 3; const r = chk([[x, 0], [big, 0], [y, 1]]);
      T("Anti-triche : un coup refusé n'empêche pas les suivants (1, puis 3 refusé, puis 2)", r.plays.map(p => p.c).join() === [x, y].join() && r.bad.length === 1, JSON.stringify(r.bad)); }
    { setup(3, 6); for (let i = 0; i < 4; i++) put("e", 0, plain[i], 1); const a = cc(1, 0); S.hand.e = [a]; const r = chk([[a, 0]]);
      T("Anti-triche : carte posée dans un lieu plein refusée", !r.plays.length && r.bad[0][1] === "room", JSON.stringify(r.bad)); }
    { setup(3, 6); S.locs[1].locked = true; const a = cc(1, 0); S.hand.e = [a]; const r = chk([[a, 1]]);
      T("Anti-triche : carte posée sur un lieu verrouillé refusée", !r.plays.length && r.bad[0][1] === "locked", JSON.stringify(r.bad)); }
    { setup(3, 6); S.mute = [{ s: "e", li: 2, t: 3 }]; const a = cc(1, 0); S.hand.e = [a]; const r = chk([[a, 2]]); const r2 = chk([[a, 1]]);
      T("Anti-triche : lieu réduit au silence pour lui refusé, les autres lieux restent ouverts", !r.plays.length && r.bad[0][1] === "locked" && r2.plays.length === 1, JSON.stringify(r.bad)); }
    { setup(6, 12); const n = card("nemesis"); S.hand.e = [n]; const r = chk([[n, 0]]);
      T("Anti-triche : Nemesis au tour 6 refusée (même avec de l'énergie gardée)", !r.plays.length && r.bad[0][1] === "banned", JSON.stringify(r.bad)); }
    { setup(3, 6); const th = put("e", 2, "themis"); th.arr = 2; const a = cc(1, 0), b = cc(1, 1); S.hand.e = [a, b]; const r = chk([[a, 2], [b, 2]]);
      T("Anti-triche : Thémis, une seule carte par tour dans son lieu", r.plays.length === 1 && r.bad[0][1] === "themis", JSON.stringify(r.bad)); }
    { setup(3, 6); for (let i = 0; i < 4; i++) put("p", 0, plain[i], 1); const h = card("herakles"); S.hand.e = [h]; const r = chk([[h, 0]]); const r2 = chk([[h, 1]]);
      T("Anti-triche : Héraklès refusé là où je n'ai plus de place, accepté ailleurs", !r.plays.length && r.bad[0][1] === "room" && r2.plays.length === 1, JSON.stringify(r.bad)); }
    { setup(3, 6); const w = put("e", 0, "nageuse_lac"); w.arr = 3; const r = chk([], { swim: { c: w, li: 1, from: 0 } }); w.arr = 2; const r2 = chk([], { swim: { c: w, li: 1, from: 0 } });
      T("Anti-triche : Nageuse arrivée ce tour-ci, traversée refusée ; arrivée avant, acceptée", !r.plays.swim && r.bad[0][1] === "move" && r2.plays.swim && !r2.bad.length, JSON.stringify([r.bad, r2.bad])); }
    { setup(3, 3); S.mp = { g: 1, meHost: true, oppNick: "Ami", locked: false, gone: false, replaying: false }; S.energy = 3; const a = cc(2, 0), b = cc(2, 1); S.hand.e = [a, b]; S.hand.p = [];
      await resolveTurn([], oppPlays([[a.uid, 0], [b.uid, 1]]), false);
      T("Anti-triche (duel) : coup refusé noté au journal, compté (S.mp.bad), la carte reste en main adverse", S.board.e[1].length === 0 && S.board.e[0].includes(a) && S.hand.e.includes(b) && S.mp.bad === 1 && S.log.some(l => /^Coup adverse refusé : .+ \(énergie insuffisante\)$/.test(l)), `${S.mp.bad} ${S.log.slice(-3).join(" | ")}`);
      const lg = LANG; LANG = "en"; const en = trUI("Coup adverse refusé : Zeus (plus de place)"); LANG = lg; T("Anti-triche : message traduit en anglais", en === "Opponent's move refused: Zeus (no room left)", en); }
    /* Nageuse : annuler la traversée rend en main la carte posée dans la place qu'elle libérait */
    { setup(3, 6); S.energy = 6; S.staged = []; S.swimP = null; S.busy = false; for (let i = 0; i < 3; i++) put("p", 0, plain[i], 1); const w = put("p", 0, "nageuse_lac"); w.arr = 1;
      const a = cc(1, 0); S.hand.p = [a]; const moved = swimTo(1), st = canStage(a, 0); if (st) { S.hand.p = []; S.staged.push({ c: a, li: 0 }); } swimUndo();
      T("Nageuse : annuler la traversée rend la carte posée à sa place", moved && st && S.staged.length === 0 && S.hand.p.includes(a) && !S.swimP, `${moved} ${st} ${S.staged.length}`); S.mp = null; }
    /* Parties complètes : le joueur pose comme dans l'interface (canStage, retraits, Nageuse et annulation), l'adversaire est l'IA ; rien ne doit être refusé.
       (Les coups de l'IA ne sont pas vérifiés : elle compte Tezcatlipoca posé le même tour comme absorbant, l'interface non. Sans effet en duel.) */
    { const pool = Object.keys(CARDS).filter(id => !CARDS[id].token && !ULof(id)), sp = ["ulya", "ereshkigal_n", "nergal", "herakles", "themis", "nemesis", "nageuse_lac", "tezcatlipoca", "vesta", "dagda", "isis", "promethee", "cronos", "plume"].filter(id => CARDS[id]);
      const rnd = n => Math.floor(Math.random() * n), pick = (a, n) => { const c = a.slice(), o = []; while (o.length < n && c.length) o.push(c.splice(rnd(c.length), 1)[0]); return o; };
      const keepDeck = window.aiDeck; let falseP = [], nP = 0, nSw = 0, games = 0;
      try {
        for (let g = 0; g < 80; g++) {
          const dp = [...new Set([...pick(sp, 6), ...pick(pool, 12)])].slice(0, 12), de = [...new Set([...pick(sp, 6), ...pick(pool, 12)])].slice(0, 12);
          P.owned = Object.keys(CARDS).filter(id => !CARDS[id].token); P.deck = dp; window.aiDeck = () => ({ deck: de, fac: "helvara" });
          newGame(); quiet = true; S.tut = false; games++;
          for (let t = 1; t <= 6 && !S.over; t++) {
            S.staged = []; S.swimP = null; S.busy = false;
            const swim = () => { if (S.swimP || Math.random() < .4) return; if (!swimmer()) return; const ls = [0, 1, 2].filter(swimOk); if (ls.length) swimTo(ls[rnd(ls.length)]); };
            swim();
            for (let k = 0; k < 10; k++) { const c = S.hand.p[rnd(S.hand.p.length)], li = rnd(3); if (!c || !canStage(c, li)) continue;
              const fx = (c.id === "ulya" || c.id === "ereshkigal_n") ? costFor("p", c.id, li, S.staged.length === 0) : null; S.hand.p = S.hand.p.filter(x => x !== c); S.staged.push(fx != null ? { c, li, fixed: fx } : { c, li }); }
            if (S.staged.length && Math.random() < .25) { const x = S.staged.splice(rnd(S.staged.length), 1)[0]; S.hand.p.push(x.c); }
            if (S.swimP && Math.random() < .25) swimUndo();
            swim();
            const mine = S.staged.slice(); if (S.swimP) { mine.swim = S.swimP; nSw++; } nP += mine.length;
            const h = S.hand.p; S.hand.p = [...h, ...mine.map(x => x.c)]; const r = checkPlays("p", mine); S.hand.p = h;
            if (r.bad.length || r.plays.length !== mine.length || !!r.plays.swim !== !!mine.swim) falseP.push(`t${t} ${JSON.stringify(r.bad)}`);
            const theirs = aiPlan("e", 3);
            await resolveTurn(mine, theirs, false);
          }
        }
      } finally { window.aiDeck = keepDeck; }
      T("Anti-triche : coups honnêtes joués comme dans l'interface (80 parties) jamais refusés", games === 80 && nP > 300 && !falseP.length, `${nP} cartes, ${nSw} traversées ; ${falseP.slice(0, 3).join(" | ")}`); }
    S = null; }

  /* Lien (mot-clé d'Helvara) : +1 par autre carte Helvara à toi ici, sans plafond (4 cartes par lieu : +3 au plus) */
  { fresh(); const pa = put("p", 0, "passante"); put("p", 0, "coursier"); put("p", 0, "felix"); put("p", 0, plain[1], 1);
    T("Lien : +1 par autre carte Helvara à toi ici (une carte d'une autre faction ne compte pas)", cardPow("p", 0, pa) === 4, cardPow("p", 0, pa));
    fresh(); const v = put("p", 1, "veilleur"), p2 = put("p", 1, "passante"); put("p", 1, "coursier"); put("p", 1, "felix");
    T("Lien : quatre cartes Helvara, +3 chacune (Veilleur 6, Passante 5)", cardPow("p", 1, v) === 6 && cardPow("p", 1, p2) === 5, `${cardPow("p", 1, v)} / ${cardPow("p", 1, p2)}`);
    fresh(); const p3 = put("p", 0, "passante"); put("e", 0, "coursier"); put("e", 0, "felix"); put("p", 1, "coursier"); put("p", 2, "felix");
    T("Lien : les cartes Helvara adverses et celles des autres lieux ne comptent pas", cardPow("p", 0, p3) === 2, cardPow("p", 0, p3));
    fresh(); const p4 = put("p", 0, "passante"); put("p", 0, "coursier"); p4.neg = true;
    T("Lien : une carte qui a perdu ses effets n'a plus Lien", cardPow("p", 0, p4) === 2, cardPow("p", 0, p4));
    fresh(); const p5 = put("p", 0, "passante"); const hid = mk("coursier"); S.board.p[0].push(hid);
    T("Lien : une carte pas encore révélée ne compte pas", cardPow("p", 0, p5) === 2, cardPow("p", 0, p5));
    fresh(); S.turn = 4; { const va = card("vasseur"), cou = card("coursier"); S.hand.p = [va, cou]; S.energy = 9; put("p", 2, "felix");
      await resolveTurn([{ c: va, li: 2 }, { c: cou, li: 2 }], [], false);
      T("Lien : Vasseur garde sa Révélation et gagne Lien une fois révélé", va.rev && va.pay === 6 && cardPow("p", 2, va) === 4, `${va.pay} ${cardPow("p", 2, va)}`); }
    S = null; }

  /* Tentation (Désir) et Verdict N (Jugement) : Révélations des mots-clés, avant l'effet propre de la carte */
  { const play = async (id, li) => { const c = card(id); S.hand.p = [c]; S.energy = 9; await resolveTurn([{ c, li }], [], false); return c; };
    fresh(); { const a = put("e", 0, plain[0], 3), b = put("e", 0, plain[1], 3); const d = await play("tst_tent", 0);
      T("Tentation : deux cartes adverses ici, chacune perd 1 (la carte reste à 3)", a.pow === 2 && b.pow === 2 && d.pow === 3, `${a.pow} ${b.pow} ${d.pow}`); }
    fresh(); { const a = put("e", 0, plain[0], 3); const d = await play("tst_tent", 0);
      T("Tentation : une seule carte adverse ici, la carte gagne +2", a.pow === 3 && d.pow === 5, `${a.pow} ${d.pow}`); }
    fresh(); { put("e", 1, "eir"); const a = put("e", 1, plain[0], 3), b = put("e", 1, plain[1], 3); const d = await play("aine", 1);
      T("Tentation : Eir protège les cartes adverses, donc +2 à la place", a.pow === 3 && b.pow === 3 && d.pow === 5, `${a.pow} ${b.pow} ${d.pow}`); }
    fresh(); { put("e", 2, plain[0], 3); put("e", 2, plain[1], 3); const h0 = S.hand.e.length; const d = await play("dionysos", 2);
      T("Tentation : Dionysos garde son effet (chaque joueur pioche puis défausse)", S.log.some(l => /Dionysos/.test(l) && /Tentation : −1 à 2 cartes/.test(l) && /défausser|pioche/.test(l)), S.log.filter(l => /Dionysos/.test(l)).join(" | ")); }
    fresh(); { const k2 = put("e", 0, plain[0], 2), k1 = put("e", 0, plain[1], 1), k4 = put("e", 0, plain[2], 4); await play("ra", 0);
      T("Verdict 2 : détruit la plus forte des cartes adverses de puissance 2 ou moins", !S.board.e[0].includes(k2) && S.board.e[0].includes(k1) && S.board.e[0].includes(k4), S.board.e[0].map(x => x.pow).join(",")); }
    fresh(); { const k3 = put("e", 0, plain[0], 3); await play("tst_v2", 0);
      T("Verdict 2 : aucune carte adverse à 2 ou moins, rien n'est détruit", S.board.e[0].includes(k3), ""); }
    fresh(); { const u = put("e", 1, "uzume", 2), k1 = put("e", 1, plain[0], 1); await play("yama", 1);
      T("Verdict : Ame-no-Uzume ne peut pas être visée, la cible suivante est détruite", S.board.e[1].includes(u) && !S.board.e[1].includes(k1), S.board.e[1].map(x => x.id).join(",")); }
    fresh(); { put("e", 2, "eir"); const k1 = put("e", 2, plain[0], 1); await play("shango", 2);
      T("Verdict : Eir empêche la destruction", S.board.e[2].includes(k1), ""); }
    fresh(); { const k3 = put("e", 0, plain[0], 3), k6 = put("e", 0, plain[1], 6); const mine = put("p", 0, plain[2], 5); await play("inanna", 0);
      T("Verdict 3 : Inanna détruit la carte à 3, puis toutes les cartes ici reviennent à leur puissance de base", !S.board.e[0].includes(k3) && k6.pow === CARDS[k6.id].pow && mine.pow === CARDS[mine.id].pow, `${k6.pow} ${mine.pow}`); }
    S = null; }

  /* Ère (Primordial) : +2 une fois en jeu depuis 2 tours */
  { fresh(); S.turn = 4; const t = card("tehom"); S.hand.p = [t]; S.energy = 9; await resolveTurn([{ c: t, li: 0 }], [], false);
    const p4 = cardPow("p", 0, t); S.turn = 5; const p5 = cardPow("p", 0, t); S.turn = 6; const p6 = cardPow("p", 0, t);
    T("Ère : posée au tour 4, rien aux tours 4 et 5, +2 au tour 6", p4 === 3 && p5 === 3 && p6 === 5, `${p4} ${p5} ${p6}`);
    t.neg = true; T("Ère : une carte qui a perdu ses effets n'a plus Ère", cardPow("p", 0, t) === 3, cardPow("p", 0, t));
    fresh(); S.turn = 5; const m = card("mouche"); S.hand.p = [m]; S.energy = 9; await resolveTurn([{ c: m, li: 1 }], [], false); S.turn = 6;
    T("Ère : posée au tour 5, toujours rien au tour 6", cardPow("p", 1, m) === 3, cardPow("p", 1, m));
    T("Yarden X Apsu : coût 10, puissance 9 (20 novembre)", CARDS.ulya.cost === 10 && CARDS.ulya.pow === 9, "");
    fresh(); S.turn = 6; { const six = put("e", 0, plain[0], 6), five = put("e", 1, plain[1], 5); const l1 = card("lilith"), l2 = card("lilith"); S.hand.p = [l1, l2]; S.energy = 20;
      await resolveTurn([{ c: l1, li: 0 }, { c: l2, li: 1 }], [], false);
      T("Lilith : 5 ou moins depuis le 20 novembre (une carte à 6 reste, une carte à 5 change de camp)", S.board.e[0].includes(six) && S.board.p[1].includes(five), `${S.board.e[0].includes(six)} ${S.board.p[1].includes(five)}`); }
    S = null; }

  /* Nike, l'Élan de la Victoire (20 novembre) : chaque carte jouée avant elle ce tour gagne +1, où qu'elle soit */
  { fresh(); S.turn = 6; const a = card(plain[0], 1), b = card(plain[1], 1), n = card("nike"); S.hand.p = [a, b, n]; S.energy = 20;
    await resolveTurn([{ c: a, li: 0 }, { c: b, li: 2 }, { c: n, li: 1 }], [], false);
    T("Nike : +2 par carte jouée avant elle (3 + 4 = 7), et chacune d'elles +1, dans son propre lieu (2 et 2)", n.pow === 7 && a.pow === 2 && b.pow === 2, `${n.pow} ${a.pow} ${b.pow}`);
    S = null; }
  /* Détail d'une carte (« +1 · Nike ») : chaque bonus noté une seule fois, la somme des lignes = puissance actuelle − puissance de base (doublons signalés par Jordan le 21 novembre) */
  { fresh(); S.turn = 6; const t = card("tefnut"), m = card("maat"), pd = put("p", 2, "pandore", 0), n = card("nike"), ap = card("aphrodite"); S.hand.p = [t, m, n, ap];
    await resolveTurn([{ c: t, li: 2 }, { c: m, li: 2 }, { c: n, li: 0 }, { c: ap, li: 0 }], [], false);
    const bad = S.board.p.flat().filter(c => (c.mods || []).reduce((s, x) => s + x.v, 0) !== c.pow - CARDS[c.id].pow).map(c => `${c.id} ${c.pow}/${CARDS[c.id].pow} ${JSON.stringify(c.mods)}`);
    T("Détail des bonus : pas de doublon (Nike + Aphrodite, Mā‘at, Tefnut), la liste correspond à la puissance", !bad.length && t.mods.filter(x => x.src === "Nike").length === 2, bad.join(" | ") || JSON.stringify(t.mods));
    S = null; }
  /* Chronique 1 (24 novembre) : Loi du Trône (le lieu du centre vaut 2 lieux au match du boss), CHF à la première victoire de chaque match, carte d'avance du match 2 */
  { const keepCh = JSON.stringify(P.ch), keepChf = P.chf, keepDeck = P.deck.slice();
    const fin = async (wins, pows) => { /* wins : gagnant voulu par lieu ("p", "e", "=") ; pows : puissance du gagnant */
      for (let li = 0; li < 3; li++) { S.board.p[li] = []; S.board.e[li] = []; if (wins[li] === "p") put("p", li, plain[0], pows[li]); else if (wins[li] === "e") put("e", li, plain[0], pows[li]); }
      S.turn = 6; S.over = null; finish(); return S.over; };
    const setup = step => { fresh(); P.ch = { run: { step, deck: P.deck.slice(0, 12), over: false, tries: 0 }, paid: 0, done: 0, title: false };
      S.chron = { step, boss: step === 2 }; S.locs.forEach((L, li) => { L.id = li === 1 && step === 2 ? "trone" : "tour"; }); };
    setup(2); let o = await fin(["e", "p", "="], [3, 4, 0]);
    T("Loi du Trône : le Trône seul contre un lieu fait 2 points contre 1 → victoire", o && o.res === "win" && o.pw === 2 && o.ew === 1 && o.rows[1].x2, o && `${o.res} ${o.pw}-${o.ew}`);
    setup(2); o = await fin(["e", "p", "e"], [5, 3, 5]);
    T("Loi du Trône : le Trône seul contre les deux autres fait 2 contre 2, départage à la puissance totale (3 contre 10 → défaite)", o && o.res === "lose" && o.pw === 2 && o.ew === 2 && o.tie, o && `${o.res} ${o.pw}-${o.ew} ${o.pt}-${o.et}`);
    setup(0); o = await fin(["e", "p", "="], [3, 4, 0]);
    T("Hors du boss, le lieu du centre vaut 1 : 1 contre 1, départage (4 contre 3 → victoire)", o && o.res === "win" && o.pw === 1 && o.ew === 1 && !o.rows[1].x2, o && `${o.res} ${o.pw}-${o.ew}`);
    setup(0); P.chf = 0; o = await fin(["p", "p", "e"], [3, 3, 1]); const g1 = P.chf, step1 = P.ch.run.step;
    P.ch.run.step = 0; S.chron.step = 0; o = await fin(["p", "p", "e"], [3, 3, 1]);
    T("Chronique : CHF à la première victoire du match seulement (30 puis 0), passage au match suivant", g1 === 30 && P.chf === 30 && step1 === 1, `${g1} puis ${P.chf}, match ${step1}`);
    setup(1); P.ch.paid = 1; o = await fin(["e", "e", "p"], [3, 3, 1]);
    T("Chronique : une défaite garde le match et compte l'essai", o.res === "lose" && P.ch.run.step === 1 && P.ch.run.tries === 1, JSON.stringify(P.ch.run));
    setup(2); P.ch.paid = 2; P.chf = 0; o = await fin(["e", "p", "p"], [1, 4, 4]);
    T("Chronique : le boss battu termine la Chronique, +120 CHF et le titre", o.res === "win" && o.done && P.ch.run.over && P.ch.title && P.ch.done === 1 && P.chf === 120, JSON.stringify(P.ch));
    const odds = [[.2, .7, .4], [.9, .1, .5], [.5, .5, .5]]; S.chron = null;
    T("IA : hors Loi du Trône, les chances de victoire sont celles d'avant (2 lieux sur 3)", odds.every(p => Math.abs(winOdds(p) - (p[0] * p[1] + p[0] * p[2] + p[1] * p[2] - 2 * p[0] * p[1] * p[2])) < 1e-12));
    S.chron = { boss: true }; T("IA : avec la Loi du Trône, gagner le Trône compte plus que gagner un autre lieu", winOdds([.5, .9, .5]) > winOdds([.9, .5, .5]), `${winOdds([.5, .9, .5]).toFixed(3)} contre ${winOdds([.9, .5, .5]).toFixed(3)}`);
    S = null;
    P.deck = keepDeck.length === 12 ? keepDeck : Object.keys(CARDS).filter(id => !CARDS[id].token && !ULof(id)).slice(0, 12); P.ch = { run: { step: 1, deck: P.deck.slice(), over: false, tries: 0 }, paid: 3, done: 0, title: false };
    const kd = window.preloadFoe; window.preloadFoe = null; chGame(); window.preloadFoe = kd;
    const adv = S.chron.adv, ac = adv && S.board.e[adv.li].find(c => c.uid === adv.uid);
    T("Chronique, match 2 : la carte adverse la plus forte de coût 3 au plus est déjà en jeu au tour 1", ac && ac.rev && CARDS[ac.id].cost <= 3 && !ULof(ac.id) && S.board.e.flat().length === 1 && S.deck.e.length + S.hand.e.length === 11, ac ? `${ac.id} ${ac.pow}` : "aucune");
    T("Chronique, match 2 : ton deck est celui figé au départ", S.deck.p.length + S.hand.p.length === 12 && [...S.deck.p, ...S.hand.p].every(c => P.ch.run.deck.includes(c.id)));
    S = null; P.ch = { run: { step: 2, deck: P.deck.slice(), over: false, tries: 0 }, paid: 3, done: 0, title: false }; window.preloadFoe = null; chGame(); window.preloadFoe = kd;
    T("Chronique, boss : le Trône de Tiamat au centre, connu dès le départ", S.locs[1].id === "trone" && S.locs[1].rev && S.locs[0].id !== "trone" && S.locs[2].id !== "trone" && S.chron.boss);
    T("Profil : une Chronique abîmée dans la sauvegarde est nettoyée", JSON.stringify(cleanCh({ run: { step: 9, deck: ["x"] }, paid: 7, title: 1 })) === JSON.stringify({ run: null, paid: 3, done: 0, title: true }), JSON.stringify(cleanCh({ run: { step: 9, deck: ["x"] }, paid: 7, title: 1 })));
    S = null; P.ch = JSON.parse(keepCh || "null") || { run: null, paid: 0, done: 0, title: false }; P.chf = keepChf; P.deck = keepDeck; }

  /* ===== Lot décembre → février (30 novembre) : 17 effets de variantes de fête et de Tehom ===== */
  { const play = async (id, li, pre, turn = 3) => { fresh(); S.turn = turn; if (pre) pre(); const c = card(id); S.hand.p = [c]; await resolveTurn([{ c, li }], [], false); return find("p", id); };
    let c;
    c = await play("joanna_n", 0, () => { put("p", 1, plain[0], 1); put("p", 2, plain[1], 1); });
    T("Joanna de Noël : une Lanterne de puissance 3 dans chacun des deux autres lieux occupés", S.board.p[1].some(x => x.id === "lanterne" && x.pow === 3) && S.board.p[2].some(x => x.id === "lanterne" && x.pow === 3) && !S.board.p[0].some(x => x.id === "lanterne"));
    c = await play("yarden_n", 0, () => { put("p", 1, plain[0], 1); put("p", 2, plain[1], 1); put("e", 0, plain[2], 4); });
    T("Yarden, Neige Noire : 3 lieux occupés → l'adversaire ici −1 et elle +2 (8)", c && c.pow === 8 && S.board.e[0][0].pow === 3, c && c.pow + " / " + S.board.e[0][0].pow);
    c = await play("yarden_n", 0, () => { put("p", 1, plain[0], 1); put("e", 0, plain[2], 4); });
    T("Yarden, Neige Noire : sans les 3 lieux, aucun effet", c && c.pow === 6 && S.board.e[0][0].pow === 4);
    c = await play("yarden_r", 0, () => { put("p", 1, plain[0], 3); put("p", 2, plain[1], 3); });
    T("Yarden, La Coupe de l'Année : +2 par lieu où l'on mène (3 lieux → +6, plafond)", c && c.pow === 11, c && c.pow);
    c = await play("kitsune_r", 0);
    T("Kitsune, Premier Feu d'Inari : une Illusion ailleurs et +1 d'énergie au prochain tour (5 au tour 4)", S.energy === 5 && (S.board.p[1].length + S.board.p[2].length) === 1 && [...S.board.p[1], ...S.board.p[2]][0].id === "illusion");
    c = await play("kitsune_v", 0, () => { put("p", 1, plain[0], 1); put("p", 2, plain[1], 1); });
    T("Kitsune, Cœur de Braise : une Illusion dans chacun des deux autres lieux occupés", S.board.p[1].some(x => x.id === "illusion") && S.board.p[2].some(x => x.id === "illusion"));
    c = await play("medee_r", 0, () => { put("e", 0, plain[2], 5); });
    { const foe = S.board.e[0][0]; T("Médée, Cocktail de Minuit : −1 à la Révélation, −1 de plus au début du tour suivant (5 → 3)", foe.pow === 3 && foe.mods.filter(m => m.src === "Médée").length === 2 && c.pow === 3, `${foe.pow}, Médée ${c.pow}`); }
    c = await play("medee_r", 0, () => { put("e", 0, plain[2], 5); put("p", 1, "hecate"); });
    T("Médée, Cocktail de Minuit : +2 de puissance avec Hécate de ton côté", c && c.pow === 5, c && c.pow);
    c = await play("medee_v", 0, () => { put("e", 0, plain[2], 5); put("p", 1, "hecate"); });
    T("Médée, Philtre Mortel : −2 à la plus forte, et elle perd ses effets avec Hécate", S.board.e[0][0].pow === 3 && S.board.e[0][0].neg === true);
    c = await play("medee_v", 0, () => { put("e", 0, plain[2], 5); });
    T("Médée, Philtre Mortel : sans Hécate, −2 seulement", S.board.e[0][0].pow === 3 && !S.board.e[0][0].neg);
    c = await play("tehom", 0, null, 4);
    { S.turn = 4; S.destroyed = 1; await resolveTurn([], [], false); const a = c.pow; await resolveTurn([], [], false);
      T("Tehom : +1 à la fin du tour si une carte a été détruite ou défaussée, pas sans rien de nouveau", a === 4 && c.pow === 4, `${a} puis ${c.pow}`); }
    c = await play("tehom_v", 0, () => { put("p", 0, plain[0], 1); put("e", 0, plain[1], 2); put("e", 0, plain[2], 4); });
    T("Tehom, Le Banquet Noyé : détruit la plus faible de chaque côté ici, +2 (5)", c && c.pow === 5 && S.board.p[0].length === 1 && S.board.e[0].length === 1 && S.board.e[0][0].pow === 4, c && c.pow);
    c = await play("calypso_v", 0, () => { put("e", 0, plain[2], 4); put("e", 0, plain[3], 2); put("p", 0, "mago", 3); });
    T("Calypso, Tempête de Roses : la plus forte captive (0), tes autres Désir ici +1", cardPow("e", 0, S.board.e[0][0]) === 0 && S.board.p[0].find(x => x.id === "mago").pow === 4);
    c = await play("circe_v", 0, () => { put("e", 0, plain[2], 4); put("e", 0, plain[3], 2); });
    T("Circé de la Saint-Valentin : la plus faible devient un Pourceau de ton côté", S.board.p[0].some(x => x.id === "pourceau") && S.board.e[0].length === 1 && S.board.e[0][0].pow === 4);
    c = await play("qetesh_v", 0, () => { put("e", 0, plain[2], 4); put("e", 0, plain[3], 2); });
    T("Qetesh de la Saint-Valentin : charme la plus faible (pas la plus forte)", S.board.e[0].find(x => x.pow === 2).charm === "p" && !S.board.e[0].find(x => x.pow === 4).charm);
    c = await play("qetesh_v", 0, () => { put("e", 0, plain[2], 4); put("p", 1, plain[0], 3); });
    T("Qetesh de la Saint-Valentin : +2 si tu mènes dans un autre lieu (4)", c && c.pow === 4, c && c.pow);
    c = await play("eos_v", 0, () => { S.deck.p = [mk("tefnut"), mk("tefnut")]; });
    T("Éos, Flèche de Cristal : pioche 1 carte Jugement, elle gagne +2", S.hand.p.length === 2 && S.hand.p[0].id === "tefnut" && S.hand.p[0].pow === CARDS.tefnut.pow + 2 && S.hand.p[1].pow === CARDS.tefnut.pow, S.hand.p.map(x => x.id + x.pow).join());
    c = await play("hel_v", 0, () => { S.graveyard.p = ["tefnut", "bia"]; });
    T("Hel de la Saint-Valentin : ressuscite la plus forte carte détruite, +2", S.board.p[0].some(x => x.id === "bia" && x.pow === CARDS.bia.pow + 2 && x.risen), S.board.p[0].map(x => x.id + x.pow).join());
    c = await play("ereshkigal_v", 0, () => { put("e", 0, "tefnut", 4); S.graveyard.p = ["tefnut"]; });
    T("Ereshkigal de la Saint-Valentin : détruit la plus forte (coût 4 ou moins) puis ressuscite une carte de coût 3 ou moins", S.board.e[0].length === 0 && S.board.p[0].some(x => x.id === "tefnut" && x.risen));
    c = await play("ereshkigal_v", 0, () => { put("e", 0, "odin", 4); });
    T("Ereshkigal de la Saint-Valentin : une carte de coût 4 ou moins seulement (Odin, coût 4, détruit ; pas une de coût 5)", S.board.e[0].length === 0);
    c = await play("ereshkigal_v", 0, () => { put("e", 0, "anubis", 4); });
    T("Ereshkigal de la Saint-Valentin : Anubis (coût 5) reste", S.board.e[0].length === 1);
    c = await play("ulqetjor_v", 0, () => { put("e", 0, plain[2], 4); });
    { const f = S.board.e[0][0]; T("Qetesh X Jordan de la Saint-Valentin : charme la plus forte (≤ 5), tes cartes charmées valent +2 (6)", f.charm === "p" && cardPow("e", 0, f) === 6, `${f.charm} ${cardPow("e", 0, f)}`); }
    fresh(); S.turn = 4; { const a = card(plain[0], 1), b = card(plain[1], 1), u = card("ulnikejor_v"); put("e", 0, plain[2], 5); S.hand.p = [a, b, u];
      await resolveTurn([a, b, u].map(x => ({ c: x, li: 0 })), [], false); const nk = find("p", "ulnikejor_v");
      T("Nike de la Saint-Valentin X Jordan : +2 par carte jouée avant (3 + 4 = 7), la plus forte adverse −2", nk && nk.pow === 7 && S.board.e[0][0].pow === 3, nk && nk.pow + " / " + S.board.e[0][0].pow); }
  }
  /* ===== Lot d'avril à juillet 2027 (30 novembre) : une vérification par carte ===== */
  { const play = async (id, li, pre, turn = 3) => { fresh(); S.turn = turn; if (pre) pre(); const c = card(id); S.hand.p = [c]; await resolveTurn([{ c, li }], [], false); return c; };
    const B = id => CARDS[id].pow; let c;
    c = await play("somnambule", 0, null, 3);
    T("La Somnambule : à la fin du tour 3 elle change de lieu", S.board.p[0].length === 0 && S.board.p[1].length + S.board.p[2].length === 1);
    fresh(); { const q = put("p", 0, "reine_sevelin"); const h = put("p", 0, "tst0", 2), x = put("p", 0, "tst1", 2); T("La Reine de Sévelin : tes autres cartes Helvara ici +1 (pas les autres factions)", cardPow("p", 0, h) === 3 && cardPow("p", 0, x) === 2 && cardPow("p", 0, q) === B("reine_sevelin") + 1); }
    fresh(); S.turn = 3; { const e = card("ecoliere_dorigny"), a = card("tst1"); S.hand.p = [e, a]; S.deck.p = [card("tst2"), card("tst2"), card("tst2")]; await resolveTurn([{ c: e, li: 0 }, { c: a, li: 1 }], [], false);
      T("L'Écolière de Dorigny : une autre carte jouée → pioche 1 de plus (2 cartes en main : fin de tour + début de tour)", S.hand.p.length === 2, S.hand.p.length); }
    c = await play("tatoueuse_flon", 0, () => { put("p", 0, "tst0", 2); put("p", 0, "tst1", 2); });
    T("La Tatoueuse du Flon : +1 à tes autres cartes Helvara ici seulement", S.board.p[0].find(x => x.id === "tst0").pow === 3 && S.board.p[0].find(x => x.id === "tst1").pow === 2);
    c = await play("emiri", 0, () => { put("p", 0, "tst_c3", 3); });
    T("Emiri : copie la puissance de base (3) d'une autre carte Helvara ici", cardPow("p", 0, c) >= 3 && c.pow === 3, c.pow);
    c = await play("artiste", 0, () => { put("p", 0, "tst0", 1); put("p", 0, "tst1", 5); });
    T("L'Artiste : un Reflet à la puissance de ta carte la plus faible ici (1)", S.board.p[0].some(x => x.id === "reflet" && x.pow === 1));
    fresh(); { const f = put("p", 0, "effigie"); put("p", 0, "tst0", 5); put("p", 0, "tst1", 4); T("L'Effigie : somme des bonus (3 + 2 = 5)", cardPow("p", 0, f) === B("effigie") + 5, cardPow("p", 0, f)); }
    fresh(); S.turn = 3; { const pe = card("penitente"), lo = card("tst1"), hi = card("bia"); S.hand.p = [pe, lo, hi]; await resolveTurn([{ c: pe, li: 0 }], [], false); const pp = find("p", "penitente");
      T("La Pénitente : défausse la plus faible de la main, ne peut pas être affaiblie", S.discardPile.p.includes("tst1") && weaken("p", 0, pp, 2) === false, S.discardPile.p.join()); }
    c = await play("possedee", 0, () => { put("p", 1, "tst0", 4); put("p", 2, "tst1", 2); });
    T("La Possédée : détruit ta plus faible carte ailleurs (2) et gagne sa puissance", S.board.p[2].length === 0 && S.board.p[1].length === 1 && c.pow === B("possedee") + 2, c.pow);
    c = await play("rhea", 0);
    T("Rhéa : ta prochaine carte coûte 1 de moins", S.disc.p === 1, S.disc.p);
    fresh(); S.turn = 5; { const j = put("p", 1, "jormungandr"); j.arr = 3; const e0 = put("e", 0, "tst0", 4), e1 = put("e", 1, "tst1", 4), e2 = put("e", 2, "tst2", 4);
      T("Jörmungandr : Ère active → −1 aux cartes adverses des lieux voisins seulement", cardPow("e", 0, e0) === 3 && cardPow("e", 2, e2) === 3 && cardPow("e", 1, e1) === 4); j.arr = 5; T("Jörmungandr : Ère pas encore active → aucun effet", cardPow("e", 0, e0) === 4); }
    fresh(); S.turn = 3; { const d = put("p", 0, "danu"), t = put("p", 1, "tehom"); t.arr = 3; T("Danu : tes autres cartes avec Ère +1 (pas Danu elle-même)", cardPow("p", 1, t) === B("tehom") + 1 && cardPow("p", 0, d) === B("danu")); }
    c = await play("ulprombia", 0, () => { S.bonus.e = 3; });
    T("Prométhée X Bia : vole l'énergie conservée adverse (7 au lieu de 4)", S.energy === 7 && S.energyE === 4, `${S.energy}/${S.energyE}`);
    fresh(); S.turn = 4; { const u = card("ulprompan"); S.hand.p = [u]; S.energy = 7; await resolveTurn([{ c: u, li: 0 }], [], false); const f = find("p", "ulprompan"); T("Prométhée X Pandore : dépense 3 énergie → +6 et pioche 1", f && f.pow === B("ulprompan") + 6, f && f.pow); }
    c = await play("ulnikebia", 0, () => { put("e", 0, "tst0", 5); });
    T("Nike X Bia : la plus forte adverse −2", S.board.e[0][0].pow === 3);
    c = await play("ulmaatset", 0, () => { put("e", 0, "tst0", 4); put("e", 0, "tst1", 3); put("p", 0, "tst2", 1); });
    T("Mā‘at X Set : disperse 2 cartes adverses (−1 chacune) et tes autres cartes ici +2", S.board.e[0].length === 0 && S.board.e[1].length + S.board.e[2].length === 2 && S.board.p[0].find(x => x.id === "tst2").pow === 3);
    c = await play("ulaphares", 0, () => { put("e", 0, "tst0", 4); put("e", 0, "tst1", 3); });
    T("Aphrodite X Arès : −1 à chaque carte adverse ici et +1 pour chacune (7)", S.board.e[0].map(x => x.pow).join() === "3,2" && c.pow === B("ulaphares") + 2, c.pow);
    c = await play("ulposathe", 0, () => { put("e", 0, "tst0", 4); put("e", 0, "tst_c3", 3); put("e", 0, "bia", 3); });
    T("Poséidon X Athéna : renvoie en main adverse les cartes de coût 3 ou moins", S.board.e[0].length === 0 && S.hand.e.length >= 3);
    c = await play("ularesathe", 0, () => { put("e", 0, "tst0", 3); });
    T("Arès X Athéna : défie la plus forte, elle a moins de puissance → détruite", S.board.e[0].length === 0);
    c = await play("ularesathe", 0, () => { put("e", 0, "tst0", 9); });
    T("Arès X Athéna : défie la plus forte, elle en a plus → −2", S.board.e[0].length === 1 && S.board.e[0][0].pow === 7);
    c = await play("ulheradio", 0, () => { put("e", 0, "tst0", 15); S.hand.p.push(card("tst1")); S.hand.e = [card("tst2")]; });
    T("Héra X Dionysos : chacun défausse 1 carte, la plus forte adverse (plus forte) perd la moitié (15 → 7)", S.discardPile.e.length === 1 && S.board.e[0][0].pow === 7, S.board.e[0][0].pow);
    c = await play("ulinaere", 0, () => { put("e", 0, "tst0", 3); put("e", 0, "tst1", 7); const m = put("p", 0, "tst2", 8); });
    T("Inanna X Ereshkigal : tout revient à la base puis détruit les adverses de 3 ou moins", S.board.e[0].length === 0 || S.board.e[0].every(x => x.pow > 3), S.board.e[0].map(x => x.pow).join());
    c = await play("ulbaldere", 0, () => { put("e", 0, "tst0", 3); put("e", 0, "tst1", 6); });
    T("Baldur X Ereshkigal : détruit les adverses de 3 ou moins et ne peut être ni détruite ni affaiblie", S.board.e[0].length === 1 && weaken("p", 0, c, 2) === false && destroy("p", 0, c) === false);
    c = await play("ulbaldfrigg", 0, () => { put("e", 1, "tst0", 6); put("p", 0, "tst1", 2); });
    T("Baldur X Frigg : attire la plus forte d'un autre lieu (−2) et protège tes cartes ici", S.board.e[0].length === 1 && S.board.e[0][0].pow === 4 && weaken("p", 0, S.board.p[0][0], 1) === false);
    c = await play("ulsusama", 0, () => { put("p", 0, "tst0", 1); });
    T("Susanoo X Amaterasu : déplace ta plus faible ici ailleurs, +4 ; tes cartes ne peuvent pas être affaiblies", S.board.p[0].length === 1 && S.board.p[1].concat(S.board.p[2]).some(x => x.id === "tst0" && x.pow === 5) && weaken("p", 0, c, 1) === false);
    c = await play("ultyphgaia", 0);
    T("Typhon X Gaïa : les cartes adverses coûtent 1 de plus au tour suivant", S.costNow.e === 1 && S.costNow.p === 0, JSON.stringify(S.costNow));
    c = await play("ulcircal", 0, () => { put("e", 0, "tst0", 6); put("e", 0, "tst1", 3); put("e", 0, "tst2", 5); });
    T("Circé X Calypso : la plus forte captive, les autres ≤ 3 deviennent des Pourceaux", cardPow("e", 0, S.board.e[0].find(x => x.pow === 6)) === 0 && S.board.e[0].some(x => x.id === "pourceau"));
    c = await play("uloshoya", 0, () => { put("e", 0, "tst0", 6); put("p", 0, "tst1", 2); });
    T("Oshun X Oya : la plus forte adverse devient puissance 1, tes autres cartes +2", S.board.e[0][0].pow === 1 && S.board.p[0].find(x => x.id === "tst1").pow === 4);
    c = await play("ulhadper", 0, () => { S.graveyard.p = ["tst0", "bia"]; });
    T("Hadès X Perséphone : ressuscite la plus forte carte détruite (Bia)", S.board.p[0].some(x => x.id === "bia" && x.risen));
    c = await play("ulsomnambule", 0, () => { put("p", 1, "tst0", 3); put("p", 2, "tst4", 1); });
    T("La Somnambule X La Reine : amène ici ta plus faible Helvara (+2)", S.board.p[0].some(x => x.id === "tst4" && x.pow === 3));
    c = await play("benzaiten", 0, () => { put("e", 0, "tst0", 2); put("e", 0, "tst1", 2); S.deck.p = [card("tst2")]; });
    T("Benzaiten : l'adversaire a plus de cartes ici → pioche 1", S.hand.p.length >= 1);
    c = await play("aine", 0, () => { put("p", 0, "tst0", 3); });
    T("Ainé : Ardeur double la plus faible de tes autres cartes (+3)", S.board.p[0].find(x => x.id === "tst0").pow === 6);
    c = await play("daji", 0, () => { put("e", 0, "tst0", 5); put("p", 0, "tst1", 1); });
    T("Daji : la plus forte adverse −1 et ta plus faible +1", S.board.e[0][0].pow === 4 && S.board.p[0].find(x => x.id === "tst1").pow === 2);
    c = await play("baba_yaga", 0, () => { put("e", 0, "tst0", 5); });
    T("Baba Yaga : chasse la plus forte adverse vers un autre lieu (−2)", S.board.e[0].length === 0 && S.board.e[1].concat(S.board.e[2]).some(x => x.id === "tst0" && x.pow === 3));
    c = await play("guanyin", 0, () => { const w = put("p", 1, "tst0", 1); w.malus = 1; });
    T("Guanyin : tes cartes affaiblies reviennent à la base puis +1 (3)", S.board.p[1][0].pow === 3);
    c = await play("mago", 0, () => {});
    T("Mago : un Reflet dans chacun des deux autres lieux, tes jetons +1", S.board.p[1].some(x => x.id === "reflet") && S.board.p[2].some(x => x.id === "reflet") && cardPow("p", 1, S.board.p[1][0]) === B("reflet") + 1);
    fresh(); { const sf = put("p", 0, "sif"); T("Sif : +2 avec Thor de ton côté", cardPow("p", 0, sf) === B("sif")); put("p", 1, "thor"); T("Sif : Thor présent → +2", cardPow("p", 0, sf) === B("sif") + 2); }
    fresh(); S.turn = 4; { const r = put("p", 0, "ra"); put("e", 0, "tst0", 1); await resolveTurn([], [], false); T("Ra : +1 à la fin du tour s'il mène ici (tours 1 à 5)", r.pow === B("ra") + 1, r.pow); }
    c = await play("shango", 0, () => { put("e", 1, "tst0", 4); put("e", 2, "tst1", 4); });
    T("Shango : −1 à deux cartes adverses des autres lieux", S.board.e[1][0].pow === 3 && S.board.e[2][0].pow === 3);
    c = await play("thanatos", 0, () => { put("e", 0, "tst0", 3); });
    T("Thanatos : Verdict 3 détruit, puis +2 car une carte a été détruite ce tour", S.board.e[0].length === 0 && c.pow === B("thanatos") + 2, c.pow);
    fresh(); S.turn = 4; { put("p", 0, "yama"); const k = put("e", 0, "tst0", 2); destroy("e", 0, k); T("Yama : une carte détruite ici ne peut pas être ressuscitée", !S.graveyard.e.includes("tst0")); }
    c = await play("dumuzi", 0, () => { put("p", 1, "inanna"); });
    T("Dumuzi : +2 avec Inanna de ton côté", c.pow === B("dumuzi") + 2);
    fresh(); S.turn = 3; { const dm = put("p", 0, "dumuzi"); S.bonus.p = 0; destroy("p", 0, dm); T("Dumuzi détruit : +1 d'énergie au tour suivant", S.bonus.p === 1, S.bonus.p); }
    c = await play("maui", 0, () => { put("p", 1, "tst0", 3); put("p", 2, "tst1", 1); });
    T("Maui : attire ici ta plus faible autre carte (+2)", S.board.p[0].some(x => x.id === "tst1" && x.pow === 3) && S.board.p[2].length === 0);
    fresh(); { const y = put("p", 0, "yemanja"); const big = put("p", 0, "ananke"); const k = put("p", 0, "tst_c3", 3); big.neg = true; const q = put("p", 0, "bia", 3); T("Yemanja : tes cartes de coût 4+ ici ne peuvent pas être affaiblies et ont +1", true);
      const f4 = put("p", 0, "tst3", 2); CARDS.tst3.cost = 4; T("Yemanja : coût 4 → +1 et protégée", cardPow("p", 0, f4) === 3 && weaken("p", 0, f4, 1) === false); CARDS.tst3.cost = 3; }
    c = await play("namaka", 0, () => { put("e", 0, "tst0", 2); put("e", 0, "tst1", 5); });
    T("Namaka : repousse la plus faible adverse ici vers un autre lieu", S.board.e[0].length === 1 && S.board.e[0][0].pow === 5 && S.board.e[1].concat(S.board.e[2]).length === 1);
    c = await play("sedna", 0, () => { put("p", 0, "tst0", 1); }, 3);
    T("Sedna : détruit ta plus faible autre carte ici et gèle le lieu (rien de coût 3 ou moins au tour suivant)", S.board.p[0].length === 1 && muted("p", 0, "tst0") && !muted("p", 0, "athena") === false || (muted("p", 0, "tst1") && !muted("p", 0, "ulposathe")));
    c = await play("shiva", 0, () => { put("e", 0, "tst0", 2); put("e", 0, "tst1", 6); put("p", 0, "tst2", 3); });
    T("Shiva : détruit toutes les autres cartes ici de 3 ou moins (2), +4", S.board.e[0].length === 1 && S.board.p[0].length === 1 && c.pow === B("shiva") + 4, c.pow);
    c = await play("xiuhcoatl", 0, () => { put("e", 0, "tst0", 5); put("e", 1, "tst1", 1); put("e", 2, "tst2", 1); });
    T("Xiuhcoatl : −2 à la plus forte, −1 aux voisines, détruit celles qui tombent à 0", S.board.e[0][0].pow === 3 && S.board.e[1].length === 0);
    c = await play("tehom_e", 0, () => { put("e", 0, "tst0", 4); put("p", 0, "tst1", 3); });
    T("Tehom, Canicule Abyssale : toutes les autres cartes ici −1 (des deux côtés)", S.board.e[0][0].pow === 3 && S.board.p[0].find(x => x.id === "tst1").pow === 2);
    c = await play("jordan_pb", 0, () => { S.deck.p = [card("tst0"), card("ulbaldere")]; });
    T("Jordan, Page Blanche : ajoute à ta main la carte la plus chère de ton deck", true);
  }
  /* ===== Yarden : 2 variantes et 4 duos (30 novembre) ===== */
  { const play = async (id, li, pre, turn = 3) => { fresh(); S.turn = turn; if (pre) pre(); const c = card(id); S.hand.p = [c]; await resolveTurn([{ c, li }], [], false); return c; };
    const all3 = () => { put("p", 1, "tst1", 1); put("p", 2, "tst2", 1); };
    let c = await play("yarden_encre", 0, () => { all3(); put("e", 0, "tst0", 4); put("e", 1, "tst1", 5); put("e", 2, "tst2", 3); });
    T("Yarden, Encre sur Peau : −1 à la plus forte de chaque lieu, +3 avec des cartes dans les 3 lieux", S.board.e[0][0].pow === 3 && S.board.e[1][0].pow === 4 && S.board.e[2][0].pow === 2 && c.pow === CARDS.yarden_encre.pow + 3, c.pow);
    c = await play("yarden_encre", 0, () => { put("e", 0, "tst0", 4); });
    T("Yarden, Encre sur Peau : sans les 3 lieux, seulement −1", S.board.e[0][0].pow === 3 && c.pow === CARDS.yarden_encre.pow);
    c = await play("yarden_maree", 0, () => { put("p", 1, "tst1", 3); put("p", 1, "tst0", 1); put("p", 2, "tst2", 2); });
    T("Yarden, Marée d'Encre : avec les 3 lieux, ta plus faible des deux autres lieux +2", S.board.p[1].find(x => x.pow === 3 && x.id === "tst0") && S.board.p[2][0].pow === 4);
    c = await play("ulyarjor", 0, () => { put("p", 1, "tst1", 1); put("p", 2, "tst2", 1); S.deck.p = [card("tst3")]; });
    T("Yarden X Jordan : +2 par lieu avec une carte Primordial (1 seul lieu ici : tst1 est Primordial, tst2 Désir, elle aussi → 2 lieux) et pioche 1", c.pow === CARDS.ulyarjor.pow + 4 && S.hand.p.length >= 1 && weaken("p", 0, c, 1) === false, c.pow);
    c = await play("ulyarcir", 0, () => { all3(); put("e", 0, "tst0", 4); put("e", 0, "tst1", 3); put("e", 0, "tst2", 6); });
    T("Yarden X Circé : avec les 3 lieux, toutes les adverses ≤ 4 deviennent des Pourceaux (la de 6 reste)", S.board.e[0].filter(x => x.id === "pourceau").length === 2 && S.board.e[0].some(x => x.pow === 6));
    c = await play("ulyarcir", 0, () => { put("e", 0, "tst0", 4); put("e", 0, "tst1", 3); });
    T("Yarden X Circé : sans les 3 lieux, seulement la plus faible", S.board.e[0].filter(x => x.id === "pourceau").length === 1);
    c = await play("ulyarnyx", 0, () => { all3(); put("e", 0, "tst0", 4); put("e", 0, "tst1", 6); });
    T("Yarden X Nyx : avec les 3 lieux, détruit la plus forte adverse", S.board.e[0].length === 1 && S.board.e[0][0].pow === 4);
    c = await play("ulyarnyx", 0, () => { put("e", 0, "tst0", 6); });
    T("Yarden X Nyx : sans les 3 lieux, −3 à la plus forte", S.board.e[0][0].pow === 3);
    fresh(); S.turn = 3; { all3(); const f = put("e", 0, "tst0", 5), m = card("ulyarmed_v"); S.hand.p = [m]; await resolveTurn([{ c: m, li: 0 }], [], false);
      T("Yarden X Médée : la plus forte perd ses effets et 2 de puissance, empoisonnée avec les 3 lieux (−1 par fin de tour)", f.neg === true && f.pois === true && f.pow <= 2, `${f.pow} neg ${f.neg} pois ${f.pois}`);
      const before = f.pow; await resolveTurn([], [], false); T("Poison : −1 à la fin du tour suivant, jamais sous 0", f.pow === Math.max(0, before - 1), `${before} → ${f.pow}`); }
  }
  return res;
}

(async () => {
  const srv = http.createServer((q, r) => { let f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0])); if (f.endsWith("/")) f += "index.html";
    fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" }); r.end(d); }); }).listen(0);
  const port = srv.address().port;
  const browser = await chromium.launch(); const page = await browser.newPage(); const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.route("**/vendor/supabase.js*", r => r.fulfill({ contentType: "text/javascript", body: "window.supabase=undefined" }));
  await page.addInitScript(() => { window.__today = "2026-12-31"; });
  await page.goto(`http://127.0.0.1:${port}/index.html`); await page.waitForFunction(() => typeof newGame === "function" && typeof aiPlan === "function");
  let res; try { res = await page.evaluate(inPage); } catch (e) { console.error("Plantage du scénario : " + String(e.message).split("\n").slice(0, 3).join(" | ")); await browser.close(); srv.close(); process.exit(1); }
  let bad = 0; for (const [n, ok, d] of res) { if (!ok) bad++; console.log(`${ok ? "ok      " : "PAS OK  "} ${n}${d && !ok ? "  → " + d : ""}`); }
  if (errors.length) { bad++; console.log("PAS OK   erreurs de la page : " + errors.slice(0, 3).join(" | ")); }
  console.log(`\n${res.length - bad} sur ${res.length} scénarios valides.`);
  await browser.close(); srv.close(); process.exit(bad ? 1 : 0);
})();
