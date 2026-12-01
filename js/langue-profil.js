/* Duel d'Helvara : langue, fusions, sauvegarde et classement.
   Extrait d'index.html le 12 octobre 2026 sans aucun changement de code : les fichiers js/ se chargent dans l'ordre d'index.html et partagent la même portée globale. */
/* ======= LANGUE : français par défaut, anglais via cartes-en.js ======= */
const FR={cards:{},locs:{},fac:{},rar:{}};
for(const k in CARDS) FR.cards[k]={n:CARDS[k].name,fx:CARDS[k].fx};
for(const k in LOCS) FR.locs[k]={n:LOCS[k].name,fx:LOCS[k].fx};
for(const k in FAC) FR.fac[k]=FAC[k].n;
for(const k in RAR) FR.rar[k]=RAR[k].n;
let LANG=(()=>{ try{ return localStorage.getItem("helvara-lang")==="en"?"en":"fr"; }catch(e){ return "fr"; } })();
function applyLang(){
  const EN=LANG==="en"&&window.HELVARA_EN, pick=(t,k,fr)=>t&&t[k]!=null?t[k]:fr;
  for(const k in CARDS){ const t=EN&&EN.cards[k]; CARDS[k].name=pick(t,"n",FR.cards[k].n); CARDS[k].fx=pick(t,"fx",FR.cards[k].fx); }
  for(const k in LOCS){ const t=EN&&EN.locs[k]; LOCS[k].name=pick(t,"n",FR.locs[k].n); LOCS[k].fx=pick(t,"fx",FR.locs[k].fx); }
  for(const k in FAC) FAC[k].n=pick(EN&&EN.fac,k,FR.fac[k]);
  for(const k in RAR) RAR[k].n=pick(EN&&EN.rar,k,FR.rar[k]);
  /* tables de l'interface : copie française prise au premier passage */
  const D=LANG==="en"&&window.HELVARA_UI_EN&&window.HELVARA_UI_EN.data;
  if(!FR.data) FR.data={TIERS:[...TIERS],MONTHS:[...MONTHS],QDEF:Object.fromEntries(Object.entries(QDEF).map(([k,q])=>[k,q.t])),
    PACKS:Object.fromEntries(PACKS.map(p=>[p.id,{name:p.name,desc:p.desc}])),SEASON:JSON.parse(JSON.stringify(SEASON)),
    DROPS:Object.fromEntries(DROPS.map(d=>[d.id,d.hint])),ULS:Object.fromEntries(ULS.map(u=>[u.id,u.n]))};
  const F=FR.data;
  TIERS.forEach((_,i)=>TIERS[i]=D?D.TIERS[i]:F.TIERS[i]);
  MONTHS.forEach((_,i)=>MONTHS[i]=D?D.MONTHS[i]:F.MONTHS[i]);
  for(const k in QDEF) QDEF[k].t=pick(D&&D.QDEF,k,F.QDEF[k]);
  for(const p of PACKS){ const t=D&&D.PACKS[p.id]; p.name=pick(t,"name",F.PACKS[p.id].name); p.desc=pick(t,"desc",F.PACKS[p.id].desc); }
  for(const k in SEASON) Object.assign(SEASON[k],F.SEASON[k],D&&D.SEASON[k]||{});
  for(const d of DROPS) d.hint=pick(D&&D.DROPS,d.id,F.DROPS[d.id]);
  for(const u of ULS) u.n=pick(D&&D.ULS,u.id,F.ULS[u.id]);
  document.documentElement.lang=LANG;
}
/* Interface : en anglais, chaque texte affiché passe par le dictionnaire d'interface-en.js */
function trUI(t){
  const U=window.HELVARA_UI_EN; if(LANG!=="en"||!U||!t) return t;
  const m=/^(\s*)([\s\S]*?)(\s*)$/.exec(t), core=m[2].replace(/\s+/g," "); if(!core) return t;
  let r=U.exact[core]; if(r===undefined) for(const [re,f] of U.rules){ const x=core.match(re); if(x){ r=f(...x); break; } }
  return r===undefined?t:(/^[:;,.!?]/.test(r)?"":m[1])+r+m[3]; /* pas d'espace avant la ponctuation en anglais */
}
function translateDOM(root){
  if(LANG!=="en") return;
  const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,{acceptNode:n=>/^(SCRIPT|STYLE|TEXTAREA)$/.test(n.parentNode.nodeName)?2:1});
  const nodes=[]; let n; while(n=w.nextNode()) nodes.push(n);
  for(const t of nodes){ const v=trUI(t.nodeValue); if(v!==t.nodeValue) t.nodeValue=v; }
  root.querySelectorAll("[aria-label],[placeholder],[title]").forEach(e=>{ for(const a of ["aria-label","placeholder","title"]){ const v=e.getAttribute(a); if(v){ const x=trUI(v); if(x!==v) e.setAttribute(a,x); } } });
}
function setLang(l){ LANG=l==="en"?"en":"fr"; try{ localStorage.setItem("helvara-lang",LANG); }catch(e){} applyLang(); }
const POOL = Object.keys(CARDS).filter(k=>!CARDS[k].token);
const STARTER = ["passante","coursier","ishara","felix","veilleur","celeste","colosse","esquille","yarden","izzy","devote","thot"];
const today=()=>window.__today||dayKey();
const REL=id=>!CARDS[id].rel||today()>=CARDS[id].rel;
/* Nouveautés en avant-première (21 novembre) : visibles dans le bac à sable (?date=), sur un appareil où ?apercu=1 a été ouvert
   (gardé sur l'appareil ; ?apercu=0 l'enlève), ou pour tout le monde à partir de leur date. 2099 = date pas encore choisie par Jordan. */
const NOUV={defi:"2026-12-15", tirage:"2026-12-15", chronique:"2026-12-15"};   /* Défi et Tirage : 15 décembre (choix de Jordan, 24 novembre) */
const APERCU=(()=>{ try{ const m=/[?&]apercu=([01])(?=&|$)/.exec(location.search); if(m){ if(m[1]==="1") localStorage.setItem("helvara-apercu","1"); else localStorage.removeItem("helvara-apercu"); } return localStorage.getItem("helvara-apercu")==="1"; }catch(e){ return false; } })();
const nouv=k=>!!window.__sandbox||APERCU||today()>=NOUV[k];
const avail=()=>POOL.filter(REL);
const PACK=(ex)=>POOL.filter(id=>REL(id)&&CARDS[id].r!=="U"&&(!CARDS[id].ex||CARDS[id].ex===ex));
const ULS=[{id:"nike",req:[],fac:"jugement",min:8,n:"8 cartes Jugement, Nike comprise",quest:{k:"jugement",n:50}},{id:"ananke",req:[],fac:"primordial",min:8,n:"8 cartes Primordial, Ananké comprise",quest:{k:"primordial",n:50}},{id:"hedone",req:[],fac:"desir",min:8,n:"8 cartes Désir, Hédoné comprise",quest:{k:"desir",n:50}},{id:"source",req:[],fac:"helvara",min:8,n:"8 cartes Helvara, La Source comprise",quest:{k:"helvara",n:50}},
  /* Ymir et Nammu sont de simples légendaires (décision de Jordan, 30 novembre) : une seule ultra-légendaire de faction par faction pour l'instant */
  {id:"ulya",req:["yarden","apsu"],n:"Yarden Weiss et Apsu"},{id:"ulji",req:[["jordan","jordan_n"],"izzy"],n:"Jordan et Izzy"},
  {id:"ulaph",req:["aphrodite","yarden"],n:"Aphrodite et Yarden Weiss"},{id:"ulcal",req:["calypso",["jordan","jordan_n"]],n:"Calypso et Jordan"},{id:"ulnem",req:["nemesis",["jordan","jordan_n"]],n:"Nemesis et Jordan"},
  {id:"ulcirce",req:["nyx","circe"],n:"Nyx et Circé"},{id:"uloshun",req:["nyx","oshun"],n:"Nyx et Oshun"},
  {id:"ulqetjor",req:["qetesh",["jordan","jordan_n"]],n:"Qetesh et Jordan"},{id:"ulqetyar",req:["qetesh","yarden"],n:"Qetesh et Yarden Weiss"},
  {id:"ulhel",req:["hel","baldur"],n:"Hel et Baldur"},
  {id:"ulpele_r",req:["pele_r",["jordan","jordan_n"]],n:"Pele et Jordan"},{id:"ulqetjor_r",req:["qetesh_r",["jordan","jordan_n"]],n:"Qetesh, Vœu du Premier Jour et Jordan"},
  {id:"ulsomnambule",req:["somnambule","reine_sevelin"],n:"La Somnambule et La Reine"},{id:"ularchiviste",req:["archiviste","patronne"],n:"L'Archiviste et La Patronne"},
  {id:"ananke_r",req:[],fac:"primordial",min:8,n:"8 cartes Primordial, Ananké, Fileuse du Douzième Coup comprise",quest:{k:"anankenoel",n:25}},{id:"ananke_v",req:[],fac:"primordial",min:8,n:"8 cartes Primordial, Ananké, Fil Rouge comprise",quest:{k:"anankev",n:25}},
  {id:"nike_v",req:[],fac:"jugement",min:8,n:"8 cartes Jugement, Nike de la Saint-Valentin comprise",quest:{k:"nikev",n:25}},
  {id:"hedone_v",req:[],fac:"desir",min:8,n:"8 cartes Désir, Hédoné de la Saint-Valentin comprise",quest:{k:"hedonev",n:25}},{id:"hedone_n",req:[],fac:"desir",min:8,n:"8 cartes Désir, Hédoné de Noël comprise",quest:{k:"hedonen",n:25}},{id:"hedone_p",req:[],fac:"desir",min:8,n:"8 cartes Désir, Hédoné de Pâques comprise",quest:{k:"hedonep",n:25}},
  {id:"ananke_p",req:[],fac:"primordial",min:8,n:"8 cartes Primordial, Ananké de Pâques comprise",quest:{k:"anankep",n:25}},{id:"nike_p",req:[],fac:"jugement",min:8,n:"8 cartes Jugement, Nike, Fabergé Impérial comprise",quest:{k:"nikep",n:25}},
  {id:"source_e",req:[],fac:"helvara",min:8,n:"8 cartes Helvara, La Source, Nuit de Canicule comprise",quest:{k:"sourcee",n:25}},{id:"source_h",req:[],fac:"helvara",min:8,n:"8 cartes Helvara, La Source, Solstice d'Hiver comprise",quest:{k:"sourceh",n:25}},
{id:"ulqetjor_v",req:["qetesh_v",["jordan","jordan_n"]],n:"Qetesh de la Saint-Valentin et Jordan"},
  {id:"ulprombia",req:["promethee","bia"],n:"Prométhée et Bia"},{id:"ulheradio",req:["hera","dionysos"],n:"Héra et Dionysos"},{id:"ulposathe",req:["poseidon","athena"],n:"Poséidon et Athéna"},
  {id:"ulnikebia",req:["nike","bia"],n:"Nike et Bia"},{id:"ulmaatset",req:["maat","set"],n:"Mā‘at et Set"},{id:"ulprompan",req:["promethee","pandore"],n:"Prométhée et Pandore"},
  {id:"ulinaere",req:["inanna","ereshkigal"],n:"Inanna et Ereshkigal"},{id:"ulnikejor_v",req:["nike_v",["jordan","jordan_n"]],n:"Nike de la Saint-Valentin et Jordan"},
  {id:"ulaphares",req:["aphrodite","ares"],n:"Aphrodite et Arès"},{id:"ultyphgaia",req:["typhon","gaia"],n:"Typhon et Gaïa"},{id:"ularesathe",req:["ares","athena"],n:"Arès et Athéna"},
  {id:"ulbaldere",req:["baldur","ereshkigal"],n:"Baldur et Ereshkigal"},{id:"ulbaldfrigg",req:["baldur","frigg"],n:"Baldur et Frigg"},{id:"ulsusama",req:["susanoo","amaterasu"],n:"Susanoo et Amaterasu"},
  {id:"ulcircal",req:["circe","calypso"],n:"Circé et Calypso"},{id:"uloshoya",req:["oshun","oya"],n:"Oshun et Oya"},{id:"ulhadper",req:["hades","persephone"],n:"Hadès et Perséphone"},
  {id:"ulyarjor",req:["yarden",["jordan","jordan_n"]],n:"Yarden Weiss et Jordan"},{id:"ulyarcir",req:["yarden","circe"],n:"Yarden Weiss et Circé"},{id:"ulyarnyx",req:["yarden","nyx"],n:"Yarden Weiss et Nyx"},{id:"ulyarmed_v",req:["yarden","medee_v"],n:"Yarden Weiss et Médée, Philtre Mortel"}];
