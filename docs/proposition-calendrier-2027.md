# Duel d'Helvara : proposition de calendrier 2027 et effets des cartes en attente

> Document de proposition rédigé sans aucune modification du code.
> **Règles appliquées** :
> - Décembre 2026 reste comme prévu (`docs/calendrier-et-en-attente.md`), avec ajout des nouvelles variantes de Noël et du Réveillon dont la carte de base est déjà sortie.
> - À partir de **janvier 2027** : **30 cartes par mois au maximum** (tout compris : variantes de fête, fusions, ultra-légendaires de faction, exclusives), en **deux sorties par mois** : le **1er** (~20 max, annonce `soon` 5 jours avant) et le **15** (~10 max, annonce 5 jours avant), hors exceptions de fête déjà fixées (Saint-Valentin le **14 février**, Pâques le **21 mars**).
> - Une **ultra-légendaire de faction** sort le **15** s'il n'y a pas d'événement ce mois-là, le **1er** sinon. Une seule par deck, une seconde par faction au plus.
> - **Fusions** toujours sorties **après** (ou avec) leurs deux personnages.
> - **Jeu simultané strict** : aucun effet proposé n'interrompt le tour en duel en ligne ; tout tirage aléatoire passe par `gPick` / `gShuffle`.

---

## 1. Vue d'ensemble mois par mois

| Mois | Déjà prévues (avec effet) | Déjà datées (effet à remplir) | Nouvelles placées ici | **Total du mois** | Répartition des sorties |
|---|---:|---:|---:|---:|---|
| **Décembre 2026** *(hors plafond 2027)* | 42 | 1 (`kitsune_r`) | 4 (`joanna_n`, `yarden_n`, `medee_r`, `yarden_r`) | **47** | 1er déc. (27) · 14 déc. Noël (8) · 31 déc. Réveillon (12) |
| **Janvier 2027** *(sortie itch.io le 15)* | 25 | 0 | 1 (`tehom`) | **26** / 30 | 1er janv. (17) · 15 janv. (9, dont Hédoné) |
| **Février 2027** *(Saint-Valentin le 14)* | 13 | 9 | 3 (`medee_v`, `hedone_v`, `tehom_v`) | **25** / 30 | 1er févr. (11, dont La Source) · 14 févr. Saint-Valentin (14) |
| **Mars 2027** *(Pâques le 21)* | 24 | 0 | 3 (`ananke_p`, `hedone_p`, `nike_p`) | **27** / 30 | 1er mars (20) · 15 mars (3) · 21 mars Pâques (4) |
| **Avril 2027** *(Helvara, Défausse/Ère & Fusions)* | 0 | 0 | 29 | **29** / 30 | 1er avr. (19) · 15 avr. (10, dont Nammu UL Helvara) |
| **Mai 2027** *(Tentation, Verdict, Panthéon & Fusions)* | 0 | 0 | 23 | **23** / 30 | 1er mai (17) · 15 mai (6, dont Ymir UL Primordial) |
| **Juillet 2027** *(Été / Canicule)* | 0 | 0 | 2 (`source_e`, `tehom_e`) | **2** / 30 | 1er juil. (2) |
| **Décembre 2027** *(Noël / Solstice 2027)* | 0 | 0 | 2 (`hedone_n`, `source_h`) | **2** / 30 | 14 déc. (2) |

> **Note sur `hedone_n` et `source_h`** : Hédoné de base sort le **15 janvier 2027** et La Source de base le **1er février 2027**. Leurs variantes hivernales (`Hédoné de Noël`, `La Source, Solstice d'Hiver`) ne peuvent donc pas sortir à Noël 2026 avant leur version d'origine : elles sont placées en **décembre 2027**. Si Jordan préfère les avancer à Noël 2026 par exception, il faudra le décider explicitement.

---

## 2. Inventaire complet des cartes concernées

Hors jetons et hors les **2 cartes de base volontairement sans effet** (`colosse` 5/8 Helvara Rare et `devote` 4/6 Désir Commune, qui ont `rel:""` et `fx:""` par design), le dépôt (`js/cartes.js`) compte **77 cartes** à traiter :
- **10 cartes déjà datées** (1 en déc. 2026 + 9 en févr. 2027) dont `fx` est vide ou limité à la condition `Exige …` (fusions).
- **67 cartes à `rel:"2099-01-01"`** :
  - 2 cartes ayant déjà un effet codé (`izanami`, `echidna`) ;
  - 16 cartes ayant déjà un mot-clé de faction (`Lien`, `Tentation`, `Verdict 2`, `Ère`) mais encore sans date et souvent identiques entre elles ;
  - 17 cartes originales sans aucun effet (`fx:""`), dont 2 secondes ultra-légendaires de faction (`ymir`, `nammu`) ;
  - 17 fusions ultra-légendaires sans effet propre (`Exige …` uniquement) ;
  - 15 nouvelles variantes saisonnières / spéciales ajoutées récemment (`ananke_p`, `joanna_n`, `hedone_n/p/v`, `jordan_pb`, `source_e/h`, `medee_r/v`, `nike_p`, `tehom_e/v`, `yarden_r/n`).

### Inventaire brut (état actuel dans `js/cartes.js`)

