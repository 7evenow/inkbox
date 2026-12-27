import { hasard } from '../../commun/maths'
import type { Corps } from '../corps'
import type { Jeu } from '../jeu'
import { cache } from './cachette'
import { bandeDe, equipe } from './equipe'
import { ecart, type Incident, type Point } from './incident'
import { type Modele, MODELES } from './modeles'
import type { Voiture, Voitures } from './voitures'

/** Elle déboule entre ces distances de lui, en mètres. */
const [PRES, LOIN] = [24, 85]
/** Il faut tenir ce temps dessus pour que le conducteur panique, en secondes. Un atterrissage lourd compte pour une part de plus. */
const [TIENT, LOURD, CHOC] = [2.4, 0.9, 9]
/** En l'air si près d'elle, il est attiré vers son toit ; dessus, il s'agrippe. En mètres, à quelle hauteur, et avec quelle force, par seconde. */
const [ATTIRE, HAUT, VERS_ELLE, AGRIPPE] = [3.3, 4.5, 6, 11]
/** Au bout de ce temps, s'il est à cette distance, elle est semée. Et à celle-là, de toute façon. En secondes et en mètres. */
const [SEMEE, AVANCE, PERDUE] = [75, 45, 175]
/** Prise dans les autres voitures aussi longtemps, ils l'abandonnent. En secondes. */
const COINCEE = 3
/** Elle est arrêtée : ils mettent ce temps-là à ouvrir les portières, en secondes. */
const SONNES = 0.55
/** Une fois l'affaire finie, son vrai propriétaire la reprend. En secondes. */
const REPRISE = 9
/** Ils sont trois dedans : ils sortent là, de côté et vers l'avant. En mètres. */
const PORTES = [[1.55, 0.4], [-1.55, 0.4], [1.5, -0.9]] as const
/** Ce qu'ils conduisent. */
const VOLEES: readonly Modele[] = ['berline', 'sportive', 'r34', 'supra']

/** Une voiture volée fonce dans les rues. On lui saute dessus et on s'accroche : elle finit en travers, et ils en sortent. */
export class Poursuite implements Incident {
  readonly nom = 'Voiture volée'
  voiture: Voiture | null = null
  /** Où il en est, de 0 à 1 : à 1, le conducteur pile. */
  tenue = 0
  /** Elle est arrêtée, et ils en sont sortis. */
  sortis = false
  private depuis = 0
  private crisse = 0
  private readonly tirage = hasard(173)

  constructor(private readonly voitures: Voitures) {}

  /** Les passants fuient devant elle. */
  get victime(): { x: number; z: number } | null {
    const { voiture } = this
    return voiture && { x: voiture.x + Math.sin(voiture.cap) * 7, z: voiture.z + Math.cos(voiture.cap) * 7 }
  }

  get danger(): boolean {
    return this.voiture !== null
  }

  get repere(): Point | null {
    return this.voiture && !this.voiture.fuite?.arretee ? { x: this.voiture.x, y: 0.2, z: this.voiture.z } : null
  }

  oublier(): void {
    if (this.voiture?.fuite) this.voitures.rendre(this.voiture)
    this.voiture = null
  }

  /** Elle roule encore : on peut l'arrêter. */
  get lancee(): Voiture | null {
    return this.voiture?.fuite && !this.voiture.fuite.arretee && !this.sortis ? this.voiture : null
  }

  /** Quelqu'un l'arrête à sa façon. `frein` : ce qu'elle perd, en m/s². `derape` : à quel point elle finit en travers, de 0 à 1. */
  arreter(jeu: Jeu, frein: number, derape: number): void {
    const { lancee } = this
    if (!lancee) return
    Object.assign(lancee.fuite!, { arretee: true, frein, derape })
    this.crisse = 0
    this.crisser(jeu)
  }

  commencer(jeu: Jeu): boolean {
    if (equipe(jeu, 'braquage').some((lui) => !lui.fini)) return false
    this.voiture = this.voitures.prendreLaFuite(jeu.corps, PRES, LOIN, VOLEES[Math.floor(this.tirage() * VOLEES.length)]!)
    if (!this.voiture) return false
    this.tenue = this.depuis = this.crisse = 0
    this.sortis = false
    this.crisser(jeu)
    return true
  }

