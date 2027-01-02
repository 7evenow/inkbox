import type { Mannequin, Vis } from './adversaires/mannequin'
import type { Signal } from './evenements'
import type { Jeu } from './jeu'
import type { Mouvement } from './mouvements/contrat'
import type { SorteDeChoc } from './mouvements/encaisser'
import { MOUVEMENTS_COMMUNS } from './mouvements/table'
import type { Souffle } from './physique/monde'
import { MONTEE_MAX } from './trajet'

/** Une touche qui ferait quelque chose à cet endroit : son bouton de manette, sa lettre au clavier. */
export interface AFaire {
  /** Il y a urgence : le temps qu'il reste, de 1 à 0. La touche s'affiche alors en grand, avec un anneau qui se referme. */
  readonly reste?: number
  /** Ce n'est pas encore le moment : elle prévient seulement. */
  readonly attend?: boolean
  readonly x: number
  readonly y: number
  readonly z: number
  readonly manette: number
  readonly clavier: string
}

/** Perte de vitesse au-delà de la vitesse maximale, en m/s² : seul un pouvoir peut l'y emmener. */
const REVIENT_A_LA_SIENNE = 14

/**
 * Ce qu'un perso ajoute à la base. Telle quelle, cette classe n'ajoute rien : il court, il saute, il s'agrippe, et c'est tout.
 *
 * Un perso qui a des pouvoirs l'étend dans son dossier (`persos/premier/simulation/premier.ts`, par exemple), y range tout son état,
 * et ne récrit que les réponses qui changent pour lui. La base pose ses questions sans jamais savoir à qui elle parle :
 * elle n'importe rien de `persos/`, et ne nomme aucun pouvoir. S'il lui manque une question, on l'ajoute ici, avec la réponse de tout le monde.
 */
export class Pouvoirs {
  /** Tous ses mouvements, du plus fort au plus faible. Pour en ajouter : `composer`, dans `mouvements/table.ts`. */
  readonly mouvements: readonly Mouvement[] = MOUVEMENTS_COMMUNS

  // Ses touches.

  /** Une de ses touches vient d'être pressée. Faux si elle n'est pas à lui, ou s'il n'en fait rien. */
  presser(_jeu: Jeu, _action: string): boolean {
    return false
  }

  /** Ce qu'une seule touche peut faire ici et maintenant, et où le montrer. Null : rien. */
  aPresser(_jeu: Jeu): AFaire | null {
    return null
  }

  /** En plein combat : celui sur qui il irait, à marquer à l'image, et celui que la caméra ne doit pas perdre de vue. Null : personne. */
  vise(_jeu: Jeu): Vis | null {
    return null
  }

  garderEnVue(_jeu: Jeu): Vis | null {
    return null
  }

  /** Une de ses touches est enfoncée, ou ne l'est plus. Appelé à chaque image. */
  garder(_action: string, _oui: boolean): void {}

  // Ce qui lui arrive.

  /** Il est comme neuf : la partie commence, ou recommence. */
  revenir(_jeu: Jeu): void {}

  /** Il est posé quelque part, à l'arrêt : au départ, ou là où il reprend après être tombé dans le vide. */
  poser(_jeu: Jeu): void {}

  /** À chaque pas, une fois son mouvement fait. */
  avancer(_jeu: Jeu, _dt: number): void {}

  /** À chaque pas, une fois les adversaires avancés : ce qu'il a lancé les atteint. */
  atteindre(_jeu: Jeu, _dt: number): void {}

  /** À chaque pas où il a les pieds au sol. */
  toucherLeSol(_jeu: Jeu): void {}

  /** Il vient d'attraper une prise, ou de passer un obstacle. */
  prendreAppui(_jeu: Jeu): void {}

  /** Il peut à nouveau sauter en l'air. */
  rendreLesSauts(_jeu: Jeu): void {}

  /** Il vient d'achever un adversaire. */
  aAcheve(_jeu: Jeu): void {}

  /** Un coup le touche. `dx`, `dz` : sa direction. `force` : 1 pour un coup de poing, plus pour une batte. `sorte` : ce qu'il lui fait, s'il ne fait pas que le bousculer. */
  encaisser(_jeu: Jeu, _dx: number, _dz: number, _force: number, _sorte?: SorteDeChoc): void {}

  // Ce qu'il change aux mouvements de la base.

  /** Combien de fois plus vite il court. */
  allure(_jeu: Jeu): number {
    return 1
  }

  /** Ce qu'il perd au-delà de la vitesse maximale, en m/s². */
  get freinAuDela(): number {
    return REVIENT_A_LA_SIENNE
  }

  /** Il ne monte pas plus vite que ça en passant un obstacle, en m/s. */
  get monteeMax(): number {
    return MONTEE_MAX
  }

