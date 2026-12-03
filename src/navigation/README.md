# Aperçu indépendant du lot D

Lancer `npm run dev`, puis ouvrir [l’aperçu Navigation](http://localhost:5173/src/navigation/preview.html). Il présente le portail, la révélation de 2046 et les trois cartes avec les six expositions fictives du socle. La salle de démonstration confirme quel filtre a été envoyé. La salle définitive sera fournie au raccordement.

Les écrans `Gate`, `Discovery` et `ArchiveMap` respectent le contrat [MuseumScreens](../app/screens.ts). Pour le raccordement, utiliser `ArchiveMap` comme écran `Map` et lui transmettre les expositions du catalogue. La sélection communique la valeur au routeur via `onOpenGroup`. Le routeur conserve la responsabilité de la phase et de la navigation vers une salle.

## Médias

- Le portail reprend le prototype `playground/gate2/index.html` dans une [scène Three.js](../scenes/gate/portalScene.ts). En mode complet, la caméra suit légèrement le pointeur. Le bouton « Explorer » l’avance vers le portail pendant le fondu. Elle reste immobile en mode léger et lorsque le visiteur réduit les animations. Une version CSS prend le relais si WebGL est indisponible.
- La [révélation](../scenes/gate/revealScene.ts) reprend l’espace sombre du lobby : sol texturé procéduralement avec une grille imparfaite (segments cassés, lignes grises ou presque effacées), brume exponentielle, caméra haute fixe qui suit légèrement le curseur. Le cap « 2046 » reste dans le document pour les lecteurs d’écran et le mode texte, mais n’est plus affiché en grand.
- Le planisphère et les positions ont été préparés à partir des données Natural Earth v5.1.1 dans le domaine public. [Fond de carte](https://www.naturalearthdata.com/downloads/110m-cultural-vectors/110m-admin-0-countries/) et [conditions d’utilisation](https://www.naturalearthdata.com/about/terms-of-use/).
