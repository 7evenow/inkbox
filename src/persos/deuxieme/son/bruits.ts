import type { Reglages } from '../../../reglages'
import type { Boucle } from '../../../son/atelier'
import { Bruits } from '../../../son/bruits'
import type { VueDuDeuxieme } from '../affichage/vue'
import type { Evenement } from '../simulation/evenements'

/** Là où ses mains la portent sans arrêt, la force de leur grondement. */
const GRONDE: Partial<Record<string, number>> = { charge: 0.5, 'charge murale': 0.5, vol: 0.5 }
/** Par-dessus, de petits coups étouffés, à un temps tiré entre ces deux-là, en secondes : jamais un rythme. */
const UN_TOUS_LES = [0.07, 0.24] as const
/** Ses pieds et ses mains qui la poussent ensemble ne font qu'un bruit. En secondes. */
const ENSEMBLE = 0.04

/**
 * Ses explosions sont sourdes : un coup grave dans le ventre, un souffle étouffé, un grondement qui roule. Rien d'aigu ne dure.
 * Celles qui la portent sans arrêt, en charge et en vol, sont un seul grondement où claquent des coups plus forts. Elles restent en dessous des autres.
 */
export class BruitsDuDeuxieme extends Bruits {
  private grondement: Boucle | null = null
  private prochain = 0
  private dernierClaquement = -Infinity

  override reagir(evenement: Evenement): void {
    super.reagir(evenement)
    if (evenement.nom === 'coup') return this.fendre(evenement.coup.poids)
    if (evenement.nom === 'touché') return evenement.pare ? this.cogner(0.3, true) : this.cogner(evenement.coup.poids * (evenement.leger ? 0.5 : 1))
    if (evenement.nom === 'bloqué') return this.cogner(0.6, true)
    if (evenement.nom === 'contre') return this.cogner(0.95)
    if (evenement.nom === 'laissée') return this.grande(1.15)
    if (evenement.nom === 'finisher') return this.seJeter()
    if (evenement.nom === 'ralenti') return this.suspendre(Math.min(0.75, evenement.tient + evenement.revient))
    if (evenement.nom === 'finisher prêt') return this.gresiller()
    if (evenement.nom === 'finisher refusé') return this.refuser()
    if (evenement.nom === 'petite explosion') return this.pousser(evenement.taille)
    if (evenement.nom === 'tir') return this.grande(evenement.gros ? 0.9 + 0.5 * evenement.charge : 0.45)
    if (evenement.nom === 'saisie retournée') return this.grande(0.4)
    if (evenement.nom === 'saisie retournée éclate') {
      this.grande(1.6)
      return this.gronder(1, 0.6)
    }
    if (evenement.nom === 'pouvoir') {
      if (evenement.moment === 'monte') return this.gresiller()
      if (evenement.moment === 'claque') return this.cogner(1)
      this.grande(1.7)
      if (evenement.lequel === 'canon') this.siffler()
      if (evenement.lequel === 'déflagration') this.retomber()
      return this.tonner()
    }
    if (evenement.nom === 'tir éclate') {
      if (!evenement.gros) return this.grande(0.35)
      this.grande(1.1 + 0.4 * evenement.charge)
      return this.gronder(1, 0.45)
    }
    if (evenement.nom !== 'explosion') return
    const { genre, force } = evenement
    switch (genre) {
      case 'éclipse':
        this.grande(1.5)
        return this.siffler()
      case 'propulsion':
        return this.grande(1)
        return this.grande(0.85)
      case 'main':
        return this.grande(0.35 + 0.2 * force)
      case 'bond':
        return this.grande(0.55)
      case 'esquive':
        return this.grande(0.3 + 0.4 * force)
      case 'poing':
        return this.grande(0.7)
      case 'jet':
        return this.grande(0.9)
      case 'fracas':
      case 'talon':
      case 'encastre':
        this.grande(1.15)
        return this.gronder(1, 0.5)
      case 'décolle':
        return this.grande(1.05)
      case 'claque':
      case 'crâne':
      case 'détone':
        this.grande(1.3)
        return this.gronder(1.1, 0.55)
      case 'canon':
        this.grande(1.6)
        return this.tonner()
      case 'retient':
        return this.grande(0.35 + 0.35 * force)
      case 'arrête':
      case 'moteur':
        this.grande(1.6)
        this.cogner(1)
        return this.tonner()
      case 'cratère':
        this.grande(1.7)
        this.retomber()
        return this.tonner()
      case 'bouquet':
        this.grande(1.4)
        this.gresiller()
        return this.tonner()
      case 'rebond':
        return this.grande(1.25)
      case 'départ':
      case 'frein':
      case 'appui':
      case 'bout':
        return this.grande(0.7)
      case 'super saut':
        this.grande(1.1 + 0.4 * force)
        return this.gronder(1.3, 0.5 + 0.3 * force)
      case 'charge':
      case 'mur':
      case 'vol':
        return this.petite(0.5 + 0.5 * force)
    }
  }

