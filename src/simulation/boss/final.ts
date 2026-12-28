import type { Jeu } from '../jeu'
import type { CombatDeBoss } from './combat'
import { VoitureLancee } from './voiture-lancee'

/**
 * La fin du combat, mise en scène : il arrache trois voitures d'un coup, et les lui envoie l'une après l'autre.
 * Elle les renvoie en l'air, en passant de l'une à l'autre. Une seule fois : ratée, la voiture l'écrase, et on finit à la main.
 */

/** Il les lève en ce temps. Elle bondit, l'image se fige presque le temps d'appuyer, le coup part, se fige sur le contact, et la voiture repart sur lui. En secondes. */
export const [LEVE, BOND, FENETRE, FRAPPE, IMPACT, RETOUR] = [1.6, 0.5, 1.3, 0.14, 0.2, 0.55]
/** D'une voiture à l'autre, portée par son explosion ; la dernière arrive sur lui au ralenti. */
export const [PROPULSE, DERNIER] = [0.7, 1.1]
/** La chute, après la dernière, ou après l'avoir manquée. */
export const [TOMBE, ECRASEE] = [1.8, 1.3]
/** Ce que coûte la voiture manquée : il ne lui reste que ça de vie. */
export const VIE_APRES_L_ECHEC = 9

/** Ses trois coups : le geste, et là où il touche, mesuré sur le geste (de côté vers sa gauche, en hauteur depuis ses pieds, devant), en mètres. */
const COUPS = [
  { nom: 'Final pied', contact: [0.2, 0.65, 0.65] },
  { nom: 'Final poing', contact: [-0.08, 1.15, 1.02] },
  { nom: 'Final mains', contact: [0, 1.13, 0.95] },
] as const
/** D'où elle frappe, vu de lui : à tant de mètres, de côté, et en hauteur. */
const POSTES = [
  { recul: 9, cote: 0, haut: 2.2 },
  { recul: 8.5, cote: 3.2, haut: 3.4 },
  { recul: 8, cote: -2.6, haut: 4.4 },
] as const
/** Où les trois attendent, autour de lui : de côté, et en hauteur. */
const AUTOUR = [[-4.5, 3.6], [4.5, 4.8], [0, 6.4]] as const
/** Où elles finissent, sur lui : de côté, en hauteur, et leur assiette. */
const TAS = [[-1.1, 0.8, 0.5], [1.2, 1.5, -0.7], [0, 2.6, 0.25]] as const

export type Temps = 'leve' | 'bond' | 'propulse' | 'fenetre' | 'frappe' | 'impact' | 'retour' | 'tombe' | 'ecrasee'

interface Point {
  x: number
  y: number
  z: number
}

/** Un coup à venir : où elle se tient, vers où elle regarde, et le point que le coup atteint. */
interface Poste {
  readonly elle: Point
  readonly devant: Point
  readonly contact: Point
}

