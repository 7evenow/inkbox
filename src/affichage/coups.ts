import * as THREE from 'three'
import type { NomDeCoup } from '../simulation/combat/coups'
import type { Evenement } from '../simulation/jeu'
import { Ampleur } from './ampleur'
import { Balafres } from './balafres'
import type { Main } from './bras'
import type { Camera } from './camera'
import { Eclat } from './eclat'
import { Flash } from './flash'
import type { Metamorphose } from './formes/metamorphose'
import type { Gouttes } from './gouttes'
import type { JambesDEncre } from './jambes'
import type { Manches } from './manches'
import type { Perso } from './perso'
import type { Rendu } from './rendu'
import { Sillage } from './sillage'
import type { Vue } from './vue'

/** Jusqu'où l'encre couvre le bras ou la jambe qui frappe, en mètres depuis le poignet, ou depuis la semelle. */
const [SUR_LE_BRAS, SUR_LA_JAMBE] = [0.24, 0.5]
/** Ce qui frappe : l'os au bout, celui d'où il part, et de combien le trait dépasse, en mètres. */
const MEMBRES = {
  main: ['main', 'avantbras', 0.08],
  coude: ['avantbras', 'bras', 0.03],
  pied: ['pied', 'mollet', 0.02],
  genou: ['mollet', 'cuisse', 0.03],
  tete: ['tete', 'torse', 0.24],
  /** Sa lame, ou le bout de ses tentacules : voir `Metamorphose`. */
  forme: ['main', 'avantbras', 0.08],
} as const
type Membre = keyof typeof MEMBRES
const MAINS: readonly Main[] = ['G', 'D']
/** Ceux-là filent droit dans l'axe du bras : leur trait se voit de côté. */
const TOUT_DROIT: readonly NomDeCoup[] = ['Gauche', 'Direct', 'Rafale', 'Boulet', 'Pied', 'Air direct', 'Air pied', 'Repousse', 'Fouet poing', 'Lame estoc', 'Lame ruee']
/** Il fait tourner quelqu'un au bout de ses bras : le trait s'étale comme un éventail, de lui vers celui qu'il tient. */
const EN_EVENTAIL: readonly NomDeCoup[] = ['Final fleau', 'Final dechire']
/** Dans ces gestes-là, quelque chose laboure le sol entre ces deux moments : sa lame, ou la tête de celui qu'il traîne. L'encre en jaillit tous les tant de mètres, en gerbes de cette taille. */
const LABOURENT: Partial<Record<NomDeCoup, { readonly de: number; readonly a: number; readonly tous: number; readonly gros: number }>> = {
  'Final demesure': { de: 0.19, a: 0.5, tous: 0.75, gros: 1.7 },
  'Final traine': { de: 0.14, a: 0.39, tous: 0.65, gros: 1.5 },
}
/** Traîné sur le dos, sa tête est à cette distance de ses pieds, en mètres. */
const SA_TETE = 0.65
/** Projeté plus vite que ça, en m/s, il arrache l'encre du sol sous lui, tous les tant de mètres. */
const BOULET = { vite: 20, tous: 1.5 }
/** Autant de gerbes à la fois : un coup peut toucher avant que la précédente ait séché. */
const GERBES = 12
const DUREE_DE_GERBE = 0.34

/** Un coup le touche à cette hauteur, en mètres. */
const POITRINE = 1.15
/** Un coup paré éclate à cette distance de lui. Plaqué, un mannequin a le mur à cette distance dans son dos. En mètres. */
const [DEVANT_LUI, DOS] = [0.6, 0.21]
/** Il s'écrase plus vite que ça, en m/s : tout le sol gicle autour. Seuls les finishers en sont capables. */
const ENORME = 23
/** Écrasé à moins de cette distance de lui, un mannequin est sous ses pieds. En mètres. */
const SOUS_SES_PIEDS = 0.8
/** Plus près que ça de la caméra, un choc ne fait que des gouttes. En mètres. */
const DANS_L_OEIL = 3
/** Sa lame laisse un trait au moins aussi large. Ces coups-là s'enfoncent dans le sol. */
const LARGE_COMME_LA_LAME = 1.8
const DANS_LE_SOL: readonly NomDeCoup[] = ['Lame fendoir', 'Lame guillotine', 'Final couperet']
/** Quand il dévie un coup, son bras laisse un trait entre ces deux moments. */
const DEVIE_ENTRE = [0.3, 0.85] as const

/** À l'image, un coup : le membre qui frappe, de quand à quand il laisse son trait, la largeur du trait, et la direction du choc (à sa gauche, vers le haut, devant). */
interface Dessin {
  membre: Membre
  /** `GD` : des deux côtés. */
  cote: 'G' | 'D' | 'GD'
  trait: readonly [debut: number, fin: number]
  large: number
  sens: readonly [gauche: number, haut: number, devant: number]
  /** Combien ce qui frappe grossit. 1, si rien n'est précisé. */
  ample?: number
  /** À ce contact-là, c'est autre chose qui frappe. */
  sauf?: { rang: number; membre: Membre }
}

