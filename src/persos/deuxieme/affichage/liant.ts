import type * as THREE from 'three'
import { tourEntre, tourner } from '../../../affichage/elan'
import type { Perso } from '../../../affichage/perso'
import { borner, Ressort } from '../../../commun/maths'

/**
 * En combien de temps chaque partie d'elle rejoint le geste suivant, en secondes. Le bassin et les jambes y sont les premiers, puis le dos,
 * puis les bras et la tête, et les mains en dernier : c'est ce retard qui fond un tir dans l'autre.
 */
const DUREES: Readonly<Record<string, number>> = {
  ...{ racine: 0.1, bassin: 0.11, cuisseG: 0.13, cuisseD: 0.13, molletG: 0.14, molletD: 0.14, piedG: 0.15, piedD: 0.15 },
  ...{ dos: 0.15, torse: 0.17, cou: 0.21, tete: 0.24, epauleG: 0.18, epauleD: 0.18, brasG: 0.2, brasD: 0.2, avantbrasG: 0.24, avantbrasD: 0.24, mainG: 0.28, mainD: 0.28 },
}
/** Ceux-là se déplacent aussi. */
const SE_DEPLACENT = ['racine', 'bassin']
/** Un ressort est presque au repos au bout de cette durée-là, en fois sa pulsation. */
const PRESQUE = 4.7
/** Ce qu'un os garde de son élan d'avant, au plus : en radians, puis en mètres, par seconde. */
const [TOURNE, GLISSE] = [14, 4]

/** Un os, ou sa place. Il part avec ce qui sépare sa vitesse de celle du geste suivant : un tour qui continue ne s'emballe pas. */
class Lien {
  private readonly ecart = [new Ressort(), new Ressort(), new Ressort()] as const
  private readonly avant: number[]
  private readonly brut: number[]
  private readonly vitesse = [0, 0, 0]
  private etat: 'libre' | 'part' | 'mesure' | 'suit' = 'libre'
  private neuf = true

  constructor(private readonly valeur: THREE.Quaternion | THREE.Vector3, private readonly tourne: boolean, private readonly duree: number) {
    this.avant = valeur.toArray()
    this.brut = valeur.toArray()
  }

  partir(): void {
    if (!this.neuf) this.etat = 'part'
  }

  avancer(dt: number): void {
    const { ecart, avant, brut, vitesse, valeur, tourne, duree } = this
    valeur.toArray(POSE)
    if (this.etat === 'part') {
      // Là où il serait arrivé sans changer de geste.
      for (let i = 0; i < avant.length; i++) PREVU[i] = avant[i]!
      for (let i = 0; i < 3; i++) TOUR[i] = vitesse[i]! * dt
      this.ajouter(PREVU, TOUR)
      this.mesurer(POSE, PREVU)
      ecart.forEach((ressort, i) => ressort.poser(TOUR[i]!))
      this.etat = 'mesure'
    } else if (this.etat !== 'libre') {
      if (this.etat === 'mesure') {
        this.mesurer(brut, POSE)
        const auPlus = tourne ? TOURNE : GLISSE
        ecart.forEach((ressort, i) => (ressort.vitesse = borner(vitesse[i]! - TOUR[i]! / dt, -auPlus, auPlus)))
        this.etat = 'suit'
      }
      for (const ressort of ecart) ressort.avancer(0, PRESQUE / duree, dt)
      if (ecart.every(({ valeur: reste, vitesse: vite }) => Math.abs(reste) < 1e-4 && Math.abs(vite) < 1e-2)) this.etat = 'libre'
    }
    for (let i = 0; i < brut.length; i++) brut[i] = POSE[i]!
    if (this.etat !== 'libre') {
      ecart.forEach((ressort, i) => (TOUR[i] = ressort.valeur))
      this.ajouter(POSE, TOUR)
      valeur.fromArray(POSE)
    }
    this.mesurer(avant, POSE)
    for (let i = 0; i < 3; i++) vitesse[i] = this.neuf ? 0 : TOUR[i]! / dt
    for (let i = 0; i < avant.length; i++) avant[i] = POSE[i]!
    this.neuf = false
  }

  /** Ce qui mène de l'une à l'autre, dans `TOUR`. */
  private mesurer(de: readonly number[], a: readonly number[]): void {
    if (this.tourne) tourEntre(de, a, TOUR)
    else for (let i = 0; i < 3; i++) TOUR[i] = a[i]! - de[i]!
  }

  private ajouter(pose: number[], de: readonly number[]): void {
    if (this.tourne) tourner(pose, de)
    else for (let i = 0; i < 3; i++) pose[i]! += de[i]!
  }
}

/** D'un tir au suivant, d'un coup à un tir, et d'un tir à sa charge : rien ne casse. Chaque os quitte un geste avec l'élan qu'il avait, et entre dans l'autre à son tour. */
export class Liant {
  private readonly liens: readonly Lien[]

  constructor(perso: Perso) {
    this.liens = Object.entries(DUREES).flatMap(([nom, duree]) => {
      const os = perso.os(nom)
      return [new Lien(os.quaternion, true, duree), ...(SE_DEPLACENT.includes(nom) ? [new Lien(os.position, false, duree)] : [])]
    })
  }

  /** Un autre geste vient d'être choisi, d'un bloc. À appeler avant que sa pose soit écrite. */
  lier(): void {
    for (const lien of this.liens) lien.partir()
  }

  /** À chaque image, juste après la pose de ses gestes, avant ce qui s'y ajoute. */
  avancer(dt: number): void {
    if (dt > 0) for (const lien of this.liens) lien.avancer(dt)
  }
}

const [POSE, PREVU, TOUR]: [number[], number[], number[]] = [[0, 0, 0, 1], [0, 0, 0, 1], [0, 0, 0]]