export class Final {
  temps: Temps = 'leve'
  /** Depuis quand elle en est là, en secondes. */
  age = 0
  /** La voiture du moment, de 0 à 2. */
  rang = 0
  reussi = true
  readonly voitures: VoitureLancee[] = []
  /** Là où elle est, menée par la scène. */
  readonly elle: Point
  readonly postes: readonly Poste[]
  /** De elle à lui quand la scène commence, à plat. */
  readonly face: Point
  private depart: Point
  private places: Point[] = []
  /** Chaque voiture, de son milieu à son nez. */
  private longueurs: number[] = []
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
    const loin = Math.hypot(boss.x - corps.x, boss.z - corps.z) || 1
    const [ux, uz] = [(boss.x - corps.x) / loin, (boss.z - corps.z) / loin]
    this.face = { x: ux, y: 0, z: uz }
    const sol = combat.definition.arene.y
    this.postes = POSTES.map(({ recul, cote, haut }, i) => {
      const elle = { x: boss.x - ux * recul - uz * cote, y: sol + haut, z: boss.z - uz * recul + ux * cote }
      const d = Math.hypot(boss.x - elle.x, boss.z - elle.z) || 1
      const devant = { x: (boss.x - elle.x) / d, y: 0, z: (boss.z - elle.z) / d }
      const [gauche, monte, avant] = COUPS[i]!.contact
      const contact = { x: elle.x + devant.x * avant + devant.z * gauche, y: elle.y + monte, z: elle.z + devant.z * avant - devant.x * gauche }
      return { elle, devant, contact }
    })
    for (const [i, rang] of rangs.entries()) {
      const voiture = combat.arracherUneVoiture(jeu, rang)
      this.longueurs.push(combat.definition.arene.voitures![rang]!.demi)
      const [cote, haut] = AUTOUR[i]!
      this.places.push({ x: boss.x - uz * cote, y: boss.y + haut, z: boss.z + ux * cote })
      // Dans la scène, `ou` est le milieu de la voiture.
      voiture.pose = { cap: Math.atan2(-ux, -uz), tangage: 0, roulis: 0 }
      voiture.ou.y += 0.7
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

  get poste(): Poste {
    return this.postes[this.rang]!
  }

  /** Son geste du moment, et où il en est. */
  get geste(): { nom: string; place: number } {
    const { temps, age, rang } = this
    const coup = COUPS[rang]!.nom
    const part = (duree: number): number => Math.min(1, age / duree)
    switch (temps) {
      // En garde, puis elle se ramasse jusqu'à toucher le sol, pour bondir.
      case 'leve':
        return age < LEVE - 0.4 ? { nom: 'Garde de rue', place: (age * 0.8) % 1 } : { nom: 'Final retombee', place: 0.3 + 0.14 * lisse((age - LEVE + 0.4) / 0.4) }
      case 'bond':
        return { nom: coup, place: 0.4 * part(BOND) }
      case 'propulse': {
        const p = part(PROPULSE)
        return p < 0.65 ? { nom: 'Final propulsion', place: p / 0.65 } : { nom: coup, place: 0.1 + 0.3 * ((p - 0.65) / 0.35) }
      }
      case 'fenetre':
        return { nom: coup, place: 0.4 + 0.03 * part(FENETRE) }
      case 'frappe':
        return { nom: coup, place: 0.43 + 0.07 * part(FRAPPE) }
      case 'impact':
        return { nom: coup, place: 0.5 }
      case 'retour':
        return { nom: coup, place: 0.5 + 0.42 * part(rang === this.voitures.length - 1 ? DERNIER : RETOUR) }
      case 'tombe':
        return { nom: 'Final retombee', place: age < 0.6 ? (0.34 * age) / 0.6 : 0.34 + 0.66 * Math.min(1, (age - 0.6) / (TOMBE - 0.6)) }
      case 'ecrasee':
        return { nom: 'Final retombee', place: age < 0.75 ? 0.44 * part(0.35) : 0.44 + 0.56 * Math.min(1, (age - 0.75) / (ECRASEE - 0.75)) }
    }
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

  /** Le milieu de la voiture, son nez à `ecart` mètres du point que le coup atteint. */
  private devantLeCoup(ecart: number): Point {
    const { contact, devant } = this.poste
    const loin = this.longueurs[this.rang]! + ecart
    return { x: contact.x + devant.x * loin, y: contact.y, z: contact.z + devant.z * loin }
  }

  /** Vrai quand la scène est finie. `reussi` le dit ensuite. */
  avancer(jeu: Jeu, dt: number): boolean {
    this.age += dt
    const { boss } = this.combat
    const { y: sol } = this.combat.definition.arene
    const { voiture, elle, depart, de, age, poste, face } = this
    const pose = voiture.pose!
    const dernier = this.rang === this.voitures.length - 1
    // Celles qui attendent leur tour se balancent autour de lui.
    for (let i = this.rang + 1; this.temps !== 'leve' && i < this.voitures.length; i++) {
      const attend = this.voitures[i]!
      this.vers(attend.ou, this.places[i]!, Math.min(1, dt * 4))
      attend.pose!.roulis = 0.12 * Math.sin(age * 2 + i * 2)
    }
    // Celle qui vient : elle pique son nez sur elle.
    const sonCap = Math.atan2(-poste.devant.x, -poste.devant.z)
    switch (this.temps) {
      case 'leve': {
        for (const [i, v] of this.voitures.entries()) {
          this.vers(v.ou, this.places[i]!, Math.min(1, dt * (1.5 + 4 * lisse(age / LEVE))))
          v.pose!.roulis = 0.3 * Math.sin(age * 3 + i * 2) * lisse(age / 0.5)
          v.pose!.tangage = -0.25 * lisse(age / LEVE)
        }
        if (age >= LEVE) this.passer('bond')
        break
      }
      case 'bond':
      case 'propulse': {
        const duree = this.temps === 'bond' ? BOND : PROPULSE
        const part = Math.min(1, age / duree)
        const va = 1 - (1 - part) ** 2
        this.entre(elle, depart, poste.elle, va)
        // En arc, d'une voiture à l'autre.
        elle.y += Math.sin(Math.PI * part) * (this.temps === 'propulse' ? 1.2 : 0.3)
        this.entre(voiture.ou, de, this.devantLeCoup(1.5), part ** 2)
        this.orienter(pose, sonCap, 0, 0, Math.min(1, dt * 9))
        if (part >= 1) this.passer('fenetre')
        break
      }
      case 'fenetre': {
        // L'image se fige presque : elle arrive, tout doucement.
        this.entre(voiture.ou, de, this.devantLeCoup(0.25), age / FENETRE)
        elle.y = depart.y + 0.12 * (age / FENETRE)
        if (age >= FENETRE) this.rater(jeu)
        break
      }
      case 'frappe':
        this.entre(voiture.ou, de, this.devantLeCoup(0), (age / FRAPPE) ** 2)
        this.entre(elle, depart, poste.elle, age / FRAPPE)
        if (age >= FRAPPE) {
          this.vers(voiture.ou, this.devantLeCoup(0), 1)
          this.vers(elle, poste.elle, 1)
          jeu.pouvoirs.eclater(jeu, poste.contact, { x: boss.x, y: boss.y + 1.1, z: boss.z })
          this.passer('impact')
        }
        break
      case 'impact':
        if (age >= IMPACT) this.passer('retour')
        break
      case 'retour': {
        const duree = dernier ? DERNIER : RETOUR
        const part = Math.min(1, age / duree)
        const [cote, haut, roulis] = TAS[this.rang]!
        const sur = { x: boss.x - face.z * cote, y: boss.y + haut, z: boss.z + face.x * cote }
        // La dernière s'arrache lentement, puis fond sur lui.
        const va = dernier ? part ** 2.2 : 1 - (1 - part) ** 1.5
        this.entre(voiture.ou, de, sur, va)
        voiture.ou.y += Math.sin(Math.PI * va) * 0.8
        pose.tangage = va * (Math.PI * 2 - 0.3 * (this.rang + 1))
        pose.roulis = va * roulis
        pose.cap += dt * (dernier ? 1.2 : 3) * (1 - part)
        // Le recul la repousse.
        const recul = Math.sin((Math.PI / 2) * part) * 1.1
        elle.x = depart.x - poste.devant.x * recul
        elle.z = depart.z - poste.devant.z * recul
        elle.y = depart.y + recul * 0.3
        if (part < 1) break
        jeu.signaler({ nom: 'boss voiture', quoi: 'encaissée', ...voiture.ou })
        if (dernier) this.passer('tombe')
        else {
          this.rang++
          // Son explosion, dans son dos, la jette vers la suivante.
          const suivant = this.poste.elle
          jeu.pouvoirs.eclater(jeu, { x: elle.x, y: elle.y + 0.8, z: elle.z }, { x: 2 * elle.x - suivant.x, y: 2 * elle.y - suivant.y, z: 2 * elle.z - suivant.z })
          this.passer('propulse')
        }
        break
      }
      case 'tombe': {
        const part = Math.min(1, age / 0.6)
        const sous = { x: boss.x - face.x * 6, y: sol, z: boss.z - face.z * 6 }
        this.entre(elle, depart, sous, part)
        elle.y = depart.y + (sol - depart.y) * part ** 2
        // Les trois l'écrasent, et tout saute.
        if (age >= 0.35 && age - dt < 0.35) {
          for (const v of this.voitures) jeu.pouvoirs.eclater(jeu, v.ou, { x: v.ou.x * 2 - boss.x, y: v.ou.y + 4, z: v.ou.z * 2 - boss.z })
          for (const v of this.voitures) this.combat.oublierLaVoiture(v)
        }
        return age >= TOMBE
      }
      case 'ecrasee': {
        const part = Math.min(1, age / 0.35)
        this.entre(elle, depart, { x: depart.x, y: sol, z: depart.z }, part ** 2)
        // La voiture sur elle, puis son explosion la fait voler.
        const [ex, ez] = [-poste.devant.x, -poste.devant.z]
        if (age < 0.75) this.entre(voiture.ou, de, { x: elle.x, y: elle.y + 1.1, z: elle.z }, part)
        else {
          if (age - dt < 0.75) jeu.pouvoirs.eclater(jeu, { x: elle.x, y: elle.y + 0.7, z: elle.z }, { x: elle.x - ez * 8, y: elle.y + 6, z: elle.z + ex * 8 })
          this.entre(voiture.ou, { x: elle.x, y: elle.y + 1.1, z: elle.z }, { x: elle.x - ez * 9, y: elle.y + 6, z: elle.z + ex * 9 }, (age - 0.75) / (ECRASEE - 0.75))
          pose.tangage += dt * 12
        }
        if (age < ECRASEE) break
        for (const v of this.voitures) this.combat.oublierLaVoiture(v)
        return true
      }
    }
    return false
  }

  private rater(jeu: Jeu): void {
    this.reussi = false
    this.passer('ecrasee')
    jeu.signaler({ nom: 'boss voiture', quoi: 'écrasée', ...this.elle })
  }

  private orienter(pose: { cap: number; tangage: number; roulis: number }, cap: number, tangage: number, roulis: number, part: number): void {
    pose.cap += Math.atan2(Math.sin(cap - pose.cap), Math.cos(cap - pose.cap)) * part
    pose.tangage += (tangage - pose.tangage) * part
    pose.roulis += (roulis - pose.roulis) * part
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
