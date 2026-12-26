import { melanger } from '../../commun/maths'
import type { Moule, Teinte } from '../moule'
import type { Couleur } from '../palette'
import { Couture, type Point, type Porteurs, type Tranche } from './couture'

/**
 * Le stock où se servent les passants : des coiffures, des visages, des hauts, des bas, des chaussures, des accessoires, et des couleurs.
 * Chacun en tire un de chaque. Pour en ajouter, il suffit d'une ligne de plus dans la bonne liste.
 */

/** Les couleurs d'un corps, dans cet ordre. */
const TONS = ['peau', 'cheveux', 'haut', 'dessous', 'bas', 'chaussures', 'semelles', 'accessoire', 'sombre', 'blanc'] as const
type Ton = (typeof TONS)[number]
const T = Object.fromEntries(TONS.map((nom, rang) => [nom, rang])) as Record<Ton, number>

const PEAUX: readonly Couleur[] = [[250, 214, 188], [240, 194, 158], [222, 168, 126], [188, 128, 90], [140, 92, 66], [98, 64, 50]]
const CHEVEUX: readonly Couleur[] = [[42, 34, 44], [42, 34, 44], [74, 50, 42], [120, 78, 50], [188, 128, 66], [236, 200, 122], [178, 70, 44], [176, 176, 188], [226, 224, 230], [232, 110, 150], [70, 150, 190], [122, 92, 190]]
const VETEMENTS: readonly Couleur[] = [[244, 190, 60], [226, 86, 70], [84, 146, 196], [238, 234, 222], [126, 104, 184], [92, 160, 120], [240, 140, 164], [92, 100, 130], [212, 148, 92], [80, 186, 190], [160, 58, 74], [186, 196, 206], [60, 62, 84], [246, 150, 74]]
const TOILES: readonly Couleur[] = [[72, 88, 132], [104, 122, 164], [66, 62, 80], [142, 120, 98], [186, 172, 146], [92, 104, 84], [118, 84, 100]]
const CUIRS: readonly Couleur[] = [[236, 232, 224], [70, 64, 80], [212, 82, 72], [246, 196, 76], [84, 140, 190], [134, 92, 66]]

export interface Allure {
  /** Sa taille et sa carrure : 1 pour quelqu'un de moyen. */
  taille: number
  carrure: number
}

/** Un tirage, pour tout ce qu'il choisit. */
type Sort = () => number
const parmi = <V>(liste: readonly V[], sort: Sort): V => liste[Math.floor(sort() * liste.length)]!

/** Quelqu'un au hasard : son corps, ses couleurs, son allure. Le même `sort` donne toujours la même personne. `voleur` : masqué, la capuche sur la tête, tout en sombre. */
export function habiller(moule: Moule, sort: Sort, voleur = false): { corps: Moule; allure: Allure } {
  const c = new Couture(moule)
  const ventre = 0.9 + sort() ** 2 * 0.45
  const bas = parmi(BAS, sort)
  const haut = voleur ? HAUTS[0]! : parmi(HAUTS, sort)
  corps(c)
  bas(c, ventre)
  parmi(CHAUSSURES, sort)(c)
  haut(c, ventre)
  visage(c, sort)
  if (voleur) masque(c, T.sombre)
  const coiffure = voleur ? COIFFURES.at(-1)! : parmi(COIFFURES, sort)
  coiffure(c, sort)
  if (!voleur && sort() < 0.62) parmi(ACCESSOIRES, sort)(c, ventre)

  const [duHaut, duDessous] = [parmi(VETEMENTS, sort), parmi(VETEMENTS, sort)]
  const couleurs: Record<Ton, Couleur> = {
    peau: parmi(PEAUX, sort), cheveux: parmi(CHEVEUX, sort), haut: duHaut, dessous: duDessous === duHaut ? [240, 236, 228] : duDessous, bas: parmi(TOILES, sort),
    chaussures: parmi(CUIRS, sort), semelles: [240, 236, 228], accessoire: parmi(VETEMENTS, sort), sombre: [38, 32, 46], blanc: [252, 250, 246],
  }
  if (voleur) Object.assign(couleurs, { haut: [78, 74, 104], bas: [56, 52, 68] })
  const teintes = TONS.map((nom): Teinte => ({ clair: couleurs[nom], ombre: couleurs[nom].map((ton, i) => Math.round(ton * [0.62, 0.56, 0.74][i]!)) as unknown as Couleur }))
  return { corps: moule.rhabiller(c.terminer(), teintes), allure: { taille: 0.9 + sort() * 0.17, carrure: 0.94 + sort() * 0.12 } }
}

