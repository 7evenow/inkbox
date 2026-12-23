import type { Vue } from '../affichage/vue'
import { borner, palier } from '../commun/maths'
import type { Reglages } from '../reglages'
import type { Evenement } from '../simulation/jeu'
import { Atelier } from './atelier'

/** Chaque bond enchaîné monte d'une note, sur une gamme sans fausse note. */
const GAMME = [0, 3, 5, 7, 10, 12]
const PREMIERE_NOTE = 330
/** Le vent se lève à partir de cette vitesse. */
const DEBUT_DU_VENT = 6

const enHertz = (rang: number): number => PREMIERE_NOTE * 2 ** (GAMME[Math.min(rang, GAMME.length - 1)]! / 12)

/** Le bruit de ce que fait le perso. Il écoute le jeu et ne le change jamais. */
export class Son {
  muet = false
  private atelier: Atelier | null = null
  private vent: ReturnType<Atelier['boucle']> | null = null
  private frottement: ReturnType<Atelier['boucle']> | null = null
  /** Force donnée aux pas dans les réglages. */
  private pas = 1
  private mouvement = ''
  private pret = false
  private gauche = false

  /** À appeler pendant un clic : avant, un navigateur interdit tout son. */
  demarrer(contexte: BaseAudioContext | null = ouvrir()): void {
    if (!contexte || this.atelier) return
    this.atelier = new Atelier(contexte)
    this.vent = this.atelier.boucle(0.7)
    this.frottement = this.atelier.boucle(0.9)
  }

  reagir(evenement: Evenement): void {
    const { atelier } = this
    if (!atelier) return
    switch (evenement.nom) {
      case 'saut':
        this.appui(0.8)
        if (evenement.genre === 'long') atelier.souffle({ de: 420, vers: 2300, duree: 0.34, force: 0.6, finesse: 0.8 })
        else atelier.souffle({ de: 480, vers: 1300, duree: 0.2, force: 0.45 })
        if (evenement.genre === 'super') {
          atelier.note({ de: 120, vers: 480, duree: 0.34, force: 0.26 })
          atelier.souffle({ de: 300, vers: 2600, duree: 0.42, force: 0.6, finesse: 0.7 })
        }
        if (evenement.bonds > 0) atelier.note({ de: enHertz(evenement.bonds - 1), duree: 0.24, force: 0.13, onde: 'triangle' })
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
        for (const [retard, force] of [[0.02, 0.9], [0.15, 0.6], [0.33, 0.8]] as const) {
          atelier.souffle({ de: 600, vers: 170, duree: 0.11, force, filtre: 'lowpass', retard })
        }
        atelier.souffle({ de: 1700, vers: 1000, duree: 0.42, force: 0.3, finesse: 0.6 })
        if (evenement.nette) {
          atelier.note({ de: enHertz(3), duree: 0.18, force: 0.12, onde: 'triangle' })
          atelier.note({ de: enHertz(5), duree: 0.3, force: 0.12, onde: 'triangle', retard: 0.07 })
        }
        break
      case 'retour':
        atelier.note({ de: 300, vers: 460, duree: 0.1, force: 0.1, onde: 'triangle' })
    }
  }

  /** Un pied touche le sol. */
  poserUnPied(vitesse: number): void {
    this.appui(palier(0.5, 12, vitesse))
  }

  /** À appeler à chaque image : le vent et le frottement suivent la vitesse. */
  suivre(vue: Vue, { son }: Reglages): void {
    const { atelier } = this
    if (!atelier) return
    atelier.regler(this.muet ? 0 : son.volume / 100)
    this.pas = son.pas / 100

    const vitesse = Math.hypot(vue.vitesse, vue.auSol ? 0 : vue.vy)
    this.vent!(borner((vitesse - DEBUT_DU_VENT) * 0.022, 0, 0.32) * (son.vent / 100), 260 + vitesse * 42)
    const glisse = vue.mouvement === 'glissade' ? palier(1, 14, vue.vitesse) : 0
    this.frottement!(glisse * 0.42, 900 + vue.vitesse * 110)

    if (vue.mouvement !== this.mouvement && vue.mouvement === 'demi-tour') this.crisser()
    this.mouvement = vue.mouvement
    // Un petit signal quand le super saut est prêt.
    const pret = vue.mouvement === 'accroupi' && vue.charge >= 1
    if (pret && !this.pret) atelier.note({ de: 520, vers: 690, duree: 0.14, force: 0.12, onde: 'triangle' })
    this.pret = pret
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
  }

  /** Les baskets crissent quand il freine pour repartir dans l'autre sens. */
  private crisser(): void {
    this.atelier?.souffle({ de: 2100, vers: 1300, duree: 0.24, force: 0.6, finesse: 3 })
    this.atelier?.souffle({ de: 500, vers: 240, duree: 0.18, force: 0.5 })
  }
}

/** Ouvre la sortie audio, et la met en pause avec la page. Sans son possible, le jeu reste muet. */
function ouvrir(): AudioContext | null {
  try {
    const contexte = new AudioContext({ latencyHint: 'interactive' })
    document.addEventListener('visibilitychange', () => void (document.hidden ? contexte.suspend() : contexte.resume()))
    return contexte
  } catch {
    return null
  }
}
