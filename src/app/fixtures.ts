import type { Achievement } from './contracts'

const samples = [
  {
    id: 'atelier-eau',
    title: 'Atelier de l’eau',
    year: 2012,
    countries: ['FR', 'BE'],
    category: 'environnement-alimentation',
  },
  {
    id: 'classe-mobile',
    title: 'Classe mobile',
    year: 2012,
    countries: ['BE'],
    category: 'societe-education',
  },
  {
    id: 'balise-orbitale',
    title: 'Balise orbitale',
    year: 2018,
    countries: ['JP'],
    category: 'espace',
  },
  {
    id: 'reseau-thermique',
    title: 'Réseau thermique local',
    year: 2021,
    countries: ['IS'],
    category: 'energie-climat',
  },
  {
    id: 'laboratoire-mobile',
    title: 'Laboratoire mobile',
    year: 2024,
    countries: ['SN', 'FR'],
    category: 'sante',
  },
  {
    id: 'navette-cotiere',
    title: 'Navette côtière autonome',
    year: 2040,
    countries: ['PT'],
    category: 'transports',
  },
] as const

export const sampleAchievements: readonly Achievement[] = samples.map((sample, index) => ({
  ...sample,
  kind: sample.year === 2040 ? 'prospective' : 'historical',
  lepine: false,
  summary: 'Exposition fictive utilisée pour tester le parcours du musée.',
  story: {
    problem: 'Un besoin local appelle une réponse collective.',
    discovery: 'L’équipe teste sa proposition pendant un atelier.',
    humanImpact: 'Les participants échangent sur les usages de cette proposition.',
    futurePotential: 'D’autres équipes pourraient adapter cette approche à leurs besoins.',
  },
  relatedAchievements: [samples[(index + 1) % samples.length].id],
  image: {
    src: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR2sAAAAASUVORK5CYII=',
    alt: 'Image de test',
    credit: 'Équipe Amadeus',
    license: 'CC0-1.0',
  },
  sources: [
    { label: 'Source fictive A', url: 'https://source-a.example/' },
    { label: 'Source fictive B', url: 'https://source-b.example/' },
  ],
}))