const DESSINS: Record<NomDeCoup, Dessin> = {
  Gauche: { membre: 'main', cote: 'G', trait: [0.14, 0.36], large: 0.5, sens: [0, 0.1, 1] },
  Direct: { membre: 'main', cote: 'D', trait: [0.15, 0.36], large: 0.6, sens: [0, 0.15, 1] },
  Crochet: { membre: 'main', cote: 'G', trait: [0.17, 0.5], large: 1, sens: [-0.8, 0.15, 0.8] },
  Foie: { membre: 'main', cote: 'G', trait: [0.18, 0.5], large: 1, sens: [-0.2, 0.7, 0.8] },
  Retourne: { membre: 'pied', cote: 'D', trait: [0.24, 0.52], large: 1, sens: [-0.4, 0.15, 1] },
  Revers: { membre: 'main', cote: 'D', trait: [0.22, 0.54], large: 1, sens: [-0.9, 0.1, 0.8] },
  Genou: { membre: 'genou', cote: 'D', trait: [0.22, 0.46], large: 1, sens: [0, 0.8, 0.7] },
  Pied: { membre: 'pied', cote: 'D', trait: [0.22, 0.46], large: 1.1, sens: [0, 0.1, 1] },
  Haut: { membre: 'pied', cote: 'D', trait: [0.22, 0.56], large: 1.3, sens: [0.9, 0.2, 0.7], ample: 1.3 },
  Talon: { membre: 'pied', cote: 'D', trait: [0.3, 0.58], large: 1.3, sens: [0, -1, 0.4], ample: 1.4 },
  Roue: { membre: 'pied', cote: 'D', trait: [0.24, 0.64], large: 1.3, sens: [0, -1, 0.5] },
  Rafale: { membre: 'main', cote: 'GD', trait: [0.07, 0.74], large: 0.45, sens: [0, 0.1, 1] },
  'Genou saute': { membre: 'genou', cote: 'D', trait: [0.14, 0.42], large: 1, sens: [0, 0.3, 1] },
  'Fouet pieds': { membre: 'pied', cote: 'GD', trait: [0.3, 0.46], large: 0.9, sens: [0, 0.1, 1], ample: 1.2 },
  'Fouet poing': { membre: 'main', cote: 'D', trait: [0.28, 0.48], large: 1.2, sens: [0, 0.1, 1], ample: 1.9 },
  'Fouet lame': { membre: 'forme', cote: 'D', trait: [0.29, 0.58], large: 2.6, sens: [0.7, 0.7, 0.6] },
  'Chute poing': { membre: 'main', cote: 'D', trait: [0.3, 0.5], large: 1.4, sens: [0, -1, 0.2], ample: 1.8 },
  'Chute lame': { membre: 'forme', cote: 'D', trait: [0.24, 0.46], large: 2.2, sens: [0, -1, 0.1] },
  'Chute massue': { membre: 'forme', cote: 'GD', trait: [0.33, 0.5], large: 0.5, sens: [0, -1, 0.3] },
  'Mur pied': { membre: 'pied', cote: 'D', trait: [0.24, 0.5], large: 1.2, sens: [0, -0.1, 1], ample: 1.5 },
  'Glisse fauche': { membre: 'pied', cote: 'D', trait: [0.24, 0.62], large: 1.2, sens: [0.8, 0.5, 0.4], ample: 1.2 },
  'Encre belier': { membre: 'main', cote: 'GD', trait: [0.28, 0.54], large: 1.3, sens: [0, 0.3, 1], ample: 1.5 },
  'Trait poing': { membre: 'main', cote: 'D', trait: [0.24, 0.5], large: 1.2, sens: [0, 0.1, 1], ample: 1.7 },
  'Trait coude': { membre: 'coude', cote: 'G', trait: [0.2, 0.5], large: 1.2, sens: [-0.8, 0.1, 0.8], ample: 1.4 },
  'Trait pied': { membre: 'pied', cote: 'D', trait: [0.2, 0.5], large: 1.3, sens: [0.4, 0.5, 0.8], ample: 1.6 },
  'Trait crochet': { membre: 'main', cote: 'G', trait: [0.2, 0.52], large: 1.2, sens: [-0.4, 1, 0.5], ample: 1.7 },
  'Trait final': { membre: 'main', cote: 'GD', trait: [0.2, 0.46], large: 1.5, sens: [0, 0.2, 1], ample: 2.4 },
  'Elan droit': { membre: 'forme', cote: 'D', trait: [0.28, 0.56], large: 0.45, sens: [0.9, 0.2, 0.5] },
  'Elan gauche': { membre: 'forme', cote: 'G', trait: [0.28, 0.56], large: 0.45, sens: [-0.9, 0.2, 0.5] },
  'Elan final': { membre: 'forme', cote: 'GD', trait: [0.27, 0.46], large: 0.5, sens: [0, -1, 0.4] },
  'Lame trait': { membre: 'forme', cote: 'D', trait: [0.2, 0.46], large: 3, sens: [-0.6, 0.1, 0.8] },
  Coude: { membre: 'coude', cote: 'D', trait: [0.2, 0.52], large: 0.7, sens: [0.8, 0.1, 1] },
  'Salto marteau': { membre: 'pied', cote: 'D', trait: [0.36, 0.62], large: 1, sens: [0, -1, 0.2] },
  Appui: { membre: 'pied', cote: 'D', trait: [0.1, 0.38], large: 1, sens: [0, 0.1, 1] },
  Boulet: { membre: 'main', cote: 'G', trait: [0.32, 0.52], large: 1.4, sens: [0, 0.15, 1], ample: 2.6 },
  Repousse: { membre: 'main', cote: 'GD', trait: [0.2, 0.38], large: 0.6, sens: [0, 0.1, 1] },
  Balayage: { membre: 'pied', cote: 'D', trait: [0.28, 0.74], large: 1, sens: [0.8, 0.3, 0.4] },
  Tornade: { membre: 'pied', cote: 'GD', trait: [0.2, 0.74], large: 1.2, sens: [0.8, 0.4, 0.5] },
  // Son trait, c'est le fouet.
  Lasso: { membre: 'main', cote: 'GD', trait: [1, 1], large: 0, sens: [0, 0, 1] },
  Uppercut: { membre: 'main', cote: 'D', trait: [0.2, 0.46], large: 0.6, sens: [0, 1, 0.25] },
  Soleil: { membre: 'pied', cote: 'D', trait: [0.2, 0.62], large: 1.2, sens: [0, 1, 0.3], ample: 1.4 },
  'Air direct': { membre: 'main', cote: 'D', trait: [0.14, 0.36], large: 0.6, sens: [0, 0.15, 1] },
  'Air revers': { membre: 'main', cote: 'G', trait: [0.2, 0.56], large: 1.1, sens: [0.9, 0.1, 0.8] },
  'Air fleche': { membre: 'pied', cote: 'D', trait: [0.18, 0.48], large: 1.2, sens: [0, 1, 0.5], ample: 1.3 },
  Marteau: { membre: 'main', cote: 'GD', trait: [0.22, 0.52], large: 1, sens: [0, -1, 0.2], ample: 1.3 },
  'Air pied': { membre: 'pied', cote: 'D', trait: [0.18, 0.42], large: 1.1, sens: [0, 0.1, 1] },
  'Air helice': { membre: 'pied', cote: 'GD', trait: [0.1, 0.66], large: 1, sens: [0.8, 0.2, 0.5] },
  'Air talon': { membre: 'pied', cote: 'D', trait: [0.2, 0.6], large: 1.3, sens: [0, -1, 0.2], ample: 1.4 },
  'Lame taille': { membre: 'forme', cote: 'D', trait: [0.2, 0.58], large: 2.6, sens: [0.8, 0.1, 0.7] },
  'Lame revers': { membre: 'forme', cote: 'D', trait: [0.17, 0.58], large: 2.6, sens: [-0.8, 0.5, 0.8] },
  'Lame estoc': { membre: 'forme', cote: 'D', trait: [0.24, 0.42], large: 1.2, sens: [0, 0.1, 1] },
  'Lame remonte': { membre: 'forme', cote: 'D', trait: [0.2, 0.56], large: 2.6, sens: [0.1, 1, 0.5] },
  'Lame ruee': { membre: 'forme', cote: 'D', trait: [0.3, 0.5], large: 1.2, sens: [0, 0.1, 1] },
  'Lame vrille': { membre: 'forme', cote: 'D', trait: [0.22, 0.62], large: 2.6, sens: [0.9, 0, 0.6] },
  'Lame hachure': { membre: 'forme', cote: 'D', trait: [0.1, 0.8], large: 2.2, sens: [0.6, 0.2, 1] },
  'Lame fendoir': { membre: 'forme', cote: 'D', trait: [0.28, 0.58], large: 2.6, sens: [0, -1, 0.3] },
  'Lame eclair': { membre: 'forme', cote: 'D', trait: [0.24, 0.4], large: 2.6, sens: [-0.4, 0.5, 0.3] },
  'Lame moisson': { membre: 'forme', cote: 'D', trait: [0.2, 0.76], large: 2.6, sens: [0.9, 0.4, 0.5] },
  'Lame guillotine': { membre: 'forme', cote: 'D', trait: [0.2, 0.47], large: 3.2, sens: [0, -1, 0.4] },
  'Lame croissant': { membre: 'forme', cote: 'D', trait: [0.09, 0.36], large: 3.2, sens: [-0.8, 0.3, 0.7] },
  'Lame geyser': { membre: 'forme', cote: 'D', trait: [0.1, 0.36], large: 3, sens: [0.1, 1, 0.4] },
  'Lame air taille': { membre: 'forme', cote: 'D', trait: [0.18, 0.56], large: 2.6, sens: [0.4, 1, 0.5] },
  'Lame air vrille': { membre: 'forme', cote: 'D', trait: [0.18, 0.7], large: 2.6, sens: [-0.9, 0.3, 0.5] },
  'Lame air roue': { membre: 'forme', cote: 'D', trait: [0.1, 0.62], large: 2.2, sens: [0, -0.5, 1] },
  'Lame plongeon': { membre: 'forme', cote: 'D', trait: [0.32, 0.62], large: 2.6, sens: [0, -1, 0.2] },
  Fouette: { membre: 'forme', cote: 'D', trait: [0.22, 0.46], large: 0.4, sens: [1, 0.35, 0.3] },
  'Fouette revers': { membre: 'forme', cote: 'G', trait: [0.21, 0.45], large: 0.4, sens: [-1, 0.35, 0.3] },
  Claque: { membre: 'forme', cote: 'GD', trait: [0.26, 0.46], large: 0.4, sens: [0, -1, 0.4] },
  Mitraille: { membre: 'forme', cote: 'GD', trait: [0.1, 0.62], large: 0.2, sens: [0, 0.15, 1] },
  Pique: { membre: 'forme', cote: 'D', trait: [0.25, 0.34], large: 0.32, sens: [0, 0.15, 1] },
  Ciseaux: { membre: 'forme', cote: 'GD', trait: [0.27, 0.5], large: 0.4, sens: [0, 0.2, 1] },
  // Ce sont les pieux qui frappent : voir `Pieux`.
  Pieux: { membre: 'forme', cote: 'GD', trait: [0.15, 0.25], large: 0.4, sens: [0, 1, 0.1] },
  Couronne: { membre: 'forme', cote: 'GD', trait: [0.28, 0.39], large: 0.4, sens: [0, 1, 0.1] },
  Harpon: { membre: 'pied', cote: 'D', trait: [0.37, 0.54], large: 0.9, sens: [0, 0.2, 1] },
  Echasses: { membre: 'pied', cote: 'GD', trait: [0.4, 0.54], large: 0.6, sens: [0, -1, 0.1] },
  Toupie: { membre: 'forme', cote: 'GD', trait: [0.2, 0.7], large: 0.4, sens: [0.9, 0.4, 0.4] },
  'Air fouet': { membre: 'forme', cote: 'D', trait: [0.24, 0.5], large: 0.4, sens: [0, -0.4, 1] },
  'Air ciseaux': { membre: 'forme', cote: 'GD', trait: [0.28, 0.56], large: 0.4, sens: [0, 0.4, 1] },
  Massue: { membre: 'forme', cote: 'D', trait: [0.36, 0.62], large: 0.6, sens: [0, -1, 0.2] },
  // La main géante n'en a pas besoin : voir `Paume`.
  Paume: { membre: 'forme', cote: 'GD', trait: [1, 1], large: 0, sens: [0, -1, 0.1] },
  Fronde: { membre: 'pied', cote: 'GD', trait: [0.1, 0.44], large: 1.1, sens: [0, 0.1, 1], ample: 1.5 },
  Cyclone: { membre: 'forme', cote: 'GD', trait: [0.1, 0.66], large: 0.45, sens: [0.9, 0.5, 0.4] },
  'Riposte coude': { membre: 'coude', cote: 'D', trait: [0.18, 0.44], large: 0.9, sens: [0, 0.2, 1] },
  'Riposte paumes': { membre: 'main', cote: 'GD', trait: [0.18, 0.4], large: 0.8, sens: [0, 0.2, 1], ample: 1.4 },
  'Riposte helice': { membre: 'pied', cote: 'D', trait: [0.2, 0.52], large: 1.3, sens: [0.8, 0.3, 0.5], ample: 1.3 },
  'Riposte epaule': { membre: 'coude', cote: 'D', trait: [0.16, 0.38], large: 1.1, sens: [0, 0.15, 1] },
  'Riposte croissant': { membre: 'forme', cote: 'D', trait: [0.16, 0.54], large: 2.6, sens: [0, 1, 0.3] },
  'Riposte cercle': { membre: 'forme', cote: 'D', trait: [0.18, 0.54], large: 2.8, sens: [-0.8, 0.1, 0.4] },
  'Riposte belier': { membre: 'forme', cote: 'D', trait: [0.22, 0.48], large: 0.3, sens: [0, 0.1, 1] },
  'Riposte arrache': { membre: 'forme', cote: 'GD', trait: [0.2, 0.56], large: 0.4, sens: [0, 1, 0.1] },
  'Riposte ras': { membre: 'forme', cote: 'GD', trait: [0.18, 0.54], large: 0.4, sens: [0.8, 0.2, 0.4] },
  'Final dragon': { membre: 'main', cote: 'D', trait: [0.32, 0.58], large: 1.3, sens: [0, 1, 0.3], ample: 1.5 },
  'Final envol': { membre: 'main', cote: 'D', trait: [0.1, 0.72], large: 0.7, sens: [0, 0.5, 1], ample: 1.5, sauf: { rang: 5, membre: 'tete' } },
  'Final comete': { membre: 'pied', cote: 'GD', trait: [0.24, 0.48], large: 1.4, sens: [0, -1, 0.2], ample: 1.5 },
  // Son poing géant : voir `Poing`.
  'Final traine': { membre: 'forme', cote: 'G', trait: [0.59, 0.68], large: 1.3, sens: [0, 0.1, 1] },
  'Final tempete': { membre: 'forme', cote: 'D', trait: [0, 1], large: 3, sens: [0.6, 0.3, 1] },
  'Final couperet': { membre: 'forme', cote: 'D', trait: [0.48, 0.72], large: 3.4, sens: [0, -1, 0.3] },
  'Final demesure': { membre: 'forme', cote: 'D', trait: [0.5, 0.7], large: 9, sens: [0, 1, 0.3] },
  'Final eclair': { membre: 'forme', cote: 'D', trait: [0.28, 0.76], large: 3.4, sens: [-0.4, 0.3, 0.6] },
  'Final fleau': { membre: 'forme', cote: 'D', trait: [0.2, 0.775], large: 3.2, sens: [0, 1, 0.1] },
  'Final dechire': { membre: 'forme', cote: 'GD', trait: [0.56, 0.7], large: 3.2, sens: [0, 1, 0.1] },
  'Final poigne': { membre: 'forme', cote: 'GD', trait: [1, 1], large: 0, sens: [0, 1, 0.1] },
  // C'est celui qu'il tient qui laisse une trace.
  Attrape: { membre: 'forme', cote: 'D', trait: [1, 1], large: 0, sens: [0, 1, 0.2] },
}

