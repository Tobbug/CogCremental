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
  Le cycle commence avec 0 or et 0 EXP ; la roue centrale produit désormais
  suffisamment de ressources pour atteindre rapidement les premiers
  déblocages.
- La roue centrale rapporte de l’or et de l’expérience à chaque rotation. Les
  engrenages affichent un popup d’or à chaque révolution complète et ajoutent
  leurs propres gains par rotation ; plus ils tournent vite, plus les gains par
  seconde augmentent.
- L’amélioration **Force manuelle** augmente le couple du joueur. Si le
  couple manuel ne suffit pas, le moteur fournit uniquement le couple manquant
  et ne consomme rien si le joueur couvre toute la demande. Le moteur tourne
  automatiquement dès son achat, sans interrupteur, à 100% de puissance et
  adapte sa consommation au couple fourni.
  Maintenez **Shift** en cliquant sur une amélioration pour en acheter le maximum
  possible avec l’or disponible.
- La boutique regroupe les **Améliorations**, les **Engrenages**, les **Défis**
  et le **Prestige** dans quatre onglets. Les onglets verrouillés restent cachés.
  Un indicateur signale une amélioration achetable ; il disparaît quand
  l’onglet est consulté et revient lorsqu’une amélioration devient de nouveau
  disponible. Le moteur consomme de l’énergie ; son couple maximal disponible
  baisse avec la réserve et devient nul si elle est vide. Un générateur d’énergie,
  débloqué au niveau 3, produit 0,5 unité à chaque rotation. La réserve est
  plafonnée à 1 000 unités. La jauge indique séparément la génération, la
  consommation du moteur et le bilan énergétique net.
- Les améliorations répétables ont des plafonds : vitesse maximale 10, inertie 8,
  revenus d’or et d’EXP 8 chacun, force manuelle 8, torque moteur 8 et économie
  d’énergie 6. La boutique indique les niveaux, le plafond et l’effet estimé du
  prochain achat ; les achats Shift s’arrêtent automatiquement au maximum.
- Au niveau 5, choisissez une spécialisation : **Atelier productif** apporte
  +20% d’or et d’EXP, ou **Atelier mécanique** +20% de torque manuel et moteur.
  Le premier choix est gratuit ; changer de voie coûte de l’or, avec un coût
  croissant. Le choix reste réversible et ne bloque pas les autres améliorations.
- Un objectif suivant apparaît avec la progression : il rappelle les prochains
  déblocages, la spécialisation ou les conditions du générateur de prestige.
- Le générateur de prestige se débloque au niveau 6. Il charge du prestige à
  une vitesse proportionnelle à ses rotations, sans seuil ni plafond de débit.
  Chaque charge accumulée augmente le couple demandé par le générateur, ce qui
  ralentit progressivement son accumulation sans l’arrêter. La charge peut aussi
  être augmentée par les défis, mais les points ne sont attribués qu’au
  déclenchement du prestige. Chaque point de prestige disponible augmente
  également le poids du générateur d’une unité. Les générateurs sont dans la catégorie
  **Spéciaux** ;
  un seul exemplaire de chaque type peut être en service. Ils ne produisent pas
  d’or ni d’expérience.
- Les **défis** offrent des charges de prestige uniques : effectuer 100 ou 1 000
  rotations, monter un gear-up, faire fonctionner le moteur avec un surplus
  d’énergie pendant 10 secondes, atteindre la vitesse maximale, installer
  8 engrenages, posséder 10 000 ◈ ou atteindre le niveau 15. Les derniers jalons
  demandent une transmission et une progression bien développées. Une fois un
  défi accompli, sa charge reste disponible même si la vitesse ou les
  ressources diminuent ensuite. Réclamez la charge dans l’onglet **Défis**.