// Le corps, d'abord : ce que les habits laissent voir.

const [G, D] = [1, -1] as const
type Cote = typeof G | typeof D
const COTES: readonly Cote[] = [G, D]
/** Le nom d'un os de ce côté. */
const de = (nom: string, cote: Cote): string => nom + (cote === G ? 'G' : 'D')

/** Une tranche d'une jambe, à cette hauteur : 1 à la hanche, 0 à la cheville. */
function jambe(cote: Cote, part: number, large: number): Tranche {
  const genou = 0.52
  const [x, z, y] = part > genou
    ? [melanger(0.158, 0.1, (part - genou) / (1 - genou)), melanger(-0.012, 0, (part - genou) / (1 - genou)), melanger(0.427, 0.76, (part - genou) / (1 - genou))]
    : [melanger(0.165, 0.158, part / genou), melanger(-0.045, -0.012, part / genou), melanger(0.11, 0.427, part / genou)]
  const plie = Math.min(1, Math.max(0, (part - genou) / 0.16 + 0.5))
  return { en: [cote * x, y, z], large, os: { [de('cuisse', cote)]: plie, [de('mollet', cote)]: 1 - plie } }
}

/** Une tranche d'un bras : 0 à l'épaule, 1 au poignet. */
function bras(cote: Cote, part: number, large: number): Tranche {
  const coude = 0.5
  const en: Point = part < coude
    ? [cote * melanger(0.13, 0.26, part / coude), melanger(1.25, 1.06, part / coude), melanger(-0.04, -0.09, part / coude)]
    : [cote * melanger(0.26, 0.355, (part - coude) / coude), melanger(1.06, 0.86, (part - coude) / coude), melanger(-0.09, -0.104, (part - coude) / coude)]
  const plie = Math.min(1, Math.max(0, (part - coude) / 0.24 + 0.5))
  return { en, large, os: part < 0.1 ? { [de('bras', cote)]: 0.6, torse: 0.4 } : { [de('bras', cote)]: 1 - plie, [de('avantbras', cote)]: plie } }
}

/** Ce qui porte le buste à cette hauteur. */
function buste(y: number): Porteurs {
  if (y < 0.82) return { bassin: 1 }
  if (y < 0.98) return { bassin: (0.98 - y) / 0.16, dos: (y - 0.82) / 0.16 }
  if (y < 1.1) return { dos: (1.1 - y) / 0.12, torse: (y - 0.98) / 0.12 }
  return { torse: 1 }
}

/** Le tour du buste, de bas en haut. `ample` : l'épaisseur du tissu, en mètres. */
function tronc(ventre: number, ample: number, de: number, jusque: number): Tranche[] {
  const profil: readonly [y: number, large: number, epais: number, z: number][] = [[0.7, 0.165, 0.125, 0], [0.8, 0.168, 0.128, 0], [0.92, 0.158 * ventre, 0.122 * ventre ** 1.6, 0.004], [1.05, 0.165 * ventre ** 0.7, 0.125 * ventre, 0], [1.17, 0.178, 0.12, -0.01], [1.26, 0.15, 0.1, -0.02], [1.32, 0.075, 0.07, -0.02]]
  const a = (y: number): Tranche => {
    const n = Math.max(1, profil.findIndex(([haut]) => haut >= y - 1e-6))
    const [un, deux] = [profil[n - 1]!, profil[n]!]
    const part = (y - un[0]) / (deux[0] - un[0])
    return { en: [0, y, melanger(un[3], deux[3], part)], large: melanger(un[1], deux[1], part) + ample, epais: melanger(un[2], deux[2], part) + ample, os: buste(y) }
  }
  return [de, ...profil.map(([y]) => y).filter((y) => y > de + 0.02 && y < jusque - 0.02), jusque].map(a)
}

const manche = (c: Couture, ton: number, large: number, jusque: number, poignet = large): void => {
  for (const cote of COTES) c.piece(ton).tube([0, 0.12, 0.35, 0.5, 0.65, 0.85, 1].filter((part) => part < jusque - 0.04).concat(jusque).map((part) => bras(cote, part, melanger(large, poignet, part ** 2))), 9)
}

