# CogCremental

Prototype jouable de jeu incrémental autour d’un atelier d’engrenages. Le projet
est volontairement autonome : aucun outil de build ni dépendance à installer.

## Lancer le jeu

Ouvrez `index.html` dans un navigateur moderne, ou servez le dossier avec un
serveur HTTP local :

```sh
python3 -m http.server 8000
```

Puis ouvrez <http://localhost:8000>.

## Jouer

- Maintenez le clic n’importe où dans la zone de jeu, ou maintenez la barre
  espace, pour entraîner la roue sans faire défiler la page. La vitesse augmente
  progressivement selon le couple disponible et le poids total du mécanisme :
  plus il est lourd par rapport à la puissance, plus la mise en vitesse est lente.
- La roue centrale rapporte de l’or et de l’expérience à chaque rotation. Les
  engrenages affichent un popup d’or à chaque révolution complète et ajoutent
  leurs propres gains par rotation ; plus ils tournent vite, plus les gains par
  seconde augmentent.
- L’amélioration **Force manuelle** augmente le couple du joueur. Si le
  couple manuel ne suffit pas, le moteur fournit uniquement le couple manquant
  et ne consomme rien si le joueur couvre toute la demande. Si le couple combiné
  reste insuffisant, une jauge d’endurance apparaît sur le curseur ; relâchez
  pour la recharger. Maintenez **Shift** en cliquant sur une amélioration pour
  en acheter le maximum possible avec l’or disponible.
- La boutique regroupe les **Améliorations** et les **Engrenages** dans deux
  onglets. Un indicateur signale une amélioration achetable ; il disparaît quand
  l’onglet est consulté et revient lorsqu’une amélioration devient de nouveau
  disponible. Le moteur consomme de l’énergie ; son couple maximal disponible
  baisse avec la réserve (et le moteur s’arrête à zéro). Un générateur d’énergie,
  débloqué au niveau 3, produit 0,5 unité à chaque rotation. La réserve est
  plafonnée à 1 000 unités, affichée avec sa jauge et son bilan net de
  production/consommation.
- Le générateur de prestige se débloque au niveau 6. Il produit un point après
  avoir maintenu au moins 5 tours par seconde pendant 10 secondes consécutives ;
  toute baisse sous ce seuil remet le compteur à zéro. Chaque point augmente
  son poids d’une unité. Les générateurs sont dans la catégorie **Spéciaux** ;
  un seul exemplaire de chaque type peut être en service. Ils ne produisent pas
  d’or ni d’expérience.
- Les engrenages se débloquent progressivement. Chaque fiche indique son
  diamètre, ses gains par rotation et son poids. Cliquez sur le bord d’une roue
  pour l’engrener, ou près de son centre pour superposer des tailles différentes
  et créer un gear-up. Les engrenages générateurs se placent dans l’atelier comme
  les autres roues ; les plus grands passent derrière les plus petits. Les touches
  **1 à 0** achètent l’engrenage portant la touche correspondante dans la boutique.
- Au-dessus de 110% du couple demandé, la roue atteint sa vitesse max en 2,5 s ;
  entre 100% et 110%, en 5 s. Sous 100%, un effort manuel permet de l’atteindre
  en 8 s, au prix d’un point d’endurance par seconde et par TQ manquant. Sans
  effort manuel, le moteur seul ne peut pas accélérer la roue s’il fournit moins
  que le couple demandé.
- Cliquez sur un engrenage posé pour afficher ses actions. **Déplacer** est
  disponible si aucune autre roue ne dépend de lui ; **Supprimer** rembourse 70%
  de son prix et recule le prix du type dans la boutique. La roue centrale ne
  peut pas être retirée.
- La progression est sauvegardée automatiquement dans le stockage local du
  navigateur. Le bouton **CHEAT** en haut de page permet de modifier l’or,
  l’énergie (de 0 à 1 000) et le niveau ; ces changements sont sauvegardés
  immédiatement. Utilisez le bouton ↻ pour recommencer.

## Prototype

La simulation tourne dans un canvas 2D : les engrenages ajoutés transmettent
visuellement la rotation et leurs poids influencent le couple demandé ainsi
que l’inertie de démarrage. Les valeurs d’équilibrage sont regroupées dans
`game.js` pour faciliter les ajustements.
