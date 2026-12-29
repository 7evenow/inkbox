import type { Vue } from '../affichage/vue'
import { palier } from '../commun/maths'
import type { Reglages } from '../reglages'
import { deLaBase, type Signal } from '../simulation/evenements'
import type { Atelier, Boucle } from './atelier'
import type { Son } from './son'

/** Chaque bond enchaîné monte d'une note, sur une gamme sans fausse note. */
const GAMME = [0, 3, 5, 7, 10, 12]
const PREMIERE_NOTE = 330

/** Le métal résonne sur deux notes à la fois : une barre creuse, un poteau plus gros, une gouttière mince. */
const METAL = { barre: [610, 1530], poteau: [330, 905], gouttiere: [870, 2140] } as const

const enHertz = (rang: number): number => PREMIERE_NOTE * 2 ** (GAMME[Math.min(rang, GAMME.length - 1)]! / 12)

/**
 * Les bruits que font tous les persos en courant, en sautant et en s'agrippant, et ceux de leurs adversaires.
 * Un perso qui a les siens l'étend dans son dossier. Il écoute le jeu et ne le change jamais.
 */
export class Bruits {
  /** Force donnée aux pas dans les réglages. */
  protected pas = 1
  /** Le sol est mouillé : chaque pas y claque dans l'eau. */
  mouille = false
  private frottement: Boucle | null = null
  private mouvement = ''
  private pret = false
  private gauche = false

  constructor(private readonly son: Son) {}

  protected get atelier(): Atelier | null {
    return this.son.atelier
  }

