# Proposition d'effets et de dates — Variantes Yarden & 4 fusions DUO

> Les 6 nouvelles cartes sont déjà ajoutées dans `js/cartes.js`, `js/langue-profil.js` (`ULS`), `cartes-en.js` et `interface-en.js` en **mode caché provisoire** (`rel`/`soon` à `2099-01-01`, sans effet codé dans `js/moteur.js`).
> Toutes les images (720×1080, miniature 360×540, avatar 256×256) sont en place dans `images/`, ainsi que les 4 remplacements (`eos_r`, `kali`, `maree`, `ulhel`).

## Correspondance des 4 DUOs (versions exigées)

| id | Carte DUO | Titre / Concept | Statut | Versions exigées (`ULS.req`) |
|---|---|---|---|---|
| `ulyarjor` | Yarden X Jordan | « Le Premier Trait » | Base (hors saison) | `yarden` + `["jordan","jordan_n"]` |
| `ulyarcir` | Yarden X Circé | « Les Deux Lunettes » | Base (hors saison) | `yarden` + `circe` |
| `ulyarnyx` | Yarden X Nyx | « L'Encre et le Vide » | Base (hors saison) | `yarden` + `nyx` |
| `ulyarmed_v` | Yarden X Médée | « Faux & Philtre » | Saisonnière (Saint-Valentin) | `yarden` + `medee_v` *(Médée, Philtre Mortel)* |

---

## Propositions d'effets, stats et dates (100 % jeu simultané)

| id | Nom | Coût | Puis. | Faction | Rareté | `rel` proposée | `soon` | `ex` | Effet proposé | Notes / Équilibre |
|---|---|---:|---:|---|---|---|---|---|---|---|
| `yarden_encre` | Yarden, Encre sur Peau | 5 | 5 | primordial | E | `2027-02-14` | `2027-02-09` | `valentin` | Révélation : −1 de puissance à la carte adverse la plus forte dans chacun des 3 lieux. Si tu as des cartes dans les 3 lieux, +3 de puissance. | Signature « 3 lieux » de Yarden. Février 2027 : 26/30 (27/30 avec `ulyarmed_v`). |
| `yarden_maree` | Yarden, Marée d'Encre | 4 | 4 | primordial | E | `2027-07-01` | `2027-06-26` | — | Ère : +2 de puissance une fois en jeu depuis 2 tours. Révélation : si tu as des cartes dans les 3 lieux, ta carte la plus faible dans chacun des deux autres lieux gagne +2 de puissance. | Coût 4 pour que `Ère` s'active au tour 6. Accompagne `source_e` et `tehom_e` en juillet 2027 (3/30). |
| `ulyarjor` | Yarden X Jordan | 6 | 5 | primordial | U | `2027-05-15` *(ou `2027-06-01`)* | `-5j` | — | Ne peut pas être affaiblie. Révélation : +2 de puissance par lieu où tu as au moins une carte Primordiale (6 au maximum), et pioche 1 carte. Exige Yarden Weiss et Jordan dans le deck. | Inaffaiblissable comme Jordan + présence 3 lieux de Yarden + pioche. |
| `ulyarcir` | Yarden X Circé | 6 | 4 | primordial | U | `2027-05-15` *(ou `2027-06-01`)* | `-5j` | — | Révélation : la carte adverse la plus faible ici (4 ou moins) devient un Pourceau (puissance 1, sans effet) ; si tu as des cartes dans les 3 lieux, toutes les cartes adverses ici de puissance 4 ou moins deviennent des Pourceaux. Exige Yarden Weiss et Circé dans le deck. | Distincte de `ulcirce` (Nyx X Circé) grâce au palier « 3 lieux ». |
| `ulyarnyx` | Yarden X Nyx | 5 | 4 | primordial | U | `2027-05-15` *(ou `2027-06-01`)* | `-5j` | — | Révélation : si tu as des cartes dans les 3 lieux, détruit la carte adverse la plus forte ici (rien ne la protège) ; sinon, −3 de puissance à la carte adverse la plus forte ici. Exige Yarden Weiss et Nyx dans le deck. | Coût 5 : récompense les 3 lieux sans éclipser Nyx (6/5). |
| `ulyarmed_v` | Yarden X Médée | 5 | 4 | primordial | U | `2027-02-14` | `2027-02-09` | `valentin` | Révélation : la carte adverse la plus forte ici perd ses effets et perd 2 de puissance ; si tu as des cartes dans les 3 lieux, elle est aussi empoisonnée (−1 de puissance à la fin de chaque tour, jusqu'à 0). Exige Yarden Weiss et Médée, Philtre Mortel dans le deck. | Combine le philtre de `medee_v` (silence + −2), le poison et les 3 lieux de Yarden. |

## À faire lors de l'implémentation des effets
- Implémenter les 6 cas dans `js/moteur.js` (`revealFx`, `cantWeaken` pour `ulyarjor`, `HITS` / `aiPlan`), incrémenter `BUILD`, lancer `node outils/tests-scenarios.js` et `node outils/equilibrage.js`.
- Mettre à jour `fx`, `cost`, `pow`, `rel`, `soon`, `ex` dans `js/cartes.js` et `cartes-en.js`, puis relancer `node outils/versions.js`.