/** Un trait de pinceau suit le poing ou le pied qui frappe. Quand il touche : un éclair, une gerbe d'encre, et l'image qui tremble. */
export class EffetDesCoups {
  private readonly flash: Flash
  private readonly balafres: Balafres
  private readonly ampleur: Ampleur
  private readonly sillages: Readonly<Record<Main, Sillage>>
  private readonly gerbes: { eclat: Eclat; ou: THREE.Vector3 }[]
  private gerbe = 0
  /** Sa lame est tombée dans le vide. */
  private fendu = false
  private deFace = false
  /** Il vient de toucher : l'éclair part de son poing, une fois sa pose choisie. */
  private choc: (Evenement & { nom: 'touché' }) | null = null
  /** Les autres que sa lame vient de traverser. Ils ne saignent pas encore : ils n'ont que leur trait. */
  private readonly traverses: THREE.Vector3[] = []
  /** Là où la dernière gerbe est sortie du sillon, et de quel côté. */
  private readonly sillon = { ouvert: false, ou: new THREE.Vector3(), cote: 1 }
  /** Pour chaque mannequin projeté : là où la dernière est sortie du sol sous lui, et depuis combien de temps. */
  private readonly boulets = new Map<number, { x: number; z: number; age: number }>()

  constructor(
    rendu: Rendu,
    private readonly perso: Perso,
    private readonly gouttes: Gouttes,
    private readonly manches: Manches,
    private readonly jambes: JambesDEncre,
    private readonly metamorphose: Metamorphose,
  ) {
    this.flash = new Flash(rendu)
    this.balafres = new Balafres(rendu)
    this.ampleur = new Ampleur(perso)
    this.sillages = { G: new Sillage(rendu), D: new Sillage(rendu) }
    this.gerbes = Array.from({ length: GERBES }, () => ({ eclat: new Eclat(rendu), ou: new THREE.Vector3() }))
  }