  reagir(evenement: Signal): void {
    const { atelier } = this
    if (!atelier || !deLaBase(evenement)) return
    switch (evenement.nom) {
      case 'saut':
        this.appui(0.8)
        atelier.souffle({ de: 480, vers: 1300, duree: 0.2, force: 0.45 })
        if (evenement.genre === 'super') {
          atelier.note({ de: 120, vers: 480, duree: 0.34, force: 0.26 })
          atelier.souffle({ de: 300, vers: 2600, duree: 0.42, force: 0.6, finesse: 0.7 })
        }
        if (evenement.bonds > 0) atelier.note({ de: enHertz(evenement.bonds - 1), duree: 0.24, force: 0.13, onde: 'triangle' })
        break
      case 'second saut':
        // L'air tourne avec lui.
        atelier.souffle({ de: 420, vers: 2100, duree: 0.3, force: 0.55, finesse: 0.7 })
        break
      case 'reception': {
        const force = palier(2, 18, evenement.choc) * (evenement.amortie ? 0.3 : 1)
        atelier.note({ de: 150, vers: 50, duree: 0.09 + 0.1 * force, force: 0.12 + 0.36 * force })
        atelier.souffle({ de: 900, vers: 220, duree: 0.08 + 0.08 * force, force: 0.3 + 0.7 * force, filtre: 'lowpass' })
        atelier.souffle({ de: 2000, vers: 800, duree: 0.06 + 0.04 * force, force: 0.3 + 0.5 * force, finesse: 0.8 })
        break
      }
      case 'glissade':
        atelier.souffle({ de: 2800, vers: 1300, duree: 0.16, force: 0.5, finesse: 0.8 })
        break
      case 'roulade':
        // Le dos, puis les pieds : deux chocs sourds dans un froissement de tissu.
        for (const [retard, force] of [[0.02, 0.9], [0.14, 0.6], [0.27, 0.8]] as const) {
          atelier.souffle({ de: 600, vers: 170, duree: 0.11, force, filtre: 'lowpass', retard })
        }
        atelier.souffle({ de: 1700, vers: 1000, duree: 0.34, force: 0.3, finesse: 0.6 })
        break
      case 'obstacle':
        // Le pied qui pousse, puis la main qui claque sur l'obstacle.
        this.appui(0.7)
        this.claquer(evenement.genre === 'plongeon' ? 0.2 : 0.13, evenement.genre === 'monte' ? 0.35 : 0.55)
        atelier.souffle({ de: 420, vers: 1100, duree: 0.24, force: evenement.genre === 'plongeon' ? 0.5 : 0.32 })
        break
      case 'prise':
        if (evenement.genre === 'mur') this.appui(1)
        else if (evenement.genre === 'rebord') this.claquer(0, 0.6)
        else this.sonner(METAL[evenement.genre], 0.13)
        break
      case 'rebond':
        atelier.note({ de: 190, vers: 60, duree: 0.12, force: 0.34 })
        atelier.souffle({ de: 1500, vers: 600, duree: 0.07, force: 0.7, finesse: 0.8 })
        atelier.souffle({ de: 480, vers: 1500, duree: 0.24, force: 0.5 })
        break
      case 'lancer':
        // Le métal se détend, et l'air siffle.
        this.sonner(METAL.poteau, 0.06)
        atelier.souffle({ de: 420, vers: 1900, duree: 0.32, force: 0.55, finesse: 0.8 })
        break
      case 'mannequin ouvert':
        // Un déchirement, puis le choc sourd.
        atelier.souffle({ de: 7200, vers: 1800, duree: 0.14, force: 1, finesse: 1.2 })
        atelier.note({ de: 180, vers: 34, duree: 0.34, force: 0.6 })
        atelier.souffle({ de: 1700, vers: 300, duree: 0.42, force: 0.8, finesse: 0.8, retard: 0.04 })
        break
      case 'mannequin heurté':
        if (evenement.net) break
        atelier.note({ de: 190, vers: 44, duree: 0.2, force: 0.5 })
        atelier.souffle({ de: 2400, vers: 420, duree: 0.2, force: 0.9, finesse: 0.7 })
        break
      case 'menace':
        // Celui-là ne se pare pas : un grondement, qu'on ne confond pas.
        if (evenement.imparable) {
          atelier.note({ de: 98, vers: 155, duree: 0.34, force: 0.32, onde: 'triangle' })
          atelier.note({ de: 104, vers: 164, duree: 0.34, force: 0.24, onde: 'triangle' })
          atelier.souffle({ de: 300, vers: 1500, duree: 0.34, force: 0.35, finesse: 0.8 })
          break
        }
        // Un frisson : deux notes tendues qui montent.
        atelier.note({ de: 740, vers: 1180, duree: 0.13, force: 0.11, onde: 'triangle' })
        atelier.note({ de: 880, vers: 1420, duree: 0.16, force: 0.1, onde: 'triangle', retard: 0.08 })
        atelier.souffle({ de: 1800, vers: 4200, duree: 0.22, force: 0.25, finesse: 0.9 })
        break
      case 'boss annonce':
        // Quelque chose de grand se prépare : un grondement qui monte jusqu'à son départ.
        atelier.note({ de: 55, vers: 132, duree: 0.9, force: 0.3, onde: 'triangle' })
        atelier.souffle({ de: 260, vers: 2400, duree: 0.95, force: 0.3, finesse: 0.9 })
        break
      case 'boss touché':
        // À découvert, chaque coup sonne plein. En garde, il est étouffé.
        atelier.note({ de: evenement.ouvert ? 220 : 120, vers: 60, duree: 0.1, force: evenement.ouvert ? 0.3 : 0.14 })
        if (evenement.ouvert) atelier.souffle({ de: 2600, vers: 700, duree: 0.1, force: 0.45, finesse: 0.8 })
        break
      case 'boss ouvert':
        // Une cloche claire : c'est le moment.
        atelier.note({ de: 880, vers: 880, duree: 0.28, force: 0.16, onde: 'triangle' })
        atelier.note({ de: 1320, vers: 1320, duree: 0.34, force: 0.14, onde: 'triangle', retard: 0.09 })
        break
      case 'boss foudre':
        // Le claquement, puis le roulement.
        atelier.souffle({ de: 5200, vers: 900, duree: 0.12, force: 0.8, finesse: 0.5 })
        atelier.note({ de: 90, vers: 28, duree: 1.4, force: 0.45, retard: 0.08 })
        atelier.souffle({ de: 700, vers: 90, duree: 1.6, force: 0.55, finesse: 0.4 })
        break
      case 'boss clone':
        atelier.souffle({ de: 240, vers: 1500, duree: 0.3, force: 0.35, finesse: 0.7 })
        break
      case 'boss final':
        atelier.note({ de: 60, vers: 240, duree: 1.2, force: 0.45, onde: 'triangle' })
        atelier.souffle({ de: 200, vers: 3200, duree: 1.2, force: 0.4, finesse: 0.8 })
        break
      case 'boss phase':
        atelier.note({ de: 180, vers: 30, duree: 0.9, force: 0.55 })
        atelier.souffle({ de: 3200, vers: 160, duree: 0.8, force: 0.8, finesse: 0.6 })
        break
      case 'attaque':
        atelier.souffle({ de: 520, vers: 1900, duree: 0.16, force: 0.5, finesse: 0.8 })
        if (!evenement.touche) break
        atelier.note({ de: 150, vers: 42, duree: 0.2, force: 0.5 })
        atelier.souffle({ de: 1900, vers: 420, duree: 0.14, force: 0.9, finesse: 0.7 })
        break
      case 'choc':
        // Le corps qui tape le sol : sourd, puis le raclement.
        if (evenement.moment !== 'sol') break
        atelier.note({ de: 130, vers: 38, duree: 0.2, force: 0.5 })
        atelier.souffle({ de: 1100, vers: 220, duree: 0.24, force: 0.6, finesse: 0.6 })
        break
      case 'à terre':
        // Tout s'éteint : une longue note qui descend.
        atelier.note({ de: 160, vers: 30, duree: 0.7, force: 0.6 })
        atelier.souffle({ de: 1400, vers: 120, duree: 0.7, force: 0.7, finesse: 0.6 })
        break
      case 'mannequin écrasé':
        // Un corps d'encre qui s'aplatit : lourd, puis une longue éclaboussure.
        // S'il n'est que sonné, le choc sourd suffit.
        atelier.note({ de: 110, vers: 36, duree: 0.22, force: 0.45 })
        if (!evenement.sonne) atelier.souffle({ de: 2200, vers: 320, duree: 0.34, force: 0.8, finesse: 0.7 })
        break
      case 'retour':
        atelier.note({ de: 300, vers: 460, duree: 0.1, force: 0.1, onde: 'triangle' })
    }
  }