- À partir du niveau 10, effectuez un **prestige** pour recommencer au niveau 1
  et recevoir les points issus du niveau atteint et de la charge accumulée
  (le bonus de niveau augmente tous les trois niveaux). Les points, défis
  réclamés et bonus permanents sont conservés ; les
  ressources de cycle, engrenages et améliorations classiques sont réinitialisés.
  Achetez dans l’onglet **Prestige** des fonds de départ, du couple manuel,
  de la vitesse, des revenus, du rendement de prestige ou les plans permanents
  du mini, du géant et du toggle. Après sa première ouverture, l’onglet Prestige reste
  disponible, y compris après un prestige.
- Les engrenages se débloquent progressivement. Chaque fiche indique son
  diamètre, ses gains par rotation, son poids et une estimation de son impact
  s’il est posé sur la roue centrale. Après l’achat, le fantôme de placement
  estime le couple ajouté, la vitesse cible, les revenus et la génération
  d’énergie selon l’emplacement choisi. Cliquez sur le bord d’une roue pour
  l’engrener, ou près de son centre pour superposer des tailles différentes et
  créer un gear-up. Les engrenages générateurs se placent dans l’atelier comme
  les autres roues. Les engrenages sont triés du plus petit au plus grand.
  Vous pouvez aussi glisser une fiche d’engrenage du shop
  directement dans l’atelier pour l’acheter et le poser. Les touches **1 à 0**
  achètent l’engrenage portant la touche correspondante.
- La vitesse suit le rapport entre le couple total disponible et le couple
  demandé, plafonné à 100% : par exemple, 10 TQ disponibles pour 20 TQ demandés
  donnent 50% de la vitesse maximale. La vitesse évolue progressivement vers
  cette cible.
- Survolez un engrenage pour afficher son nom et mettre en évidence toute sa
  chaîne dépendante. Maintenez le clic sur un engrenage de fin de ligne pour le
  déplacer ; relâchez-le sur un nouvel emplacement valide pour le poser. Une
  corbeille apparaît pendant le déplacement : relâchez dessus pour supprimer
  immédiatement et récupérer 100% de sa valeur, et faire reculer le prix du
  type dans la boutique. La roue centrale ne peut pas être déplacée ni retirée.
  Après un achat, annulez la pose avec le bouton dans l’atelier ou
  **Échap** pour récupérer le coût exact, y compris si la page est rechargée
  avant la pose.
- Une icône **i** marque les engrenages nouvellement débloqués après une montée
  de niveau ou l’achat d’un plan de prestige ; elle disparaît après consultation
  de l’onglet Engrenages.
- Les engrenages **toggle**, débloqués dans la boutique Prestige, peuvent être
  activés ou désactivés d’un clic ; une branche désactivée ne transmet plus
  son mouvement.
- Les informations encore verrouillées restent masquées : statistiques moteur,
  réserve d’énergie, prestige, onglet prestige et fiches d’engrenages non
  débloqués apparaissent uniquement lorsqu’ils deviennent disponibles.
- La progression est sauvegardée automatiquement dans le stockage local du
  navigateur toutes les 1,5 secondes. Le bouton 💾 force une sauvegarde
  immédiate. Les sauvegardes endommagées sont signalées et ne sont pas écrasées
  automatiquement. Utilisez le bouton ↻ pour effacer la sauvegarde et recommencer
  sans recharger la page.
- Le menu **CHEAT** est masqué au démarrage. Entrez **↑ ↑ ↓ ↓ ← → ← →** pour
  l’activer et l’ouvrir ; entrez à nouveau la séquence pour le fermer et le
  masquer. Le code n’utilise ni B, ni A, ni Start. Le menu permet de modifier
  l’or, l’énergie (de 0 à 1 000) et le niveau.

## Prototype

La simulation tourne dans un canvas 2D : les engrenages ajoutés transmettent
visuellement la rotation et leurs poids influencent le couple demandé ainsi
que l’inertie de démarrage. Les valeurs d’équilibrage sont regroupées dans
`game.js` pour faciliter les ajustements.
