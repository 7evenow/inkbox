import { type Boule, type Brin, Brins } from '../../../affichage/brins'
import type { Perso } from '../../../affichage/perso'

/** Les brins de sa crinière dans le modèle, trois os chacun : leur raideur, et de combien un os peut plier, en radians. */
const BRINS = [
  { nom: 'crin_milieu', raideur: 1, plie: 0.95 },
  { nom: 'crin_dosG', raideur: 1.08, plie: 0.95 },
  { nom: 'crin_dosD', raideur: 0.94, plie: 0.95 },
  { nom: 'crin_coteG', raideur: 1.15, plie: 0.85 },
  { nom: 'crin_coteD', raideur: 1.04, plie: 0.85 },
  { nom: 'crin_hautG', raideur: 1.4, plie: 0.7 },
  { nom: 'crin_hautD', raideur: 1.55, plie: 0.7 },
  { nom: 'crin_crete', raideur: 1.7, plie: 0.65 },
] as const
const RESSORT = 190
/** Elle glisse sur sa tête et sur son dos. */
const BOULES: readonly Boule[] = [
  ['tete', 0, 1.53, 0, 0.26],
  ['torse', 0, 1.2, -0.03, 0.185],
  ['torse', 0, 1.21, -0.13, 0.165],
  ['torse', 0, 0.95, -0.02, 0.2],
]
const CRIN: Omit<Brin, 'os' | 'ressort'> = { dernier: 0.2, mollit: 0.8, calme: 16, air: 1.4, pese: 5.5, flotte: 7, brise: 5, boules: BOULES }

/** Fait vivre la crinière qu'il a dans son territoire. À créer tant qu'il est au repos. */
export function criniere(perso: Perso): Brins {
  return new Brins(perso, BRINS.map(({ nom, raideur, plie }) => ({ ...CRIN, os: [1, 2, 3].map((n) => [nom + n, plie] as const), ressort: RESSORT * raideur })))
}