  reagir(evenement: Evenement, vue: Vue, camera: Camera): void {
    const { x, y, z } = vue
    switch (evenement.nom) {
      case 'attaque': {
        if (!evenement.touche) break
        const { dx, dz } = evenement
        SENS.set(dx, 0.1, dz)
        OU.set(x - dx * 0.25, y + POITRINE, z - dz * 0.25)
        this.flash.jaillir(OU, SENS, 0.8)
        this.jaillir(OU, SENS, 0.7, DUREE_DE_GERBE)
        this.gouttes.eclater([OU.x, OU.y, OU.z], [dx, 0.1, dz], 5, 12, y)
        camera.secouer(1)
        break
      }
      case 'touché':
        this.choc = evenement
        camera.secouer(evenement.fort ? 1 : 0.4)
        break
      case 'attiré': {
        // Il décolle : un peu de son encre reste sur place, à ses pieds.
        const { genre, dx, dz } = evenement
        if (genre === 'arraché') {
          OU.set(evenement.x - dx * 0.2, evenement.y + 0.25, evenement.z - dz * 0.2)
          this.jaillir(OU, SENS.set(-dx, 0.35, -dz), 0.32, 0.2)
          this.gouttes.eclater([OU.x, OU.y, OU.z], [-dx, 0.4, -dz], 4, 9, evenement.y)
        }
        camera.secouer(genre === 'arraché' ? 0.6 : 0.5)
        break
      }
      case 'sol fendu':
        this.fendu = true
        camera.secouer(1)
        break
      case 'sol écrasé': {
        // Une vague basse part tout autour, jusqu'où elle emporte les autres. L'encre retombe en couronne.
        const { rayon } = evenement
        this.jaillir(OU.set(evenement.x, evenement.y + 0.03, evenement.z), EN_HAUT, rayon * 1.2, 0.4, 0.1)
        for (let i = 0; i < 6; i++) {
          const angle = (i / 6) * Math.PI * 2 + evenement.x
          const [sx, sz] = [Math.sin(angle), Math.cos(angle)]
          this.gouttes.eclater([evenement.x + sx * 0.6, evenement.y + 0.1, evenement.z + sz * 0.6], [sx, 0.7, sz], 4, 9, evenement.y)
        }
        camera.secouer(1)
        break
      }
      case 'paré': {
        // Ses bras arrêtent le coup : à peine quelques gouttes. Sa garde ouverte, son encre part de tous les côtés.
        const { casse, dx, dz } = evenement
        this.choc = casse ? { ...evenement, nom: 'touché', fort: true, rang: 0 } : null
        if (!casse) {
          OU.set(x + dx * DEVANT_LUI, y + POITRINE, z + dz * DEVANT_LUI)
          this.jaillir(OU, SENS.set(-dx, 0.3, -dz), 0.35, 0.24)
          this.gouttes.eclater([OU.x, OU.y, OU.z], [-dx, 0.5, -dz], 2, 5, y)
        }
        camera.secouer(casse ? 1 : 0.2)
        break
      }
      case 'contre': {
        // Un seul éclat, là où les deux se touchent. Le coup de l'autre part de côté.
        const { dx, dz } = evenement
        OU.set(evenement.x, evenement.y, evenement.z)
        SENS.set(dz * 0.8 + dx * 0.4, 0.5, -dx * 0.8 + dz * 0.4)
        this.flash.jaillir(OU, SENS, 1.05)
        this.gouttes.eclater([OU.x, OU.y, OU.z], [SENS.x, 0.5, SENS.z], 5, 9, y)
        camera.secouer(0.8)
        break
      }
      case 'bloqué': {
        // Le coup s'écrase sur sa garde : quelques gouttes, et une petite secousse.
        const { dx, dz } = evenement
        OU.set(x - dx * DEVANT_LUI, y + POITRINE, z - dz * DEVANT_LUI)
        this.flash.jaillir(OU, SENS.set(-dx, 0.2, -dz), 0.34)
        this.jaillir(OU, SENS.set(dx * 0.3, 0.6, dz * 0.3), 0.4, 0.24)
        this.gouttes.eclater([OU.x, OU.y, OU.z], [-dx, 0.5, -dz], 3, 6, y)
        camera.secouer(0.45)
        break
      }
      case 'lâché':
        camera.secouer(evenement.plein ? 0.6 : 0.25)
        break
      case 'onde arrêtée': {
        const { nx, nz } = evenement
        OU.set(evenement.x, evenement.y + POITRINE, evenement.z)
        this.jaillir(OU, SENS.set(nx, 0.2, nz), 1.3)
        this.gouttes.tacher([OU.x, OU.y, OU.z], [nx, 0, nz], 14)
        this.gouttes.eclater([OU.x + nx * 0.1, OU.y, OU.z + nz * 0.1], [nx, 0.4, nz], 5, 18, evenement.y)
        camera.secouer(0.8)
        break
      }
      case 'mannequin heurté': {
        const { dx, dz } = evenement
        OU.set(evenement.x, evenement.y, evenement.z)
        SENS.set(dx, 0.2, dz)
        // Tout contre la caméra, un trait ou un éclat boucherait l'image.
        const deLoin = camera.oeil.position.distanceTo(OU) > DANS_L_OEIL
        if (evenement.net) {
          if (deLoin) this.traverses.push(OU.clone())
          break
        }
        if (deLoin) {
          if (evenement.percute || vue.forme !== 'lame' || !this.balafres.tracer(OU, vue.frappe.nom, 1, true, this.deFace)) this.flash.jaillir(OU, SENS, 0.8)
          this.jaillir(OU, SENS, 0.75, DUREE_DE_GERBE)
        }
        this.gouttes.eclater([OU.x, OU.y, OU.z], [dx, 0.4, dz], 5, 16, y)
        camera.secouer(0.9)
        break
      }
      case 'mannequin ouvert':
        // Tranché un instant plus tôt, il s'ouvre d'un coup.
        OU.set(evenement.x, evenement.y, evenement.z)
        this.balafres.tracer(OU, 'Lame eclair', 1, true, this.deFace)
        this.jaillir(OU, EN_HAUT, 1.2)
        this.gouttes.eclater([OU.x, OU.y, OU.z], EN_L_AIR, 7, 24, OU.y - POITRINE)
        camera.secouer(1)
        break
      case 'mannequin déchiré': {
        // L'encre part des deux côtés, vers le ciel, et retombe en pluie.
        const { dx, dz } = evenement
        OU.set(evenement.x, evenement.y, evenement.z)
        this.flash.jaillir(OU, EN_HAUT, 1.5)
        for (const sens of [1, -1]) this.jaillir(OU, SENS.set(dx * sens, 0.35, dz * sens), 1.25, 0.42)
        this.jaillir(OU, EN_HAUT, 1.5, 0.42)
        this.gouttes.eclater([OU.x, OU.y, OU.z], [0, 1, 0], 7, 34, y)
        this.gouttes.tacher([OU.x, y + 0.02, OU.z], EN_L_AIR, 14)
        camera.secouer(1.3)
        break
      }
      case 'mannequin broyé': {
        // L'encre gicle entre les doigts, de tous les côtés, et retombe en pluie.
        OU.set(evenement.x, evenement.y, evenement.z)
        this.flash.jaillir(OU, EN_HAUT, 2)
        this.jaillir(OU, EN_HAUT, 2.3, 0.6)
        for (let i = 0; i < 5; i++) this.jaillir(OU, SENS.set(Math.sin(i * 1.257), i % 2 ? -0.45 : 0.3, Math.cos(i * 1.257)), 1.9, 0.5)
        this.gouttes.eclater([OU.x, OU.y, OU.z], [0, 1, 0], 7, 40, y)
        this.gouttes.eclater([OU.x, OU.y, OU.z], [0, 1, 0], 2, 26, y)
        this.gouttes.tacher([OU.x, y + 0.02, OU.z], EN_L_AIR, 26)
        camera.secouer(1.6)
        break
      }
      case 'mannequin envoyé': {
        // L'encre part avec lui, droit devant, en trois souffles.
        const { dx, dz } = evenement
        SENS.set(dx, 0.08, dz)
        for (const [loin, taille] of [[0, 2.3], [1.6, 1.9], [3.2, 1.4]] as const) this.jaillir(OU.set(evenement.x + dx * loin, evenement.y, evenement.z + dz * loin), SENS, taille, 0.5)
        OU.set(evenement.x, evenement.y, evenement.z)
        this.flash.jaillir(OU, SENS, 2.2)
        this.jaillir(OU.setY(y + 0.02), EN_HAUT, 2.2, 0.5, 0.45)
        this.gouttes.eclater([evenement.x, evenement.y, evenement.z], [dx, 0.1, dz], 15, 40, y)
        this.gouttes.tacher([evenement.x, y + 0.02, evenement.z], EN_L_AIR, 20)
        camera.secouer(1.6)
        break
      }
      case 'mannequin écrasé': {
        const { mur, choc, cap, sonne } = evenement
        const ici = evenement
        const [nx, nz] = [Math.sin(cap), Math.cos(cap)]
        // Il n'est que sonné : un choc sourd et quelques gouttes, on doit le voir au sol.
        if (sonne) {
          this.gouttes.eclater([ici.x, ici.y + (mur ? 1 : 0.2), ici.z], mur ? [nx, 0.4, nz] : [0, 1, 0], 3, 6, ici.y)
          camera.secouer(0.4)
          break
        }
        // Contre un mur, il éclate à hauteur de poitrine. Au sol, plus il arrive vite, plus ça gicle.
        const fort = mur || choc > 14
        const enorme = !mur && choc > ENORME
        const ou = OU.set(ici.x, ici.y + (mur ? 0.9 : 0.02), ici.z)
        // Le mur garde la tache, et l'encre en jaillit.
        // S'il est debout dessus, elle reste basse : elle ne doit pas le cacher.
        const dessus = !mur && Math.hypot(ici.x - x, ici.z - z) < SOUS_SES_PIEDS
        if (enorme) this.jaillir(ou, EN_HAUT, 3.1, 0.75, 0.32)
        // Une vague au ras du sol en part, tout autour de lui.
        if (enorme && dessus) this.jaillir(ou, EN_HAUT, 6, 0.6, 0.13)
        this.jaillir(ou, mur ? SENS.set(nx, 0.2, nz) : EN_HAUT, enorme && !dessus ? 2.5 : fort ? 1.5 : 1.1, undefined, dessus ? 0.4 : 1)
        if (mur) this.gouttes.tacher([ici.x - nx * DOS, ici.y + POITRINE, ici.z - nz * DOS], [nx, 0, nz], 10)
        else this.gouttes.tacher([ici.x, ou.y, ici.z], [0, 1, 0], enorme ? 30 : 16)
        this.gouttes.eclater([ici.x, ici.y + (mur ? 1 : 0.2), ici.z], mur ? [nx, 0.4, nz] : [0, 1, 0], enorme ? 7 : 4, enorme ? 34 : 22, ici.y)
        camera.secouer(enorme ? 1.6 : fort ? 0.9 : 0.3)
        break
      }
      case 'retour':
        this.choc = null
        this.flash.effacer()
        this.balafres.effacer()
        this.sillon.ouvert = false
        this.boulets.clear()
        for (const main of MAINS) this.sillages[main].effacer()
        for (const { eclat } of this.gerbes) eclat.effacer()
    }
  }

