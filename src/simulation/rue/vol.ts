import { hasard } from '../../commun/maths'
import type { Mannequin } from '../adversaires/mannequin'
import type { Jeu } from '../jeu'
import { bandeDe, equipe } from './equipe'
import { auSol, ecart, type Incident, MERCI, type Point } from './incident'
import type { Passant, Passants } from './passants'

/** Sa vitesse, en m/s. Plus lent que le perso : on le rattrape. */
const COURT = 8
/** Celui qui ne sait pas se battre lui reprend le sac en le touchant. On ramasse le sac, et on le rend, à ces distances. En mètres. */
const [TOUCHE, PREND, REND] = [1.25, 1.5, 2.2]
/** Au bout de ce temps, s'il a pris cette avance, il est semé pour de bon. En secondes, et en mètres. */
const [SEME, AVANCE] = [24, 45]
/** Lâché, le sac reste à terre au moins ce temps-là : on le voit tomber. En secondes. */
const TOMBE = 0.7
/** Le perso est parti trop loin du voleur, puis du sac. En mètres. */
const [PERDU, ABANDON] = [130, 110]

/** Un voleur, le premier des agresseurs, arrache le sac d'un passant et s'enfuit. On le rattrape, on le met KO, et on rapporte le sac. */
export class Vol implements Incident {
  readonly nom = 'Vol de sac'
  victime: Passant | null = null
  readonly danger = false
  /** Le sac : là où il est. `numero` : celui du voleur, parmi tous les adversaires. */
  readonly sac: Point & { numero: number } = { x: 0, y: 0, z: 0, numero: 0 }
  /** Qui l'a. Personne : il est par terre. */
  avec: 'voleur' | 'personne' | 'lui' | 'victime' = 'victime'
  private voleur: Mannequin | null = null
  private depuis = 0
  private readonly tirage = hasard(83)

  /** Le voleur, puis le sac, puis à qui le rendre. */
  get repere(): Point | null {
    if (!this.victime || this.avec === 'victime') return null
    return this.avec === 'lui' ? this.victime : this.sac
  }

  oublier(): void {
    if (this.avec === 'voleur') this.voleur!.disparaitre()
    this.victime?.liberer(0)
    this.victime = null
    this.avec = 'victime'
  }

  commencer(jeu: Jeu, passants: Passants): boolean {
    const eux = equipe(jeu, 'agression')
    const [voleur] = eux
    // Ceux d'avant courent peut-être encore.
    if (!voleur || eux.some((lui) => !lui.fini)) return false
    const victime = passants.choisirUneVictime(jeu.corps, this.tirage())
    if (!victime) return false
    this.victime = victime
    this.voleur = voleur
    this.avec = 'voleur'
    this.depuis = 0
    this.sac.numero = jeu.adversaires.mannequins.indexOf(voleur)
    voleur.arriver(victime.x + Math.sin(victime.cap) * 0.9, victime.y, victime.z + Math.cos(victime.cap) * 0.9, victime.cap)
    const sien = bandeDe(jeu, 'agression')
    sien.revenir()
    sien.occupee = true
    sien.fuir(COURT, true)
    this.suivreLeVoleur()
    victime.appeler()
    jeu.signaler({ nom: 'vol', x: victime.x, z: victime.z })
    return true
  }

  avancer(jeu: Jeu, _passants: Passants, dt: number): boolean {
    const { corps } = jeu
    const { sac } = this
    const victime = this.victime!
    this.depuis += dt
    if (this.avec === 'voleur') return this.poursuivre(jeu, victime, dt)
    if (this.avec === 'victime') {
      // Il le garde contre lui le temps de remercier.
      if (victime.etat === 'remercie') return true
      this.victime = null
      return false
    }
    if (this.avec === 'personne') {
      victime.regarder(sac, dt)
      if (this.depuis > TOMBE && ecart(corps, sac) < PREND && Math.abs(corps.y - sac.y) < 1.7) {
        this.avec = 'lui'
        jeu.signaler({ nom: 'attrapé', x: sac.x, z: sac.z })
      }
    } else {
      Object.assign(sac, { x: corps.x, y: corps.y, z: corps.z })
      victime.regarder(corps, dt)
      if (ecart(corps, victime) < REND && Math.abs(corps.y - victime.y) < 1.7) {
        this.avec = 'victime'
        victime.liberer(MERCI)
        jeu.signaler({ nom: 'secouru', x: victime.x, z: victime.z })
        return true
      }
    }
    // On peut l'avoir rattrapé loin de là : tant qu'on est près du sac ou de la victime, rien n'est perdu.
    if (ecart(corps, victime) < ABANDON || (this.avec === 'personne' && ecart(corps, sac) < ABANDON) || (this.avec === 'lui' && ecart(corps, victime) < ABANDON * 3)) return true
    this.oublier()
    return false
  }

  /** Il court avec le sac. Frappé, il se relève et repart : il ne le lâche que KO. */
  private poursuivre(jeu: Jeu, victime: Passant, dt: number): boolean {
    const { corps, terrain } = jeu
    const voleur = this.voleur!
    this.suivreLeVoleur()
    victime.regarder(voleur, dt)
    const arrache = !jeu.pouvoirs.seBat && ecart(corps, voleur) < TOUCHE && Math.abs(corps.y - voleur.y) < 1.7
    if (voleur.fini || arrache) {
      this.avec = 'personne'
      this.depuis = 0
      this.sac.y = auSol(terrain, voleur)
      // Sans rien, il s'enfuit pour de bon.
      if (arrache) bandeDe(jeu, 'agression').fuir(COURT)
      return true
    }
    if (ecart(corps, voleur) < (this.depuis > SEME ? AVANCE : PERDU)) return true
    // Il a filé avec.
    this.oublier()
    return false
  }

  private suivreLeVoleur(): void {
    const { x, y, z } = this.voleur!
    Object.assign(this.sac, { x, y, z })
  }
}
