import type { Jeu } from '../jeu'
import type { CombatDeBoss } from './combat'
import { VoitureLancee } from './voiture-lancee'

/**
 * La fin du combat, mise en scène : il arrache trois voitures d'un coup, et les lui envoie l'une après l'autre.
 * Elle les renvoie en l'air, en passant de l'une à l'autre. Une seule fois : ratée, la voiture l'écrase, et on finit à la main.
 */

/** Il les lève en ce temps. Chacune fond sur elle, ralentit le temps d'appuyer, puis repart sur lui. En secondes. */
export const [LEVE, FOND, FENETRE, FRAPPE, RETOUR] = [1.3, 0.45, 1.2, 0.22, 0.38]
/** La chute, après la dernière, ou après l'avoir manquée. */
export const [TOMBE, ECRASEE] = [1.1, 1.3]
/** À quelle hauteur elle passe pour chacune, en mètres, et à quelle distance elle s'en arrête pour la frapper. */
const HAUTEURS = [3.2, 4.4, 5.6]
const A_BOUT_PORTANT = 1.4
/** Où les trois attendent, autour de lui : de côté, et en hauteur. En mètres. */
const AUTOUR = [[-4.5, 3.6], [4.5, 4.8], [0, 6.4]] as const
/** Ce que coûte la voiture manquée : il ne lui reste que ça de vie. */
export const VIE_APRES_L_ECHEC = 9

export type Temps = 'leve' | 'fond' | 'fenetre' | 'frappe' | 'retour' | 'tombe' | 'ecrasee'

interface Point {
  x: number
  y: number
  z: number
}

export class Final {
  temps: Temps = 'leve'
  /** Depuis quand elle en est là, en secondes. */
  age = 0
  /** La voiture du moment, de 0 à 2. */
  rang = 0
  readonly voitures: VoitureLancee[] = []
  /** Là où elle est, menée par la scène. */
  readonly elle: Point
  private depart: Point
  private places: Point[] = []
  private de: Point = { x: 0, y: 0, z: 0 }

  constructor(
    private readonly combat: CombatDeBoss,
    jeu: Jeu,
    rangs: readonly number[],
  ) {
    const { corps } = jeu
    const { boss } = combat
    this.elle = { x: corps.x, y: corps.y, z: corps.z }
    this.depart = { ...this.elle }
    const face = Math.atan2(corps.x - boss.x, corps.z - boss.z)
    for (const [i, rang] of rangs.entries()) {
      const voiture = combat.arracherUneVoiture(jeu, rang)
      const [cote, haut] = AUTOUR[i]!
      this.places.push({ x: boss.x + Math.cos(face) * cote, y: boss.y + haut, z: boss.z - Math.sin(face) * cote })
      this.voitures.push(voiture)
    }
  }

  /** La touche compte. */
  get aPresser(): boolean {
    return this.temps === 'fenetre'
  }

  get voiture(): VoitureLancee {
    return this.voitures[this.rang]!
  }

  presser(jeu: Jeu): boolean {
    if (!this.aPresser) return false
    this.passer('frappe')
    jeu.signaler({ nom: 'boss voiture', quoi: 'renvoyée', ...this.voiture.ou })
    return true
  }

  private passer(temps: Temps): void {
    this.temps = temps
    this.age = 0
    this.depart = { ...this.elle }
    this.de = { ...this.voiture.ou }
  }