  /** À appeler une fois sa pose choisie. `dtDessin` : le temps de l'image, quand le jeu est figé et qu'elle n'est plus que de l'encre. */
  avancer(vue: Vue, oeil: THREE.Camera, dt: number, dtDessin: number): void {
    // Sa gauche est à droite de l'image quand on le voit de devant.
    this.deFace = SENS.set(Math.cos(vue.cap), 0, -Math.sin(vue.cap)).transformDirection(oeil.matrixWorldInverse).x > 0
    this.grossir(vue)
    if (this.choc) this.eclater(this.choc, vue)
    for (const ou of this.traverses.splice(0)) this.balafres.tracer(ou, vue.frappe.nom, 1, true, this.deFace)
    if (this.fendu && DANS_LE_SOL.includes(vue.frappe.nom) && this.suivre(vue.frappe.nom, 'D')) this.fendreLeSol(vue)
    this.choc = null
    this.fendu = false
    this.peindre(vue, dt)
    this.labourer(vue)
    this.arracher(vue, dt)
    this.flash.avancer(oeil, dt)
    this.balafres.avancer(dtDessin)
    for (const { eclat, ou } of this.gerbes) eclat.avancer(ou.x, ou.y, ou.z, dt)
  }

  private grossir({ mouvement, frappe: { nom, place, contacts } }: Vue): void {
    const { membre, cote, ample = 1 } = DESSINS[nom]
    this.ampleur.avancer(['coup', 'finisher'].includes(mouvement) && membre !== 'forme' && membre !== 'tete' ? membre : null, cote, contacts, place, ample)
  }