  /** Une petite dans sa main, pour passer le temps : mate et basse. */
  amuser(taille: number): void {
    this.petite(0.35 + 0.8 * taille)
  }

  override suivre(vue: VueDuDeuxieme, reglages: Reglages): void {
    super.suivre(vue, reglages)
    const { atelier } = this
    if (!atelier) return
    const force = vue.appuyee === null && (vue.mouvement !== 'vol' || vue.portee) ? (GRONDE[vue.mouvement] ?? 0) : 0
    this.grondement ??= atelier.boucle(0.5)
    this.grondement.regler(force * atelier.entre(0.8, 1.2), atelier.entre(85, 130))
    const { currentTime } = atelier.contexte
    if (force === 0 || currentTime < this.prochain) return
    this.prochain = currentTime + atelier.entre(...UN_TOUS_LES)
    this.petite(atelier.entre(0.16, 0.38), atelier.entre(-0.3, 0.3))
  }

  override fermer(): void {
    super.fermer()
    this.grondement?.arreter()
  }

  /** `taille` : 1 pour une propulsion. Plus grande, elle est plus grave et plus longue. */
  private grande(taille: number): void {
    const { atelier } = this
    if (!atelier) return
    const ton = atelier.entre(0.92, 1.08) / taille ** 0.4
    const force = Math.min(1.15, taille)
    atelier.note({ de: 118 * ton, vers: 33 * ton, duree: 0.34 * taille, force: 0.62 * force })
    atelier.note({ de: 62 * ton, vers: 28 * ton, duree: 0.5 * taille, force: 0.34 * force })
    // La claque du début, vite étouffée.
    atelier.souffle({ de: 1500 * ton, vers: 240, duree: 0.09, force: 0.8 * force, filtre: 'lowpass', finesse: 0.5 })
    atelier.souffle({ de: 620 * ton, vers: 85, duree: 0.4 * taille, force: 0.95 * force, filtre: 'lowpass', finesse: 0.6 })
    this.gronder(0.75 * taille, 0.4 * force)
  }

  /** La plus grosse de toutes : le grave descend encore, et l'écho roule longtemps entre les immeubles. */
  private tonner(): void {
    const { atelier } = this
    if (!atelier) return
    atelier.note({ de: 52, vers: 22, duree: 1.1, force: 0.5, retard: 0.03 })
    atelier.souffle({ de: 260, vers: 48, duree: 1.7, force: 0.75, retard: 0.08, filtre: 'lowpass', finesse: 0.7 })
    atelier.souffle({ de: 170, vers: 60, duree: 1.2, force: 0.32, retard: 0.5, filtre: 'lowpass', finesse: 0.7, cote: atelier.entre(-0.6, 0.6) })
  }

  /** L'air se déchire derrière elle : un long souffle qui tombe, jamais aigu, et l'écho du départ. */
  private siffler(): void {
    const { atelier } = this
    if (!atelier) return
    atelier.souffle({ de: 1300, vers: 170, duree: 0.6, force: 0.5, retard: 0.03, filtre: 'lowpass', finesse: 0.9 })
    atelier.note({ de: 58, vers: 24, duree: 0.8, force: 0.42, retard: 0.02 })
    atelier.souffle({ de: 230, vers: 60, duree: 1, force: 0.36, retard: 0.3, filtre: 'lowpass', finesse: 0.7, cote: atelier.entre(-0.5, 0.5) })
  }

  /** Les morceaux du sol retombent un par un, mats. */
  private retomber(): void {
    const { atelier } = this
    if (!atelier) return
    for (let i = 0; i < 7; i++) {
      const [ton, cote, retard] = [atelier.entre(0.75, 1.3), atelier.entre(-0.7, 0.7), 0.42 + i * 0.09 + atelier.entre(0, 0.08)]
      atelier.souffle({ de: 520 * ton, vers: 140, duree: 0.07, force: 0.34 * atelier.entre(0.5, 1), retard, filtre: 'lowpass', finesse: 0.8, cote })
    }
  }

  /** Elle prend son souffle, et s'y jette. */
  private seJeter(): void {
    const { atelier } = this
    if (!atelier) return
    atelier.souffle({ de: 140, vers: 900, duree: 0.24, force: 0.6, filtre: 'lowpass', finesse: 0.8 })
    atelier.note({ de: 96, vers: 34, duree: 0.45, force: 0.55, retard: 0.05 })
  }

