import type { Camera } from '../../../affichage/camera'
import { Consignes, VIVACITES } from '../../../affichage/consignes'
import { melanger, palier } from '../../../commun/maths'
import type { NomDeCoup } from '../simulation/combat/coups'
import type { VueDuPremier } from './vue'

/**
 * Propulsé par un bord, il part comme une fusée : pendant ce temps-là, le champ s'ouvre de cette part de plus qu'au dash.
 * Elle reste d'abord sur place, puis le rattrape : son élan suit celui du perso à cette vivacité, puis à celle de tout le monde, entre ces deux moments.
 */
const [CLAQUE, COUP_DE_LA_FUSEE] = [0.2, 1.4]
const [DISTANCEE, RATTRAPE] = [5, [0.1, 0.5]] as const
/** Tout le temps qu'il file, le champ garde cette part, et elle vient plus près de lui, de tant de mètres : c'est la ville qui défile, pas lui qui rapetisse. */
const [FILE, PLUS_PRES, Y_VA] = [0.7, 2.2, 5]
/** Ces départs-là ont leur propre mise en scène de la vitesse : la caméra n'y ajoute rien. */
const DEJA_EN_SCENE = ['catapulte', 'propulsion', 'fusée']
/** Juste avant, dès qu'il a retenu son départ, l'image se resserre de cette part : elle n'en claque que plus. */
const SE_RESSERRE = 0.7
/** Quand son fouet se décroche et l'emporte, le champ s'ouvre aussi, un peu moins. */
const [EMPORTE, COUP_DU_FOUET] = [0.18, 0.7]
/** Son élan en encre et sur son rail ouvrent un peu le champ aussi. Un coup lourd qu'il lâche l'ouvre d'un coup, jusqu'à ce qu'il touche. */
const [COUP_DE_L_ENCRE, COUP_DU_RAIL, COUP_LOURD] = [0.55, 0.4, 0.9]
/** Le champ s'ouvre d'un coup, ou se resserre juste avant qu'il parte. */
const [CLAQUE_VITE, RETIENT_VITE] = [24, 14]

/** Quand il se bat, elle recule d'autant, en mètres, jusqu'à ce temps après le dernier coup : on voit autour de lui. */
const [RECULE, SE_BAT] = [1.3, 1.5]
/** Ces coups-là montent bien plus haut que lui : elle recule encore d'autant. */
const GRANDS_COUPS: readonly NomDeCoup[] = ['Paume', 'Cyclone', 'Attrape']
const VOIT_GRAND = 1
/** Emporté par l'un d'eux, elle anticipe pour ne pas se laisser distancer. */
const L_EMPORTENT = ['catapulte', 'propulsion', 'rail', 'coup', 'finisher', 'mur d’encre']

/**
 * En l'air, il frappe droit devant lui : vu de dos, il cacherait l'autre. Elle passe de côté, au moins à cet angle de leur ligne, en radians,
 * et se rapproche au lieu de reculer, de tant de mètres. Elle y va à cette vivacité, et revient plus doucement.
 */
const [DE_PROFIL, SE_RAPPROCHE, VA_DE_COTE] = [0.85, 1.2, 6]
/** Elle y reste encore ce temps après le dernier coup, en secondes. */
const A_SUIVRE = 0.35
/** Quand il esquive ou contre, elle se décale un peu, au moins à cet angle de leur ligne : il ne cache pas le coup qu'il évite. Pour la parfaite et le contre, un peu plus. */
const ESQUIVE_DE_BIAIS = { ordinaire: 0.6, parfaite: 0.9 }
/** Dans la parfaite, il file à partir de cette part de son geste. */
const IL_FILE = 0.44

/** Comment elle filme son encre, ses pouvoirs et ses combats. */
export class ConsignesDuPremier extends Consignes {
  private depuisCoup = Infinity
  /** Le temps qu'elle passe encore de côté, de combien, et s'il se bat en l'air plutôt qu'il n'esquive. */
  private duel = 0
  private ecart = 0
  private enLAir = false

