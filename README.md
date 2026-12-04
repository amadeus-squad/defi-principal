# amadeus
Projet national de l’équipe Amadeus pour la Nuit de l’Info 2026

## Développement

Utiliser Node.js 22.22.2 ou une version compatible indiquée dans `package.json`.

```sh
npm ci
npm run dev
```

## Vérification

```sh
npm run typecheck
npm test -- --coverage --coverage.reporter=lcov
npm run build
```

Le rapport LCOV est généré dans `coverage/lcov.info`.

## Développer un lot du musée

Les types des expositions, filtres et modes sont dans [contracts.ts](src/app/contracts.ts). Les propriétés des écrans et les fonctions attendues du catalogue sont dans [screens.ts](src/app/screens.ts). Les six [expositions fictives](src/app/fixtures.ts) permettent de monter un écran en test sans attendre le catalogue final.

Pour vérifier un parcours complet pendant le développement, monter [MuseumRouter](src/app/MuseumRouter.tsx) dans un `BrowserRouter` ou un `MemoryRouter`, en lui fournissant le catalogue, les écrans et un [store du musée](src/store/museumStore.ts) créé avec ce catalogue. Le [test du routeur](tests/museum-router.test.tsx) montre le raccordement sur des écrans simulés. La page d’accueil actuelle sert de point d’entrée jusqu’à l’intégration des écrans.

Lors du raccordement sur un hébergement statique, configurer les routes de l’application pour qu’un accès direct ou un rafraîchissement serve `index.html`. Les fichiers statiques doivent continuer à être servis à leur URL.

## Catalogue des expositions

Le [catalogue JSON](src/data/catalogue.json) contient les fiches relues à partir
de la grille des sujets. Six [fiches fictives](tests/fixtures/expositions-fictives.csv)
illustrent le format utilisé dans les tests.

Lancer `npm run catalogue:apercu` pour explorer les six fiches fictives sur
la frise, le globe et la carte des domaines.

```sh
npm run catalogue:importer -- chemin/vers/fiches-relues.csv
npm run catalogue:valider
```

Exporter le tableau en UTF-8 avec le point-virgule comme séparateur. Conserver
toutes les colonnes de l’en-tête ci-dessous. Utiliser des guillemets doubles
autour d’une cellule qui contient un point-virgule ou un saut de ligne. Doubler
les guillemets qui font partie du texte de la cellule.

```csv
id;titre;annee;pays;categorie;type;concours_lepine;resume;page_1;page_2;page_3;page_4;page_5;source_1;source_2;image_fichier;image_alt;image_credit;image_licence;image_generee_par_ia;modele_3d;expositions_liees
```

- Garder un identifiant stable en minuscules, par exemple `atelier-solaire`.
  Utiliser des codes pays ISO alpha-2 en majuscules, par exemple `FR|MR`.
  Séparer également les identifiants des expositions liées par `|`.
- Reprendre les identifiants de catégorie définis dans le [schéma](src/data/schema.js).
  Saisir `historique` ou `prospectif` pour le type, et `oui` ou `non` pour
  le Concours Lépine et la génération de l’image par IA.
- Renseigner les trois premières pages et les deux liens HTTP(S) de sources.
  Les pages 4 et 5, le modèle et les expositions liées peuvent rester vides.
  La relecture éditoriale vérifie l’indépendance des sources et les droits sur les médias.
- Indiquer les chemins des médias par rapport à `public/`, par exemple
  `images/atelier.webp` et `models/atelier.glb`.

L’import ajoute les nouveaux identifiants et remplace les fiches existantes qui
figurent dans le CSV. Les autres fiches restent dans le catalogue. L’import
vérifie toutes les relations avant d’écrire. Si une commande est interrompue
brutalement et laisse `src/data/catalogue.json.tmp`, supprimer ce fichier une
fois qu’aucun import ne tourne.

Les cartes peuvent importer `catalogue`, `filtrerExpositions` et
`grouperExpositions` depuis `src/data/index.js`. Les filtres fournis se
cumulent. Le regroupement renvoie une `Map` triée des groupes peuplés et
inclut une fiche multinationale dans chacun de ses pays.

## Aperçu de l’interface et du mode texte

Lancer `npm run dev` et ouvrir `/examples/interface-texte/` pour essayer les
commandes et parcourir les six expositions fictives. La liste HTML permet de
tester chaque mode dans cet aperçu. La fiche et le retour en 2026 simulent
les actions transmises au reste du musée.

`MuseumControls` et `ExhibitionList` correspondent aux entrées `Controls`
et `List` de `MuseumScreens`. Le lien `SkipLink` peut cibler
`exhibitionListContentId` sur la page de la liste.

## Aperçu des fiches, des livres et du retour en 2026

Lancer `npm run dev` et ouvrir `/examples/fiches-livres-fin/`. Choisir
« Atelier de l’eau » pour voir la fiche illustrée puis parcourir le livre.
La démonstration utilise le store du musée, des expositions fictives et
des noms d’équipe provisoires.

`MuseumDetails` et `Ending` correspondent aux entrées `Details` et `Ending`
de `MuseumScreens`. Fournir le catalogue via la propriété facultative
`relatedCatalogue` pour afficher les titres et les types des expositions liées.
`RestoredMemories` reçoit les expositions et les identifiants restaurés du store.