const SHOWN=id=>!CARDS[id].rel||today()>=(CARDS[id].soon||"0000");
const DROPS=[{id:"oct26",rel:"2026-10-01",soon:"0000",hint:"Lilith, Ereshkigal, Psyché, Amaterasu, La Mère de Cendre… et la première ultra-légendaire, Yarden X Apsu."},
  {id:"nov26",rel:"2026-11-01",soon:"2026-10-27",hint:"Nemesis, Anubis, Susanoo, Aphrodite, Médée, la Voleuse du Flon… et trois nouvelles fusions : Aphrodite X Yarden, Calypso X Jordan, Nemesis X Jordan."},
  {id:"nov15",rel:"2026-11-15",soon:"2026-11-10",hint:"Prométhée garde le feu, Pandore ouvre la boîte, Athéna guide ta main, et Styx veille sur ses filles : Bia, et Nike, la première ultra-légendaire de faction. Mā‘at, Apollon et Vesta lui préparent le chemin. Elle se gagne en jouant 50 parties avec 8 cartes Jugement : le Journal des factions compte déjà."},
  {id:"dec26",rel:"2026-12-01",soon:"2026-11-26",hint:"Odin, Thor, Hel, Baldur, Hadès, Poséidon, Circé, Qetesh, les gens de Lausanne… cinq nouvelles fusions, le Domaine du Créateur. Et chez les Jugement : Zeus lance la foudre, Héphaïstos forge ses armes, Tsukuyomi veille sur les siens, Cronos dévore."},
  {id:"dec14",rel:"2026-12-14",soon:"2026-12-09",hint:"Le Pli de l'Étoile s'ouvre pour Noël."},
  {id:"jan1",rel:"2027-01-01",soon:"2026-12-27",hint:"L'Archiviste et la Patronne se retrouvent au Sous-Gare, Ea et Anansi mènent le jeu des ruses, l'Enfant sans École revient chaque tour, Typhon fait payer cher les cartes, Tehom remonte des profondeurs, Fenrir brise ses chaînes… et une nouvelle fusion, L'Archiviste X La Patronne."},
  {id:"jan15",rel:"2027-01-15",soon:"2027-01-10",hint:"Kama revient toujours, Tezcatlipoca absorbe tout ce qui se joue à ses pieds, Éros vise juste, Horus veille, Héraklès change de camp, Lugh lance sa lance et Marduk ne se défausse jamais pour de bon… et Hédoné attire les cartes de l'adversaire."},
  {id:"feb1",rel:"2027-02-01",soon:"2027-01-27",hint:"Nephtys sacrifie sa voisine, Pakhet chasse les petites cartes, Héra devient jalouse, Frigg attire à elle, Xi Wangmu offre la Pêche d'immortalité, Bari Gongju ouvre la voie des défausses, Isis et Rati rappellent les cartes tombées, Loki fait défausser et Anahita copie… et La Source, la nouvelle ultra-légendaire Helvara."},
  {id:"mar1",rel:"2027-03-01",soon:"2027-02-24",hint:"Le Flon chante, la Palud joue, la Couturière protège, la Stratège déplace, Gaïa s'étend, Kali détruit, Hypnos endort, Sun Wukong laisse un Clone, Méduse fige, Osiris rappelle ses morts… et vingt cartes de plus."},
  {id:"mar15",rel:"2027-03-15",soon:"2027-03-10",hint:"Apophis détourne les fins de tour adverses, Èṣù ouvre les carrefours et Hélios file vers la droite."},
  {id:"apr1",rel:"2027-04-01",soon:"2027-03-27",hint:"La Somnambule, la Reine de Sévelin, l'Écolière de Dorigny, la Tatoueuse du Flon, Emiri, l'Artiste, l'Effigie, la Pénitente et la Possédée rejoignent Helvara ; Echidna, Izanami, Rhéa, Jörmungandr et Danu agitent le Primordial… et cinq nouvelles fusions : Prométhée X Bia, Prométhée X Pandore, Nike X Bia, Mā‘at X Set et Aphrodite X Arès."},
  {id:"apr15",rel:"2027-04-15",soon:"2027-04-10",hint:"Nammu fait grandir Helvara, Jordan tourne une Page Blanche… et huit nouvelles fusions : La Somnambule X La Reine, Poséidon X Athéna, Arès X Athéna, Héra X Dionysos, Inanna X Ereshkigal, Baldur X Ereshkigal, Baldur X Frigg et Susanoo X Amaterasu."},
  {id:"may1",rel:"2027-05-01",soon:"2027-04-26",hint:"Benzaiten, Áine, Daji et Baba Yaga tentent l'adversaire, Guanyin guérit, Mago multiplie les reflets, Sìf attend Thor ; Ra, Shango, Thanatos et Yama rendent le Verdict ; Dumuzi, Maui, Yemanja, Namaka, Sedna et Shiva remuent le Primordial."},
  {id:"may15",rel:"2027-05-15",soon:"2027-05-10",hint:"Ymir se brise en cendres, Xiuhcoatl brûle tout sur son passage… et quatre nouvelles fusions : Typhon X Gaïa, Circé X Calypso, Oshun X Oya et Hadès X Perséphone."},
  {id:"jun1",rel:"2027-06-01",soon:"2027-05-27",hint:"Yarden s'associe : Yarden X Jordan, Yarden X Circé et Yarden X Nyx, trois nouveaux duos tracés à l'encre."},
  {id:"jul1",rel:"2027-07-01",soon:"2027-06-26",hint:"La canicule s'abat sur Helvara : La Source, Nuit de Canicule, et Tehom, Canicule Abyssale."}];
/* Notes de mise à jour (la plus récente en premier) : affichées une fois à l'accueil (P.maj = id de la dernière lue), revoyables dans les Réglages.
   Un nouveau joueur ne les voit pas (freshProfile la marque comme lue). Ajouter les textes anglais dans interface-en.js (exact). */
const MAJ=[{id:"2026-11-20",date:"20 novembre 2026",t:"Nouveautés",items:["Chaque faction a maintenant son mot-clé : ⧉ Lien (Helvara), ❦ Tentation (Désir), ⚖ Verdict (Jugement), ⧗ Ère (Primordial). Leur règle est dans l'aide « ? », rubrique « Les effets et le vocabulaire ».", "Lien : Passante d'Ouchy, Veilleur du Sous-gare et Vasseur gagnent +1 de puissance par autre carte Helvara à toi dans leur lieu.", "Tentation : Tlazolteotl inflige le pire de deux maux à l'adversaire : −1 à chaque carte adverse de son lieu, ou +2 pour elle.", "Verdict N : la carte détruit la carte adverse la plus forte de son lieu qui a N de puissance ou moins. Perséphone a Verdict 2, Inanna Verdict 3.", "Ère : la Mouche de la Faille et la Mère de Cendre gagnent +2 de puissance une fois en jeu depuis 2 tours.", "Nike devient l'Élan de la Victoire : 3/3 (au lieu de 3/2), et chaque carte que tu as jouée avant elle ce tour gagne +1 de puissance, en plus de son +2 par carte.", "Lilith ne fait plus changer de camp que les cartes de 5 de puissance ou moins (au lieu de 6).", "Yarden X Apsu : coût 10 (au lieu de 9) et puissance 9 (au lieu de 10). La fusion gagnait près de 9 parties sur 10.", "L'adversaire joue mieux ses cartes qui détruisent ou affaiblissent, et sait enfin se servir d'Apollon et de Vesta.", "Les cartes agrandies ont un encadré en verre dépoli. À l'ouverture d'un paquet, une carte holo affiche enfin son nom et son effet.", "Recharge la page avant de jouer en ligne : les duels ne marchent qu'entre deux joueurs à jour."]},{id:"2026-11-18",date:"18 novembre 2026",t:"Nouveautés",items:["Cinq nouveaux lieux : le Trône de Tiamat, l'Autel du Silence, les Jardins de Désir, les Eaux d'Apsu et le Marché des Ombres. Touche « i » sur un lieu pour lire sa règle.","Serment au Blitz : ±25 CHF (au lieu de ±50), Serment croisé ±50 (au lieu de ±100).","Gains de Serment plafonnés à 150 CHF par jour, duels et Blitz ensemble. Les pertes ne sont pas plafonnées.","Duels en ligne : la recherche d'adversaire a été refaite, elle trouve un joueur bien plus vite. Recharge la page avant de jouer en ligne.","Fin de partie : des conseils plus concrets.","Cartes holo allégées sur les petits téléphones et dans les navigateurs intégrés (Messenger, Instagram…)."]},{id:"2026-10-15",date:"15 octobre 2026",items:["Apsu : le bonus avec Yarden Weiss passe de +6 à +4 de puissance. Yarden X Apsu passe de 12 à 10 de puissance. Le duo gagnait beaucoup plus souvent que toutes les autres cartes, chez les joueurs comme en simulation."]}];
const hasReq=(list,r)=>Array.isArray(r)?r.some(x=>list.includes(x)):list.includes(r);
const ULof=id=>ULS.find(u=>u.id===id);
/* Journal des factions : les ultra-légendaires de faction se gagnent en jouant.
   Une partie compte pour une faction si le deck joué contient au moins 8 cartes de cette faction (IA classée, Blitz, duel ; jamais le tutoriel).
   Nike de la Saint-Valentin : parties jouées avec Nike (ou sa variante) dans le deck pendant la Saint-Valentin. */