| id | Nom | Faction | Rareté | Coût/Puis. | Base (variante) | Fusion | `rel` actuelle | État actuel de `fx` |
|---|---|---|---|---|---|---|---|---|
| `kitsune_r` | Kitsune, Premier Feu d'Inari | desir | E | 2/1 | `kitsune` | Non | `2026-12-31` | Vide |
| `calypso_v` | Calypso, Tempête de Roses | desir | E | 5/3 | `calypso` | Non | `2027-02-14` | Vide |
| `eos_v` | Éos, Flèche de Cristal | jugement | E | 2/2 | `eos` | Non | `2027-02-14` | Vide |
| `kitsune_v` | Kitsune, Cœur de Braise | desir | E | 2/1 | `kitsune` | Non | `2027-02-14` | Vide |
| `qetesh_v` | Qetesh de la Saint-Valentin | desir | E | 5/2 | `qetesh` | Non | `2027-02-14` | Vide |
| `circe_v` | Circé de la Saint-Valentin | desir | E | 5/3 | `circe` | Non | `2027-02-14` | Vide |
| `ereshkigal_v` | Ereshkigal de la Saint-Valentin | primordial | L | 6/7 | `ereshkigal` | Non | `2027-02-14` | Vide |
| `hel_v` | Hel de la Saint-Valentin | primordial | E | 5/2 | `hel` | Non | `2027-02-14` | Vide |
| `ulqetjor_v` | Qetesh X Jordan de la Saint-Valentin | desir | U | 6/4 | `ulqetjor` | **Oui** | `2027-02-14` | Condition `Exige` seule |
| `ulnikejor_v` | Nike de la Saint-Valentin X Jordan | jugement | U | 6/4 | — | **Oui** | `2027-02-14` | Condition `Exige` seule |
| `reine_sevelin` | La Reine de Sévelin | helvara | E | 4/4 | — | Non | `2099-01-01` | Mot-clé `Lien` seul |
| `somnambule` | La Somnambule du Flon | helvara | R | 2/2 | — | Non | `2099-01-01` | Mot-clé `Lien` seul |
| `ecoliere_dorigny` | L'Écolière de Dorigny | helvara | E | 3/3 | — | Non | `2099-01-01` | Mot-clé `Lien` seul |
| `tatoueuse_flon` | La Tatoueuse du Flon | helvara | R | 3/3 | — | Non | `2099-01-01` | Mot-clé `Lien` seul |
| `possedee` | La Possédée | helvara | E | 3/3 | — | Non | `2099-01-01` | Vide |
| `emiri` | Emiri | helvara | E | 3/3 | — | Non | `2099-01-01` | Vide |
| `penitente` | La Pénitente | helvara | E | 3/3 | — | Non | `2099-01-01` | Vide |
| `effigie` | L'Effigie | helvara | E | 3/3 | — | Non | `2099-01-01` | Vide |
| `artiste` | L'Artiste | helvara | E | 3/3 | — | Non | `2099-01-01` | Vide |
| `nammu` | Nammu | helvara | U | 3/3 | — | Non | `2099-01-01` | Vide (2e UL Helvara) |
| `izanami` | Izanami | primordial | E | 3/3 | — | Non | `2099-01-01` | **Effet déjà codé** |
| `echidna` | Echidna | primordial | E | 3/3 | — | Non | `2099-01-01` | **Effet déjà codé** |
| `tehom` | Tehom | primordial | E | 3/3 | — | Non | `2099-01-01` | Mot-clé `Ère` seul |
| `rhea` | Rhéa | primordial | E | 3/3 | — | Non | `2099-01-01` | Mot-clé `Ère` seul |
| `jormungandr` | Jörmungandr | primordial | E | 3/3 | — | Non | `2099-01-01` | Mot-clé `Ère` seul |
| `danu` | Danu | primordial | E | 3/3 | — | Non | `2099-01-01` | Mot-clé `Ère` seul |
| `maui` | Maui | primordial | E | 3/3 | — | Non | `2099-01-01` | Vide |
| `yemanja` | Yemanja | primordial | E | 3/3 | — | Non | `2099-01-01` | Vide |
| `shiva` | Shiva | primordial | E | 3/3 | — | Non | `2099-01-01` | Vide |
| `sedna` | Sedna | primordial | E | 3/3 | — | Non | `2099-01-01` | Vide |
| `namaka` | Namaka | primordial | E | 3/3 | — | Non | `2099-01-01` | Vide |
| `dumuzi` | Dumuzi | primordial | E | 3/3 | — | Non | `2099-01-01` | Vide |
| `xiuhcoatl` | Xiuhcoatl | primordial | L | 3/3 | — | Non | `2099-01-01` | Vide |
| `ymir` | Ymir | primordial | U | 3/3 | — | Non | `2099-01-01` | Vide (2e UL Primordial) |
| `daji` | Daji | desir | E | 3/3 | — | Non | `2099-01-01` | Mot-clé `Tentation` seul |
| `aine` | Áine | desir | E | 3/3 | — | Non | `2099-01-01` | Mot-clé `Tentation` seul |
| `baba_yaga` | Baba Yaga | desir | E | 3/3 | — | Non | `2099-01-01` | Mot-clé `Tentation` seul |
| `benzaiten` | Benzaiten | desir | E | 3/3 | — | Non | `2099-01-01` | Mot-clé `Tentation` seul |
| `mago` | Mago | desir | E | 3/3 | — | Non | `2099-01-01` | Vide |
| `guanyin` | Guanyin | desir | E | 3/3 | — | Non | `2099-01-01` | Vide |
| `sif` | Sìf | desir | E | 3/3 | — | Non | `2099-01-01` | Vide |
| `ra` | Ra | jugement | E | 3/3 | — | Non | `2099-01-01` | Mot-clé `Verdict 2` seul |
| `thanatos` | Thanatos | jugement | E | 3/3 | — | Non | `2099-01-01` | Mot-clé `Verdict 2` seul |
| `yama` | Yama | jugement | E | 3/3 | — | Non | `2099-01-01` | Mot-clé `Verdict 2` seul |
| `shango` | Shango | jugement | E | 3/3 | — | Non | `2099-01-01` | Mot-clé `Verdict 2` seul |
| `ulsomnambule` | La Somnambule X La Reine | helvara | U | 6/4 | — | **Oui** | `2099-01-01` | Condition `Exige` seule |
| `ulprombia` | Prométhée X Bia | primordial | U | 6/4 | — | **Oui** | `2099-01-01` | Condition `Exige` seule |
| `ulheradio` | Héra X Dionysos | jugement | U | 6/4 | — | **Oui** | `2099-01-01` | Condition `Exige` seule |
| `ulposathe` | Poséidon X Athéna | primordial | U | 6/4 | — | **Oui** | `2099-01-01` | Condition `Exige` seule |
| `ulnikebia` | Nike X Bia | jugement | U | 6/4 | — | **Oui** | `2099-01-01` | Condition `Exige` seule |
| `ulmaatset` | Mā‘at X Set | jugement | U | 6/4 | — | **Oui** | `2099-01-01` | Condition `Exige` seule |
| `ulprompan` | Prométhée X Pandore | primordial | U | 6/4 | — | **Oui** | `2099-01-01` | Condition `Exige` seule |
| `ulinaere` | Inanna X Ereshkigal | jugement | U | 6/4 | — | **Oui** | `2099-01-01` | Condition `Exige` seule |
| `ulaphares` | Aphrodite X Arès | desir | U | 6/4 | — | **Oui** | `2099-01-01` | Condition `Exige` seule |
| `ultyphgaia` | Typhon X Gaïa | primordial | U | 6/4 | — | **Oui** | `2099-01-01` | Condition `Exige` seule |
| `ularesathe` | Arès X Athéna | primordial | U | 6/4 | — | **Oui** | `2099-01-01` | Condition `Exige` seule |
| `ulbaldere` | Baldur X Ereshkigal | jugement | U | 6/4 | — | **Oui** | `2099-01-01` | Condition `Exige` seule |
| `ulbaldfrigg` | Baldur X Frigg | jugement | U | 6/4 | — | **Oui** | `2099-01-01` | Condition `Exige` seule |
| `ulsusama` | Susanoo X Amaterasu | jugement | U | 6/4 | — | **Oui** | `2099-01-01` | Condition `Exige` seule |
| `ulcircal` | Circé X Calypso | desir | U | 6/4 | — | **Oui** | `2099-01-01` | Condition `Exige` seule |
| `uloshoya` | Oshun X Oya | desir | U | 6/4 | — | **Oui** | `2099-01-01` | Condition `Exige` seule |
| `ulhadper` | Hadès X Perséphone | primordial | U | 6/4 | — | **Oui** | `2099-01-01` | Condition `Exige` seule |
| `joanna_n` | Dame Joanna de Noël | helvara | E | 2/2 | `joanna` | Non | `2099-01-01` | Vide |
| `yarden_n` | Yarden, Neige Noire | primordial | E | 5/6 | `yarden` | Non | `2099-01-01` | Vide |
| `medee_r` | Médée, Cocktail de Minuit | jugement | E | 4/4 | `medee` | Non | `2099-01-01` | Vide |
| `yarden_r` | Yarden, La Coupe de l'Année | primordial | E | 5/6 | `yarden` | Non | `2099-01-01` | Vide |
| `medee_v` | Médée, Philtre Mortel | jugement | E | 4/4 | `medee` | Non | `2099-01-01` | Vide |
| `hedone_v` | Hédoné de Saint-Valentin | desir | U | 4/2 | `hedone` | Non | `2099-01-01` | Vide |
| `tehom_v` | Tehom, Le Banquet Noyé | primordial | E | 3/3 | `tehom` | Non | `2099-01-01` | Vide |
| `ananke_p` | Ananké Pâques | primordial | U | 4/1 | `ananke` | Non | `2099-01-01` | Vide |
| `hedone_p` | Hédoné de Pâques | desir | U | 4/2 | `hedone` | Non | `2099-01-01` | Vide |
| `nike_p` | Nike, Fabergé Impérial | jugement | U | 3/3 | `nike` | Non | `2099-01-01` | Vide |
| `jordan_pb` | Jordan, Page Blanche | primordial | E | 1/0 | `jordan` | Non | `2099-01-01` | Vide |
| `source_e` | La Source, Nuit de Canicule | helvara | U | 3/2 | `source` | Non | `2099-01-01` | Vide |
| `tehom_e` | Tehom, Canicule Abyssale | primordial | E | 3/3 | `tehom` | Non | `2099-01-01` | Vide |
| `hedone_n` | Hédoné de Noël | desir | U | 4/2 | `hedone` | Non | `2099-01-01` | Vide |
| `source_h` | La Source, Solstice d'Hiver | helvara | U | 3/2 | `source` | Non | `2099-01-01` | Vide |

