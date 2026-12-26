import type { Teinte } from '../affichage/moule'
import type { Manie } from './gestes'
import { CHEVEUX, CUIRS, ETOFFES, IRIS, iris, PEAUX, plie, TOILES } from './teintes'

/** Un tirage au hasard : entre 0 et 1. */
type Sort = () => number
const parmi = <T>(choix: readonly T[], sort: Sort): T => choix[Math.floor(sort() * choix.length)]!
const chance = (part: number, sort: Sort): boolean => sort() < part

/** Quelqu'un : les pièces qu'il porte, ses couleurs, sa taille, et ce qu'il fait quand rien ne se passe. */
export interface Allure {
  readonly pieces: readonly string[]
  readonly teintes: Readonly<Record<string, Teinte>>
  readonly taille: number
  readonly manie: Manie
}

const REGARDS = ['calme', 'ouvert', 'amande', 'severe', 'las', 'rieur']
const SOURCILS = ['fins', 'epais', 'fronces', 'hauts']
const BOUCHES = ['neutre', 'sourire', 'moue', 'coin']
/** Celles qui laissent voir les oreilles, puis les autres. */
const COIFFURES = ['ebouriffe', 'pics', 'queue', 'chignon', 'ras', 'tresses', 'nuage']
const LONGUES = ['carre', 'longs', 'meche', 'macarons', 'couettes']
const CHAPEAUX = ['bonnet', 'casquette', 'bob']
const NATURELS = [CHEVEUX.noirs, CHEVEUX.noirs, CHEVEUX.bruns, CHEVEUX.bruns, CHEVEUX.chatains, CHEVEUX.roux, CHEVEUX.blonds]
const COLORES = [CHEVEUX.roses, CHEVEUX.bleus, CHEVEUX.verts, CHEVEUX.blancs]

/** Chaque haut, avec ce qui va dessous. */
const HAUTS: readonly ((sort: Sort) => string[])[] = [
  () => ['sweat', 'capuche_baissee'],
  () => ['pull'],
  (sort) => ['tshirt', 'bras_nus', ...(chance(0.7, sort) ? [parmi(['motif_rond', 'motif_eclair', 'motif_etoile'], sort)] : [])],
  () => ['veste', 'chemise'],
  () => ['manteau', 'chemise'],
  () => ['doudoune'],
]
/** Chaque bas, avec ce qui va aux jambes et aux pieds. */
const BAS: readonly { pieces: readonly string[]; jupe?: true }[] = [
  { pieces: ['ample', 'lacets'] },
  { pieces: ['droit', 'lacets'] },
  { pieces: ['droit', 'ceinture'] },
  { pieces: ['fusele', 'bottes'] },
  { pieces: ['fusele', 'lacets'] },
  { pieces: ['short', 'jambes_nues', 'chaussettes', 'lacets'] },
  { pieces: ['jupe', 'collants', 'bottes'], jupe: true },
  { pieces: ['jupe', 'jambes_nues', 'chaussettes', 'lacets'], jupe: true },
  { pieces: ['jupe_longue', 'collants', 'lacets'], jupe: true },
]

/** Tire quelqu'un au hasard. Le même `sort` donne toujours la même personne. */
export function habiller(sort: Sort): Allure {
  const age = chance(0.14, sort)
  const tete: string[] = [parmi(REGARDS, sort), parmi(SOURCILS, sort), parmi(BOUCHES, sort)]
  if (age) tete.push('rides')
  else if (chance(0.16, sort)) tete.push('rousseur')
  else if (chance(0.2, sort)) tete.push('joues')

  const chapeau = chance(0.26, sort) ? parmi(CHAPEAUX, sort) : null
  const longue = chance(0.42, sort)
  tete.push(...(chapeau ? [chapeau, longue ? 'dessous_longs' : 'dessous_courts'] : [parmi(longue ? LONGUES : COIFFURES, sort)]))
  if (!longue) {
    tete.push('oreilles')
    if (chance(0.2, sort)) tete.push(...parmi([['barbe', 'moustache'], ['barbe', 'moustache'], ['moustache']], sort))
  }
  if (!chapeau && chance(0.12, sort)) tete.push('casque')
  if (chance(0.24, sort)) tete.push(parmi(['rondes', 'carrees', 'solaires'], sort))
  else if (!tete.includes('barbe') && chance(0.12, sort)) tete.push('masque')

  const { pieces: bas, jupe } = parmi(BAS, sort)
  let haut = parmi(HAUTS, sort)(sort)
  if (jupe && haut.includes('manteau')) haut = ['pull']
  const porte: string[] = []
  const manie = parmi(['Attend', 'Attend', 'Poches', 'Telephone', 'Froid'] as const, sort)
  if (manie === 'Telephone') porte.push('telephone')
  if (chance(0.3, sort)) porte.push(parmi(['sac', 'sacoche'], sort))
  if (!haut.includes('capuche_baissee') && !haut.includes('doudoune') && chance(0.3, sort)) porte.push('echarpe')

  const [du, dessous, accent, toile] = [parmi(ETOFFES, sort), parmi(ETOFFES, sort), parmi(ETOFFES, sort), parmi(jupe ? ETOFFES : TOILES, sort)]
  return {
    pieces: [...tete, ...haut, ...bas, ...porte],
    teintes: {
      ...parmi(PEAUX, sort),
      ...(age ? parmi([CHEVEUX.gris, CHEVEUX.blancs], sort) : parmi(chance(0.18, sort) ? COLORES : NATURELS, sort)),
      ...iris(parmi(IRIS, sort)),
      Haut: du,
      HautOmbre: plie(du),
      Dessous: dessous === du ? ETOFFES[8]! : dessous,
      Bas: toile,
      BasOmbre: plie(toile),
      Chaussure: parmi(CUIRS, sort),
      Accent: accent === du ? ETOFFES[2]! : accent,
    },
    taille: 0.95 + sort() * 0.12,
    manie,
  }
}

/** Le commerçant qu'on braque : en chemise et en gilet, un peu dégarni, des lunettes. */
export function habillerLeCommercant(): Allure {
  const [gilet, toile] = [ETOFFES[3]!, TOILES[1]!]
  return {
    pieces: ['ouvert', 'epais', 'neutre', 'ras', 'oreilles', 'moustache', 'rondes', 'veste', 'chemise', 'droit', 'ceinture'],
    teintes: { ...PEAUX[2]!, ...CHEVEUX.gris, ...iris(IRIS[1]!), Haut: gilet, HautOmbre: plie(gilet), Dessous: ETOFFES[8]!, Bas: toile, BasOmbre: plie(toile), Chaussure: CUIRS[1]!, Accent: ETOFFES[2]! },
    taille: 0.99,
    manie: 'Attend',
  }
}

/** Le voleur : la capuche sur la tête, masqué, tout en sombre. On le reconnaît de loin. */
export function habillerLeVoleur(): Allure {
  const [noir, gris] = [ETOFFES[13]!, TOILES[7]!]
  return {
    pieces: ['severe', 'fronces', 'masque', 'sous_capuche', 'sweat', 'capuche', 'droit', 'lacets'],
    teintes: { ...PEAUX[1]!, ...CHEVEUX.noirs, ...iris(IRIS[5]!), Haut: noir, HautOmbre: plie(noir), Bas: gris, BasOmbre: plie(gris), Chaussure: CUIRS[2]!, Masque: { clair: [38, 32, 46], ombre: [20, 16, 26], lisere: 0.6 } },
    taille: 1.03,
    manie: 'Attend',
  }
}