const NOEL_Q=["12-01","12-31"]; /* quête d'Ananké, Fileuse du Douzième Coup : tout décembre (Jordan, 24 octobre) */
const VALENTIN=["02-01","02-28"]; /* fenêtre de la Saint-Valentin pour le journal : tout février (Jordan, 15 octobre) */
const PAQUES=["03-14","04-04"]; /* Pâques : de une semaine avant la saison à sa fin (à ajuster par Jordan) */
const CANICULE=["07-01","07-31"]; /* La Source, Nuit de Canicule : tout juillet */
/* Quêtes de variantes de fête (Jordan, 30 novembre) : 25 parties avec la carte de base (ou une de ses variantes) dans le deck pendant la fenêtre. u = variante gagnée, k = compteur du journal, c = personnage */
const VARQ=[{u:"ananke_r",k:"anankenoel",w:NOEL_Q,c:"ananke",label:"Noël · avec Ananké",col:"#9fb4ff",txt:"avec Ananké pendant les fêtes de Noël"},
  {u:"nike_v",k:"nikev",w:VALENTIN,c:"nike",label:"Saint-Valentin · avec Nike",col:"#f2a7c8",txt:"avec Nike pendant la Saint-Valentin"},
  {u:"ananke_v",k:"anankev",w:VALENTIN,c:"ananke",label:"Saint-Valentin · avec Ananké",col:"#f2a7c8",txt:"avec Ananké pendant la Saint-Valentin"},
  {u:"hedone_v",k:"hedonev",w:VALENTIN,c:"hedone",label:"Saint-Valentin · avec Hédoné",col:"#f2a7c8",txt:"avec Hédoné pendant la Saint-Valentin"},
  {u:"hedone_p",k:"hedonep",w:PAQUES,c:"hedone",label:"Pâques · avec Hédoné",col:"#ffd37a",txt:"avec Hédoné pendant les fêtes de Pâques"},
  {u:"ananke_p",k:"anankep",w:PAQUES,c:"ananke",label:"Pâques · avec Ananké",col:"#ffd37a",txt:"avec Ananké pendant les fêtes de Pâques"},
  {u:"nike_p",k:"nikep",w:PAQUES,c:"nike",label:"Pâques · avec Nike",col:"#ffd37a",txt:"avec Nike pendant les fêtes de Pâques"},
  {u:"source_e",k:"sourcee",w:CANICULE,c:"source",label:"Canicule · avec La Source",col:"#ff9f5a",txt:"avec La Source pendant la canicule"},
  {u:"hedone_n",k:"hedonen",w:NOEL_Q,c:"hedone",label:"Noël · avec Hédoné",col:"#9fb4ff",txt:"avec Hédoné pendant les fêtes de Noël"},
  {u:"source_h",k:"sourceh",w:NOEL_Q,c:"source",label:"Solstice · avec La Source",col:"#9fb4ff",txt:"avec La Source pendant le solstice d'hiver"}];
const FJ_KEYS=["helvara","primordial","desir","jugement",...VARQ.map(q=>q.k)], FJ_MIN=8;
const fjGet=k=>(P.fj&&P.fj[k])|0;
function fjCount(deck){
  if(!qLive()||!Array.isArray(deck)) return;
  P.fj=P.fj||{};
  for(const f of Object.keys(FAC)) if(deck.filter(id=>CARDS[id]&&CARDS[id].fac===f).length>=FJ_MIN) P.fj[f]=fjGet(f)+1;
  for(const q of VARQ) if(inWin(q.w)&&deck.some(id=>CARDS[id]&&charOf(id)===q.c)) P.fj[q.k]=fjGet(q.k)+1;
}
/* Une ultra-légendaire de faction se réclame quand sa quête est remplie. Une fusion ne se gagne plus en réunissant ses sources : elle sort des paquets
   (boutique-modes.js, 1 à 5 % par paquet). Seules les fusions que le joueur pouvait déjà réclamer le 12 octobre 2026 (P.ulk, figé au premier chargement) restent réclamables. */