  /** Un pied touche le sol. */
  poserUnPied(vitesse: number): void {
    this.appui(palier(0.5, 12, vitesse))
  }

  /** À appeler à chaque image : ce qui dure suit sa vitesse. */
  suivre(vue: Vue, { son }: Reglages): void {
    const { atelier } = this
    if (!atelier) return
    atelier.regler(this.son.muet ? 0 : son.volume / 100)
    this.pas = son.pas / 100
    this.frottement ??= atelier.boucle(0.9)
    this.frottement.regler(...this.frotter(vue, Math.hypot(vue.vitesse, vue.auSol ? 0 : vue.vy)))

    if (vue.mouvement !== this.mouvement && vue.mouvement === 'demi-tour') this.crisser()
    this.mouvement = vue.mouvement
    // Un petit signal quand le super saut est prêt.
    const pret = vue.mouvement === 'accroupi' && vue.charge >= 1
    if (pret && !this.pret) atelier.note({ de: 520, vers: 690, duree: 0.14, force: 0.12, onde: 'triangle' })
    this.pret = pret
  }

  /** Il n'est plus joué : ce qui durait s'arrête. */
  fermer(): void {
    this.frottement?.arreter()
  }

  /** Ce qui frotte sous lui : avec quelle force, et à quelle hauteur. */
  protected frotter(vue: Vue, vitesse: number): [force: number, hauteur: number] {
    // Le long d'un mur, il freine de tout son poids : ça frotte plus bas que sur le sol.
    const contreUnMur = vue.mouvement === 'contre le mur' ? palier(0.5, 4, -vue.vy) : 0
    const glisse = vue.mouvement === 'glissade' ? palier(1, 14, vue.vitesse) : 0
    return [glisse * 0.42 + contreUnMur * 0.24, contreUnMur > 0 ? 700 : 900 + Math.min(vitesse, 60) * 110]
  }

  /** La semelle qui claque. Un pied sonne un peu plus à gauche, l'autre à droite. */
  private appui(force: number): void {
    const { atelier } = this
    if (!atelier || this.pas === 0) return
    this.gauche = !this.gauche
    const dose = (0.35 + 0.65 * force) * this.pas
    const cote = this.gauche ? -0.18 : 0.18
    atelier.note({ de: atelier.entre(150, 180), vers: 70, duree: 0.06, force: 0.17 * dose })
    atelier.souffle({ de: atelier.entre(1700, 2300) * (0.75 + 0.35 * force), vers: 800, duree: 0.05, force: 0.55 * dose, finesse: 0.8, cote })
    if (this.mouille) atelier.souffle({ de: atelier.entre(3200, 4300), vers: 1500, duree: 0.09 + 0.07 * force, force: 0.5 * dose, finesse: 0.7, retard: 0.012, cote })
  }

  /** Une main à plat sur le béton. */
  private claquer(retard: number, force: number): void {
    this.atelier?.souffle({ de: 1250, vers: 520, duree: 0.06, force, finesse: 0.9, retard })
    this.atelier?.note({ de: 230, vers: 120, duree: 0.05, force: force * 0.25, retard })
  }

  /** Un tube de métal qu'on attrape : un choc sourd, et deux notes qui traînent. */
  private sonner([grave, aigu]: readonly [number, number], force: number): void {
    this.atelier?.note({ de: 170, vers: 80, duree: 0.07, force: force * 1.4 })
    this.atelier?.note({ de: grave * 1.02, vers: grave, duree: 0.34, force })
    this.atelier?.note({ de: aigu * 1.01, vers: aigu, duree: 0.2, force: force * 0.45 })
    this.atelier?.souffle({ de: 2600, vers: 1200, duree: 0.04, force: force * 1.6, finesse: 0.8 })
  }

  /** Les baskets crissent quand il freine pour repartir dans l'autre sens. */
  private crisser(): void {
    this.atelier?.souffle({ de: 2100, vers: 1300, duree: 0.24, force: 0.6, finesse: 3 })
    this.atelier?.souffle({ de: 500, vers: 240, duree: 0.18, force: 0.5 })
  }
}