function corps(c: Couture): void {
  c.piece(T.peau).tube([{ en: [0, 1.24, -0.02], large: 0.06, os: { torse: 1 } }, { en: [0, 1.32, -0.01], large: 0.052, os: { torse: 0.5, tete: 0.5 } }, { en: [0, 1.4, 0], large: 0.055, os: { tete: 1 } }], 8)
  // La tête : ronde, le menton un peu serré.
  c.piece(T.peau).boule(TETE, [0.178, 0.196, 0.178], { tete: 1 }, 16, 10).boule(surLeVisage(0, 1.487, 0.002), [0.016, 0.018, 0.02], { tete: 1 }, 7, 5)
  for (const cote of COTES) {
    c.boule([cote * 0.178, 1.53, -0.005], [0.022, 0.042, 0.032], { tete: 1 }, 8, 5)
    c.piece(T.peau).tube([0.3, 0.5, 0.75, 0.98].map((part) => bras(cote, part, 0.042)), 8)
    c.boule([cote * 0.382, 0.815, -0.106], [0.04, 0.062, 0.05], { [de('main', cote)]: 1 }, 9, 6)
    c.boule([cote * 0.35, 0.82, -0.07], [0.018, 0.034, 0.02], { [de('pouce', cote)]: 1 }, 6, 4)
  }
}

const TETE: Point = [0, 1.545, 0.005]
const SUR_LA_TETE: Porteurs = { tete: 1 }

/** Là où un point du visage touche la peau. */
function surLeVisage(x: number, y: number, devant = 0): Point {
  const reste = 1 - (x / 0.178) ** 2 - ((y - TETE[1]) / 0.196) ** 2
  return [x, y, TETE[2] + 0.178 * Math.sqrt(Math.max(0, reste)) + devant]
}

// Les visages.

const YEUX: readonly ((c: Couture, cote: Cote) => void)[] = [
  (c, cote) => c.piece(T.sombre).boule(surLeVisage(cote * 0.066, 1.535), [0.017, 0.028, 0.012], SUR_LA_TETE, 8, 6),
  (c, cote) => c.piece(T.sombre).boule(surLeVisage(cote * 0.07, 1.54), [0.013, 0.017, 0.012], SUR_LA_TETE, 7, 5),
  (c, cote) => {
    c.piece(T.blanc).boule(surLeVisage(cote * 0.068, 1.54, -0.004), [0.03, 0.03, 0.014], SUR_LA_TETE, 9, 6)
    c.piece(T.sombre).boule(surLeVisage(cote * 0.062, 1.535, 0.006), [0.013, 0.018, 0.008], SUR_LA_TETE, 7, 5)
  },
  // Mi-clos : il est tard.
  (c, cote) => c.piece(T.sombre).boule(surLeVisage(cote * 0.068, 1.53), [0.027, 0.007, 0.01], SUR_LA_TETE, 7, 4),
]

const BOUCHES: readonly ((c: Couture) => void)[] = [
  (c) => c.piece(T.sombre).boule(surLeVisage(0, 1.43), [0.03, 0.006, 0.01], SUR_LA_TETE, 7, 4),
  (c) => c.piece(T.sombre).boule(surLeVisage(0.012, 1.434), [0.018, 0.006, 0.01], SUR_LA_TETE, 7, 4),
  // Un sourire.
  (c) => c.piece(T.sombre).tube([-0.036, -0.018, 0, 0.018, 0.036].map((x): Tranche => ({ en: surLeVisage(x, 1.425 + (x / 0.036) ** 2 * 0.014), large: 0.006, os: SUR_LA_TETE })), 5),
  (c) => c.piece(T.sombre).boule(surLeVisage(0, 1.428), [0.013, 0.014, 0.01], SUR_LA_TETE, 7, 5),
]

const lunettes = (c: Couture, ton: number, large: number, haut: number): void => {
  for (const cote of COTES) {
    c.piece(ton).boule(surLeVisage(cote * 0.07, 1.538, 0.008), [large, haut, 0.012], SUR_LA_TETE, 10, 6)
    c.piece(T.sombre).tube([{ en: surLeVisage(cote * 0.1, 1.55, 0.004), large: 0.006, os: SUR_LA_TETE }, { en: [cote * 0.186, 1.55, 0], large: 0.006, os: SUR_LA_TETE }], 5)
  }
  c.piece(T.sombre).tube([-0.03, 0.03].map((x): Tranche => ({ en: surLeVisage(x, 1.545, 0.012), large: 0.006, os: SUR_LA_TETE })), 5)
}

/** Un masque, du nez au menton. */
const masque = (c: Couture, ton: number): void => {
  c.piece(ton).boule([0, 1.45, 0.1], [0.126, 0.082, 0.112], SUR_LA_TETE, 14, 8)
  for (const cote of COTES) c.tube([{ en: [cote * 0.1, 1.47, 0.13], large: 0.007, os: SUR_LA_TETE }, { en: [cote * 0.186, 1.51, 0.01], large: 0.007, os: SUR_LA_TETE }], 5)
}