  /** L'encre couvre ce qui frappe, et laisse son trait dans l'air. */
  private peindre(vue: Vue, dt: number): void {
    const { mouvement, frappe: { nom, place } } = vue
    if (mouvement === 'contre') return this.peindreLeContre(vue, dt)
    const frappe = ['coup', 'lasso', 'écrasement', 'finisher'].includes(mouvement)
    const { membre, cote, trait: [debut, fin], large } = DESSINS[nom]
    if (frappe && (membre === 'pied' || membre === 'genou')) this.jambes.couvrir(SUR_LA_JAMBE)
    for (const main of MAINS) {
      const sert = frappe && cote.includes(main)
      if (sert && (membre === 'main' || membre === 'coude')) this.manches.couvrir(main, SUR_LE_BRAS)
      const trace = sert && place > debut && place < fin
      const enLame = trace && this.suivre(nom, main) && vue.forme === 'lame'
      if (TOUT_DROIT.includes(nom)) LONG.copy(EN_HAUT)
      else if (trace && EN_EVENTAIL.includes(nom)) LONG.set(vue.x, vue.y + POITRINE, vue.z).subVectors(BOUT, LONG).normalize()
      this.sillages[main].avancer(trace ? BOUT : null, LONG, enLame ? Math.max(large, LARGE_COMME_LA_LAME) : large, dt, membre !== 'forme' && !enLame ? 1 : 0)
    }
  }

