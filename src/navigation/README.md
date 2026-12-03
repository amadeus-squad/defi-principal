# Aperçu indépendant du lot D

Lancer `npm run dev`, puis ouvrir [l’aperçu Navigation](http://localhost:5173/src/navigation/preview.html). Il présente le portail, la découverte et les trois cartes avec les six expositions fictives du socle. La salle de démonstration confirme quel filtre a été envoyé. La salle définitive sera fournie au raccordement.

Les écrans `Gate`, `Discovery` et `ArchiveMap` respectent le contrat [MuseumScreens](../app/screens.ts). Pour le raccordement, utiliser `ArchiveMap` comme écran `Map` et lui transmettre les expositions du catalogue. La sélection communique la valeur au routeur via `onOpenGroup`. Le routeur conserve la responsabilité de la phase et de la navigation vers une salle.

## Médias

- [portal.webp](../scenes/gate/portal.webp) a été généré avec l’outil intégré imagegen puis compressé en WebP. Prompt utilisé : « A wide dark cinematic background for a French future museum website entrance. A monumental circular time portal with two concentric weathered black-metal rings, a fine electric cyan glow and sparse drifting sparks, on the RIGHT half (center at 70% width). It stands in a dark cavernous archive with a reflective charcoal floor. The LEFT 45% is very dark negative space for separate white HTML copy. Realistic 3D production concept art, deep midnight teal and warm-neutral graphite, minimal high-contrast light, low camera, atmospheric perspective, wide 16:9 with ring safely inside frame. No people, text, digits, branding, or interface elements. »
- Le planisphère et les positions ont été préparés à partir des données Natural Earth v5.1.1 dans le domaine public. [Fond de carte](https://www.naturalearthdata.com/downloads/110m-cultural-vectors/110m-admin-0-countries/) et [conditions d’utilisation](https://www.naturalearthdata.com/about/terms-of-use/).
