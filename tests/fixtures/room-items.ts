import type { RoomItem } from '../../src/scenes/room/sphereRoom'

const HISTORICAL = {
  kind: 'historical', label: 'HISTORICAL', popupTag: 'HISTORICAL RECORD (VERIFIED)',
  cta: 'READ THE ARCHIVE RECORD', status: 'ARCHIVED',
} as const
const PROSPECTIVE = {
  kind: 'prospective', label: 'PROSPECTIVE SCENARIO', popupTag: 'PROSPECTIVE SCENARIO (UNVERIFIED)',
  cta: 'READ & DEVELOP 4-CHAPTER BOOK', status: 'UNDEVELOPED',
} as const
const PLACEHOLDER_PAST = {
  summary: 'Placeholder summary text. Replace this with a short, plain description of what happened and why it mattered.',
  impact: 'Placeholder impact text describing the documented effect on people, places or practice.',
}
const PLACEHOLDER_FUTURE = {
  summary: 'Placeholder summary text. Replace this with a short description of the scenario and what would have to be true for it to happen.',
  impact: 'Placeholder impact text describing who could benefit, who could be left out, and what to watch for.',
}

/** Card content of the demonstration room. */
export const ROOM_ITEMS: readonly RoomItem[] = [
  {
    ...HISTORICAL, year: '2012', title: 'CRISPR-Cas9 Gene Editing',
    countries: 'US · SE · FR', domain: '01 · HEALTH',
    summary: 'A bacterial immune mechanism was repurposed into a programmable gene-editing tool, turning precise DNA changes from a months-long effort into a routine lab procedure.',
    impact: 'Opened the door to gene therapies for inherited disease, faster crop research, and a wide ethical debate about editing the human germline.',
    image: '/images/discovery/image1.jpg',
  },
  {
    ...HISTORICAL, year: '2016', extra: 'CONCOURS LÉPINE', title: 'Modular Solar Water Still',
    countries: 'FR · MA', domain: '02 · WATER',
    summary: 'A compact, stackable still that uses only sunlight to turn brackish or salty water into clean drinking water, built from low-cost modular parts.',
    impact: 'Showed that off-grid water purification can be assembled and repaired locally, without pumps, filters or imported electricity.',
    image: '/images/discovery/image2.webp',
  },
  {
    ...PROSPECTIVE, year: '2039', tags: ['ENVIRONMENT', 'LINEAGE LINKED', 'MEMORY UNSTABLE'],
    title: 'Atmospheric Fog-Harvesting Canopy',
    countries: 'CL · MA · NA (INTERNATIONAL)', domain: '03 · ENVIRONMENT',
    summary: 'Large mesh canopies could pull drinking water out of coastal fog and feed it into community cisterns without any grid power.',
    impact: 'Could give arid coastal towns a dependable water source and cut reliance on trucked water, if upkeep and ownership are shared locally.',
    image: '/images/discovery/image3.jpg',
  },
  {
    ...HISTORICAL, ...PLACEHOLDER_PAST, year: '2021', title: 'Placeholder Title Four',
    countries: 'XX · YY', domain: '04 · PLACEHOLDER', image: '/images/discovery/image4.jpg',
  },
  {
    ...PROSPECTIVE, ...PLACEHOLDER_FUTURE, year: '2051', tags: ['SOCIETY', 'LINEAGE LINKED', 'SIGNAL FADING'],
    title: 'Placeholder Title Five', countries: 'XX · YY (INTERNATIONAL)', domain: '05 · PLACEHOLDER',
    image: '/images/discovery/image5.jpg',
  },
  {
    ...HISTORICAL, ...PLACEHOLDER_PAST, year: '2026', title: 'Placeholder Title Six',
    countries: 'XX · YY', domain: '06 · PLACEHOLDER', image: '/images/discovery/image6.jpg',
  },
  {
    ...PROSPECTIVE, ...PLACEHOLDER_FUTURE, year: '2033', tags: ['SOCIETY', 'LINEAGE LINKED', 'SIGNAL FADING'],
    title: 'Placeholder Title Seven', countries: 'XX · YY (INTERNATIONAL)', domain: '07 · PLACEHOLDER',
    image: '/images/discovery/image7.jpg',
  },
  {
    ...HISTORICAL, ...PLACEHOLDER_PAST, year: '2019', title: 'Placeholder Title Eight',
    countries: 'XX · YY', domain: '08 · PLACEHOLDER', image: '/images/discovery/image8.jpg',
  },
  {
    ...PROSPECTIVE, ...PLACEHOLDER_FUTURE, year: '2048', tags: ['ENVIRONMENT', 'LINEAGE LINKED', 'MEMORY UNSTABLE'],
    title: 'Placeholder Title Nine', countries: 'XX · YY (INTERNATIONAL)', domain: '09 · PLACEHOLDER',
    image: '/images/discovery/image9.jpg',
  },
].map((item, index) => ({ ...item, id: String(index) }))