  avancer(jeu: Jeu, _passants: unknown, dt: number): boolean {
    const voiture = this.voiture!
    const { corps } = jeu
    this.depuis += dt
    this.crisse -= dt
    if (this.sortis) return this.finir(jeu)
    const { fuite } = voiture
    // Elle s'est engouffrée sous un porche : elle est loin.
    if (!fuite) {
      this.oublier()
      return false
    }
    if (fuite.arretee) {
      if (voiture.vitesse < 0.05 && fuite.bloquee > SONNES) this.sortir(jeu)
      return true
    }
    const loin = ecart(corps, voiture)
    if (loin > PERDUE || (this.depuis > SEMEE && loin > AVANCE && cache(jeu.terrain, corps, voiture))) {
      this.oublier()
      return false
    }
    if (Math.abs(voiture.travers) > 0.2) this.crisser(jeu)
    const dessus = this.voitures.porte(voiture, corps)
    this.accrocher(corps, dessus, dt)
    if (dessus && !jeu.pouvoirs.arreteLesVoitures) {
      const avant = this.tenue
      this.tenue += (dt + (jeu.vientDeSeRecevoir && jeu.choc > CHOC ? LOURD : 0)) / TIENT
      // Elle tressaute sous lui, de plus en plus.
      if (Math.floor(avant * 5) < Math.floor(this.tenue * 5)) voiture.rebond -= 0.8 + this.tenue
    }
    if (this.tenue >= 1 || fuite.bloquee > COINCEE) this.arreter(jeu, fuite.frein, 1)
    return true
  }

  /** Le joueur n'a pas à viser le toit d'une voiture lancée, ni à lutter pour y rester : il lui suffit de sauter près d'elle. Un autre saut le libère. */
  private accrocher(corps: Corps, dessus: boolean, dt: number): void {
    const { x, z, cap, modele } = this.voiture!
    const { recul, capot } = MODELES[modele]
    const [ex, ez] = [x - Math.sin(cap) * recul - corps.x, z - Math.cos(cap) * recul - corps.z]
    if (!dessus && (corps.auSol || corps.y < capot - 0.1 || corps.y > HAUT || Math.hypot(ex, ez) > ATTIRE)) return
    const part = 1 - Math.exp(-VERS_ELLE * dt)
    corps.x += ex * part
    corps.z += ez * part
    if (!dessus) return
    corps.vx *= Math.exp(-AGRIPPE * dt)
    corps.vz *= Math.exp(-AGRIPPE * dt)
  }

  /** Les portières s'ouvrent. Ils s'en prennent à lui, ou détalent s'il ne sait pas se battre. */
  private sortir(jeu: Jeu): void {
    const voiture = this.voiture!
    const eux = equipe(jeu, 'braquage')
    this.sortis = true
    jeu.signaler({ nom: 'attrapé', x: voiture.x, z: voiture.z })
    if (eux.length === 0) return
    const [sin, cos] = [Math.sin(voiture.cap), Math.cos(voiture.cap)]
    PORTES.forEach(([cote, devant], n) => eux[n]!.arriver(voiture.x + cos * cote + sin * devant, 0, voiture.z - sin * cote + cos * devant, voiture.cap + Math.sign(cote) * Math.PI / 2))
    const siens = bandeDe(jeu, 'braquage')
    siens.revenir()
    siens.occupee = true
    if (jeu.pouvoirs.seBat) siens.attaquer(jeu)
    else siens.fuir()
  }

  private finir(jeu: Jeu): boolean {
    const voiture = this.voiture!
    const eux = equipe(jeu, 'braquage')
    if (eux.some((lui) => !lui.fini && !lui.fuit)) {
      const siens = bandeDe(jeu, 'braquage')
      if (siens.etat === 'calme') siens.fuir()
      return true
    }
    if (eux.length) bandeDe(jeu, 'braquage').occupee = false
    if (voiture.fuite) voiture.fuite.reste = REPRISE
    jeu.signaler({ nom: 'secouru', x: voiture.x, z: voiture.z })
    this.voiture = null
    return false
  }

  private crisser(jeu: Jeu): void {
    if (this.crisse > 0) return
    this.crisse = 0.9
    jeu.signaler({ nom: 'crissement', x: this.voiture!.x, z: this.voiture!.z })
  }
}