  /** Vrai quand la scène est finie. `reussi` le dit ensuite. */
  avancer(jeu: Jeu, dt: number): boolean {
    this.age += dt
    const { boss } = this.combat
    const { y: sol } = this.combat.definition.arene
    const { voiture, elle, depart, de, age } = this
    // Celles qui attendent leur tour se balancent autour de lui.
    for (let i = this.rang + 1; i < this.voitures.length; i++) {
      const attend = this.voitures[i]!
      this.vers(attend.ou, this.places[i]!, Math.min(1, dt * 4))
      attend.tour += dt * 0.7
    }
    // Là où elle la frappe : entre eux, à la hauteur de ce tour-ci.
    const loin = Math.hypot(elle.x - boss.x, elle.z - boss.z) || 1
    const [ex, ez] = [(elle.x - boss.x) / loin, (elle.z - boss.z) / loin]
    const haut = sol + HAUTEURS[this.rang]!
    switch (this.temps) {
      case 'leve': {
        const part = lisse(age / LEVE)
        for (const [i, v] of this.voitures.entries()) {
          this.vers(v.ou, this.places[i]!, Math.min(1, dt * 5 * (0.5 + part)))
          v.tour += dt
        }
        if (age >= LEVE) this.passer('fond')
        break
      }
      case 'fond': {
        // Elle bondit à sa rencontre, la voiture fond sur elle.
        const part = Math.min(1, age / FOND)
        this.entre(elle, depart, { x: depart.x, y: haut, z: depart.z }, 1 - (1 - part) ** 2)
        this.entre(voiture.ou, de, { x: elle.x - ex * 4.2, y: elle.y + 0.5, z: elle.z - ez * 4.2 }, part ** 1.6)
        voiture.tour += dt * 7
        if (part >= 1) this.passer('fenetre')
        break
      }
      case 'fenetre': {
        // Tout ralentit : elle arrive, tout doucement.
        this.vers(voiture.ou, { x: elle.x - ex * A_BOUT_PORTANT, y: elle.y + 0.3, z: elle.z - ez * A_BOUT_PORTANT }, Math.min(1, dt / Math.max(dt, FENETRE - age)))
        voiture.tour += dt * 0.8
        elle.y += dt * 0.25
        if (age >= FENETRE) this.rater(jeu)
        break
      }
      case 'frappe':
        this.entre(elle, depart, { x: voiture.ou.x + ex * 0.9, y: voiture.ou.y - 0.6, z: voiture.ou.z + ez * 0.9 }, lisse(age / FRAPPE))
        if (age >= FRAPPE) {
          jeu.pouvoirs.eclater(jeu, voiture.ou, { x: boss.x, y: boss.y + 1.1, z: boss.z })
          this.passer('retour')
        }
        break
      case 'retour': {
        const part = Math.min(1, age / RETOUR)
        this.entre(voiture.ou, de, { x: boss.x, y: boss.y + 0.8, z: boss.z }, part ** 1.4)
        voiture.tour += dt * 11
        // Le souffle la jette en arrière et de côté, vers la suivante.
        const vers = { x: depart.x + ex * 1.2 + ez * 2.2, y: haut + 0.5, z: depart.z + ez * 1.2 - ex * 2.2 }
        this.entre(elle, depart, vers, 1 - (1 - part) ** 2)
        if (part < 1) break
        jeu.signaler({ nom: 'boss voiture', quoi: 'encaissée', ...voiture.ou })
        this.combat.oublierLaVoiture(voiture)
        if (this.rang === this.voitures.length - 1) this.passer('tombe')
        else {
          this.rang++
          this.passer('fond')
        }
        break
      }
      case 'tombe':
        this.entre(elle, depart, { x: depart.x, y: sol, z: depart.z }, Math.min(1, age / TOMBE) ** 2)
        return age >= TOMBE
      case 'ecrasee': {
        const part = Math.min(1, age / 0.35)
        this.entre(elle, depart, { x: depart.x, y: sol, z: depart.z }, part ** 2)
        // La voiture sur elle, puis son explosion la fait voler.
        if (age < 0.75) this.entre(voiture.ou, de, { x: elle.x, y: elle.y + 0.5, z: elle.z }, part)
        else {
          if (age - dt < 0.75) jeu.pouvoirs.eclater(jeu, { x: elle.x, y: elle.y + 0.7, z: elle.z }, { x: elle.x - ez * 8, y: elle.y + 6, z: elle.z + ex * 8 })
          this.entre(voiture.ou, { x: elle.x, y: elle.y + 0.5, z: elle.z }, { x: elle.x - ez * 9, y: elle.y + 6, z: elle.z + ex * 9 }, (age - 0.75) / (ECRASEE - 0.75))
          voiture.tour += dt * 12
        }
        if (age < ECRASEE) break
        for (const v of this.voitures) this.combat.oublierLaVoiture(v)
        return true
      }
    }
    return false
  }

  reussi = true

  private rater(jeu: Jeu): void {
    this.reussi = false
    this.passer('ecrasee')
    jeu.signaler({ nom: 'boss voiture', quoi: 'écrasée', ...this.elle })
  }

  private entre(ou: Point, a: Point, b: Point, part: number): void {
    const p = Math.min(1, Math.max(0, part))
    ou.x = a.x + (b.x - a.x) * p
    ou.y = a.y + (b.y - a.y) * p
    ou.z = a.z + (b.z - a.z) * p
  }

  private vers(ou: Point, but: Point, part: number): void {
    this.entre(ou, ou, but, part)
  }
}

const lisse = (u: number): number => {
  const p = Math.min(1, Math.max(0, u))
  return p * p * (3 - 2 * p)
}