---

## 3. Effets « mis de côté » retrouvés dans le dépôt

| Effet / Piste | Où trouvé | Utilisation proposée ci-dessous |
|---|---|---|
| **Izanami** : « Révélation : défausse ta carte la plus faible de ta main. Continu : tes cartes ressuscitées ont +2 de puissance. » | `docs/historique-equilibrage.md` (1re série, ligne 18) et déjà dans `js/cartes.js` (ligne 208) | Conservé tel quel → **1er avril 2027** (avec `echidna`). |
| **Echidna** : « Révélation : défausse les cartes de coût 1 ou moins de ta main. +2 de puissance pour chacune. » *(ancien effet de Cronos)* | `docs/historique-equilibrage.md` (10e série, ligne 141) et déjà dans `js/cartes.js` (ligne 209) | Conservé tel quel → **1er avril 2027** (mesuré à 49,1 % en simulation). |
| **« Ardeur »** : « ta carte la plus faible ici est doublée » *(pour une future légendaire)* | `docs/calendrier-et-en-attente.md` (ligne 75) | Repris sur **`xiuhcoatl`** (Légendaire Primordial, serpent de feu) avec un plafond raisonnable pour éviter les explosions. |
| **Famille Serment « Juré » / « Parjure »** : combiner le mot-clé de faction avec le Serment (en lisant uniquement un Serment **déjà visible** au moment de la révélation) | `docs/feuille-de-route.md` (§5, ligne 201), `docs/plan-action.md` (ligne 62), `docs/a-faire-jordan.md` (ligne 52) | Repris sur 1 à 2 cartes cachées par faction (`reine_sevelin`, `ecoliere_dorigny`, `rhea`, `baba_yaga`, `ra`, `shango`) pour différencier les clones `Lien` / `Tentation` / `Verdict` / `Ère`. |
| **Piste Verdict 3** : monter certaines cartes Verdict cachées à Verdict 3 (les quatre 3/3 Verdict 2 étaient trop proches et un peu faibles) | `docs/feuille-de-route.md` (§3.2, ligne 100), `docs/a-faire-jordan.md` (ligne 51) | Repris sur `thanatos` (coût 4, Verdict 3) et `yama` (coût 5, Verdict 3 + bonus). |
| **Variantes d'ultra-légendaires de faction = même effet que la base** *(décision de Jordan pour `nike_v`, `ananke_r`, `ananke_v`)* | `docs/calendrier-et-en-attente.md` (ligne 37) | Appliqué par cohérence à `ananke_p`, `hedone_v`, `hedone_p`, `hedone_n`, `nike_p`, `source_e`, `source_h` (nouvelles quêtes saisonnières / illustrations). |
| **Nike + Verdict** *(mesuré puis écarté pour Nike de base)* | `docs/historique-equilibrage.md` (ligne 410) | Réutilisé en clin d'œil sur la fusion **`ulnikebia`** (Nike X Bia). |
| **Idées sans illustration** : Kratos et Zélos (enfants de Styx) | `docs/calendrier-et-en-attente.md` (ligne 76) | Non planifiées (aucune carte ni image dans le dépôt). |

---

## 4. Proposition détaillée mois par mois

### Décembre 2026 — Compléments Noël & Réveillon (5 cartes à compléter/dater)
*Rappel : Décembre 2026 compte déjà 42 cartes prêtes + `kitsune_r` sans effet. On ajoute ici les 4 nouvelles variantes de Noël / Réveillon dont la carte de base existe déjà.*

| id | Nom | Coût | Puis. | Faction | Rareté | Effet proposé | `rel` | `soon` | Équilibre / Mécanismes / Attention |
|---|---|---:|---:|---|---|---|---|---|---|
| `joanna_n` | Dame Joanna de Noël | 2 | 2 | helvara | E | Révélation : laisse une Lanterne de puissance 2 dans un autre lieu au hasard. Si tu as déjà une carte là, cette Lanterne a +1 de puissance. | `2026-12-14` | `2026-12-09` | `ex:"noel"`. Tirage via `gPick`. Variante douce de Joanna (1 seule Lanterne mais potentiellement à 3). |
| `yarden_n` | Yarden, Neige Noire | 5 | 5 | primordial | E | Révélation : −1 de puissance à toutes les cartes adverses ici. Si tu as des cartes dans les 3 lieux, −2 de puissance à la place. | `2026-12-14` | `2026-12-09` | `ex:"noel"`. Fait écho à Yarden de base (3 lieux). Respecte les protections (Eir, Amaterasu, Baldur). |
| `kitsune_r` | Kitsune, Premier Feu d'Inari | 2 | 2 | desir | E | Révélation : laisse une Illusion de puissance 2 dans un autre lieu. Au début du tour suivant, +1 d'énergie. | `2026-12-31` | `2026-12-26` | `ex:"nouvelan"` déjà posé. À surveiller : 2/4 de stats réparties + rampe d'énergie (proche de Freyr 3/3) ; à tester à 2/1 si trop fort. |
| `medee_r` | Médée, Cocktail de Minuit | 4 | 3 | jugement | E | Révélation : au début du tour suivant, la carte adverse la plus forte ici perd 3 de puissance. | `2026-12-31` | `2026-12-26` | `ex:"nouvelan"`. Réutilise le marqueur de début de tour suivant (`midnight`, comme `qetesh_r`). Aucun effet au tour 6 (cohérent avec le thème « minuit »). |
| `yarden_r` | Yarden, La Coupe de l'Année | 5 | 6 | primordial | E | Révélation : pioche 1 carte. Si tu as des cartes dans les 3 lieux, cette carte coûte 2 de moins. | `2026-12-31` | `2026-12-26` | `ex:"nouvelan"`. Valeur propre au tour 5 pour préparer le tour 6. Pas d'interruption en duel. |

