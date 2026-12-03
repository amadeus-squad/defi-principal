// Remplace le module virtuel de l’aperçu pendant les tests.
export { CATEGORIES as categories } from '../../src/data/schema.js'

export const expositions = [
  { id: 'atelier', titre: 'Atelier', annee: 2018, pays: ['FR', 'MR'], categorie: 'societe-education', type: 'historique', resume: 'Résumé atelier' },
  { id: 'balise', titre: 'Balise', annee: 2018, pays: ['SN'], categorie: 'espace', type: 'prospectif', resume: 'Résumé balise' },
  { id: 'reseau', titre: 'Réseau', annee: 2031, pays: ['FR'], categorie: 'energie-climat', type: 'prospectif', resume: 'Résumé réseau' },
]