const ulEarned=u=>u.quest?fjGet(u.quest.k)>=u.quest.n:((P.ulk||[]).includes(u.id)&&ulOk(u,P.owned));
/* Une ultra-légendaire de fusion exige ses cartes ; une ultra-légendaire de faction exige assez de cartes de sa faction (elle comprise). */
const ulOk=(u,list)=>u.fac?list.filter(x=>x!==u.id&&CARDS[x]&&CARDS[x].fac===u.fac).length>=u.min-1:u.req.every(r=>hasReq(list,r));
const charOf=id=>CARDS[id].base||id;
const isAnk=c=>charOf(eid(c))==="ananke"; /* Ananké et ses variantes (Nouvel An, Saint-Valentin) : même carte, autre illustration */
const isNike=id=>!!CARDS[id]&&charOf(id)==="nike"; /* Nike et sa variante de la Saint-Valentin (même carte, autre illustration) */
const OCT_REL="2026-10-01";
const ECO = {win:50, draw:20, loss:10, deckSize:12, tuto:100, dup:{D:10,C:10,R:20,E:40,L:80,U:150}};
/* Chance (en % par paquet) qu'un paquet d'édition contienne une fusion ultra-légendaire : un peu plus que le paquet à 300 CHF (pas de garantie, édition courte). */
const UL_SEASON=5;
const PACKS = [
  {id:"brulure", name:"Première Brûlure", img:"images/packs/brulure.webp", price:100, n:12, starter:true,
   desc:"Ton premier deck : 12 cartes différentes, dont 2 épiques, avec une courbe de coûts jouable. Une seule fois."},
  {id:"reflets", name:"Liasse des Reflets", img:"images/pack.webp", price:100, n:3, odds:[["C",70],["R",30]], ul:1,
   desc:"Communes et rares. Pour compléter les bases."},
  {id:"voile", name:"Cachet du Voile", img:"images/packs/voile.webp", price:200, n:3, odds:[["C",50],["R",35],["E",15]], ul:2,
   desc:"Les épiques entrent en jeu."},
  {id:"breche", name:"Brèche du Sceau", img:"images/packs/breche.webp", price:300, n:3, odds:[["C",40],["R",33],["E",20],["L",7]], ul:4, pity:10,
   desc:"Tout peut en sortir, légendaires comprises."},
  {id:"halloween", name:"Pli des Citrouilles", img:"images/packs/halloween.webp", price:250, n:3, odds:[["C",25],["R",35],["E",28],["L",12]], ul:UL_SEASON, win:["10-12","11-02"],
   desc:"Édition d'Halloween. Plus d'épiques et de légendaires que partout ailleurs."},
  {id:"noel", name:"Pli de l'Étoile", img:"images/packs/noel.webp", price:250, n:3, odds:[["C",25],["R",35],["E",28],["L",12]], ul:UL_SEASON, win:["12-14","01-02"],
   desc:"Édition de Noël. Plus d'épiques et de légendaires que partout ailleurs."},
  {id:"nouvelan", name:"Pli du Douzième Coup", img:"images/packs/nouvelan.webp", price:250, n:3, odds:[["C",25],["R",35],["E",28],["L",12]], ul:UL_SEASON, win:["12-31","01-18"],
   desc:"Édition du Nouvel An. Plus d'épiques et de légendaires que partout ailleurs."},
  {id:"valentin", name:"Le Pli d'Amour", img:"images/packs/valentin.webp", price:250, n:3, odds:[["C",25],["R",35],["E",28],["L",12]], ul:UL_SEASON, win:["02-14","02-28"],
   desc:"Édition de la Saint-Valentin. Plus d'épiques et de légendaires que partout ailleurs."},
  {id:"paques", name:"Pli de l'Éclosion", img:"images/packs/paques.webp", price:250, n:3, odds:[["C",25],["R",35],["E",28],["L",12]], ul:UL_SEASON, win:["03-21","04-04"],
   desc:"Édition de Pâques. Plus d'épiques et de légendaires que partout ailleurs."}
];
const md=()=>today().slice(5);
function season(){ for(const id of ["nouvelan","valentin","paques","halloween","noel"]){ /* le Nouvel An prend la main dès le 31 décembre */ const pk=PACKS.find(x=>x.id===id); if(pk&&inWin(pk.win)) return id; } return null; }
const SEASON={
  halloween:{sub:"Nuit des Citrouilles",who:"Joueur d'Helvara · nuit d'Halloween",eyebrow:"Nuit des Citrouilles · jusqu'au 2 novembre",title:"Le voile est mince à Helvara",hint:"Les citrouilles brûlent sur les quais. Le Pli des Citrouilles cache Dame Joanna, et Morrigan, Nyx, Izzy, Yarden, Arès, Nergal et Médée dans leurs versions d'Halloween.",btn:"Ouvrir le Pli des Citrouilles",win:"Victoire sous la lune rousse",lose:"Les morts ont gagné cette nuit"},
  noel:{sub:"Veillée de l'Étoile",who:"Joueur d'Helvara · veillée de Noël",eyebrow:"Veillée de l'Étoile · jusqu'au 2 janvier",title:"La neige tombe sur Helvara",hint:"Les vignes sont blanches et le lac retient son souffle. Le Pli de l'Étoile cache Aphrodite, Sekhmet, Calypso, Apsu, Ereshkigal et Circé dans leurs versions de Noël.",btn:"Ouvrir le Pli de l'Étoile",win:"Victoire sous l'Étoile",lose:"La nuit d'hiver l'emporte"},
  valentin:{sub:"Nuit des Cœurs",who:"Joueur d'Helvara · Saint-Valentin",eyebrow:"Nuit des Cœurs · jusqu'au 28 février",title:"Les roses ont des épines à Helvara",hint:"Les lanternes rougeoient sur le lac. Le Pli d'Amour cache Qetesh, Circé, Ereshkigal, Hel, Éos, Calypso et Kitsune dans leurs versions de la Saint-Valentin, et deux fusions avec Jordan.",btn:"Ouvrir le Pli d'Amour",win:"Victoire sous les roses",lose:"Le cœur se brise"},
  paques:{sub:"Veillée de l'Éclosion",who:"Joueur d'Helvara · Pâques",eyebrow:"Veillée de l'Éclosion · jusqu'au 4 avril",title:"Les œufs s'ouvrent sur Helvara",hint:"Les branches fleurissent au-dessus du lac. Le Pli de l'Éclosion cache Apophis, Œuf de Malheur.",btn:"Ouvrir le Pli de l'Éclosion",win:"Victoire à l'éclosion",lose:"L'œuf s'est brisé"},
  nouvelan:{sub:"Nuit du Douzième Coup",who:"Joueur d'Helvara · nuit du Réveillon",eyebrow:"Nuit du Douzième Coup · jusqu'au 18 janvier",title:"Minuit sonne sur Helvara",hint:"La cathédrale compte les coups et les morts écoutent. Le Pli du Douzième Coup cache Hel, Éos, Pele, Qetesh, Aphrodite et Arès dans leurs versions du Réveillon.",btn:"Ouvrir le Pli du Douzième Coup",win:"Victoire au dernier coup",lose:"L'année est partie sans toi"}
};
function inWin(w){ if(!w) return true; const d=md(); return w[0]<=w[1]?(d>=w[0]&&d<=w[1]):(d>=w[0]||d<=w[1]); }
function frDate(m){ const [mm,dd]=m.split("-"); return LANG==="en"?`${MONTHS[+mm-1]} ${+dd}`:`${+dd===1?"1er":+dd} ${MONTHS[+mm-1]}`; }
function soonWin(w){ if(!w||inWin(w)) return false; const y=+today().slice(0,4); let s=new Date(y,+w[0].slice(0,2)-1,+w[0].slice(3)); const t=new Date(today()); if(s<t) s=new Date(y+1,s.getMonth(),s.getDate()); return (s-t)/864e5<=14; }
const TIERS=["Passant","Initié","Agent","Élu","Héraut","Avatar","Divinité d'Helvara"];
/* Divisions par palier : 3, sauf Héraut et Avatar (5). START = premier niveau de chaque palier, c'est aussi son plancher. */
const DIV=[3,3,3,3,5,5,1], START=[0,3,6,9,12,17,22];
const MAXLV=22, RVAL={D:0,C:1,R:2,E:3,L:4,U:5};
const tierOf=lv=>{ let t=0; while(t<6&&lv>=START[t+1]) t++; return t; };
const isFloor=lv=>lv===START[tierOf(lv)];
const maxSt=lv=>{ const t=tierOf(lv); return t<2?3:t<4?4:5; };
const ROMAN=["I","II","III","IV","V"];
const rankName=lv=>{ const t=tierOf(lv); return t===6?TIERS[6]:`${TIERS[t]} ${ROMAN[DIV[t]-1-(lv-START[t])]}`; };
/* Anciennes sauvegardes (3 divisions partout, 18 niveaux) : même rang, nouvelle échelle */
const migrateLv=lv=>lv<12?lv:lv<15?12+(lv-12)*2:lv<18?17+(lv-15)*2:22;
const MONTHS=["janvier","février","mars","avril","mai","juin","juillet","août","septembre","octobre","novembre","décembre"];
function seasonKey(d=new Date()){ return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0"); }
function seasonLabel(){ const d=new Date(); const m=MONTHS[d.getMonth()]; return LANG==="en"?`${m} season`:`Saison ${/^[aeiouy]/.test(m)?"d'":"de "}${m}`; }
function daysLeft(){ const d=new Date(); return Math.max(1,Math.ceil((new Date(d.getFullYear(),d.getMonth()+1,1)-d)/864e5)); }
const QDEF={
  play3:{t:"Joue 3 parties",n:3,r:50,small:1},
  cards12:{t:"Pose 12 cartes",n:12,r:50,small:1},
  loc15:{t:"Remporte un lieu avec 15 de puissance ou plus",n:1,r:50,small:1},
  win3:{t:"Gagne 3 parties",n:3,r:100},
  sweep:{t:"Remporte les 3 lieux dans une même partie",n:1,r:100},
  kill4:{t:"Détruis ou efface 4 cartes adverses",n:4,r:100},
  power40:{t:"Finis une partie avec 40 de puissance totale ou plus",n:1,r:100},
  cheap5:{t:"Pose 5 cartes de coût 1 ou 2",n:5,r:50,small:1},
  helv4:{t:"Pose 4 cartes Helvara",n:4,r:50,small:1},
  move2:{t:"Déplace 2 cartes",n:2,r:50,small:1},
  disc3:{t:"Défausse 3 cartes",n:3,r:50,small:1},
  six6:{t:"Joue une carte de coût 6 au tour 6",n:1,r:50,small:1},
  oath:{t:"Tiens un Serment",n:1,r:100},
  fusion:{t:"Joue une ultra-légendaire",n:1,r:100},
  blitz1:{t:"Gagne une partie de Blitz",n:1,r:100},
  facwin:{t:"Gagne une partie avec au moins 6 cartes {f} dans ton deck",n:1,r:100},
  charwin:{t:"Gagne une partie avec {c} en jeu",n:1,r:100}
};
/* Quête de la semaine (du lundi au dimanche) */
const WQ={t:"Gagne 15 parties cette semaine",n:15,r:250};
function dayKey(d=new Date()){ return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0"); }
function hoursToReset(){ const d=new Date(); return Math.max(1,Math.ceil((new Date(d.getFullYear(),d.getMonth(),d.getDate()+1)-d)/36e5)); }
const RETIRED = ["mouette","pickpocket","guetteuse","serveuse","contrebandier","sentinelle","pretre","archiviste","ombre","garde","heraut","gardien"];

/* ======= SAUVEGARDE ======= */
const HIST_MAX=20;
const SAVE_KEY = "duel-helvara-save-v1", OWNER_KEY = "duel-helvara-save-owner";
function freshProfile(){ return {ld:"", name:"Voyageur "+(1000+Math.floor(Math.random()*9000)), rv:2, chf:0, w:0, l:0, d:0, owned:[], deck:[], sfx:true, music:true, vm:35, vs:100, cine:true, cd:{day:"",id:"",got:false}, rps:[], cadres:true, fan:[], avatar:null, tuto:false, starter:false, lv:0, st:0, streak:0, best:0, season:seasonKey(), sw:0, sl:0, sd:0, dw:0, dl:0, dd:0, oathK:0, oathB:0, oathS:0, oathMax:0, dis:[], bz:{day:"",used:false,run:null}, ch:{run:null,paid:0,done:0,title:false}, decks:defDecks(), di:0, hist:[], sb:{day:"",ids:[]}, maj:MAJ[0].id}; }
let migratedNote="";
const COVERS=["primordial","desir","jugement","helvara"];
function defDecks(){ return COVERS.map((c,i)=>({name:`Deck ${i+1}`,cover:c,cards:[]})); }
function cleanDecks(arr,owned,deck){ const d=defDecks();
  if(Array.isArray(arr)) arr.slice(0,4).forEach((x,i)=>{ if(!x||typeof x!=="object") return; d[i].name=typeof x.name==="string"&&x.name.trim()?x.name.trim().slice(0,20):d[i].name; d[i].cover=COVERS.includes(x.cover)?x.cover:d[i].cover; d[i].cards=[...new Set(Array.isArray(x.cards)?x.cards:[])].filter(id=>owned.includes(id)).slice(0,ECO.deckSize); });
  else d[0].cards=[...deck];
  return d; }
/* historique : 20 parties, avec le détail par lieu, le deck, le gain et (contre l'IA) le rang atteint */
/* Statistiques anonymes de cartes : pour chaque carte que tu as jouée, le résultat de la partie, le mode et le lieu.
   Ni identifiant de compte ni pseudo ne partent avec (voir la page de confidentialité). Pas pour le tutoriel ni les reprises de duel. */
function statsSend(mode,res){
  if(!qLive()||!lbDb||!lbDb.stats||!S||!Array.isArray(S.played)||!S.played.length) return;
  const m=mode==="Blitz"?"blitz":mode==="Duel"?"duel":"ia"; const r=res==="win"||res==="lose"||res==="draw"?res:null; if(!r) return;
  lbDb.stats(m,r,S.played.slice(0,20),S.mp?"humain":"ia").catch(()=>{});   /* adversaire : humain (duel en ligne) ou IA (partie classique, Blitz) */
}
function pushHist(mode,res,opp,pw,ew,x={}){
  statsSend(mode,res);
  fjCount(S&&S.blitz&&P.bz&&P.bz.run?P.bz.run.deck:P.deck);
  const locs=S&&S.locs?S.locs.map((L,li)=>({id:L.id,p:total("p",li),e:total("e",li),w:leader(li)})):[];
  const cards=S&&S.blitz&&P.bz&&P.bz.run?P.bz.run.deck:P.deck;
  P.hist=[{mode,res,opp,sc:`${pw}–${ew}`,t:Date.now(),deck:mode==="Blitz"?"Deck de Blitz":(P.decks&&P.decks[P.di]?P.decks[P.di].name:""),
    locs,cards:[...(cards||[])].slice(0,12),gain:x.gain|0,pt:locs.reduce((a,l)=>a+l.p,0),et:locs.reduce((a,l)=>a+l.e,0),lv:x.lv==null?null:x.lv},...(P.hist||[])].slice(0,HIST_MAX);
}
/* Replays : on ne garde que des identifiants de cartes et de lieux connus, des nombres bornés, 3 parties au plus */
function cleanRps(a){
  if(!Array.isArray(a)) return [];
  const ids=l=>Array.isArray(l)?l.filter(x=>typeof x==="string"&&CARDS[x]).slice(0,40):[];
  const plays=l=>Array.isArray(l)?l.filter(x=>Array.isArray(x)&&typeof x[0]==="string"&&CARDS[x[0]]&&(x[1]|0)>=0&&(x[1]|0)<=2).slice(0,12).map(x=>[x[0],x[1]|0]):[];
  return a.filter(r=>r&&typeof r==="object"&&Array.isArray(r.locs)&&r.locs.length===3&&r.locs.every(l=>typeof l==="string"&&LOCS[l])&&Array.isArray(r.turns)&&r.turns.length===6&&Number.isFinite(+r.seed)&&Number(r.t)>0).slice(0,3).map(r=>({
    v:String(r.v||"").slice(0,20), seed:(+r.seed)|0, t:Number(r.t), locs:r.locs.slice(), feat:(typeof r.feat==="string"&&LOCS[r.feat])?r.feat:null,
    dp:ids(r.dp), de:ids(r.de), fac:FAC[r.fac]?r.fac:"helvara", tier:Math.min(6,Math.max(0,r.tier|0)),
    turns:r.turns.map(t=>({p:plays(t&&t.p),e:plays(t&&t.e)})),
    fin:Array.isArray(r.fin)&&r.fin.length===3?r.fin.map(x=>[Math.max(-999,Math.min(999,(x&&x[0])|0)),Math.max(-999,Math.min(999,(x&&x[1])|0))]):null}))
    .filter(r=>r.dp.length>=12&&r.de.length>=12);
}
function cleanHist(h){
  const n=(v,max)=>Math.min(max,Math.max(0,Number(v)|0));
  const o={mode:String(h.mode||"").slice(0,12),res:h.res,opp:String(h.opp||"").slice(0,48),sc:String(h.sc||"").slice(0,12),t:Number(h.t)||0,deck:String(h.deck||"").slice(0,20)};
  if(Array.isArray(h.locs)) o.locs=h.locs.filter(l=>l&&typeof l.id==="string"&&LOCS[l.id]).slice(0,3).map(l=>({id:l.id,p:Math.max(-999,Math.min(999,Number(l.p)|0)),e:Math.max(-999,Math.min(999,Number(l.e)|0)),w:l.w==="p"||l.w==="e"?l.w:null}));
  if(Array.isArray(h.cards)) o.cards=h.cards.filter(id=>typeof id==="string"&&POOL.includes(id)).slice(0,12);
  o.gain=n(h.gain,9999); o.pt=n(h.pt,9999); o.et=n(h.et,9999); o.lv=h.lv==null?null:n(h.lv,MAXLV);
  return o;
}
function cleanBz(b){ if(!b||typeof b!=="object") return {day:"",used:false,run:null};
  const ok=a=>Array.isArray(a)?a.filter(id=>POOL.includes(id)&&CARDS[id].r!=="U"):[];
  const r=b.run&&typeof b.run==="object"?{deck:ok(b.run.deck).slice(0,12),opts:ok(b.run.opts).slice(0,4),wins:Math.min(3,Math.max(0,b.run.wins|0)),over:!!b.run.over,gain:Math.max(0,b.run.gain|0),oath:Math.max(-9999,Math.min(9999,b.run.oath|0))}:null;
  return {day:typeof b.day==="string"?b.day:"",used:!!b.used,run:r}; }
/* Chronique (24 novembre) : progression, deck figé au départ (cartes possédées), CHF déjà reçus par match, titre */
function cleanCh(c){ if(!c||typeof c!=="object") return {run:null,paid:0,done:0,title:false};
  const r=c.run&&typeof c.run==="object"&&Array.isArray(c.run.deck)?{step:Math.min(3,Math.max(0,c.run.step|0)),deck:c.run.deck.filter(id=>typeof id==="string"&&POOL.includes(id)).slice(0,12),over:!!c.run.over,tries:Math.min(9999,Math.max(0,c.run.tries|0))}:null;
  return {run:r&&r.deck.length===12?r:null,paid:Math.min(3,Math.max(0,c.paid|0)),done:Math.min(99999,Math.max(0,c.done|0)),title:!!c.title}; }
function clean(p){
  const f=freshProfile(); if(!p||typeof p!=="object") return f;
  const num=(v,d)=>Number.isFinite(v)&&v>=0?Math.floor(v):d;
  const rawOwned=Array.isArray(p.owned)?p.owned:[];
  const retired=rawOwned.filter(id=>RETIRED.includes(id)).length;
  const owned=[...new Set(rawOwned.filter(id=>POOL.includes(id)))];
  const deck=[...new Set(Array.isArray(p.deck)?p.deck:[])].filter(id=>owned.includes(id)).slice(0,ECO.deckSize);
  const out={at:num(p.at,0), name:(typeof p.name==="string"&&p.name.trim()?p.name.trim().slice(0,24):f.name), chf:num(p.chf,f.chf)+retired*25, w:num(p.w,0), l:num(p.l,0), d:num(p.d,0), owned, deck, sfx:p.sfx!==false,
    lv:Math.min(MAXLV,p.rv===2?num(p.lv,0):migrateLv(num(p.lv,0))), st:num(p.st,0), streak:num(p.streak,0), best:Math.min(MAXLV,p.rv===2?num(p.best,0):migrateLv(num(p.best,0))), rv:2,
    season:(typeof p.season==="string"&&/^\d{4}-\d{2}$/.test(p.season))?p.season:seasonKey(), sw:num(p.sw,0), sl:num(p.sl,0), sd:num(p.sd,0),
    tuto:p.tuto===undefined?true:!!p.tuto, starter:!!p.starter, avatar:(POOL.includes(p.avatar)?p.avatar:null), music:p.music!==false, vm:Math.min(100,num(p.vm,35)), vs:Math.min(100,num(p.vs,100)), cine:p.cine!==false, cadres:p.cadres!==false, dis:(Array.isArray(p.dis)?p.dis.filter(x=>typeof x==="string").slice(0,20):[]), dw:num(p.dw,0), dl:num(p.dl,0), dd:num(p.dd,0), oathK:Math.min(99999,num(p.oathK,0)), oathB:Math.min(99999,num(p.oathB,0)), oathS:Math.min(99999,num(p.oathS,0)), oathMax:Math.min(99999,num(p.oathMax,0)), od:(p.od&&typeof p.od.d==="string")?{d:p.od.d.slice(0,10),g:Math.min(9999,num(p.od.g,0))}:{d:"",g:0}, fan:(Array.isArray(p.fan)?p.fan.filter(id=>POOL.includes(id)).slice(0,3):[]),
    ld:(typeof p.ld==="string"?p.ld.slice(0,10):""), dy:(p.dy&&typeof p.dy.d==="string"&&/^\d{4}-\d\d-\d\d$/.test(p.dy.d))?{d:p.dy.d,res:["win","lose","draw","abandon"].includes(p.dy.res)?p.dy.res:"abandon",w:(Array.isArray(p.dy.w)?p.dy.w.slice(0,3).map(x=>x==="p"||x==="e"?x:""):[]),oath:["kept","broken"].includes(p.dy.oath)?p.dy.oath:"",pc:(typeof p.dy.pc==="string"?p.dy.pc.slice(0,20):""),run:cleanDyRun(p.dy.run)}:null, dyw:Math.min(99999,num(p.dyw,0)), dys:Math.min(99999,num(p.dys,0)), dyl:(typeof p.dyl==="string"?p.dyl.slice(0,10):""), bz:cleanBz(p.bz), ch:cleanCh(p.ch), sb:(p.sb&&typeof p.sb.day==="string"&&Array.isArray(p.sb.ids))?{day:p.sb.day,ids:p.sb.ids.filter(x=>typeof x==="string").slice(0,3)}:{day:"",ids:[]}, hist:(Array.isArray(p.hist)?p.hist.filter(h=>h&&typeof h==="object"&&["win","lose","draw"].includes(h.res)).slice(0,HIST_MAX).map(cleanHist):[]), decks:cleanDecks(p.decks,owned,deck), di:Math.min(3,Math.max(0,p.di|0)),
    rps:cleanRps(p.rps),
    cd:(p.cd&&typeof p.cd.day==="string"&&typeof p.cd.id==="string"&&CARDS[p.cd.id])?{day:p.cd.day.slice(0,10),id:p.cd.id,got:!!p.cd.got}:{day:"",id:"",got:false},
    daily:(p.daily&&typeof p.daily.day==="string")?{day:p.daily.day.slice(0,10),n:Math.min(7,num(p.daily.n,0))}:{day:"",n:0},
    q:(p.q&&typeof p.q.day==="string"&&Array.isArray(p.q.list))?{day:p.q.day,rr:!!p.q.rr,list:p.q.list.filter(x=>x&&QDEF[x.id]).slice(0,2).map(x=>({id:x.id,p:Math.min(QDEF[x.id].n,num(x.p,0)),c:!!x.c,...(typeof x.x==="string"?{x:x.x.slice(0,24)}:{})}))}:null,
    fj:Object.fromEntries(FJ_KEYS.map(k=>[k,Math.min(9999,num(p.fj&&p.fj[k],0))])),
    pity:Math.min(99,num(p.pity,0)), maj:(typeof p.maj==="string"?p.maj.slice(0,20):""),
    ulk:Array.isArray(p.ulk)?p.ulk.filter(id=>ULof(id)&&!ULof(id).quest):ULS.filter(u=>!u.quest&&!u.fac&&u.req.length&&REL(u.id)&&!owned.includes(u.id)&&u.req.every(r=>hasReq(owned,r))).map(u=>u.id),
    wq:(p.wq&&typeof p.wq.wk==="string")?{wk:p.wq.wk.slice(0,10),p:Math.min(WQ.n,num(p.wq.p,0)),c:!!p.wq.c}:null};
  out.deck=[...out.decks[out.di].cards];
  if(retired){ out._migrated=true; migratedNote=`Nouvelle collection : ${retired} carte${retired>1?"s":""} provisoire${retired>1?"s":""} remboursée${retired>1?"s":""} (+${retired*25} CHF).`; }
  return out;
}
function lsRead(){ try{ return JSON.parse(localStorage.getItem(SAVE_KEY)); }catch(e){ return null; } }
function lsWrite(){ if(window.__wiped) return; try{ localStorage.setItem(SAVE_KEY, JSON.stringify(dataOf())); }catch(e){} }
/* Défi du jour en cours : coups des tours déjà joués (identifiants de cartes connus, lieux 0 à 2), Serments ; de quoi reprendre après un rechargement */
function cleanDyRun(r){
  if(!r||typeof r!=="object"||!Array.isArray(r.turns)) return null;
  const pl=l=>Array.isArray(l)?l.filter(x=>Array.isArray(x)&&typeof x[0]==="string"&&CARDS[x[0]]&&(x[1]|0)>=0&&(x[1]|0)<=2).slice(0,12).map(x=>[x[0],x[1]|0]):[];
  const li=v=>Number.isInteger(v)&&v>=0&&v<=2, oa=o=>o&&Number.isInteger(o.t)&&o.t>=1&&o.t<=6&&li(o.li)?{t:o.t,li:o.li}:null;
  return {v:typeof r.v==="string"?r.v.slice(0,20):"",turns:r.turns.slice(0,6).map(t=>({p:pl(t&&t.p),e:pl(t&&t.e),sw:t&&Array.isArray(t.sw)&&li(t.sw[0])&&li(t.sw[1])?[t.sw[0],t.sw[1]]:null})),op:oa(r.op),oe:oa(r.oe)};
}
function dataOf(){ const {_migrated,...d}=P; return d; }
let seasonNote="";
function checkSeason(){
  const k=seasonKey(); if(P.season===k) return false;
  const endTier=tierOf(P.best), reward=25*(endTier+1), newLv=START[Math.max(0,tierOf(P.lv)-3)];
  seasonNote=`Nouvelle saison ! Tu as fini au rang ${rankName(P.best)} (+${reward} CHF) et tu reprends à ${rankName(newLv)}.`;
  P.chf+=reward; P.lv=newLv; P.st=0; P.streak=0; P.best=newLv; P.sw=0; P.sl=0; P.sd=0; P.season=k;
  return true;
}
/* Carte du jour (Jordan, 25 octobre) : une carte de ta collection tirée chaque jour (la même toute la journée) ; la jouer dans une vraie partie rapporte +10 CHF, une fois par jour */
const CD_GAIN=10;
function cardOfDay(){
  const t=today(); if(!P.cd) P.cd={day:"",id:"",got:false};
  if(P.cd.day===t&&P.cd.id&&CARDS[P.cd.id]) return P.cd.id;
  const pool=P.owned.filter(id=>CARDS[id]&&!CARDS[id].token&&REL(id)).sort(); if(!pool.length) return null;
  const rnd=mulberry(hashStr(t+"|"+(lbUid||"local")+"|cd")); P.cd={day:t,id:pool[Math.floor(rnd()*pool.length)],got:false}; save(); return P.cd.id; }
function cardOfDayPlayed(mine){
  if(!P.cd||P.cd.got||P.cd.day!==today()||quiet||(S&&(S.tut||(S.mp&&S.mp.replaying)))) return;
  if(!mine.some(x=>x.c.id===P.cd.id)) return;
  P.cd.got=true; P.chf+=CD_GAIN; save(); log(`Carte du jour jouée : +${CD_GAIN} CHF`); sfx("buff"); }
let dailyNote="";
function claimDaily(){
  const t=today(), d=P.daily||{day:"",n:0}; if(d.day===t) return;
  const y=new Date(); y.setDate(y.getDate()-1);
  const n=d.day===dayKey(y)?(d.n%7)+1:1, gain=n===7?50:20;
  P.daily={day:t,n}; P.chf+=gain; save();
  dailyNote=n===7?`7e jour d'affilée : +${gain} CHF !`:`Connexion du jour : +${gain} CHF (jour ${n} sur 7, le 7e rapporte 50 CHF).`;
}
/* Une quête n'est proposée que si le joueur a de quoi la remplir */
const QMOVERS=["hermes","eris","susanoo","set","heimdall"], QDISC=["mendiant","melinoe","odin","lipdentelle","dionysos","morrigan_h"], QCHARS=["yarden","jordan","izzy","apsu"];
const qFacs=()=>Object.keys(FAC).filter(f=>P.owned.filter(id=>CARDS[id]&&CARDS[id].fac===f).length>=6);
const qChars=()=>QCHARS.filter(ch=>P.owned.some(id=>CARDS[id]&&charOf(id)===ch));
/* Déblocage du Blitz (Jordan, 16 novembre) : après 10 parties terminées (partie classée + duels ; ni le tutoriel ni le Blitz ne comptent).
   Aucun compteur ajouté au profil : on additionne ceux qui existent. Le bac à sable (?date=) a tout débloqué. */
const BLITZ_UNLOCK=10;
const gamesPlayed=()=>(P.w|0)+(P.l|0)+(P.d|0)+(P.dw|0)+(P.dl|0)+(P.dd|0);
const blitzLeft=()=>window.__sandbox?0:Math.max(0,BLITZ_UNLOCK-gamesPlayed());
const QOK={helv4:()=>P.owned.filter(id=>CARDS[id]&&CARDS[id].fac==="helvara").length>=4, move2:()=>P.owned.some(id=>CARDS[id]&&QMOVERS.includes(charOf(id))),
  disc3:()=>P.owned.some(id=>QDISC.includes(id)), six6:()=>P.owned.some(id=>CARDS[id]&&CARDS[id].cost>=6), fusion:()=>P.owned.some(id=>CARDS[id]&&CARDS[id].r==="U"),
  blitz1:()=>!!P.starter&&blitzLeft()===0, facwin:()=>qFacs().length>0, charwin:()=>qChars().length>0};
const qOk=id=>!QOK[id]||QOK[id]();
function mkQuest(id,seed){ const q={id,p:0,c:false};
  if(id==="facwin"){ const f=qFacs(); q.x=f[seed%f.length]; } if(id==="charwin"){ const ch=qChars(); q.x=ch[seed%ch.length]; } return q; }
const qText=q=>QDEF[q.id].t.replace("{f}",q.x&&FAC[q.x]?FAC[q.x].n:"").replace("{c}",q.x&&CARDS[q.x]?CARDS[q.x].name:"");
/* Tirage du jour : même quêtes pour tout le monde un jour donné (selon la collection), mais vraiment mélangées d'un jour à l'autre.
   L'ancien calcul (s*31 + caractère) n'avançait que de 1 par jour : la grande quête et son personnage restaient les mêmes une semaine
   (« Gagne avec Apsu » 3 jours de suite, signalé par Jordan le 17 octobre). Une quête d'hier n'est pas reprise le lendemain. */
/* Lieu à l'honneur (22 octobre 2026, Jordan) : le samedi et le dimanche, un même lieu, tiré par le jour (donc le même pour tout le monde), est présent dans toutes les parties :
   contre l'IA, Blitz et duels (l'hôte du duel choisit les lieux, l'invité les reçoit). +25 CHF à la fin de la première partie du jour contre l'IA (victoire ou non), une fois par jour (P.ld). */
const FEATURE_CHF=25;
const featureOn=()=>{ const d=new Date(today()+"T12:00:00").getDay(); return d===0||d===6; };
const featureLoc=()=>{ if(!featureOn()) return null; const pool=locPool(); return pool.length?pool[qHash(today()+"|lieu")%pool.length]:null; };
const qHash=str=>{ let h=2166136261; for(const ch of str){ h^=ch.charCodeAt(0); h=Math.imul(h,16777619); } h^=h>>>15; h=Math.imul(h,0x85ebca6b); h^=h>>>13; h=Math.imul(h,0xc2b2ae35); h^=h>>>16; return h>>>0; };
function qDraw(k){
  const sm=Object.keys(QDEF).filter(id=>QDEF[id].small&&qOk(id)), bg=Object.keys(QDEF).filter(id=>!QDEF[id].small&&qOk(id));
  return {sm, bg, a:qHash(k+"|petite")%sm.length, b:qHash(k+"|grande")%bg.length, x:qHash(k+"|cible")};
}
/* Quêtes retenues pour le jour k : le tirage du jour, décalé d'un cran s'il retombe sur celles retenues la veille (calcul limité à 7 jours en arrière) */
function qPick(k,depth=7){
  const d=qDraw(k); if(depth<=0) return d;
  const y=new Date(k+"T12:00:00"); y.setDate(y.getDate()-1); const p=qPick(dayKey(y),depth-1);
  if(d.sm.length>1&&d.sm[d.a]===p.sm[p.a]) d.a=(d.a+1)%d.sm.length;
  if(d.bg.length>1&&d.bg[d.b]===p.bg[p.b]) d.b=(d.b+1)%d.bg.length;
  return d;
}
function ensureQuests(k=dayKey()){
  if(P.q&&P.q.day===k&&P.q.list.length===2) return false;
  const d=qPick(k);
  P.q={day:k,rr:false,list:[mkQuest(d.sm[d.a],d.x),mkQuest(d.bg[d.b],d.x)]};
  return true;
}
function weekKey(){ const d=new Date(today()+"T12:00:00"); d.setDate(d.getDate()-(d.getDay()+6)%7); return dayKey(d); }
function ensureWeek(){ const k=weekKey(); if(P.wq&&P.wq.wk===k) return false; P.wq={wk:k,p:0,c:false}; return true; }
function qProg(id,n=1){ if(!P.q||n<=0) return; for(const q of P.q.list) if(q.id===id&&!q.c) q.p=Math.min(QDEF[id].n,q.p+n); }
/* Hors tutoriel, hors simulation de l'IA et hors reprise d'un duel en ligne */
const qLive=()=>!!(P.q&&S&&!S.tut&&!S.rp&&!quiet&&!(S.mp&&S.mp.replaying));
/* Fin de partie gagnée : faction, personnage, Blitz, quête de la semaine */
function qEnd(res,blitz){
  if(res!=="win") return; const dk=(blitz&&P.bz&&P.bz.run)?P.bz.run.deck:P.deck;
  for(const q of P.q.list){ if(q.c) continue;
    if(q.id==="facwin"&&dk.filter(id=>CARDS[id]&&CARDS[id].fac===q.x).length>=6) q.p=1;
    if(q.id==="charwin"&&S.board.p.some(col=>col.some(c=>c.rev&&charOf(c.id)===q.x))) q.p=1; }
  if(blitz) qProg("blitz1");
  ensureWeek(); if(!P.wq.c) P.wq.p=Math.min(WQ.n,P.wq.p+1);
}
let P = clean(lsRead());
{ const a=checkSeason(), b=ensureQuests(), c=ensureWeek(); if(a||b||c) lsWrite(); }
let packOpen=null, gz=null, lpTimer=null, lpFired=false;
let storeReady=false, tutoStep=-1, hlStarter=false, packFocus=null, avPick=false, zoomId=null, fanPick=null;
const rankIcon=(lv,cls="")=>`<img class="rkicon ${cls}" src="images/rangs/${tierOf(lv)}.webp?v=2" alt="${TIERS[tierOf(lv)]}">`;
function avatarHTML(cls=""){ const a=P.avatar&&P.owned.includes(P.avatar)?P.avatar:null; return a?`<span class="avatar ${cls}" style="background-image:url('images/avatars/${a}.webp?v=8')"></span>`:`<span class="avatar ${cls} empty">${esc(P.name.charAt(0).toUpperCase())}</span>`; }
let dbDoc=null, store="local", writing=false, again=false, saveTimer=null, lastPack=null;
/* P.at : heure de la dernière modification. Au chargement, la sauvegarde locale l'emporte sur celle du compte
   si elle est plus récente et appartient au même joueur (OWNER_KEY) : un envoi raté (réseau, téléphone en veille)
   ne fait plus perdre un achat quand la page est rechargée. Un envoi raté est retenté, et envoyé tout de suite quand la page se cache. */
let dirty=false, retryMs=3000;
/* Pastille « Sauvegarde » (hors de #app, donc jamais effacée par render()) : « Sauvegarde… » si l'envoi dure,
   « Sauvegardé ✓ » 2 s après un envoi réussi, « Envoi en attente… » tant qu'un envoi a échoué (il est retenté). */
let syncEl=null, syncT=null, syncSlow=null;
function syncShow(kind){
  clearTimeout(syncT);
  if(!kind){ if(syncEl) syncEl.className="syncb"; return; }
  if(!syncEl){ syncEl=document.createElement("div"); syncEl.setAttribute("role","status"); syncEl.setAttribute("aria-live","polite"); document.body.appendChild(syncEl); }
  const txt={wait:"Sauvegarde…",ok:"Sauvegardé ✓",fail:"Envoi en attente… (retenté)"}[kind];
  syncEl.textContent=trUI(txt); syncEl.className="syncb on "+kind;
  if(kind==="ok") syncT=setTimeout(()=>syncShow(null),2000);
}
let lastSaveAt=0;
function lastSaveText(){
  if(!dbDoc) return "Dernière sauvegarde : sur cet appareil seulement";
  if(dirty||writing) return "Dernière sauvegarde : envoi en cours…";
  if(!lastSaveAt) return "Dernière sauvegarde : aucune depuis l'ouverture";
  const s=Math.max(0,Math.round((Date.now()-lastSaveAt)/1000));
  return s<5?"Dernière sauvegarde : à l'instant":s<60?`Dernière sauvegarde : il y a ${s} s`:`Dernière sauvegarde : il y a ${Math.round(s/60)} min`;
}
function syncLine(){ const el=document.getElementById("synclast"); if(el) el.textContent=trUI(lastSaveText()); }
setInterval(syncLine,3000);
function save(){ if(window.__wiped) return; if(P.decks&&P.decks[P.di]) P.decks[P.di].cards=[...P.deck]; P.at=Date.now(); lsWrite(); dirty=true; clearTimeout(saveTimer); saveTimer=setTimeout(flush,500); }
/* ======= SYNCHRONISATION ENTRE APPAREILS (1er décembre) =======
   Avant : la sauvegarde la plus récente gagnait, sans regarder son contenu. Un PC resté sur de vieux chiffres pouvait donc
   écraser les parties jouées sur le téléphone (et inversement). Maintenant :
   - cloudAt = heure (at) de la version du compte sur laquelle repose P ; gardée aussi sur l'appareil (BASE_KEY) ;
   - chaque envoi est conditionnel (setIf) : il ne remplace la sauvegarde du compte que si elle n'a pas bougé depuis ;
   - au retour au premier plan, le jeu relit le compte et reprend la version d'un autre appareil s'il n'a rien en attente ;
   - si les deux appareils ont avancé chacun de leur côté, le joueur choisit (jamais pendant une partie) ;
     la version écartée reste en copie sur l'appareil (BACKUP_KEY) ;
   - un journal des 30 dernières synchronisations reste sur l'appareil (SLOG_KEY), visible dans les réglages. */
const BASE_KEY="duel-helvara-save-base", SLOG_KEY="duel-helvara-sync-log", BACKUP_KEY="duel-helvara-save-backup";
let cloudAt=null, syncConflict=null, conflictEl=null, peekAt=0;
const sentAts=[];   /* derniers at envoyés : un envoi arrivé au serveur dont la réponse s'est perdue n'est pas un conflit */
const atOf=d=>d?(Number(d.at)||0):0;
function baseWrite(at){ cloudAt=at; if(window.__wiped||!lbUid) return; try{ localStorage.setItem(BASE_KEY,JSON.stringify({uid:lbUid,at})); }catch(e){} }
function baseRead(uid){ try{ const b=JSON.parse(localStorage.getItem(BASE_KEY)); return b&&b.uid===uid&&Number.isFinite(b.at)?b.at:null; }catch(e){ return null; } }
function slog(k,d){ if(window.__wiped||window.__sandbox) return; d=d||P; const n=v=>Number.isFinite(+v)?Math.floor(+v):0;
  try{ const l=JSON.parse(localStorage.getItem(SLOG_KEY)); const a=Array.isArray(l)?l:[]; a.push({t:Date.now(),k,at:atOf(d),s:typeof d.season==="string"?d.season.slice(0,7):"",sw:n(d.sw),w:n(d.w)}); localStorage.setItem(SLOG_KEY,JSON.stringify(a.slice(-30))); }catch(e){} }
const inGameNow=()=>typeof S!=="undefined"&&!!S&&!S.over;
/* Envoi conditionnel. "ok", ou "conflict" (syncConflict rempli) ; une erreur réseau est relancée à l'appelant. */
async function pushSave(d){
  if(!atOf(d)){ d.at=P.at=Date.now(); lsWrite(); }   /* profil neuf ou très ancien : il lui faut une heure pour l'envoi conditionnel */
  const at=atOf(d); sentAts.push(at); if(sentAts.length>20) sentAts.shift();
  if(!dbDoc.setIf){ await dbDoc.set(d); baseWrite(at); return "ok"; }
  for(let i=0;i<2;i++){
    if(await dbDoc.setIf(d,cloudAt||0)){ baseWrite(at); return "ok"; }
    const snap=await dbDoc.get(), c=snap.exists?snap.data():null, cAt=atOf(c);
    if(!c){ cloudAt=0; continue; }                                   /* sauvegarde du compte disparue : on la recrée */
    if(cAt===0){ backup(c); await dbDoc.set(d); baseWrite(at); return "ok"; }   /* très ancienne sauvegarde sans heure (copie gardée) */
    if(sentAts.includes(cAt)){ if(cAt>at){ baseWrite(cAt); return "ok"; } cloudAt=cAt; continue; }   /* notre propre envoi précédent (s'il est plus récent que celui-ci, on ne revient pas en arrière) */
    syncConflict={cloud:c}; return "conflict";
  }
  syncConflict={cloud:(await dbDoc.get()).data()||null}; return "conflict";
}
function backup(d){ if(window.__wiped||!d) return; try{ localStorage.setItem(BACKUP_KEY,JSON.stringify({t:Date.now(),data:d})); }catch(e){} }
async function flush(){
  if(window.__wiped||!dbDoc||syncConflict||cloudAt===null) return;   /* cloudAt null : le chargement n'a pas encore choisi (initStore relance ensuite) */
  if(writing){ again=true; return; }
  writing=true; dirty=false; clearTimeout(saveTimer);
  clearTimeout(syncSlow); syncSlow=setTimeout(()=>{ if(writing&&!document.hidden) syncShow("wait"); },1200);
  let res="fail"; const d=dataOf();
  try{ res=await pushSave(d); }catch(e){ res="fail"; }
  clearTimeout(syncSlow);
  if(res==="ok"){ store="cloud"; retryMs=3000; lastSaveAt=Date.now(); slog("ok",d); if(!dirty&&!again) syncShow("ok"); }
  else if(res==="conflict"){ dirty=true; again=false; slog("conflict",syncConflict.cloud||{}); syncShow(null); showConflict(); }
  else { store="local"; dirty=true; slog("fail",d); saveTimer=setTimeout(flush,retryMs); retryMs=Math.min(60000,retryMs*2); syncShow("fail"); }
  writing=false; syncLine();
  if(again){ again=false; flush(); }
}
function flushNow(){ if(!window.__wiped&&dirty&&dbDoc) flush(); }
document.addEventListener("visibilitychange", ()=>{ if(document.hidden) flushNow(); else if(dirty) flushNow(); else cloudPeek(true); });
addEventListener("pagehide", flushNow);
addEventListener("focus", ()=>cloudPeek());
/* Reprend la version du compte (écrite par un autre appareil) */
function adoptCloud(c,k){
  dirty=false; clearTimeout(saveTimer); migratedNote=""; seasonNote=""; store="cloud"; P=clean(c); const ns=checkSeason()|ensureQuests(); lsWrite(); baseWrite(atOf(c)); slog(k,c);
  if(P._migrated||ns){ dirty=true; flush(); } delete P._migrated;
}
/* Relit le compte (au retour au premier plan, en revenant à l'accueil) : un autre appareil a-t-il joué entre-temps ?
   Jamais pendant une partie ni avec un envoi en attente : dans ces cas, l'envoi conditionnel verra la différence. */
async function cloudPeek(force){
  if(!dbDoc||!dbDoc.getAt||cloudAt===null||syncConflict||writing||dirty||document.hidden||inGameNow()) return;
  if(!force&&Date.now()-peekAt<20000) return; peekAt=Date.now();
  try{
    const cAt=await dbDoc.getAt(); if(cAt===null||cAt===cloudAt) return;
    if(cAt===atOf(P)){ baseWrite(cAt); return; }
    if(writing||dirty||syncConflict||inGameNow()) return;
    const snap=await dbDoc.get(); if(!snap.exists||writing||dirty||syncConflict||inGameNow()) return;
    adoptCloud(snap.data(),"adopt"); render();
  }catch(e){}
}
/* Choix entre les deux versions : fenêtre hors de #app (render() ne l'efface pas), jamais pendant une partie */
function syncSum(d){
  const n=v=>Number.isFinite(+v)?Math.max(0,Math.floor(+v)):0, en=LANG==="en", at=atOf(d);
  const when=at?new Date(at).toLocaleString(en?"en-GB":"fr-CH",{day:"numeric",month:"long",hour:"2-digit",minute:"2-digit"}):"?";
  const lv=Math.min(MAXLV,d.rv===2?n(d.lv):migrateLv(n(d.lv))), own=Array.isArray(d.owned)?d.owned.length:0;
  return `<ul><li>${en?"Last change":"Dernière modification"} : <b>${esc(when)}</b></li><li>${en?"Rank":"Rang"} : ${esc(trUI(rankName(lv)))}</li>`+
    `<li>${en?"Season wins":"Victoires de la saison"} : ${n(d.sw)}</li><li>${en?"Total":"Depuis le début"} : ${n(d.w)} V · ${n(d.l)} D</li>`+
    `<li>${n(d.chf)} CHF · ${own} ${en?"cards":"cartes"}</li></ul>`;
}
function showConflict(){
  if(!syncConflict||conflictEl) return;
  if(inGameNow()){ setTimeout(showConflict,2000); return; }
  const c=syncConflict.cloud||{};
  conflictEl=document.createElement("div"); conflictEl.className="syncdlg"; conflictEl.setAttribute("role","dialog"); conflictEl.setAttribute("aria-modal","true");
  conflictEl.innerHTML=`<div class="syncbox"><h2>${trUI("Deux versions de ta progression")}</h2>
    <p>${trUI("Tu as joué sur un autre appareil pendant que celui-ci avait des changements pas encore envoyés. Choisis la version à garder : l'autre reste en copie sur cet appareil.")}</p>
    <div class="synccols"><div><h3>${trUI("Cet appareil")}</h3>${syncSum(P)}<button class="primary small" data-k="local">${trUI("Garder cet appareil")}</button></div>
    <div><h3>${trUI("Ton compte (autre appareil)")}</h3>${syncSum(c)}<button class="primary small" data-k="cloud">${trUI("Garder le compte")}</button></div></div></div>`;
  conflictEl.addEventListener("click",e=>{ const b=e.target.closest("button[data-k]"); if(b) resolveConflict(b.dataset.k); });
  document.body.appendChild(conflictEl);
}
function resolveConflict(k){
  if(!syncConflict) return; const c=syncConflict.cloud; syncConflict=null;
  if(conflictEl){ conflictEl.remove(); conflictEl=null; }
  backup(k==="local"?c:dataOf());
  if(k==="cloud"&&c){ dirty=false; clearTimeout(saveTimer); adoptCloud(c,"keepCloud"); }
  else { cloudAt=atOf(c); slog("keepLocal"); save(); }
  sfx("click"); render();
}
const SLOG_TXT={load:["chargée du compte","loaded from account"],local:["envoyée depuis cet appareil","sent from this device"],ok:["envoi réussi","upload OK"],fail:["envoi raté (retenté)","upload failed (retrying)"],
  conflict:["deux versions : choix demandé","two versions: choice asked"],adopt:["reprise du compte (autre appareil)","taken from account (other device)"],keepLocal:["gardé : cet appareil","kept: this device"],keepCloud:["gardé : le compte","kept: account"]};
function slogHTML(){
  let l=[]; try{ l=JSON.parse(localStorage.getItem(SLOG_KEY))||[]; }catch(e){} if(!Array.isArray(l)) l=[];
  const en=LANG==="en", f=t=>new Date(t).toLocaleString(en?"en-GB":"fr-CH",{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"});
  if(!l.length) return `<p class="hint">${trUI("Rien pour l'instant.")}</p>`;
  return `<ol class="sloglist">${l.slice().reverse().map(e=>{ const t=SLOG_TXT[e.k]; return `<li>${esc(f(e.t))} · ${esc(t?t[en?1:0]:String(e.k))} · ${esc(String(e.s))} · ${e.sw|0} V ${en?"(season)":"(saison)"} · ${e.w|0} V</li>`; }).join("")}</ol>`;
}
async function initStore(){
  if(window.__sandbox) return;   /* bac à sable (?date=) : ni lecture ni écriture du compte */
  try{
    if(!window.claude || !window.claude.use) { if(P._migrated) save(); return; }
    const [db,user]=await Promise.all([window.claude.use("db"),window.claude.use("user")]);
    if(!db||!user){ if(P._migrated) save(); return; }
    const uid=await user.id(); if(!uid){ if(P._migrated) save(); return; }
    lbUid=uid;
    dbDoc=db.doc("data/users/"+uid+"/save");
    const snap=await dbDoc.get(), loc=lsRead(); let owner=null; try{ owner=localStorage.getItem(OWNER_KEY); }catch(e){}
    const cloud=snap.exists?snap.data():null, cAt=atOf(cloud), mine=owner===uid&&!!loc, lAt=mine?atOf(loc):0, base=mine?baseRead(uid):null;
    /* Qui a avancé depuis la dernière synchronisation de cet appareil (base) ? */
    let mode;
    if(!cloud) mode="push";
    else if(!mine||lAt===cAt) mode="cloud";
    else if(base===null) mode=lAt>cAt?"push":"cloud";   /* première ouverture avec cette version du jeu : l'ancienne règle */
    else if(base===cAt) mode="push";                     /* le compte n'a pas bougé : on envoie ce que cet appareil a fait */
    else if(base===lAt) mode="cloud";                    /* cet appareil n'a rien fait depuis : on reprend le compte */
    else mode="conflict";                                /* les deux ont avancé : le joueur choisit */
    if(mode==="cloud") adoptCloud(cloud,"load");
    else if(mode==="push"){ cloudAt=cAt; writing=true; let r; try{ r=await pushSave(dataOf()); } finally{ writing=false; }
      if(r==="conflict"){ dirty=true; again=false; slog("conflict",syncConflict.cloud||{}); } else slog("local"); }
    else { cloudAt=cAt; syncConflict={cloud}; dirty=true; slog("conflict",cloud); }
    try{ localStorage.setItem(OWNER_KEY,uid); }catch(e){}
    delete P._migrated; store="cloud"; lbInit(db,uid); render();
    if(syncConflict) showConflict(); else if(dirty||again){ again=false; flush(); }   /* une sauvegarde faite pendant le chargement */
  }catch(e){ store="local"; if(P._migrated) save(); lbCanWrite=false; try{ const db=await window.claude.use("db"); if(db&&lbUid) lbInit(db,lbUid); }catch(_){ } render(); }
}

function accountHTML(){
  if(window.__sandbox) return "Mode test : rien n'est sauvegardé (ni sur cet appareil, ni sur ton compte).";
  const h=window.helvara;
  return accountMain(h)+` <div class="synclast" id="synclast">${esc(trUI(lastSaveText()))}</div>`+
    (dbDoc?`<details class="slog"><summary>${trUI("Journal de synchronisation")}</summary>${slogHTML()}</details>`:"");
}
function accountMain(h){
  if(store==="cloud"&&h&&h.google) return `Progression sauvegardée sur ton compte Google${h.email?` (${esc(h.email)})`:""}. <button class="toggle" data-act="glogout">Se déconnecter</button>`;
  if(store==="cloud") return `Progression sauvegardée pour cet appareil. <button class="toggle" data-act="glogin">Se connecter avec Google</button> pour la retrouver partout.`;
  return `Progression sauvegardée sur cet appareil.${h&&h.error?` <span class="hint">${esc(h.error)}</span>`:""}`;
}

/* ======= CLASSEMENT ======= */
let lbDb=null, lbUid=null, lbRows=[], lbCanWrite=true;
const LB_SEASON=()=>seasonKey();
function lbMe(){ return {nick:P.name.slice(0,24),av:(P.avatar&&P.owned.includes(P.avatar))?P.avatar:null,lv:P.lv,st:P.st,best:P.best,sw:P.sw,sl:P.sl,season:P.season,uid:lbUid||null,rv:2}; }
function lbClean(x){ if(!x||typeof x!=="object") return null; const n=v=>Number.isFinite(v)?Math.max(0,Math.min(999,Math.floor(v))):0;
  return {nick:(typeof x.nick==="string"&&x.nick.trim()?x.nick.trim().slice(0,24):"Joueur"),av:POOL.includes(x.av)?x.av:null,lv:Math.min(MAXLV,x.rv===2?n(x.lv):migrateLv(n(x.lv))),st:n(x.st),best:Math.min(MAXLV,x.rv===2?n(x.best):migrateLv(n(x.best))),sw:n(x.sw),sl:n(x.sl),season:typeof x.season==="string"?x.season.slice(0,7):"",at:Number(x.at)||0}; }
/* Lecture du classement : les 100 meilleurs de la saison (et quelques joueurs du mois précédent) + ta ligne, triés par la base.
   Pas de temps réel ni de relecture toutes les minutes : on relit au chargement, en revenant au premier plan et en ouvrant
   l'accueil ou le classement (au plus une fois toutes les 30 s). */
let lbAt=0, lbBusy=false;
async function lbRefresh(force){
  if(!lbDb||!lbDb.boardTop||lbBusy||document.hidden) return; if(!force&&Date.now()-lbAt<30000) return;
  lbBusy=true;
  try{ const rows=await lbDb.boardTop(seasonKey()); lbRows=rows.map(r=>({id:r.id,...lbClean(r.data)})).filter(r=>r.nick); lbAt=Date.now(); if(screen==="board"||screen==="home") render(); }
  catch(e){} finally{ lbBusy=false; } }
async function lbInit(db,uid){ lbDb=db; lbUid=uid; lbRefresh(true); lbPublish(); }
/* Ligne du joueur dans le classement. Un envoi raté (réseau, session expirée au réveil du téléphone) n'arrête plus
   le classement pour toute la visite : il est retenté (5 s, puis jusqu'à 2 min) et renvoyé quand la page revient au premier plan.
   (L'ancien relais hérité des artefacts, qui écrivait la ligne des autres joueurs, est retiré : Supabase ne le permet pas.) */
let lbRetry=null, lbWait=5000, lbDirty=false;
function lbPublish(){ const me=lbMe();
  if(!lbDb||!lbUid) return; clearTimeout(lbRetry); lbDirty=true;
  lbDb.doc("board/"+lbUid).set({...me,at:Date.now()}).then(()=>{ lbDirty=false; lbWait=5000; },e=>{
    if(e&&e.code==="not_granted"){ lbCanWrite=false; return; }
    lbRetry=setTimeout(lbPublish,lbWait); lbWait=Math.min(120000,lbWait*2); }); }
document.addEventListener("visibilitychange", ()=>{ if(document.hidden) return; if(lbDirty) lbPublish(); if(screen==="board"||screen==="home") lbRefresh(); });
function lbCount(){ return lbRows.filter(r=>r.season===seasonKey()&&r.id!==lbUid&&(r.lv||r.st||r.sw||r.sl||r.best)).length+1; }
function boardHTML(){
  const map={}; for(const r of lbRows) map[r.id]=r; const act=r=>r.id!==lbUid&&r.at&&Date.now()-r.at<6e5;
  if(lbUid) map[lbUid]={...lbClean(lbMe()),id:lbUid};
  const k=LB_SEASON(); const all=Object.values(map).filter(r=>r&&r.nick&&(r.id===lbUid||r.lv||r.st||r.sw||r.sl||r.best));
  const cur=all.filter(r=>r.season===k).sort((a,b)=>b.lv-a.lv||b.st-a.st||b.sw-a.sw), old=all.filter(r=>r.season!==k);
  const row=(r,i)=>`<div class="lbrow ${r.id===lbUid?"me":""}"><span class="lbn">${i+1}</span>${r.av?`<span class="avatar sm" style="background-image:url('images/avatars/${r.av}.webp?v=8')"></span>`:`<span class="avatar sm empty">${esc(r.nick.charAt(0).toUpperCase())}</span>`}<span class="lbmain"><b>${esc(r.nick)}${r.id===lbUid?" (toi)":""}</b>${act(r)?`<i class="lbon">actif</i>`:""}<small>${rankName(r.lv)} · ${r.sw} V · ${r.sl} D</small></span>${rankIcon(r.lv,"sm")}</div>`;
  return `<section class="sec"><h2>Classement · ${seasonLabel()}</h2>
    <p class="hint">Les 100 meilleurs de la saison. « actif » signale les joueurs vus ces 10 dernières minutes.${store!=="cloud"?" Ta progression n'est pas sauvegardée sur ton compte : tu n'apparais pas dans le classement des autres.":""}</p>
    <div class="lb">${cur.map(row).join("")||`<p class="hint">Personne n'a encore joué cette saison.</p>`}</div></section>
    ${old.length?`<section class="sec"><h2>Pas encore vus cette saison</h2><div class="lb old">${old.map((r,i)=>row(r,i)).join("")}</div></section>`:""}`;
}