  /** Le temps se suspend : tout tombe dans le grave, puis ça monte, sourdement, jusqu'à l'explosion. */
  private suspendre(duree: number): void {
    const { atelier } = this
    if (!atelier) return
    atelier.note({ de: 88, vers: 30, duree: 0.35, force: 0.5 })
    atelier.souffle({ de: 1100, vers: 110, duree: 0.3, force: 0.5, filtre: 'lowpass', finesse: 0.7 })
    atelier.note({ de: 38, vers: 104, duree: duree + 0.12, force: 0.42, retard: 0.08 })
    atelier.souffle({ de: 90, vers: 620, duree: duree + 0.12, force: 0.4, retard: 0.08, filtre: 'lowpass', finesse: 0.9 })
  }

  /** Sa mèche est au bout : elle grésille un instant, et l'étoile prend, avec un coup mat. */
  private gresiller(): void {
    const { atelier } = this
    if (!atelier) return
    for (const retard of [0, 0.05, 0.11, 0.16]) atelier.souffle({ de: 1700 * atelier.entre(0.8, 1.2), vers: 900, duree: 0.05, force: 0.24, retard, finesse: 0.8 })
    atelier.note({ de: 150, vers: 62, duree: 0.3, force: 0.45, retard: 0.2 })
    atelier.souffle({ de: 700, vers: 160, duree: 0.2, force: 0.45, retard: 0.2, filtre: 'lowpass', finesse: 0.7 })
  }

  /** Rien à lâcher, ou personne : deux petits coups étouffés. */
  private refuser(): void {
    const { atelier } = this
    if (!atelier) return
    for (const retard of [0, 0.09]) atelier.note({ de: 125, vers: 78, duree: 0.08, force: 0.3, retard })
  }

  /** Son poing, ou sa jambe, fend l'air : plus c'est lourd, plus c'est grave. */
  private fendre(poids: number): void {
    const { atelier } = this
    if (!atelier) return
    const ton = atelier.entre(0.9, 1.1) * (1.2 - 0.5 * poids)
    atelier.souffle({ de: 380 * ton, vers: 1150 * ton, duree: 0.12 + 0.05 * poids, force: 0.28 + 0.2 * poids, finesse: 0.8 })
  }

  /** De la viande et des os : un coup mat, très grave, avec un craquement sec au début. Sur une garde, plus court et plus creux. */
  private cogner(poids: number, creux = false): void {
    const { atelier } = this
    if (!atelier) return
    const ton = atelier.entre(0.92, 1.08) * (1.15 - 0.35 * poids)
    const force = 0.6 + 0.4 * poids
    atelier.note({ de: (creux ? 210 : 165) * ton, vers: 38 * ton, duree: 0.13 + 0.13 * poids, force: 0.7 * force })
    atelier.souffle({ de: 900 * ton, vers: 130, duree: 0.1 + 0.08 * poids, force: 1.05 * force, filtre: 'lowpass', finesse: 0.6 })
    if (!creux) atelier.souffle({ de: 2600 * ton, vers: 900, duree: 0.035, force: 0.6 * force, finesse: 1.1 })
    if (poids > 0.8) this.gronder(0.5, 0.35)
  }

  private gronder(duree: number, force: number): void {
    this.atelier?.souffle({ de: 210, vers: 55, duree, force, retard: 0.05, filtre: 'lowpass', finesse: 0.7 })
  }

  /** Celle qui ne fait que lancer un membre : un petit claquement sec, loin derrière ses vrais coups. Deux en même temps n'en font qu'un. */
  private pousser(taille: number): void {
    const { atelier } = this
    if (!atelier) return
    const { currentTime } = atelier.contexte
    if (currentTime - this.dernierClaquement < ENSEMBLE) return
    this.dernierClaquement = currentTime
    const ton = atelier.entre(0.85, 1.15)
    atelier.note({ de: 150 * ton, vers: 80 * ton, duree: 0.05, force: 0.1 * taille })
    atelier.souffle({ de: 900 * ton, vers: 260, duree: 0.07, force: 0.28 * taille, filtre: 'lowpass', finesse: 0.6 })
  }

  private petite(taille: number, cote = 0): void {
    const { atelier } = this
    if (!atelier) return
    const ton = atelier.entre(0.85, 1.15)
    const force = taille * atelier.entre(0.85, 1)
    atelier.note({ de: 92 * ton, vers: 42 * ton, duree: 0.13, force: 0.26 * force })
    atelier.souffle({ de: 430 * ton, vers: 95, duree: 0.17, force: 0.42 * force, filtre: 'lowpass', finesse: 0.6, cote })
  }
}