  /** L'encre jaillit du sillon, tantôt d'un côté, tantôt de l'autre, de plus en plus haut. */
  private labourer({ mouvement, y, cap, frappe: { nom, place, cible }, mannequins }: Vue): void {
    const { sillon } = this
    const laboure = mouvement === 'finisher' ? LABOURENT[nom] : undefined
    if (!laboure || place < laboure.de || place > laboure.a) return void (sillon.ouvert = false)
    const lui = mannequins[cible]
    if (this.suivre(nom, 'D') || !lui) OU.set(BOUT.x, y + 0.02, BOUT.z)
    else OU.set(lui.x - Math.sin(lui.cap) * SA_TETE, y + 0.02, lui.z - Math.cos(lui.cap) * SA_TETE)
    if (!sillon.ouvert) Object.assign(sillon, { ouvert: true, ou: sillon.ou.copy(OU) })
    if (sillon.ou.distanceTo(OU) < laboure.tous) return
    sillon.ou.copy(OU)
    sillon.cote = -sillon.cote
    const [sin, cos, plein] = [Math.sin(cap), Math.cos(cap), (place - laboure.de) / (laboure.a - laboure.de)]
    SENS.set(cos * sillon.cote * 0.6 - sin * 0.5, 1, -sin * sillon.cote * 0.6 - cos * 0.5)
    this.jaillir(OU, SENS, laboure.gros * (0.6 + 0.4 * plein), 0.42)
    this.gouttes.tacher([OU.x, OU.y, OU.z], EN_L_AIR, 5)
    this.gouttes.eclater([OU.x, OU.y + 0.1, OU.z], [SENS.x, 1, SENS.z], 4, 5, y)
  }

  /** Projeté comme un boulet, il arrache l'encre du sol sous lui. */
  private arracher({ y, mannequins }: Vue, dt: number): void {
    mannequins.forEach((lui, n) => {
      const avant = this.boulets.get(n)
      if (lui.etat !== 'projeté') return void this.boulets.delete(n)
      if (!avant) return void this.boulets.set(n, { x: lui.x, z: lui.z, age: 0 })
      avant.age += dt
      const loin = Math.hypot(lui.x - avant.x, lui.z - avant.z)
      if (loin < BOULET.tous) return
      if (loin > BOULET.vite * avant.age) {
        SENS.set((lui.x - avant.x) / loin, 1.3, (lui.z - avant.z) / loin)
        this.jaillir(OU.set(lui.x, y + 0.02, lui.z), SENS, 1, 0.4)
        this.gouttes.tacher([lui.x, y + 0.02, lui.z], EN_L_AIR, 5)
      }
      Object.assign(avant, { x: lui.x, z: lui.z, age: 0 })
    })
  }