function visage(c: Couture, sort: Sort): void {
  const [yeux, port] = [parmi(YEUX, sort), sort()]
  if (port < 0.1) lunettes(c, T.sombre, 0.05, 0.034)
  else {
    for (const cote of COTES) yeux(c, cote)
    if (port < 0.24) for (const cote of COTES) c.piece(T.sombre).tube(Array.from({ length: 11 }, (_, i): Tranche => ({ en: surLeVisage(cote * 0.068 + Math.sin((i / 10) * 2 * Math.PI) * 0.042, 1.537 + Math.cos((i / 10) * 2 * Math.PI) * 0.042, 0.012), large: 0.006, os: SUR_LA_TETE })), 5)
  }
  // Des sourcils, tombants ou relevés.
  const penche = (sort() - 0.6) * 0.018
  for (const cote of COTES) c.piece(T.cheveux, true).tube([0.04, 0.098].map((x, n): Tranche => ({ en: surLeVisage(cote * x, 1.592 + (n ? penche : -penche), 0.004), large: 0.008, os: SUR_LA_TETE })), 5)
  const bas = sort()
  if (bas < 0.1) masque(c, T.blanc)
  else {
    parmi(BOUCHES, sort)(c)
    if (bas < 0.24) c.piece(T.cheveux, true).boule([0, 1.375, 0.075], [0.105, 0.052, 0.085], SUR_LA_TETE, 12, 7)
    else if (bas < 0.3) c.piece(T.cheveux, true).tube([-0.05, 0, 0.05].map((x): Tranche => ({ en: surLeVisage(x, 1.458 - Math.abs(x) * 0.25, 0.006), large: x ? 0.008 : 0.015, os: SUR_LA_TETE })), 6)
  }
}

// Les coiffures.

/** Un casque de cheveux : jusqu'où il descend devant, sur les côtés et derrière, en degrés depuis le sommet du crâne. */
function chevelure(c: Couture, ton: number, epais: number, devant: number, cotes: number, derriere: number): Couture {
  const enRadians = (degres: number) => (degres * Math.PI) / 180
  const jusque = (cote: number) => {
    const part = cote / Math.PI
    const [un, deux, t] = part < 0.42 ? [devant, cotes, part / 0.42] : [cotes, derriere, (part - 0.42) / 0.58]
    return enRadians(melanger(un, deux, t * t * (3 - 2 * t)))
  }
  return c.piece(ton, ton === T.cheveux).calotte([0, TETE[1] + 0.008, TETE[2] - 0.006], [0.18 + epais, 0.198 + epais, 0.182 + epais], SUR_LA_TETE, jusque, 22, 8)
}

const mecheVers = (c: Couture, en: Point, vers: Point, large: number): Couture =>
  c.tube([0, 0.5, 1].map((t): Tranche => ({ en: [melanger(en[0], vers[0], t), melanger(en[1], vers[1], t), melanger(en[2], vers[2], t)], large: large * (1 - t * 0.94), os: SUR_LA_TETE })), 6)