## Défi CESI — Mascotte

- **Application déployée (test direct sans installation) :** https://amadeus-archive-2046.web.app/
- **Visionneuse 3D dédiée à Cosette :** https://amadeus-archive-2046.web.app/src/cosette/viewer.html
- **Code et documentation technique :** [src/cosette](src/cosette/README.md) · Modèle 3D dans `public/mnemo/` · Sources Blender dans [amadeus-squad/context-mascot](https://github.com/amadeus-squad/context-mascot/tree/main/cosette3d)

### Concept de la mascotte

**Cosette, gardienne des souvenirs**, est une mascotte 3D originale conçue pour le musée d’archives de 2046 de l’équipe Amadeus. Elle accompagne le visiteur tout au long du parcours avec 9 animations 3D, un léger suivi du pointeur, une luminosité qui évolue avec la progression et une voix française pré-enregistrée optionnelle — sans jamais bloquer l’interface ni imposer sa présence.

### Parcours de test rapide (3 minutes pour le jury)

| Situation déclenchante | Comment la reproduire rapidement | Réaction de Cosette |
|---|---|---|
| **1. Accueil sur la page principale** | Ouvrir https://amadeus-archive-2046.web.app/ | Cosette apparaît (`appear`, `talk`), indique comment rejoindre le portail et propose le bouton **Écouter Cosette**. |
| **2. Passage du portail & découverte 2046** | Cliquer sur **« Plonger dans le musée »**, puis **« Explorer »**, puis avancer les étapes (**Interagir**, **Passer**, **Continuer**, **Accéder aux archives**) | Cosette change d’animation (`point`, `think`, `talk`) et adapte sa consigne exacte à chaque étape réelle de la scène. |
| **3. Carte, salle d’archives & restauration d’un souvenir** | Choisir une salle sur la carte, ouvrir une archive, puis cliquer sur **« Restaurer le souvenir »** | Cosette passe en mode célébration (`celebrate`), augmente son éclat et guide vers une autre archive ou la fin de visite. |
| **4. Inactivité prolongée (~25 s)** | Rester inactif ~25 secondes sur n’importe quel écran (ou ~12 s en niveau **Bavarde**) sans toucher la souris ni le clavier | Cosette ajoute automatiquement un rappel bienveillant ; toute interaction remet le minuteur à zéro. |
| **5. Mode dégradé / sans WebGL ou mode texte** | Basculer en mode texte (ou désactiver WebGL) | Le modèle 3D est masqué sans erreur ; Cosette reste parfaitement lisible et exploitable en texte (`role="status"`). |
| **6. Retour en 2026 & au revoir** | Cliquer sur **« Terminer la visite »** puis **« Arriver en 2026 »** | Cosette enchaîne les animations de transition (`sleep`, `wake`, `talk`) puis salue le visiteur (`celebrate`, `disappear`). |

### Contrôle utilisateur, mémorisation et bonus Clippy

Directement depuis le bandeau de Cosette (entièrement utilisable au clavier via `Tab`, `Entrée`/`Espace` et `Échap`) :

- **Réduire / Afficher Cosette :** replie Cosette dans un discret bouton en bas à droite et coupe la voix.
- **Taire / Réactiver :** passe Cosette en mode silencieux (`aria-pressed`), masque le bouton audio et supprime les relances.
- **Réglages → Fréquence (`Discrète` ↔ `Équilibrée` ↔ `Bavarde`) :**
  - **Discrète :** masque le texte derrière un bouton *« Afficher l’indice »* et désactive toute relance d’inactivité.
  - **Équilibrée (par défaut) :** affiche l’aide contextuelle de l’étape et propose un rappel doux après 25 s d’inactivité.
  - **Bavarde :** affiche l’aide contextuelle et relance plus vite après 12 s d’inactivité.
- **Bonus — Mode Clippy (insistant) :** activable dans **Réglages → « Mode Clippy (insistant) »** ; Cosette affiche un badge *Mode Clippy*, relance régulièrement avec des phrases volontairement insistantes et se désactive en un clic via **« Calmer Cosette »** pour comparer avec le réglage sobre.
- **Mémorisation (`localStorage`) :** tous les choix (`minimized`, `muted`, `verbosity`, `clippy`) sont sauvegardés sous la clé `cosette:preferences:v1` ([cosettePreferences.ts](src/cosette/cosettePreferences.ts)). Recharger la page conserve exactement l’état choisi.

### Accessibilité

- **Clavier complet :** tous les contrôles sont des boutons et curseurs natifs avec focus visible (`:focus-visible`), `aria-expanded`, `aria-pressed`, `aria-controls`, `aria-valuetext`, et fermeture du panneau réglages par `Échap` avec retour du focus.
- **Sans son :** 100 % compréhensible par le texte (`role="status"`, `aria-live="polite"`) ; la lecture vocale est déclenchée à la demande.
- **Animations réduites :** respect strict de `prefers-reduced-motion` dans les feuilles de style ([journey-cosette.css](src/cosette/journey-cosette.css)) et dans le moteur 3D ([JourneyModel.tsx](src/cosette/JourneyModel.tsx)).
