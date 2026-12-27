import { angleCourt, hasard } from '../../commun/maths'
import type { Rues } from '../../ville/elements'
import type { Jeu } from '../jeu'
import { ecart, type Incident, type Point } from './incident'
import type { Passant, Passants } from './passants'
import { MEME_NIVEAU, prendre, rendre } from './remise'

/** Il le prend, et le rend, à ces distances. En mètres. */
const [PREND, REND] = [1.5, 2.2]
/** Il miaule à ce rythme, en secondes : on l'entend avant de le voir. */
const MIAULE = 5
/** Si personne n'y va, il redescend tout seul au bout de ce temps. Ou si le perso s'en va à cette distance. */
const [PATIENCE, ABANDON] = [110, 80]

/** Un chat est coincé sur un toit, et quelqu'un l'appelle d'en bas. On grimpe le chercher, et on le lui ramène. */
export class ChatPerdu implements Incident {
  readonly nom = 'Chat perdu'
  victime: Passant | null = null
  readonly danger = false
  /** Où il est, tant que personne ne le porte. */
  readonly chat: Point & { cap: number } = { x: 0, y: 0, z: 0, cap: 0 }
  /** Qui l'a : personne, le perso, ou celui qui le cherchait. */
  avec: 'personne' | 'lui' | 'victime' = 'personne'
  /** Depuis quand il est dans ces mains-là, en secondes. */
  depuis = 0
  /** Il l'a pris sans s'arrêter. */
  auPassage = false
  /** Temps depuis son dernier miaulement, en secondes. */
  miaule = 0
  private readonly tirage = hasard(59)

  constructor(private readonly lieu: Rues) {}

  get repere(): Point | null {
    if (!this.victime || this.avec === 'victime') return null
    return this.avec === 'lui' ? this.victime : this.chat
  }

  oublier(): void {
    this.victime?.liberer(0)
    this.victime = null
    this.avec = 'personne'
  }

  commencer(jeu: Jeu, passants: Passants): boolean {
    const perches = this.lieu.perches.filter((perche) => ecart(perche, jeu.corps) > 8 && ecart(perche, jeu.corps) < 60)
    const perche = perches[Math.floor(this.tirage() * perches.length)]
    if (!perche) return false
    const [victime] = passants.tous.filter((passant) => passant.tranquille && !passant.parapluie && passants.surUnTrottoir(passant)).sort((un, autre) => ecart(un, perche) - ecart(autre, perche))
    const toit = jeu.terrain.sol(perche.x, perche.z, 0.2, perche.y + 2)
    if (!victime || !toit || ecart(victime, perche) > 26) return false
    this.victime = victime
    this.avec = 'personne'
    for (const passant of passants.tous) if (passant.porte === 'chat') passant.porte = null
    this.depuis = 0
    this.miaule = MIAULE
    Object.assign(this.chat, { x: perche.x, y: toit.hauteur, z: perche.z, cap: Math.atan2(victime.x - perche.x, victime.z - perche.z) })
    victime.appeler()
    return true
  }

  avancer(jeu: Jeu, _passants: Passants, dt: number): boolean {
    const { corps } = jeu
    const { chat, avec } = this
    const victime = this.victime!
    this.depuis += dt
    this.miaule += dt
    if (avec === 'victime') {
      // Il le câline, puis repart avec.
      if (victime.etat === 'reçoit') return true
      this.victime = null
      this.avec = 'personne'
      return false
    }
    if (this.miaule >= MIAULE) {
      this.miaule = 0
      jeu.signaler({ nom: 'miaou', x: avec === 'lui' ? corps.x : chat.x, z: avec === 'lui' ? corps.z : chat.z })
    }
    victime.regarder(avec === 'lui' ? corps : chat, dt)
    if (avec === 'personne') {
      const versLui = angleCourt(Math.atan2(corps.x - chat.x, corps.z - chat.z) - chat.cap)
      if (ecart(corps, chat) < 9) chat.cap += versLui * Math.min(1, 5 * dt)
      if (Math.hypot(corps.x - chat.x, corps.y - chat.y, corps.z - chat.z) < PREND) {
        this.avec = 'lui'
        this.depuis = 0
        this.auPassage = prendre(jeu, 'chat', chat)
      } else if (this.depuis > PATIENCE || ecart(corps, victime) > ABANDON) {
        victime.etat = 'marche'
        this.victime = null
        return false
      }
    } else if (victime.porte === 'chat') {
      this.avec = 'victime'
      jeu.signaler({ nom: 'secouru', x: victime.x, z: victime.z })
    } else if (victime.etat !== 'reçoit' && ecart(corps, victime) < REND && Math.abs(corps.y - victime.y) < MEME_NIVEAU) rendre(jeu, 'chat', victime)
    else if (ecart(corps, victime) > ABANDON) {
      this.oublier()
      return false
    }
    return true
  }
}