const COIFFURES: readonly ((c: Couture, sort: Sort) => void)[] = [
  // Courts.
  (c) => chevelure(c, T.cheveux, 0.02, 52, 86, 122),
  // Rasés de près.
  (c) => chevelure(c, T.cheveux, 0.006, 48, 78, 116),
  // Une frange, au carré.
  (c) => chevelure(c, T.cheveux, 0.034, 70, 136, 146),
  // Longs, jusqu'au milieu du dos.
  (c) => {
    chevelure(c, T.cheveux, 0.028, 58, 132, 140)
    c.tube([[1.58, 0.17, 0.06], [1.42, 0.18, 0.06], [1.26, 0.165, 0.05], [1.12, 0.12, 0.036], [1.04, 0.05, 0.02]].map(([y, large, epais], n): Tranche => ({ en: [0, y!, -0.13 - n * 0.008], large: large!, epais: epais!, os: n < 2 ? SUR_LA_TETE : { tete: 0.35, torse: 0.65 } })), 12)
  },
  // Une queue de cheval.
  (c) => {
    chevelure(c, T.cheveux, 0.02, 54, 88, 118)
    c.piece(T.cheveux, true).tube([[1.66, -0.17, 0.035], [1.67, -0.25, 0.062], [1.56, -0.31, 0.066], [1.42, -0.31, 0.048], [1.3, -0.28, 0.008]].map(([y, z, large]): Tranche => ({ en: [0, y!, z!], large: large!, os: SUR_LA_TETE })), 9)
  },
  // Un chignon, tout en haut.
  (c) => {
    chevelure(c, T.cheveux, 0.018, 52, 86, 120)
    c.piece(T.cheveux, true).boule([0, 1.79, -0.05], [0.082, 0.074, 0.082], SUR_LA_TETE)
  },
  // Deux macarons.
  (c) => {
    chevelure(c, T.cheveux, 0.018, 56, 90, 122)
    for (const cote of COTES) c.piece(T.cheveux, true).boule([cote * 0.155, 1.71, -0.03], [0.068, 0.068, 0.068], SUR_LA_TETE)
  },
  // Une afro.
  (c) => chevelure(c, T.cheveux, 0.1, 56, 100, 124),
  // Une crête.
  (c) => {
    chevelure(c, T.cheveux, 0.005, 46, 72, 112)
    c.piece(T.cheveux, true)
    for (let i = 0; i < 6; i++) {
      const angle = -0.75 + i * 0.42
      const [s, o] = [Math.sin(angle), Math.cos(angle)]
      mecheVers(c, [0, 1.55 + o * 0.17, -s * 0.16], [0, 1.55 + o * 0.33, -s * 0.31 - 0.03], 0.05)
    }
  },
  // Des pics dans tous les sens.
  (c, sort) => {
    chevelure(c, T.cheveux, 0.016, 52, 84, 118)
    for (let i = 0; i < 13; i++) {
      const [angle, haut] = [i * 2.4, 0.25 + (i / 13) * 1.05]
      const [x, y, z] = [Math.sin(haut) * Math.sin(angle), Math.cos(haut), Math.sin(haut) * Math.cos(angle) - 0.12]
      const long = 0.29 + sort() * 0.05
      mecheVers(c, [x * 0.16, 1.55 + y * 0.17, z * 0.16], [x * long, 1.56 + y * long, z * long], 0.062)
    }
  },
  // Une grande mèche qui tombe d'un côté.
  (c, sort) => {
    chevelure(c, T.cheveux, 0.024, 50, 92, 126)
    const cote = sort() < 0.5 ? G : D
    c.tube([[-0.06, 1.735, 0.07, 0.06], [0.03, 1.69, 0.165, 0.052], [0.1, 1.6, 0.178, 0.042], [0.145, 1.49, 0.14, 0.008]].map(([x, y, z, large]): Tranche => ({ en: [cote * x!, y!, z!], large: large!, epais: large! * 0.5, os: SUR_LA_TETE })), 8)
  },
  // Bouclés : des boules qui se chevauchent.
  (c) => {
    chevelure(c, T.cheveux, 0.02, 50, 90, 124)
    for (let i = 0; i < 15; i++) {
      const [angle, haut] = [i * 2.4, 0.15 + (i / 15) * 1.35]
      const devant = Math.cos(angle) > 0.3 && haut > 0.95
      if (!devant) c.boule([Math.sin(haut) * Math.sin(angle) * 0.18, 1.565 + Math.cos(haut) * 0.19, Math.sin(haut) * Math.cos(angle) * 0.18 - 0.01], [0.066, 0.062, 0.066], SUR_LA_TETE, 8, 5)
    }
  },
  // Un bonnet, avec ou sans pompon.
  (c, sort) => {
    chevelure(c, T.cheveux, 0.012, 54, 96, 126)
    chevelure(c, T.accessoire, 0.034, 58, 72, 86)
    c.piece(T.accessoire).tube(Array.from({ length: 17 }, (_, i): Tranche => ({ en: [Math.sin((i / 16) * 2 * Math.PI) * 0.205, 1.62 - Math.cos((i / 16) * 2 * Math.PI) * -0.022, Math.cos((i / 16) * 2 * Math.PI) * 0.205], large: 0.028, os: SUR_LA_TETE })), 6)
    if (sort() < 0.5) c.piece(T.blanc).boule([0, 1.81, -0.01], [0.056, 0.054, 0.056], SUR_LA_TETE, 9, 6)
  },
  // Une casquette, à l'endroit ou à l'envers.
  (c, sort) => {
    chevelure(c, T.cheveux, 0.012, 56, 96, 126)
    chevelure(c, T.accessoire, 0.03, 66, 70, 76)
    const sens = sort() < 0.7 ? 1 : -1
    c.piece(T.accessoire).tube([[0.17, 0.13], [0.25, 0.13], [0.31, 0.1], [0.33, 0.05]].map(([z, large], n): Tranche => ({ en: [0, 1.632 - n * 0.008, sens * z!], large: large!, epais: 0.012, os: SUR_LA_TETE })), 10)
  },
  // Un chapeau à large bord.
  (c) => {
    chevelure(c, T.cheveux, 0.016, 58, 118, 136)
    c.piece(T.accessoire).tube([[1.615, 0.32], [1.632, 0.325], [1.645, 0.2]].map(([y, large]): Tranche => ({ en: [0, y!, 0], large: large!, os: SUR_LA_TETE })), 18)
    c.piece(T.accessoire).tube([[1.64, 0.2], [1.74, 0.19], [1.8, 0.165], [1.815, 0.1]].map(([y, large]): Tranche => ({ en: [0, y!, -0.005], large: large!, os: SUR_LA_TETE })), 14)
    c.piece(T.sombre).tube([[1.645, 0.206], [1.68, 0.204]].map(([y, large]): Tranche => ({ en: [0, y!, -0.004], large: large!, os: SUR_LA_TETE })), 14)
  },
  // La capuche relevée, sous la pluie.
  (c) => {
    c.piece(T.sombre).calotte([0, 1.56, -0.01], [0.194, 0.21, 0.19], SUR_LA_TETE, (cote) => (cote < 0.95 ? 0.72 : 2.2), 20, 7)
    c.piece(T.haut).calotte([0, 1.555, -0.018], [0.222, 0.238, 0.222], (_x, y) => (y < 1.42 ? { tete: 0.5, torse: 0.5 } : SUR_LA_TETE), (cote) => (cote < 0.8 ? 0.95 : Math.min(2.75, 0.95 + (cote - 0.8) * 3)), 24, 9)
  },
]

