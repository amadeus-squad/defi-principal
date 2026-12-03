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
npm test -- --coverage --coverage.reporter=lcov
npm run build
```

Le rapport LCOV est généré dans `coverage/lcov.info`.
