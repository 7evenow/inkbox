import type { CombatDeBoss } from '../simulation/boss/combat'
import type { Evenement } from '../simulation/evenements'
import { creer } from './elements'

/** Ce qu'il vient de perdre reste un instant, puis fond à cette vitesse, en part de la barre par seconde. */
const [ATTEND, FOND] = [0.5, 0.45]

/** La vie d'un boss, en haut de l'écran : son nom, ce qui lui reste, et les crans où il change de phase. La même pour tous les boss. */
export class BarreDeBoss {
  private readonly nom = creer('b')
  private readonly reste = creer('i')
  private readonly perdu = creer('u')
  private readonly crans = creer('span')
  private readonly jauge = creer('div', {}, this.perdu, this.reste, this.crans)
  private readonly racine = creer('div', { id: 'boss', 'aria-hidden': 'true' }, this.nom, this.jauge)
  private combat: CombatDeBoss | null = null
  private phase = 0
  private trace = 1
  private depuis = Infinity

  /** Elle va autour de `page`, que chaque perso garde pour son HUD. */
  constructor(page: HTMLElement) {
    page.before(this.racine)
  }

  reagir(evenement: Evenement): void {
    if (evenement.nom !== 'boss touché') return
    this.depuis = 0
    // Touché à découvert, la barre claque : c'est là qu'on la fait vraiment descendre.
    if (!evenement.ouvert) return
    this.racine.animate([0, -6, 5, -3, 0].map((x) => ({ translate: `${x}px` })), { duration: 220 })
    this.jauge.animate([{ filter: 'brightness(2.2)' }, { filter: 'none' }], { duration: 260 })
  }

  /** Dans une scène : elle se remplit sous les yeux, à cette part. Null : la scène ne la montre pas. */
  remplir(part: number | null, nom: string): void {
    this.racine.classList.toggle('remplit', part !== null)
    if (part === null) return
    this.combat = null
    this.nom.textContent = nom
    this.crans.replaceChildren()
    this.racine.classList.add('visible')
    this.racine.classList.remove('ouvert')
    this.reste.style.transform = this.perdu.style.transform = `scaleX(${part.toFixed(3)})`
  }

  /** À chaque image. `combat` : null hors d'un combat. `dt` : le temps du joueur, en secondes. */
  montrer(combat: CombatDeBoss | null, dt: number): void {
    if (combat !== this.combat) {
      this.combat = combat
      this.trace = 1
      if (combat) {
        this.nom.textContent = combat.definition.nom
        this.crans.replaceChildren(...combat.definition.seuils.map((seuil) => creer('s', { style: `left: ${seuil * 100}%` })))
      }
    }
    // Sa dernière barre est à elle : sans cran.
    if (combat && combat.phase !== this.phase) {
      this.phase = combat.phase
      if (combat.definition.phases[combat.phase]?.vie) {
        this.crans.replaceChildren()
        this.trace = 1
      }
    }
    this.racine.classList.toggle('visible', combat !== null && !combat.boss.hors)
    if (!combat) return
    const part = combat.boss.pv / combat.boss.pvMax
    this.depuis += dt
    if (this.depuis > ATTEND) this.trace -= FOND * dt
    this.trace = Math.max(part, this.trace)
    this.racine.classList.toggle('ouvert', combat.boss.ouvert)
    this.reste.style.transform = `scaleX(${part.toFixed(3)})`
    this.perdu.style.transform = `scaleX(${this.trace.toFixed(3)})`
  }
}