// Les hauts.

const boutons = (c: Couture, bas: number): void => {
  for (let y = bas; y < 1.2; y += 0.12) c.piece(T.sombre).boule([0, y, 0.15], [0.012, 0.012, 0.012], buste(y), 6, 4)
}

const HAUTS: readonly ((c: Couture, ventre: number) => void)[] = [
  // Un sweat.
  (c, ventre) => {
    c.piece(T.haut).tube(tronc(ventre, 0.03, 0.74, 1.31), 14)
    c.piece(T.haut).tube([[1.26, 0.14], [1.31, 0.135], [1.35, 0.1]].map(([y, large]): Tranche => ({ en: [0, y!, -0.035], large: large!, os: { torse: 1 } })), 12)
    manche(c, T.haut, 0.072, 0.97, 0.056)
  },
  // Un pull rayé.
  (c, ventre) => {
    c.piece(T.haut)
    const bandes = 6
    for (let n = 0; n < bandes; n++) {
      const [un, deux] = [0.76 + (n / bandes) * 0.54, 0.76 + ((n + 1) / bandes) * 0.54]
      c.teindre(n % 2 ? T.dessous : T.haut).tube(tronc(ventre, 0.02, un, deux), 14)
    }
    manche(c, T.haut, 0.062, 0.97, 0.05)
  },
  // Un t-shirt sur des bras nus.
  (c, ventre) => {
    c.piece(T.haut).tube(tronc(ventre, 0.022, 0.75, 1.3), 14)
    manche(c, T.haut, 0.074, 0.42, 0.078)
  },
  // Une veste ouverte sur un t-shirt.
  (c, ventre) => {
    c.piece(T.dessous).tube(tronc(ventre, 0.012, 0.75, 1.3), 14)
    for (const cote of COTES) {
      c.piece(T.haut).tube(tronc(ventre, 0.034, 0.7, 1.29).map((tranche): Tranche => ({ ...tranche, en: [cote * 0.075, tranche.en[1], tranche.en[2] - 0.012], large: tranche.large * 0.68 })), 12)
    }
    manche(c, T.haut, 0.07, 0.95, 0.062)
  },
  // Un long manteau.
  (c, ventre) => {
    c.piece(T.haut).tube([...pans(0.45, 0.2, 0.17), ...tronc(ventre, 0.034, 0.8, 1.31)], 16)
    c.piece(T.haut).tube([[1.27, 0.12], [1.36, 0.115]].map(([y, large]): Tranche => ({ en: [0, y!, -0.02], large: large!, os: { torse: 1 } })), 12)
    boutons(c, 0.82)
    manche(c, T.haut, 0.074, 0.97, 0.064)
  },
  // Une doudoune, toute en bourrelets.
  (c, ventre) => {
    for (let n = 0; n < 5; n++) {
      const y = 0.79 + n * 0.108
      const [tranche] = tronc(ventre, 0.03, y, y + 0.05)
      c.piece(T.haut).boule([0, y, tranche!.en[2]], [tranche!.large + 0.03, 0.072, tranche!.epais! + 0.034], buste(y), 14, 6)
    }
    for (const cote of COTES) for (const part of [0.1, 0.32, 0.54, 0.76, 0.94]) {
      const { en, os } = bras(cote, part, 0)
      c.piece(T.haut).boule(en, [0.082, 0.072, 0.082], os, 10, 6)
    }
    c.piece(T.haut).boule([0, 1.33, -0.015], [0.125, 0.045, 0.115], { torse: 1 }, 12, 6)
  },
  // Un ciré, court et ample, aux manches larges.
  (c, ventre) => {
    c.piece(T.haut).tube([...pans(0.6, 0.235, 0.19), ...tronc(ventre, 0.045, 0.85, 1.32)], 16)
    c.piece(T.dessous).tube([[0.6, 0.238, 0.193], [0.63, 0.236, 0.191]].map(([y, large, epais]): Tranche => ({ en: [0, y!, 0], large: large!, epais: epais!, os: AUTOUR_DES_HANCHES })), 16)
    manche(c, T.haut, 0.08, 0.93, 0.09)
  },
  // Une chemise sous un gilet.
  (c, ventre) => {
    c.piece(T.dessous).tube(tronc(ventre, 0.014, 0.74, 1.31), 14)
    manche(c, T.dessous, 0.06, 0.96, 0.05)
    c.piece(T.haut).tube(tronc(ventre, 0.032, 0.77, 1.2), 14)
    boutons(c, 0.84)
  },
]

