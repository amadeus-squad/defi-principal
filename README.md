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