  /** Le bras qui dévie le coup laisse son trait. Avec les tentacules, les deux. */
  private peindreLeContre({ placeDuContre: place, contre: { forme } }: Vue, dt: number): void {
    const nus = forme === 'normale'
    if (nus) this.manches.couvrir('G', SUR_LE_BRAS)
    for (const main of MAINS) {
      const trace = (forme === 'tentacules' || main === (nus ? 'G' : 'D')) && place > DEVIE_ENTRE[0] && place < DEVIE_ENTRE[1]
      const arme = trace && !nus && this.metamorphose.prendre(BOUT, LONG, main)
      if (trace && !arme) this.prendre('main', main)
      this.sillages[main].avancer(trace ? BOUT : null, LONG, forme === 'lame' ? LARGE_COMME_LA_LAME : 1.4, dt, nus ? 1 : 0)
    }
  }

  /** Il frappe des deux côtés : celui qui est le plus loin devant. */
  private devant(nom: NomDeCoup, dx: number, dz: number): Main {
    const [gauche, droit] = MAINS.map((main) => {
      this.suivre(nom, main)
      return BOUT.x * dx + BOUT.z * dz
    }) as [number, number]
    return gauche > droit ? 'G' : 'D'
  }

  /** Le bout du membre qui frappe de ce côté, et sa direction. Vrai si c'est sa lame ou ses tentacules. */
  private suivre(nom: NomDeCoup, main: Main, membre = DESSINS[nom].membre): boolean {
    if ((membre === 'forme' || (membre === 'main' && main === 'D')) && this.metamorphose.prendre(BOUT, LONG, main)) return true
    this.prendre(membre, main)
    return false
  }

  private prendre(membre: Membre, cote: 'G' | 'D'): void {
    const [bout, racine, depasse] = MEMBRES[membre]
    // Il n'a qu'une tête.
    const de = membre === 'tete' ? '' : cote
    BOUT.setFromMatrixPosition(this.perso.os(bout + de).matrixWorld)
    LONG.setFromMatrixPosition(this.perso.os(racine + de).matrixWorld).subVectors(BOUT, LONG).normalize()
    BOUT.addScaledVector(LONG, depasse)
  }

  private eclater({ coup, fort, rang, dx, dz }: Evenement & { nom: 'touché' }, vue: Vue): void {
    const { y, frappe, mannequins } = vue
    const { cote, membre, sauf, sens: [gauche, haut, devant] } = DESSINS[coup]
    SENS.set(dz * gauche + dx * devant, haut, -dx * gauche + dz * devant)
    const touche = mannequins[frappe.cible]
    // Sa lame et ses tentacules le traversent : l'éclair part de sa poitrine.
    if (this.suivre(coup, cote === 'GD' ? this.devant(coup, dx, dz) : cote, sauf?.rang === rang ? sauf.membre : membre) && touche) {
      if (DANS_LE_SOL.includes(coup) && vue.auSol) this.fendreLeSol(vue)
      BOUT.set(touche.x - dx * 0.2, touche.y + POITRINE, touche.z - dz * 0.2)
    }
    if (vue.forme !== 'lame' || !this.balafres.tracer(BOUT, coup, rang, fort, this.deFace)) this.flash.jaillir(BOUT, SENS, fort ? 0.86 : 0.55)
    // Traversé, l'autre ne saigne pas encore.
    if (coup === 'Lame eclair' || (coup === 'Final eclair' && rang === 0) || touche?.etat === 'tranché') return
    this.jaillir(BOUT, SENS, fort ? 0.75 : 0.45, DUREE_DE_GERBE)
    const ou = [BOUT.x, BOUT.y, BOUT.z] as const
    this.gouttes.eclater(ou, [SENS.x, SENS.y, SENS.z], fort ? 6 : 4, fort ? 14 : 7, y)
    for (let i = 0; i < (fort ? 8 : 4); i++) this.gouttes.semer(ou, [SENS.x * 6, SENS.y * 5 + 1, SENS.z * 6], y)
  }

  /** Chargé à fond, tout le sol gicle. */
  private fendreLeSol({ y: sol, frappe: { charge } }: Vue): void {
    const plein = charge >= 1
    this.jaillir(OU.set(BOUT.x, sol + 0.02, BOUT.z), EN_HAUT, plein ? 1.25 : 0.9)
    this.gouttes.tacher([BOUT.x, sol + 0.02, BOUT.z], EN_L_AIR, plein ? 24 : 14)
    if (plein) this.gouttes.eclater([BOUT.x, sol + 0.1, BOUT.z], EN_L_AIR, 7, 20, sol)
  }

  private jaillir(ou: THREE.Vector3, sens: THREE.Vector3, taille: number, duree?: number, aplati?: number): void {
    const gerbe = this.gerbes[this.gerbe]!
    this.gerbe = (this.gerbe + 1) % GERBES
    gerbe.ou.copy(ou)
    gerbe.eclat.jaillir(sens, taille, duree, aplati)
  }
}

const vecteur = () => new THREE.Vector3()
const [BOUT, LONG, SENS, OU] = [vecteur(), vecteur(), vecteur(), vecteur()]
const EN_HAUT = new THREE.Vector3(0, 1, 0)
const EN_L_AIR = [0, 1, 0] as const