/** Le tissu suit la jambe qu'il a sous lui. */
const AUTOUR_DES_HANCHES = (cote: number): Porteurs => ({ bassin: 0.2, cuisseG: 0.4 + 0.4 * cote, cuisseD: 0.4 - 0.4 * cote })

/** Ce qui tombe sous les hanches : un manteau, une jupe. `serre` : la taille d'une jupe passe sous le haut. */
const pans = (bas: number, large: number, epais: number, serre = 1): Tranche[] => [
  { en: [0, bas, 0], large, epais, os: AUTOUR_DES_HANCHES },
  { en: [0, (bas + 0.76) / 2, 0], large: large * 0.96, epais: epais * 0.96, os: (cote) => ({ bassin: 0.5, cuisseG: 0.25 + 0.25 * cote, cuisseD: 0.25 - 0.25 * cote }) },
  { en: [0, 0.75, 0], large: 0.198 * serre, epais: 0.155 * serre, os: { bassin: 1 } },
]

// Les bas.

const pantalon = (hanche: number, genou: number, cheville: number, jusque = 0) => (c: Couture, ventre: number): void => {
  c.piece(T.bas).tube([{ en: [0, 0.68, 0], large: 0.13, epais: 0.11, os: { bassin: 1 } }, ...tronc(ventre, 0.012, 0.74, 0.86)], 12)
  for (const cote of COTES) {
    const parts = [jusque, 0.14, 0.3, 0.45, 0.6, 0.8, 1].filter((part) => part >= jusque)
    c.tube(parts.map((part) => jambe(cote, part, part > 0.52 ? melanger(genou, hanche, (part - 0.52) / 0.48) : melanger(cheville, genou, part / 0.52))), 10)
  }
}

const jambesNues = (c: Couture, ton: number): void => {
  for (const cote of COTES) c.piece(ton).tube([0, 0.25, 0.45, 0.6, 0.8, 0.96].map((part) => jambe(cote, part, melanger(0.046, 0.075, part))), 9)
}

const BAS: readonly ((c: Couture, ventre: number) => void)[] = [
  pantalon(0.096, 0.074, 0.062),
  pantalon(0.104, 0.1, 0.1),
  pantalon(0.092, 0.06, 0.05),
  // Un short.
  (c, ventre) => {
    jambesNues(c, T.peau)
    pantalon(0.106, 0.102, 0.1, 0.56)(c, ventre)
  },
  // Une jupe courte sur des collants.
  (c) => {
    jambesNues(c, T.sombre)
    c.piece(T.bas).tube([...pans(0.5, 0.235, 0.2, 0.84), { en: [0, 0.88, 0], large: 0.14, epais: 0.11, os: buste(0.88) }], 16)
  },
  // Une longue jupe.
  (c) => {
    jambesNues(c, T.peau)
    c.piece(T.bas).tube([{ en: [0, 0.27, 0], large: 0.285, epais: 0.235, os: (cote) => ({ molletG: 0.35 + 0.35 * cote, molletD: 0.35 - 0.35 * cote, cuisseG: 0.15, cuisseD: 0.15 }) }, ...pans(0.46, 0.255, 0.21, 0.84), { en: [0, 0.88, 0], large: 0.14, epais: 0.11, os: buste(0.88) }], 16)
  },
]

// Les chaussures.

