import { cote } from '../../../affichage/animations'
import { GestesDeParkour } from '../../../affichage/gestes-parkour'
import { lisser, melanger, palier } from '../../../commun/maths'
import type { Reglages } from '../../../reglages'
import type { Evenement } from '../simulation/evenements'
import type { VueDuPremier } from './vue'

/** Il attire quelqu'un, au sol ou en l'air : le bras jeté, il va chercher l'encre des deux mains, puis donne un coup de reins. */
const [ATTIRE, ATTIRE_EN_L_AIR] = ['Fouet attire', "Fouet attire en l'air"]
/** Ses animations quand son fouet l'emporte. Celles qui ont un côté existent aussi en miroir. */
export const AU_FOUET = ['Propulsion', ATTIRE, ATTIRE_EN_L_AIR, ...['Tendre', "Tendre en l'air", 'Catapulte'].flatMap((nom) => [nom, cote(nom, true)])]

/** Catapulté par son fouet, il se jette en avant dans le sens de son vol, puis se redresse avant d'arriver. */
const [SUIT_LE_FOUET, SE_JETTE] = [20, 0.62]
/** Dans « Tendre » : le coup de bras est donné à ce moment-là. Le reste le montre qui tend toujours plus. */
const COUP_DE_BRAS = 0.4
/** Propulsé, il est déjà en train de pousser. Puis il file, les bras jetés devant lui, s'ouvre, et se rassemble : le tout en ce temps-là, en secondes. */
const PROPULSE = { debut: 0.03, duree: 1.5 }

/** Il s'agrippe comme tout le monde. En plus, son fouet et son dash l'emportent. */
export class ParkourDuPremier extends GestesDeParkour {
  override reagir(evenement: Evenement, vue: VueDuPremier, phase: number): void {
    if (evenement.nom === 'propulsion') this.lancer('Propulsion')
    if (evenement.nom === 'fouet' && evenement.genre === 'accrochée') this.lancer(null)
    super.reagir(evenement, vue, phase)
  }

  protected override choisir(vue: VueDuPremier, reglages: Reglages, dt: number): boolean {
    switch (vue.mouvement) {
      case 'fouet':
      case 'attraper':
      case 'catapulte':
        this.tirer(vue)
        return true
      case 'propulsion':
        this.seul('Propulsion').place = 0
        return true
      default:
        return super.choisir(vue, reglages, dt)
    }
  }

  protected override filer(par: string, vue: VueDuPremier, dt: number, part: number): void {
    if (par !== 'Propulsion') return super.filer(par, vue, dt, part)
    this.animations.piste('Propulsion').place = Math.min(1, PROPULSE.debut + this.depuisLance / PROPULSE.duree)
    this.animations.remplacer('Propulsion', part)
  }

  /** Il suit la pente de son dash, et se jette vers le bord où son fouet l'emmène. */
  protected override redresser(vue: VueDuPremier, dt: number): void {
    if (vue.mouvement === 'dash') this.bascule = -vue.trait.pente
    else if (vue.mouvement === 'catapulte') {
      const { fouet: { fait }, vitesse, vy } = vue
      this.bascule = lisser(this.bascule, Math.atan2(vitesse, vy) * SE_JETTE * (1 - palier(0.25, 0.85, fait)), SUIT_LE_FOUET, dt)
    } else super.redresser(vue, dt)
  }

  /** Un coup de bras, puis il tend de tout son poids. Quand le fouet se décroche, il est arraché, la poitrine d'abord. */
  private tirer({ mouvement, auSol, fouet: { cote: sens, coup, charge, fait } }: VueDuPremier): void {
    const nom = mouvement === 'catapulte' ? 'Catapulte' : auSol ? 'Tendre' : "Tendre en l'air"
    this.retombe = sens > 0 ? 'D' : 'G'
    if (mouvement === 'attraper') return void (this.seul(auSol ? ATTIRE : ATTIRE_EN_L_AIR).place = fait)
    this.seul(cote(nom, sens < 0)).place = nom === 'Catapulte' ? fait : nom === 'Tendre' ? melanger(coup * COUP_DE_BRAS, 1, charge) : coup
  }
}