  override donner(vue: VueDuPremier, camera: Camera, dt: number): void {
    const { mouvement, depuisDebut, liquide, frappe } = vue
    const file = mouvement === 'fusée'
    const rattrape = palier(...RATTRAPE, depuisDebut)
    this.suit = file ? melanger(DISTANCEE, VIVACITES.suit, rattrape) : VIVACITES.suit
    this.emporte = file ? rattrape : L_EMPORTENT.includes(mouvement) || (liquide && vue.vy > 4) ? 1 : null
    this.monte = liquide || mouvement === 'rail'
    this.facade = mouvement === 'mur d’encre'
    this.vitesseSentie = DEJA_EN_SCENE.includes(mouvement) ? 0 : 1
    this.grand = (mouvement === 'coup' || mouvement === 'écrasement') && GRANDS_COUPS.includes(frappe.nom)

    const retient = mouvement === 'coup' && frappe.retenu !== null && !this.grand
    this.depuisCoup = vue.menace || vue.seBat ? 0 : this.depuisCoup + dt
    this.passerDeCote(vue, camera, dt)
    const place = this.duel > 0 && this.enLAir ? -SE_RAPPROCHE : file ? -PLUS_PRES : this.depuisCoup < SE_BAT && !retient ? RECULE : 0
    this.recule = place + (this.grand ? VOIT_GRAND : 0)
    this.reculeVite = file ? Y_VA : VIVACITES.recule
    this.ouvrirLeChamp(vue, retient)
  }

  override oublier(): void {
    this.depuisCoup = Infinity
    this.duel = 0
  }

  /** Il se bat en l'air, esquive ou contre : elle choisit son côté au début, et le garde jusqu'au bout. Le joueur peut toujours tourner autour. */
  private passerDeCote({ mouvement, frappe, auSol, mannequins, esquive, placeDEsquive, contre, x, z }: VueDuPremier, camera: Camera, dt: number): void {
    const cible = mannequins[frappe.cible]
    const enLAir = mouvement === 'coup' && !auSol && cible?.etat === 'suspendu'
    const lui = enLAir ? cible : mouvement === 'esquive' ? esquive.lui : mouvement === 'contre' ? contre.lui : null
    if (lui && (this.duel === 0 || enLAir !== this.enLAir)) {
      this.ecart = camera.sEcarter(lui.x - x, lui.z - z, enLAir ? DE_PROFIL : ESQUIVE_DE_BIAIS[mouvement === 'contre' || esquive.parfaite ? 'parfaite' : 'ordinaire'])
      this.enLAir = enLAir
    }
    // Sur le côté, son pas suffit à montrer l'autre : plus de biais, et l'autre sortirait de l'image.
    if (mouvement === 'esquive' && esquive.genre === 'cote' && (!esquive.parfaite || placeDEsquive > IL_FILE)) this.ecart = 0
    this.duel = lui ? A_SUIVRE : Math.max(0, this.duel - dt)
    this.deCote = this.duel > 0 ? this.ecart : 0
    this.vaDeCote = this.duel > 0 ? VA_DE_COTE : VIVACITES.revient
  }

  /** Tant qu'il tend son fouet, ou retient un coup lourd, l'image se resserre. Elle s'ouvre quand il part. */
  private ouvrirLeChamp({ mouvement, depuisDebut, liquide, fouet, frappe }: VueDuPremier, retient: boolean): void {
    const dashe = mouvement === 'dash'
    const lache = mouvement === 'coup' && !retient && frappe.charge >= 1 && !frappe.touche
    const part = mouvement === 'fusée' && depuisDebut < CLAQUE ? COUP_DE_LA_FUSEE : mouvement === 'catapulte' && depuisDebut < EMPORTE ? COUP_DU_FOUET : 0
    const vaPartir = mouvement === 'propulsion' || (mouvement === 'catapulte' && fouet.pret)
    const tendu = vaPartir ? SE_RESSERRE : mouvement === 'fouet' || mouvement === 'attraper' ? fouet.charge : retient ? Math.min(1, frappe.charge) : 0
    const file = mouvement === 'fusée' ? FILE : liquide ? COUP_DE_L_ENCRE : mouvement === 'rail' ? COUP_DU_RAIL : -tendu
    this.champ = dashe ? 1 : lache ? COUP_LOURD : part || file
    this.champVite = dashe || lache || part ? CLAQUE_VITE : vaPartir ? RETIENT_VITE : VIVACITES.champ
  }
}
