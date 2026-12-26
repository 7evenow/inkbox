import { Poussiere } from '../../../affichage/poussiere'
import type { Evenement } from '../simulation/evenements'
import type { VueDuPremier } from './vue'

/** La poussière qu'il soulève. En encre, aucune : il éclabousse à la place. */
export class PoussiereDuPremier extends Poussiere {
  override reagir(evenement: Evenement, vue: VueDuPremier): void {
    if (vue.liquide && ['saut', 'second saut', 'reception'].includes(evenement.nom)) return
    if (evenement.nom === 'catapulte' && evenement.duSol) {
      this.couronne(vue, 5 + Math.round(5 * evenement.force), 1.8 + 1.8 * evenement.force, 0.15 + 0.1 * evenement.force, 0.4)
    }
    if (evenement.nom === 'attiré') {
      // Ses talons raclent en partant, et il retombe de tout son poids.
      const arrache = evenement.genre === 'arraché'
      if (evenement.auSol) this.couronne(evenement, arrache ? 6 : 8, arrache ? 1.8 : 2.4, 0.15, 0.4)
      if (arrache && vue.auSol) this.couronne(vue, 5, 1.4, 0.12, 0.34)
    }
    super.reagir(evenement, vue)
  }

  override poserUnPied(vue: VueDuPremier): void {
    if (!vue.liquide) super.poserUnPied(vue)
  }

  protected override frotter(vue: VueDuPremier): void {
    if (vue.mouvement === 'fouet' && vue.auSol && vue.vitesse > 0.8) this.trainee(vue, 1, 0.09, 0.26)
    else super.frotter(vue)
  }
}
