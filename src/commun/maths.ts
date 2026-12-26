/** Petites fonctions partagées. Aucune ne dépend de l'écran ni de three.js. */

export const borner = (valeur: number, min: number, max: number): number =>
  valeur < min ? min : valeur > max ? max : valeur

export const melanger = (a: number, b: number, part: number): number => a + (b - a) * part

/** 0 avant `debut`, 1 après `fin`, une pente douce entre les deux. */
export const palier = (debut: number, fin: number, valeur: number): number => {
  const t = borner((valeur - debut) / (fin - debut), 0, 1)
  return t * t * (3 - 2 * t)
}

/** Avance vers un but d'un pas limité, sans jamais le dépasser. */
export const approcher = (valeur: number, but: number, pas: number): number =>
  valeur < but ? Math.min(valeur + pas, but) : Math.max(valeur - pas, but)

/** Rejoint un but en douceur. Le résultat ne dépend pas du nombre d'images par seconde. */
export const lisser = (valeur: number, but: number, vitesse: number, dt: number): number =>
  but + (valeur - but) * Math.exp(-vitesse * dt)

/** Ramène un angle entre -π et π. */
export const angleCourt = (angle: number): number => {
  const tour = Math.PI * 2
  const reste = (((angle + Math.PI) % tour) + tour) % tour
  return reste - Math.PI
}

export const enRadians = (degres: number): number => (degres * Math.PI) / 180
export const enDegres = (radians: number): number => (radians * 180) / Math.PI

/**
 * Ressort sans rebond : il rattrape son but au plus vite sans le dépasser.
 * La solution est exacte, donc identique à 30 comme à 144 images par seconde.
 */
export class Ressort {
  vitesse = 0

  constructor(public valeur = 0) {}

  /**
   * `but` : là où il faudrait être à la fin du pas.
   * `vitesseBut` : la vitesse propre du but, pour le suivre sans traîner derrière lui.
   */
  avancer(but: number, pulsation: number, dt: number, vitesseBut = 0): number {
    const ecart = this.valeur - (but - vitesseBut * dt)
    const elan = this.vitesse - vitesseBut + pulsation * ecart
    const reste = Math.exp(-pulsation * dt)
    this.valeur = but + (ecart + elan * dt) * reste
    this.vitesse = vitesseBut + (elan - pulsation * (ecart + elan * dt)) * reste
    return this.valeur
  }

  poser(valeur: number, vitesse = 0): void {
    this.valeur = valeur
    this.vitesse = vitesse
  }
}

/** Suite de nombres au hasard, toujours la même pour un même numéro. */
export function hasard(numero: number): () => number {
  let etat = numero >>> 0
  return () => {
    etat = (etat + 0x6d2b79f5) >>> 0
    let t = etat
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Garde la réponse faite pour chaque objet : ce qui se déduit d'un plan qui ne change pas ne se calcule qu'une fois. */
export function retenir<Q extends object, R>(calculer: (question: Q) => R): (question: Q) => R {
  const reponses = new WeakMap<Q, R>()
  return (question) => {
    if (!reponses.has(question)) reponses.set(question, calculer(question))
    return reponses.get(question)!
  }
}