---

### Janvier 2027 — 26 cartes au total (25 déjà prêtes + 1 ajout)
*Sortie itch.io le 15 janvier avec Hédoné. On avance uniquement `tehom` au 1er janvier pour que sa variante Saint-Valentin (`tehom_v`) sorte logiquement après elle en février.*

| id | Nom | Coût | Puis. | Faction | Rareté | Effet proposé | `rel` | `soon` | Équilibre / Mécanismes / Attention |
|---|---|---:|---:|---|---|---|---|---|---|
| `tehom` | Tehom | 3 | 3 | primordial | E | Ère : +2 de puissance une fois en jeu depuis 2 tours. Continu : tant qu'Ère est active, les cartes adverses ici ont −1 de puissance. | `2027-01-01` | `2026-12-27` | Garde son mot-clé `Ère` (déjà codé) et lui ajoute une identité propre (abysses qui pèsent au bout de 2 tours). À surveiller face aux lieux pleins (puissance totale 5 + malus jusqu'à −4). |

---

### Février 2027 — 25 cartes au total (11 le 1er févr. dont La Source + 14 le 14 févr. Saint-Valentin)
*Toutes les 12 cartes Saint-Valentin sans effet reçoivent une proposition ci-dessous (les 2 déjà dotées d'un effet : `ananke_v` et `nike_v`).*

| id | Nom | Coût | Puis. | Faction | Rareté | Effet proposé | `rel` | `soon` | Équilibre / Mécanismes / Attention |
|---|---|---:|---:|---|---|---|---|---|---|
| `calypso_v` | Calypso, Tempête de Roses | 5 | 4 | desir | E | Révélation : −2 de puissance à toutes les cartes adverses ici, puis +1 de puissance par carte adverse affaiblie ainsi. | `2027-02-14` | `2027-02-09` | `ex:"valentin"`. Variante offensive de Calypso sans captivité. Plafonné naturellement par 4 cartes adverses (max 4+4 = 8 et −8 en face : à mesurer, passer à −1 si trop fort). |
| `eos_v` | Éos, Flèche de Cristal | 2 | 2 | jugement | E | Révélation : −2 de puissance à la carte adverse la plus faible ici. Si tu as une autre carte Jugement ici, pioche 1 carte. | `2027-02-14` | `2027-02-09` | `ex:"valentin"`. Combine l'arc de l'illustration et la pioche d'Éos. |
| `kitsune_v` | Kitsune, Cœur de Braise | 2 | 2 | desir | E | Révélation : laisse une Illusion de puissance 2 dans un autre lieu. Si l'adversaire a au moins une carte là, cette Illusion a +1 de puissance. | `2027-02-14` | `2027-02-09` | `ex:"valentin"`. Variante directe de Kitsune, facile à coder (`gPick` parmi les autres lieux libres). |
| `qetesh_v` | Qetesh de la Saint-Valentin | 4 | 2 | desir | E | Révélation : charme la carte adverse la plus faible ici (5 ou moins) jusqu'à la fin de la partie tant que Qetesh reste en jeu. | `2027-02-14` | `2027-02-09` | `ex:"valentin"`. Miroir de Qetesh (cible la plus faible mais jusqu'à 5, très utile sur un lieu avec une seule grosse carte). |
| `circe_v` | Circé de la Saint-Valentin | 4 | 3 | desir | E | Révélation : la carte adverse la plus forte ici de puissance 4 ou moins devient un Pourceau (puissance 1, sans effet). | `2027-02-14` | `2027-02-09` | `ex:"valentin"`. Mono-cible mais monte à 4 de puissance (vs toutes les ≤ 3 pour Circé de base). |
| `ereshkigal_v` | Ereshkigal de la Saint-Valentin | 6 | 6 | primordial | L | Révélation : détruit la carte adverse la plus forte ici et ta carte la plus faible ici. Rien ne les protège. | `2027-02-14` | `2027-02-09` | `ex:"valentin"`, `vfx:"ereshkigal"`. Puissance ramenée à 6 (vs 7 provisoire) pour compenser la destruction sans protection de la plus forte. |
| `hel_v` | Hel de la Saint-Valentin | 5 | 3 | primordial | E | Révélation : ressuscite ici ta carte détruite ou défaussée la plus faible (sans Révélation) et lui donne +3 de puissance. | `2027-02-14` | `2027-02-09` | `ex:"valentin"`. Joue sur les petites cartes sacrifiées/défaussées (Mendiant, Rusalka) sans doubler Hel de base. |
| `medee_v` | Médée, Philtre Mortel | 4 | 3 | jugement | E | Révélation : empoisonne les deux cartes adverses les plus faibles ici : chacune perd 1 de puissance à la fin de chaque tour, jusqu'à 0. | `2027-02-14` | `2027-02-09` | `ex:"valentin"`. Réutilise exactement le poison de `medee_h`, sans avoir besoin d'Hécate. |
| `tehom_v` | Tehom, Le Banquet Noyé | 4 | 3 | primordial | E | Ère : +2 de puissance une fois en jeu depuis 2 tours. Révélation : chaque carte ici (des deux côtés, Tehom exclue) perd 1 de puissance. | `2027-02-14` | `2027-02-09` | `ex:"valentin"`. Base `tehom` déjà sortie le 1er janvier. Bonne synergie avec un lieu peu peuplé côté joueur. |
| `hedone_v` | Hédoné de Saint-Valentin | 4 | 2 | desir | U | *(Même effet qu'Hédoné)* Continu : à la fin de chaque tour, attire ici la carte adverse la plus faible d'un autre lieu, s'il y a de la place, et la charme tant qu'Hédoné reste en jeu. 2 fois maximum. Exige 8 cartes Désir dans le deck, Hédoné de Saint-Valentin comprise. | `2027-02-14` | `2027-02-09` | Variante d'UL de faction (même règle que `nike_v` et `ananke_v`). Quête dédiée de février à ajouter dans `ULS` si retenue. |
| `ulqetjor_v` | Qetesh X Jordan de la Saint-Valentin | 6 | 4 | desir | U | Révélation : charme la carte adverse la plus forte ici (5 ou moins). Tes cartes charmées ont +2 de puissance. Exige Qetesh de la Saint-Valentin et Jordan dans le deck. | `2027-02-14` | `2027-02-09` | `ex:"valentin"`. Synergie forte avec Qetesh V et Hédoné ; à surveiller en simulation (double swing). |
| `ulnikejor_v` | Nike de la Saint-Valentin X Jordan | 6 | 4 | jugement | U | Révélation : +2 de puissance pour chaque carte jouée dans les deux autres lieux ce tour (des deux côtés). Exige Nike de la Saint-Valentin et Jordan dans le deck. | `2027-02-14` | `2027-02-09` | `ex:"valentin"`. Récompense un tour 6 explosif ; plafonnable à +10 si trop fort en simulation. |

---

### Mars 2027 — 27 cartes au total (20 le 1er mars + 3 le 15 mars + 4 le 21 mars Pâques)
*Les 24 cartes déjà planifiées en mars restent inchangées. On ajoute les 3 nouvelles variantes de Pâques aux côtés d'`apophis_p` (21 mars, début de la saison de Pâques 2027).*

| id | Nom | Coût | Puis. | Faction | Rareté | Effet proposé | `rel` | `soon` | Équilibre / Mécanismes / Attention |
|---|---|---:|---:|---|---|---|---|---|---|
| `ananke_p` | Ananké Pâques | 4 | 1 | primordial | U | *(Même effet qu'Ananké)* Ne peut pas être jouée au tour 6. Fatalité : ne peut être ni détruite ni déplacée. Fin de partie : sa puissance devient égale à la puissance totale adverse ici, +1 de puissance (9 au maximum). Exige 8 cartes Primordial dans le deck, Ananké Pâques comprise. | `2027-03-21` | `2027-03-16` | Variante d'UL de faction (cohérente avec `ananke_r`/`ananke_v`). Quête Pâques dans `ULS` ou exclusive paquet « Pli de l'Éclosion » : à trancher par Jordan. |
| `hedone_p` | Hédoné de Pâques | 4 | 2 | desir | U | *(Même effet qu'Hédoné)* Continu : à la fin de chaque tour, attire ici la carte adverse la plus faible d'un autre lieu, s'il y a de la place, et la charme tant qu'Hédoné reste en jeu. 2 fois maximum. Exige 8 cartes Désir dans le deck, Hédoné de Pâques comprise. | `2027-03-21` | `2027-03-16` | Même remarque : quête de saison Pâques ou paquet d'édition. |
| `nike_p` | Nike, Fabergé Impérial | 3 | 3 | jugement | U | *(Même effet que Nike)* Révélation : +2 de puissance pour chaque autre carte que tu as jouée avant elle ce tour, et chacune d'elles gagne +1 de puissance. Exige 8 cartes Jugement dans le deck, Nike, Fabergé Impérial comprise. | `2027-03-21` | `2027-03-16` | Même remarque : quête de saison Pâques ou paquet d'édition. |

---

### Avril 2027 — 29 cartes (19 le 1er avril + 10 le 15 avril)
*Thème : **Les Rues d'Helvara (Lien & Serment)**, **Défausse/Ère Primordial**, **Nammu** (2e UL Helvara le 15 car pas d'événement en avril), **Jordan, Page Blanche**, et **13 fusions** dont tous les personnages sont déjà sortis.*

#### Sortie du 1er avril 2027 (`rel:"2027-04-01"`, `soon:"2027-03-27"`) — 19 cartes

| id | Nom | Coût | Puis. | Faction | Rareté | Effet proposé | `rel` | `soon` | Équilibre / Mécanismes / Attention |
|---|---|---:|---:|---|---|---|---|---|---|
| `somnambule` | La Somnambule du Flon | 2 | 2 | helvara | R | Lien : +1 de puissance par autre carte Helvara à toi ici. Continu : ne peut pas être déplacée par un effet adverse. | `2027-04-01` | `2027-03-27` | Garde `Lien`. Sort avant sa fusion `ulsomnambule` (15 avril). |
| `reine_sevelin` | La Reine de Sévelin | 4 | 4 | helvara | E | Lien : +1 de puissance par autre carte Helvara à toi ici. Continu : si tu as prêté Serment ici, tes autres cartes Helvara ici ont +1 de puissance. | `2027-04-01` | `2027-03-27` | **Carte Serment (« Juré »)** : lit uniquement TON propre Serment (toujours visible pour toi ; en Continu, recalculé dès la fin du tour où le Serment est révélé). Compatible duel simultané. |
| `ecoliere_dorigny` | L'Écolière de Dorigny | 2 | 2 | helvara | C | Lien : +1 de puissance par autre carte Helvara à toi ici. Révélation : si un Serment est déjà posé ici (d'un tour précédent), +2 de puissance. | `2027-04-01` | `2027-03-27` | **Carte Serment** : précise bien « d'un tour précédent » (Serment déjà révélé, jamais celui du tour en cours en duel). |
| `tatoueuse_flon` | La Tatoueuse du Flon | 3 | 3 | helvara | R | Lien : +1 de puissance par autre carte Helvara à toi ici. Révélation : ta carte Helvara la plus faible ici ne peut plus être affaiblie. | `2027-04-01` | `2027-03-27` | Garde `Lien`, complète le Tatoueur de Chauderon sur la synergie Helvara. |
| `possedee` | La Possédée | 3 | 3 | helvara | E | Révélation : choisit au hasard entre +3 de puissance ou −2 de puissance à la carte adverse la plus forte ici. | `2027-04-01` | `2027-03-27` | Tirage via `gPick` (yeux vairons / dualité). Zéro interruption en duel. |
| `emiri` | Emiri | 3 | 3 | helvara | E | Révélation : si l'adversaire a une carte détruite ou un jeton ici, +3 de puissance. | `2027-04-01` | `2027-03-27` | Thème chasseuse de fantômes. Bon contre aux decks jetons / résurrection. |
| `penitente` | La Pénitente | 2 | 4 | helvara | R | Continu : perd 1 de puissance à la fin de chaque tour (1 au minimum). | `2027-04-01` | `2027-03-27` | Forte en fin de partie (posée tour 5-6 : 2/4 ou 2/3), risquée tôt. Simple à coder et à lire. |
| `effigie` | L'Effigie | 3 | 2 | helvara | E | Continu : si une de tes autres cartes ici devrait être détruite, c'est L'Effigie qui est détruite à sa place. | `2027-04-01` | `2027-03-27` | **Mécanisme nouveau** : interception dans `destroy()` (ne protège pas contre « rien ne la protège »). Vérifier qu'une double Effigie ne boucle pas. |
| `artiste` | L'Artiste | 3 | 2 | helvara | E | Révélation : copie la puissance de base de ta dernière carte jouée avant elle dans la partie. | `2027-04-01` | `2027-03-27` | Nécessite de mémoriser l'id de la dernière carte posée (`S.lastPlayed[side]`). Ne copie pas les bonus pour rester équilibrée (max 9 avec Troll / 10 avec Meute : à surveiller, plafonner à 7 si besoin). |
| `izanami` | Izanami | 3 | 3 | primordial | E | *(Déjà codé)* Révélation : défausse ta carte la plus faible de ta main. Continu : tes cartes ressuscitées ont +2 de puissance. | `2027-04-01` | `2027-03-27` | Effet déjà dans `js/cartes.js` et `moteur.js`. |
| `echidna` | Echidna | 3 | 3 | primordial | E | *(Déjà codé)* Révélation : défausse les cartes de coût 1 ou moins de ta main. +2 de puissance pour chacune. | `2027-04-01` | `2027-03-27` | Effet déjà dans `js/cartes.js` et `moteur.js` (mesurée à 49,1 %). |
| `rhea` | Rhéa | 3 | 3 | primordial | E | Ère : +2 de puissance une fois en jeu depuis 2 tours. Continu : si un Serment a été posé ici, tes autres cartes Ère ici ont +2 de puissance. | `2027-04-01` | `2027-03-27` | **Carte Serment** + `Ère`. En Continu, s'active proprement une fois le Serment révélé. |
| `jormungandr` | Jörmungandr | 4 | 4 | primordial | E | Ère : +2 de puissance une fois en jeu depuis 2 tours. Fin du tour 6 : si Ère est active, −1 de puissance aux cartes adverses des lieux voisins. | `2027-04-01` | `2027-03-27` | Différencie `jormungandr` des autres 3/3 Ère. Posé au plus tard au tour 4 pour activer son effet de fin de partie. |
| `danu` | Danu | 2 | 2 | primordial | R | Ère : +2 de puissance une fois en jeu depuis 2 tours. Révélation : +1 de puissance à ta carte la plus faible dans un autre lieu. | `2027-04-01` | `2027-03-27` | Offre une carte `Ère` peu chère (coût 2) qui s'active dès le tour 4. |
| `ulprombia` | Prométhée X Bia | 5 | 4 | primordial | U | Révélation : vole jusqu'à 2 d'énergie conservée à l'adversaire pour ton prochain tour. S'il n'en avait pas, +3 de puissance. Exige Prométhée et Bia dans le deck. | `2027-04-01` | `2027-03-27` | Prométhée et Bia sortis le 15 nov. 2026. Respecte le plafond de 10 d'énergie de Prométhée. |
| `ulprompan` | Prométhée X Pandore | 4 | 2 | primordial | U | Révélation : dépense toute ton énergie restante (+2 de puissance par énergie), puis conserve la moitié de l'énergie dépensée (arrondie au-dessous) pour le tour suivant. Exige Prométhée et Pandore dans le deck. | `2027-04-01` | `2027-03-27` | Prométhée et Pandore sortis le 15 nov. 2026. À mesurer en simulation (peut atteindre 10-12 de puissance au tour 5-6). |
| `ulnikebia` | Nike X Bia | 5 | 4 | jugement | U | Verdict 3 : détruit la carte adverse la plus forte ici de puissance 3 ou moins. Révélation : +2 de puissance par autre carte que tu as jouée ce tour. Exige Nike et Bia dans le deck. | `2027-04-01` | `2027-03-27` | Réutilise la piste « Nike + Verdict 3 » (`historique-equilibrage.md`). Nike et Bia sortis le 15 nov. 2026. |
| `ulmaatset` | Mā‘at X Set | 5 | 4 | jugement | U | Révélation : déplace la carte adverse la plus forte ici vers un autre lieu où il reste de la place ; si elle bouge, elle perd 2 de puissance et ta carte la plus faible ici gagne +2. Exige Mā‘at et Set dans le deck. | `2027-04-01` | `2027-03-27` | Mā‘at (15 nov.) et Set (1er nov.) déjà sortis. Respecte `fated` (Ananké, Uzume). |
| `ulaphares` | Aphrodite X Arès | 5 | 4 | desir | U | Révélation : −1 de puissance à chaque carte adverse ici, puis rejoue la Révélation de la dernière carte que tu as révélée ce tour. Ne compte pas pour Nike. Exige Aphrodite et Arès dans le deck. | `2027-04-01` | `2027-03-27` | Aphrodite et Arès déjà sortis. Respecte `isAph` / `replayable` pour éviter toute boucle. |

#### Sortie du 15 avril 2027 (`rel:"2027-04-15"`, `soon:"2027-04-10"`) — 10 cartes

| id | Nom | Coût | Puis. | Faction | Rareté | Effet proposé | `rel` | `soon` | Équilibre / Mécanismes / Attention |
|---|---|---:|---:|---|---|---|---|---|---|
| `nammu` | Nammu | 4 | 3 | helvara | U | Continu : chaque fois que tu joues une autre carte Helvara dans n'importe quel lieu, ta carte Helvara la plus faible ici gagne +2 de puissance. Exige 8 cartes Helvara dans le deck, Nammu comprise. | `2027-04-15` | `2027-04-10` | **2e UL de faction Helvara** (150 parties, pas d'événement en avril → le 15). **Note** : vérifier `journalHTML` (voir `calendrier-et-en-attente.md` ligne 60) pour afficher la 2e UL après la 1re. |
| `jordan_pb` | Jordan, Page Blanche | 2 | 1 | primordial | E | Révélation : les cartes de ta main qui n'ont pas d'effet gagnent +2 de puissance, et pioche 1 carte. | `2027-04-15` | `2027-04-10` | Variante de Jordan (`base:"jordan"`). Donne une niche fun aux cartes sans effet (Colosse, Dévote, jetons en main). |
| `ulsomnambule` | La Somnambule X La Reine | 5 | 4 | helvara | U | Lien : +1 de puissance par autre carte Helvara à toi ici. Continu : tes cartes Helvara dans les lieux voisins ont +2 de puissance. Exige La Somnambule du Flon et La Reine de Sévelin dans le deck. | `2027-04-15` | `2027-04-10` | Sort 15 jours **après** ses deux personnages (1er avril). Forte en deck mono-Helvara, à mesurer (plafond naturel par 8 cartes dans les lieux voisins). |
| `ulposathe` | Poséidon X Athéna | 5 | 4 | primordial | U | Révélation : renvoie dans la main adverse la carte adverse la plus chère de coût 4 ou moins ici, puis pioche 1 carte. Exige Poséidon et Athéna dans le deck. | `2027-04-15` | `2027-04-10` | Poséidon (1er déc.) et Athéna (15 nov.) déjà sortis. Respecte `fated` / `untargetable`. |
| `ularesathe` | Arès X Athéna | 5 | 5 | primordial | U | Révélation : −2 de puissance à la carte adverse la plus forte ici. Si tu mènes ici après cet effet, pioche 1 carte. Exige Arès et Athéna dans le deck. | `2027-04-15` | `2027-04-10` | Arès et Athéna déjà sortis. Effet lisible et équilibré (équivalent 5/7 conditionnel + pioche). |
| `ulheradio` | Héra X Dionysos | 5 | 5 | jugement | U | Tentation : chaque carte adverse ici perd 1 de puissance, ou +2 de puissance (le pire pour l'adversaire). Révélation : chaque joueur défausse une carte au hasard ; si la carte adverse défaussée était plus forte que la tienne, +3 de puissance. Exige Héra et Dionysos dans le deck. | `2027-04-15` | `2027-04-10` | Héra (1er févr.) et Dionysos (1er déc.) déjà sortis. Tirage `gPick`. |
| `ulinaere` | Inanna X Ereshkigal | 6 | 6 | jugement | U | Verdict 4 : détruit la carte adverse la plus forte ici de puissance 4 ou moins. Rien ne la protège. Révélation : les autres cartes ici reviennent à leur puissance de base. Exige Inanna et Ereshkigal dans le deck. | `2027-04-15` | `2027-04-10` | Inanna et Ereshkigal déjà sorties. Très fort contre les decks à buffs : à surveiller en simulation (peut passer à 6/5). |
| `ulbaldere` | Baldur X Ereshkigal | 6 | 5 | jugement | U | Continu : tes cartes ici ne peuvent être ni détruites ni affaiblies (sauf par « rien ne les protège »). Révélation : détruit la carte adverse la plus faible ici (3 ou moins). Exige Baldur et Ereshkigal dans le deck. | `2027-04-15` | `2027-04-10` | Baldur (1er déc.) et Ereshkigal (1er oct.) déjà sortis. |
| `ulbaldfrigg` | Baldur X Frigg | 5 | 4 | jugement | U | Révélation : attire ici la carte adverse la plus faible d'un autre lieu, s'il y a de la place. Continu : ne peut être ni détruite ni affaiblie par les cartes de coût 3 ou plus. Exige Baldur et Frigg dans le deck. | `2027-04-15` | `2027-04-10` | Baldur (1er déc.) et Frigg (1er févr.) déjà sortis. Clin d'œil à la faiblesse de Baldur aux petits coûts (gui). |
| `ulsusama` | Susanoo X Amaterasu | 5 | 5 | jugement | U | Continu : tes cartes ici ne peuvent pas être affaiblies. Révélation : déplace ton autre carte la plus faible ici vers un autre lieu où elle gagne +3 de puissance. Exige Susanoo et Amaterasu dans le deck. | `2027-04-15` | `2027-04-10` | Susanoo (1er nov.) et Amaterasu (1er oct.) déjà sortis. |

---

### Mai 2027 — 23 cartes (17 le 1er mai + 6 le 15 mai)
*Thème : **Tentation (Désir)**, **Verdict (Jugement)**, **Panthéon Primordial**, **Ymir** (2e UL Primordial le 15 car pas d'événement en mai), **Xiuhcoatl** (« Ardeur »), et les **4 dernières fusions**.*

#### Sortie du 1er mai 2027 (`rel:"2027-05-01"`, `soon:"2027-04-26"`) — 17 cartes

| id | Nom | Coût | Puis. | Faction | Rareté | Effet proposé | `rel` | `soon` | Équilibre / Mécanismes / Attention |
|---|---|---:|---:|---|---|---|---|---|---|
| `daji` | Daji | 2 | 2 | desir | R | Tentation : chaque carte adverse ici perd 1 de puissance, ou +2 de puissance (le pire pour l'adversaire). | `2027-05-01` | `2027-04-26` | Donne une carte `Tentation` pure à coût 2 (différente des 3/3 actuelles). |
| `aine` | Áine | 3 | 3 | desir | E | Tentation : chaque carte adverse ici perd 1 de puissance, ou +2 de puissance (le pire pour l'adversaire). Révélation : +1 de puissance à ton autre carte la plus faible ici. | `2027-05-01` | `2027-04-26` | Différencie Áine de Daji / Benzaiten. |
| `baba_yaga` | Baba Yaga | 4 | 4 | desir | E | Tentation : chaque carte adverse ici perd 1 de puissance, ou +2 de puissance (le pire pour l'adversaire). Révélation : si l'adversaire a déjà prêté Serment ici (d'un tour précédent), chaque carte adverse ici perd 1 de puissance supplémentaire. | `2027-05-01` | `2027-04-26` | **Carte Serment (« Parjure »)** : lit un Serment adverse déjà révélé (compatible duel simultané). |
| `benzaiten` | Benzaiten | 3 | 2 | desir | R | Tentation : chaque carte adverse ici perd 1 de puissance, ou +2 de puissance (le pire pour l'adversaire). Révélation : pioche 1 carte si tu mènes ici. | `2027-05-01` | `2027-04-26` | Synergie tempo Désir. |
| `mago` | Mago | 3 | 3 | desir | R | Continu : tes cartes ici de puissance de base 2 ou moins ont +2 de puissance. | `2027-05-01` | `2027-04-26` | Synergie Kitsune, Illusions, Izzy, Mohini, Plumes. |
| `guanyin` | Guanyin | 4 | 3 | desir | E | Révélation : rend leur puissance de base à toutes tes cartes affaiblies dans les 3 lieux, puis +1 de puissance à chacune d'elles. | `2027-05-01` | `2027-04-26` | Contre global aux decks affaiblissement (Nergal, Hathor, Balor), sans casser le tour. |
| `sif` | Sìf | 2 | 2 | desir | C | Révélation : +2 de puissance si tu as une carte de coût 4 ou plus dans ta main. | `2027-05-01` | `2027-04-26` | Bonne commune Désir de début de partie. |
| `ra` | Ra | 4 | 3 | jugement | E | Verdict 2 : détruit la carte adverse la plus forte ici de puissance 2 ou moins. Continu : si un Serment est posé ici, +3 de puissance. | `2027-05-01` | `2027-04-26` | **Carte Serment** + `Verdict 2`. Différencie Ra des 3 autres Verdict. |
| `thanatos` | Thanatos | 4 | 3 | jugement | E | Verdict 3 : détruit la carte adverse la plus forte ici de puissance 3 ou moins. | `2027-05-01` | `2027-04-26` | **Piste Verdict 3** (`feuille-de-route.md`). Propre et lisible. |
| `yama` | Yama | 5 | 4 | jugement | E | Verdict 3 : détruit la carte adverse la plus forte ici de puissance 3 ou moins. Si une carte est détruite ainsi, +2 de puissance. | `2027-05-01` | `2027-04-26` | **Piste Verdict 3** haut coût : 5/6 + destruction si cible présente, 5/4 sinon. |
| `shango` | Shango | 3 | 3 | jugement | R | Verdict 2 : détruit la carte adverse la plus forte ici de puissance 2 ou moins. Révélation : si tu as prêté Serment ailleurs, −1 de puissance à la carte adverse la plus forte ici avant le Verdict. | `2027-05-01` | `2027-04-26` | **Carte Serment** : permet de faire tomber une puissance 3 dans le seuil du Verdict 2 ! **Attention ordre** : dans le moteur, le mot-clé se déclenche avant `revealFx` ; il faudra soit gérer ce −1 dans le Verdict de Shango, soit dire « Verdict 3 si tu as prêté Serment ailleurs » (plus simple et 100 % compatible avec l'ordre actuel). |
| `maui` | Maui | 3 | 3 | primordial | R | Révélation : attire ici la carte adverse la plus faible d'un autre lieu, s'il y a de la place. | `2027-05-01` | `2027-04-26` | Hameçon de Maui ! Symétrique de Frigg (attire la plus faible au lieu de la plus forte, coût 3 au lieu de 4). |
| `yemanja` | Yemanja | 4 | 4 | primordial | R | Continu : tes cartes ici ne peuvent pas être déplacées par un effet adverse. Révélation : +1 de puissance à tes autres cartes ici. | `2027-05-01` | `2027-04-26` | Contre aux decks déplacement (Set, Éris, Frigg, Hédoné). |
| `shiva` | Shiva | 5 | 5 | primordial | E | Révélation : détruit ta carte la plus faible dans chacun des deux autres lieux. +3 de puissance pour chacune. | `2027-05-01` | `2027-04-26` | Thème destruction / renaissance. Peut monter à 5/11 en sacrifiant 2 petites cartes (cohérent avec Troll 5/9). |
| `sedna` | Sedna | 3 | 2 | primordial | R | Révélation : les cartes adverses ici de coût 2 ou moins perdent 1 de puissance. | `2027-05-01` | `2027-04-26` | Contre aux decks essaim (Helvara / jetons). |
| `namaka` | Namaka | 4 | 4 | primordial | E | Révélation : annule les bonus de puissance des cartes adverses ici. Si Pele est en jeu (n'importe où), +2 de puissance. | `2027-05-01` | `2027-04-26` | Sœur rivale de Pele ! Réutilise la mécanique de `shamash` (perte de bonus) sur tout le lieu. |
| `dumuzi` | Dumuzi | 2 | 2 | primordial | C | Continu : +4 de puissance si cette carte a été ressuscitée. | `2027-05-01` | `2027-04-26` | Mythe du retour des Enfers. Utilise le marqueur `c.risen` déjà existant (Hadès, Hel, Loviatar, Tombeau) — en Continu car `resurrect()` ne déclenche pas la Révélation. |

#### Sortie du 15 mai 2027 (`rel:"2027-05-15"`, `soon:"2027-05-10"`) — 6 cartes

| id | Nom | Coût | Puis. | Faction | Rareté | Effet proposé | `rel` | `soon` | Équilibre / Mécanismes / Attention |
|---|---|---:|---:|---|---|---|---|---|---|
| `ymir` | Ymir | 5 | 5 | primordial | U | Continu : +2 de puissance par carte détruite ou défaussée de ton côté pendant la partie (+8 au maximum). Exige 8 cartes Primordial dans le deck, Ymir comprise. | `2027-05-15` | `2027-05-10` | **2e UL de faction Primordial** (150 parties, pas d'événement en mai → le 15). Plafonnée à 5/13 pour ne pas dépasser Ananké. |
| `xiuhcoatl` | Xiuhcoatl | 5 | 4 | primordial | L | Révélation : **Ardeur** — double la puissance de ton autre carte la plus faible ici (+6 de bonus au maximum). | `2027-05-15` | `2027-05-10` | **Reprend l'idée « Ardeur »** (`docs/calendrier-et-en-attente.md` ligne 75) ! Plafond +6 indispensable pour éviter des combos infinis avec Troll/Yarden/Apsu. |
| `ultyphgaia` | Typhon X Gaïa | 6 | 5 | primordial | U | Révélation : au tour suivant, les cartes adverses coûtent 1 de plus. Continu : +2 de puissance par lieu où ton côté est plein. Exige Typhon et Gaïa dans le deck. | `2027-05-15` | `2027-05-10` | Typhon (1er janv.) et Gaïa (1er mars) déjà sortis. |
| `ulcircal` | Circé X Calypso | 6 | 4 | desir | U | Révélation : la carte adverse la plus forte ici devient captive (puissance 0 tant que Circé X Calypso reste en jeu), et toutes les autres cartes adverses de puissance 2 ou moins ici deviennent des Pourceaux. Exige Circé et Calypso dans le deck. | `2027-05-15` | `2027-05-10` | Circé (1er déc.) et Calypso (1er nov.) déjà sorties. |
| `uloshoya` | Oshun X Oya | 6 | 4 | desir | U | Révélation : change la carte adverse la plus forte ici en carte de puissance 1 sans effet, puis +1 de puissance à toutes tes autres cartes dans les 3 lieux. Exige Oshun et Oya dans le deck. | `2027-05-15` | `2027-05-10` | Oshun (1er déc.) et Oya (base) déjà sorties. Très fort au tour 6 : à mesurer en simulation (passer à 6/3 si besoin). |
| `ulhadper` | Hadès X Perséphone | 6 | 5 | primordial | U | Révélation : l'effet du lieu s'arrête, puis ressuscite ici ta carte détruite la plus forte (sans Révélation). Exige Hadès et Perséphone dans le deck. | `2027-05-15` | `2027-05-10` | Hadès (1er déc.) et Perséphone (base) déjà sortis. Combine exactement les deux mythes. |

---

### Juillet 2027 — 2 cartes (Été / Canicule)

| id | Nom | Coût | Puis. | Faction | Rareté | Effet proposé | `rel` | `soon` | Équilibre / Mécanismes / Attention |
|---|---|---:|---:|---|---|---|---|---|---|
| `source_e` | La Source, Nuit de Canicule | 3 | 2 | helvara | U | *(Même effet que La Source)* Continu : les Révélations de tes autres cartes Helvara jouées ici se déclenchent deux fois. Exige 8 cartes Helvara dans le deck, La Source, Nuit de Canicule comprise. | `2027-07-01` | `2027-06-26` | Variante estivale d'UL de faction. Sortie le 1er juillet (événement d'été si Jordan en crée un ; sinon le 15 juillet). |
| `tehom_e` | Tehom, Canicule Abyssale | 3 | 3 | primordial | E | Ère : +2 de puissance une fois en jeu depuis 2 tours. Révélation : si tu ne mènes pas ici, +2 de puissance. | `2027-07-01` | `2027-06-26` | Variante estivale de Tehom (`base:"tehom"`). |

---

### Décembre 2027 — 2 cartes (Noël / Solstice d'Hiver 2027)

| id | Nom | Coût | Puis. | Faction | Rareté | Effet proposé | `rel` | `soon` | Équilibre / Mécanismes / Attention |
|---|---|---:|---:|---|---|---|---|---|---|
| `hedone_n` | Hédoné de Noël | 4 | 2 | desir | U | *(Même effet qu'Hédoné)* Continu : à la fin de chaque tour, attire ici la carte adverse la plus faible d'un autre lieu, s'il y a de la place, et la charme tant qu'Hédoné reste en jeu. 2 fois maximum. Exige 8 cartes Désir dans le deck, Hédoné de Noël comprise. | `2027-12-14` | `2027-12-09` | Base `hedone` sortie le 15 janv. 2027 → Noël 2027. |
| `source_h` | La Source, Solstice d'Hiver | 3 | 2 | helvara | U | *(Même effet que La Source)* Continu : les Révélations de tes autres cartes Helvara jouées ici se déclenchent deux fois. Exige 8 cartes Helvara dans le deck, La Source, Solstice d'Hiver comprise. | `2027-12-14` | `2027-12-09` | Base `source` sortie le 1er févr. 2027 → Noël / Solstice 2027. |

---

## 5. Points à trancher par Jordan avant toute mise en code

1. **Noël 2026 vs Noël 2027** : `joanna_n`, `yarden_n` (14 déc. 2026) et `medee_r`, `yarden_r` (31 déc. 2026) peuvent sortir dès décembre 2026 car leurs cartes de base sont déjà sorties. Pour `hedone_n` et `source_h`, leurs cartes de base sortent en janvier/février 2027 : confirme-tu de les garder pour **décembre 2027** ?
2. **Variantes d'ultra-légendaires de faction** (`ananke_p`, `hedone_v`, `hedone_p`, `hedone_n`, `nike_p`, `source_e`, `source_h`) : comme décidé pour `nike_v` et `ananke_r`/`ananke_v`, elles gardent ici le **même effet que la base** (nouvelle illustration + quête saisonnière). Souhaites-tu qu'elles soient gagnées par quête saisonnière (`ULS`), ou dans les paquets d'édition ?
3. **Secondes ultra-légendaires de faction** (`nammu` en avril, `ymir` en mai) : `journalHTML` n'affiche aujourd'hui que la première UL par faction. Il faudra un petit ajustement d'interface pour afficher la seconde à 150 parties une fois la première gagnée.
4. **Saison Été / Canicule** (juillet 2027) : veux-tu en faire un petit événement (paquet / fond d'été) ou de simples cartes de vague du 1er juillet ?
5. **Équilibrage** : chaque nouvelle vague devra passer par `node outils/equilibrage.js` et `balance-reviewer` avant publication, en particulier les cartes signalées comme potentiellement fortes (`calypso_v`, `ulqetjor_v`, `ulinaere`, `uloshoya`, `tehom`, `kitsune_r`).
