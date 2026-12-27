import { lisser, palier } from '../commun/maths'
import type { Objet } from '../simulation/rue/remise'
import { Calque } from './animations'
import type { Perso } from './perso'

/** Les gestes de la rue, dans `rue/gestes.glb`. Voir `sources-perso/rue/animations_rue.py`. */
export const RAMASSER: Readonly<Record<Objet, string>> = { sac: 'Ramasse le sac', chat: 'Prend le chat' }
export const RENDRE: Readonly<Record<Objet, string>> = { sac: 'Rend le sac', chat: 'Rend le chat' }
export const RECEVOIR: Readonly<Record<Objet, string>> = { sac: 'Recoit le sac', chat: 'Recoit le chat' }
/** Ses jambes n'y sont pas : il le fait en courant. */
const CUEILLE = 'Cueille'
/** Il cueille un sac au passage : ses moments, en secondes. Sa main se referme, la sangle passe sur son épaule, il a fini. */
export const CUEILLI = { saisit: 0.09, passe: 0.36, fini: 0.62 }

const bras = (cote: 'G' | 'D') => (os: string) => new RegExp(`^(epaule|bras|deltoide|avantbras|main|doigts|bouts|pouce)${cote}$`).test(os)
const HAUT = /^(dos|torse|tete)$/

/** Les mouvements où un bras reste libre pour porter quelque chose. Ailleurs, le chat s'accroche tout seul. */
const TRANQUILLE: readonly string[] = ['course', 'demi-tour', 'accroupi']
/** Il court plus vite que ça : sa main droite lui sert à courir. En m/s. */
const [MARCHE, COURT] = [2.5, 5]

/** Un chat contre son épaule, un bras dessous et une main sur le dos. */
export class Berceau {
  private readonly gauche: Calque
  private readonly droite: Calque
  private place = 0
  private dessous = 0
  private dessus = 0

  constructor(perso: Perso) {
    this.gauche = new Calque(perso, 'Porte le chat', bras('G'))
    this.droite = new Calque(perso, 'Porte le chat', bras('D'))
  }

  /** Son geste d'avant finit dans cette pose : il la garde. */
  prendre(): void {
    this.dessous = this.dessus = 1
  }

  poser(porte: boolean, vitesse: number, dt: number): void {
    this.place = (this.place + dt / this.gauche.duree) % 1
    const [dessous, dessus] = [porte ? 1 : 0, porte ? 1 - palier(MARCHE, COURT, vitesse) : 0]
    this.dessous = lisser(this.dessous, dessous, 11, dt)
    this.dessus = lisser(this.dessus, dessus, 11, dt)
    if (this.dessous > 0.005) this.gauche.poser(this.place, this.dessous)
    if (this.dessus > 0.005) this.droite.poser(this.place, this.dessus)
  }
}

/** Ce qu'il porte change le haut de son corps, par-dessus ce que font ses jambes. */
export class Fardeau {
  private readonly berceau: Berceau
  private readonly cueille: Calque

  constructor(perso: Perso) {
    this.berceau = new Berceau(perso)
    this.cueille = new Calque(perso, CUEILLE, (os) => HAUT.test(os) || bras('D')(os))
  }

  /** `depuis` : le temps passé depuis qu'il l'a, en secondes. `au passage` : il l'a pris sans s'arrêter. */
  poser(porte: { readonly quoi: Objet; readonly depuis: number; readonly auPassage: boolean } | null, { mouvement, vitesse }: { mouvement: string; vitesse: number }, dt: number): void {
    if (mouvement === 'ramasse' && porte?.quoi === 'chat') this.berceau.prendre()
    else this.berceau.poser(porte?.quoi === 'chat' && TRANQUILLE.includes(mouvement), vitesse, dt)
    if (porte?.quoi !== 'sac' || !porte.auPassage || porte.depuis > CUEILLI.fini || !TRANQUILLE.includes(mouvement)) return
    this.cueille.poser(porte.depuis / CUEILLI.fini, palier(0, 0.07, porte.depuis) * palier(CUEILLI.fini, 0.44, porte.depuis))
  }
}