  /** Son élan l'emporte au-dessus d'un bord : il ne s'y arrête pas pour s'y hisser. */
  passeLesBords(_jeu: Jeu): boolean {
    return false
  }

  /** Ctrl en courant le fait glisser au ras du sol. */
  peutGlisser(_jeu: Jeu): boolean {
    return true
  }

  /** Ctrl est resté gardé, et il doit se baisser pour passer : il repart en glissant sans un nouvel appui. */
  passeEnGlissant(_jeu: Jeu): boolean {
    return false
  }

  /** Il reste debout en touchant le sol, d'aussi haut qu'il tombe : jamais de roulade. */
  resteDebout(_jeu: Jeu): boolean {
    return false
  }

  /** Il retombe à sa façon, de cette hauteur : ce n'est pas la réception de tout le monde. */
  retombeASaFacon(_jeu: Jeu, _hauteur: number): boolean {
    return false
  }

  /** Espace est lâché à l’arrêt, mais le saut attend encore : il prend son élan. */
  retientLeSaut(_jeu: Jeu): boolean {
    return false
  }

  /** Pendant un saut, le nom du mouvement où il passe. Null : il continue de sauter. */
  suiteDuSaut(_jeu: Jeu): string | null {
    return null
  }

  /** Ce que pèse vraiment le perso en l'air, en m/s², quand sa courbe voudrait ça. */
  pesanteur(_jeu: Jeu, voulue: number, _vy?: number): number {
    return voulue
  }

  /** Sans direction demandée, ce que l'air use de son élan : 1, comme tout le monde, 0, rien. */
  usure(_jeu: Jeu): number {
    return 1
  }

  /** Il ne tombe pas plus vite que ça, en m/s. */
  chuteAuPlus(jeu: Jeu): number {
    return jeu.reglages.saut.chuteMax
  }

  /** Espace pressé en l'air ne fait pas encore son second saut : la touche peut vouloir dire autre chose. */
  retientLeSecondSaut(_jeu: Jeu): boolean {
    return false
  }

  /** Ce que cet événement pousse autour de lui, parmi les objets libres. Null : rien. */
  souffleDe(_jeu: Jeu, _evenement: Signal): Souffle | null {
    return null
  }

  // Face aux adversaires.

  /** Combien de temps avant un coup il peut l'esquiver parfaitement, en secondes. 0 : il ne sait pas le faire, et l'aura de celui qui frappe ne jaunit jamais. */
  get parfaite(): number {
    return 0
  }

  /** De même face à la grosse attaque d'un boss : le temps avant qu'elle l'atteigne. */
  get parfaiteDeLoin(): number {
    return 0
  }

  /** Il sait se battre : la rue peut avoir besoin de lui. */
  get seBat(): boolean {
    return false
  }

  /** Il a sa façon à lui d'arrêter une voiture lancée : s'accrocher à son toit n'y suffit pas. */
  get arreteLesVoitures(): boolean {
    return false
  }

  /** Il joue une scène réglée d'avance : rien ne l'interrompt, et personne n'attaque. */
  get enScene(): boolean {
    return false
  }

  /** Celui qu'il est en train de frapper : les autres en profitent. */
  get cible(): Mannequin | null {
    return null
  }

  /** Les coups lui passent au travers, ou à côté. */
  intouchable(_jeu: Jeu): boolean {
    return false
  }

  /** Le boss lui jette quelque chose de là-bas : le temps peut ralentir, pour le voir venir. */
  voirVenir(_jeu: Jeu, _ou: Readonly<Record<'x' | 'y' | 'z', number>>): void {}


  /** Une explosion du perso là, qui emporte ce qu'elle frappe vers là-bas. */
  eclater(_jeu: Jeu, _de: { x: number; y: number; z: number }, _vers: { x: number; y: number; z: number }): void {}

  /** Libéré de l'encre qui le tenait, il part vers cet angle. */
  sArracher(_jeu: Jeu, _angle: number): void {}

  /** Un bras de boss, esquivé au dernier moment, est resté tendu le long de ce segment : il peut le saisir, et le lui retourner. Faux : il n'en fait rien. */
  retourner(_jeu: Jeu, _bras: { x: number; y: number; z: number; dx: number; dz: number; long: number }): boolean {
    return false
  }

  /** La grosse attaque d'un boss, qui ne s'esquive pas comme un coup, ne le trouve pas. */
  eviteLesGrosses(_jeu: Jeu): boolean {
    return false
  }

  /** Il arrête le coup qui arrive dans cette direction. Vrai si c'est fait. */
  pare(_jeu: Jeu, _dx: number, _dz: number): boolean {
    return false
  }
}