const pied = (cote: Cote) => (_x: number, _y: number, z: number): Porteurs => (z > 0.08 ? { [de('pointe', cote)]: 0.7, [de('pied', cote)]: 0.3 } : { [de('pied', cote)]: 1 })

const semelle = (c: Couture, cote: Cote, haut: number): void => {
  c.piece(T.semelles).boule([cote * 0.168, haut, 0.035], [0.078, haut, 0.158], pied(cote), 12, 5)
}

const CHAUSSURES: readonly ((c: Couture) => void)[] = [
  // Des baskets.
  (c) => {
    for (const cote of COTES) {
      semelle(c, cote, 0.024)
      c.piece(T.chaussures).boule([cote * 0.168, 0.07, 0.03], [0.074, 0.058, 0.146], pied(cote), 12, 7)
      c.boule([cote * 0.166, 0.115, -0.045], [0.062, 0.05, 0.066], { [de('pied', cote)]: 1 }, 9, 5)
    }
  },
  // Des bottes.
  (c) => {
    for (const cote of COTES) {
      semelle(c, cote, 0.026)
      c.piece(T.chaussures).boule([cote * 0.168, 0.07, 0.03], [0.074, 0.06, 0.142], pied(cote), 12, 7)
      c.tube([jambe(cote, 0, 0.074), jambe(cote, 0.2, 0.082), jambe(cote, 0.34, 0.09)], 10)
    }
  },
  // De grosses montantes à semelle épaisse.
  (c) => {
    for (const cote of COTES) {
      semelle(c, cote, 0.036)
      c.piece(T.chaussures).boule([cote * 0.168, 0.088, 0.032], [0.082, 0.062, 0.152], pied(cote), 12, 7)
      c.boule([cote * 0.166, 0.14, -0.04], [0.074, 0.066, 0.074], { [de('pied', cote)]: 1 }, 9, 6)
      c.piece(T.semelles).boule([cote * 0.168, 0.1, 0.16], [0.05, 0.036, 0.034], { [de('pointe', cote)]: 1 }, 8, 5)
    }
  },
]

// Les accessoires.

const ACCESSOIRES: readonly ((c: Couture, ventre: number) => void)[] = [
  // Un sac à dos.
  (c) => {
    c.piece(T.accessoire).boule([0, 1.08, -0.24], [0.145, 0.185, 0.105], { torse: 1 }, 12, 8)
    c.piece(T.accessoire).boule([0, 1.01, -0.325], [0.1, 0.09, 0.05], { torse: 1 }, 10, 6)
    for (const cote of COTES) c.piece(T.sombre).tube([[1.2, 0.16], [1.31, 0.02], [1.22, -0.17]].map(([y, z]): Tranche => ({ en: [cote * 0.1, y!, z!], large: 0.02, epais: 0.014, os: { torse: 1 } })), 6)
  },
  // Une sacoche en bandoulière.
  (c, ventre) => {
    c.piece(T.sombre).tube([[-0.11, 1.31, -0.02], [-0.02, 1.16, 0.165], [0.1, 0.98, 0.17 * ventre], [0.2 * ventre, 0.86, 0.05]].map(([x, y, z]): Tranche => ({ en: [x!, y!, z!], large: 0.018, epais: 0.012, os: buste(y!) })), 6)
    c.piece(T.accessoire).boule([0.235 * ventre, 0.79, 0.0], [0.062, 0.1, 0.125], { bassin: 1 }, 10, 6)
  },
  // Une écharpe.
  (c) => {
    c.piece(T.accessoire).tube([[1.3, 0.128], [1.335, 0.14], [1.37, 0.122]].map(([y, large]): Tranche => ({ en: [0, y!, 0.004], large: large!, os: { torse: 0.8, tete: 0.2 } })), 14)
    c.piece(T.accessoire).tube([[1.32, 0.13], [1.18, 0.175], [1.02, 0.18]].map(([y, z]): Tranche => ({ en: [0.06, y!, z!], large: 0.045, epais: 0.016, os: buste(y!) })), 8)
  },
  // Un casque sur les oreilles.
  (c) => {
    c.piece(T.sombre).tube(Array.from({ length: 9 }, (_, i): Tranche => ({ en: [Math.cos((i / 8) * Math.PI) * 0.222, 1.56 + Math.sin((i / 8) * Math.PI) * 0.242, -0.005], large: 0.016, os: SUR_LA_TETE })), 6)
    for (const cote of COTES) c.piece(T.accessoire).boule([cote * 0.212, 1.54, -0.005], [0.036, 0.062, 0.058], SUR_LA_TETE, 10, 6)
  },
]
