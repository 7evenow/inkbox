import type { Teinte } from '../affichage/moule'
import type { Couleur } from '../affichage/palette'

/** Une couleur et la même à l'ombre : plus sombre, et tirée vers le violet comme tout le reste du jeu. */
const etoffe = (clair: Couleur, part = 0.62): Teinte => ({ clair, ombre: [clair[0] * part * 0.94, clair[1] * part * 0.9, Math.min(255, clair[2] * part * 1.08 + 8)] })
/** Une étoffe presque noire a un liseré clair, sinon on n'en voit plus la forme. */
const sombre = (clair: Couleur): Teinte => ({ ...etoffe(clair, 0.45), lisere: 0.5 })

export interface Peau {
  readonly Peau: Teinte
  readonly PeauOmbre: Teinte
  readonly TraitPeau: Teinte
}
const net = (couleur: Couleur): Teinte => ({ clair: couleur, ombre: couleur })
const peau = (clair: Couleur, ombre: Couleur, creux: Couleur, trait: Couleur): Peau => ({ Peau: { clair, ombre, debut: -0.08 }, PeauOmbre: net(creux), TraitPeau: net(trait) })

/** Les teints vont de celui du premier perso à celui du deuxième, et au-delà. */
export const PEAUX: readonly Peau[] = [
  peau([253, 226, 209], [238, 192, 174], [228, 160, 140], [74, 60, 54]),
  peau([246, 208, 180], [222, 168, 144], [208, 136, 112], [84, 54, 44]),
  peau([228, 178, 142], [196, 138, 112], [180, 110, 86], [84, 46, 36]),
  peau([191, 124, 99], [160, 94, 74], [138, 74, 58], [74, 36, 28]),
  peau([146, 92, 72], [112, 64, 56], [92, 48, 44], [50, 24, 22]),
  peau([108, 68, 58], [78, 46, 48], [62, 34, 38], [34, 16, 20]),
]

const cheveux = (clair: Couleur, ombre: Couleur, trait: Couleur): Record<'Cheveux' | 'TraitCheveux', Teinte> => ({ Cheveux: { clair, ombre, debut: -0.2, trait: 'cheveux' }, TraitCheveux: net(trait) })
export const CHEVEUX = {
  noirs: cheveux([62, 54, 70], [36, 30, 46], [16, 12, 20]),
  bruns: cheveux([104, 70, 58], [70, 44, 46], [36, 20, 20]),
  chatains: cheveux([158, 108, 76], [116, 74, 62], [62, 36, 28]),
  roux: cheveux([222, 112, 62], [172, 74, 58], [92, 36, 26]),
  blonds: cheveux([240, 204, 128], [206, 156, 104], [108, 76, 42]),
  gris: cheveux([196, 190, 204], [148, 140, 168], [78, 72, 88]),
  blancs: cheveux([238, 234, 238], [198, 190, 214], [86, 80, 92]),
  roses: cheveux([240, 146, 178], [198, 100, 150], [104, 40, 72]),
  bleus: cheveux([98, 138, 206], [66, 92, 162], [28, 38, 82]),
  verts: cheveux([112, 178, 142], [74, 128, 116], [28, 62, 54]),
} as const

export const IRIS: readonly (readonly [Couleur, Couleur])[] = [
  [[128, 84, 58], [74, 44, 34]],
  [[96, 66, 52], [50, 32, 30]],
  [[104, 150, 200], [58, 92, 150]],
  [[112, 164, 116], [62, 106, 78]],
  [[158, 150, 170], [98, 90, 120]],
  [[196, 142, 66], [136, 86, 40]],
]

/** Les couleurs de leurs habits. Assez calmes pour que les persos principaux ressortent toujours. */
export const ETOFFES: readonly Teinte[] = [
  etoffe([214, 92, 84]), etoffe([232, 146, 84]), etoffe([238, 200, 104]), etoffe([124, 168, 116]), etoffe([92, 160, 168]), etoffe([96, 128, 190]),
  etoffe([222, 150, 172]), etoffe([176, 124, 108]), etoffe([232, 226, 218], 0.76), etoffe([168, 166, 180]), etoffe([104, 106, 130]), etoffe([124, 72, 92]), etoffe([76, 100, 92]),
  sombre([62, 60, 76]), sombre([54, 64, 100]),
]
export const TOILES: readonly Teinte[] = [etoffe([92, 116, 164]), etoffe([66, 80, 120]), etoffe([204, 178, 142], 0.7), etoffe([128, 120, 100]), etoffe([148, 144, 160]), etoffe([124, 84, 72]), sombre([60, 56, 68]), sombre([52, 50, 62])]
export const CUIRS: readonly Teinte[] = [etoffe([250, 246, 240], 0.8), etoffe([134, 84, 58]), etoffe([204, 86, 78]), etoffe([88, 128, 180]), sombre([58, 52, 62]), etoffe([216, 178, 108])]

/** Le même tissu, une fois ses plis dessinés : tout à l'ombre. */
export const plie = ({ ombre }: Teinte): Teinte => net(ombre)

/** Toutes les matières de leur modèle, avec des couleurs de départ. Chacun a les siennes : voir `garde-robe.ts`. */
export const TEINTES: Record<string, Teinte> = {
  ...PEAUX[0]!,
  ...CHEVEUX.bruns,
  Haut: ETOFFES[0]!,
  HautOmbre: plie(ETOFFES[0]!),
  Dessous: ETOFFES[8]!,
  Bas: TOILES[0]!,
  BasOmbre: plie(TOILES[0]!),
  Collant: sombre([64, 56, 74]),
  Chaussure: CUIRS[0]!,
  Semelle: { clair: [244, 238, 230], ombre: [198, 188, 206] },
  Accent: ETOFFES[2]!,
  Cuir: etoffe([112, 72, 54]),
  Metal: { clair: [206, 196, 176], ombre: [150, 134, 140] },
  Monture: { clair: [44, 38, 54], ombre: [24, 20, 32], lisere: 0.6 },
  Verre: { clair: [64, 58, 84], ombre: [36, 32, 54], lisere: 0.9 },
  Ecran: net([176, 226, 246]),
  Iris: net(IRIS[0]![0]),
  IrisFonce: net(IRIS[0]![1]),
  Trait: net([8, 7, 11]),
  Blanc: net([255, 255, 255]),
  Masque: { clair: [240, 242, 246], ombre: [184, 186, 214] },
}
export const iris = ([clair, fonce]: readonly [Couleur, Couleur]): Record<'Iris' | 'IrisFonce', Teinte> => ({ Iris: net(clair), IrisFonce: net(fonce) })
