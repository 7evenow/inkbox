import * as THREE from 'three'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Loge } from '../../../affichage/loge'
import { materiau } from '../../../affichage/materiau'
import ENCRE from '../../../affichage/nuanceurs/encre.glsl?raw'
import HASARD from '../../../affichage/nuanceurs/hasard.glsl?raw'
import { hasard } from '../../../commun/maths'
import ENCRE_DE_BOUFFEE from './nuanceurs/bouffee-encre.frag.glsl?raw'
import TROUS from './nuanceurs/bouffee-trous.glsl?raw'
import COULEURS_DE_BOUFFEE from './nuanceurs/bouffee.frag.glsl?raw'
import BOUFFEE from './nuanceurs/bouffee.glsl?raw'
import SOMMETS_DE_BOUFFEE from './nuanceurs/bouffee.vert.glsl?raw'
import ENCRE_D_ECLAT from './nuanceurs/eclat-encre.frag.glsl?raw'
import COULEURS_D_ECLAT from './nuanceurs/eclat.frag.glsl?raw'
import ECLAT from './nuanceurs/eclat.glsl?raw'
import SOMMETS_D_ECLAT from './nuanceurs/eclat.vert.glsl?raw'

/** Autant de boules de feu, et autant d'éclats, vivent à la fois. Au-delà, les plus anciens laissent leur place. */
const [BOUFFEES, ECLATS] = [170, 80]
/** Finesse d'une boule. */
const FINESSE = 5
/** Les numéros de leur trait : deux explosions voisines n'ont jamais le même. */
const [PREMIER_NUMERO, NUMEROS] = [100, 40]

export type GenreDEclat = 'étoile' | 'cercle' | 'étincelle'
const GENRES: readonly GenreDEclat[] = ['étoile', 'cercle', 'étincelle']

/** Des formes toutes pareilles, qui naissent, vivent et meurent sur la carte graphique : le jeu n'écrit que leur naissance. */
class Essaim {
  readonly forme = new THREE.InstancedBufferGeometry()
  private readonly attributs: THREE.InstancedBufferAttribute[]
  private suivant = 0
  /** Quand meurt la dernière, au temps du feu. */
  fin = 0

  constructor(
    modele: THREE.BufferGeometry,
    private readonly places: number,
    champs: Readonly<Record<string, number>>,
  ) {
    this.forme.setIndex(modele.index)
    for (const [nom, attribut] of Object.entries(modele.attributes)) this.forme.setAttribute(nom, attribut)
    this.attributs = Object.entries(champs).map(([nom, taille]) => {
      const attribut = new THREE.InstancedBufferAttribute(new Float32Array(places * taille), taille).setUsage(THREE.DynamicDrawUsage)
      this.forme.setAttribute(nom, attribut)
      return attribut
    })
    this.vider()
  }

  vider(): void {
    this.forme.instanceCount = 0
    this.suivant = this.fin = 0
  }

  naitre(fin: number, ...valeurs: readonly (readonly number[])[]): void {
    const place = this.suivant
    this.suivant = (place + 1) % this.places
    this.forme.instanceCount = Math.max(this.forme.instanceCount, place + 1)
    this.fin = Math.max(this.fin, fin)
    this.attributs.forEach((attribut, i) => {
      attribut.set(valeurs[i]!, place * attribut.itemSize)
      attribut.addUpdateRange(place * attribut.itemSize, attribut.itemSize)
      attribut.needsUpdate = true
    })
  }
}

/** Ses boules de feu, et tout ce qui claque autour. */
export class Feu {
  private readonly temps = { uTemps: { value: 0 } }
  private readonly bouffees: Essaim
  private readonly eclats: Essaim
  private readonly tirage = hasard(61)
  private numero = 0

  constructor(loge: Loge) {
    const boule = new THREE.IcosahedronGeometry(1, FINESSE)
    boule.deleteAttribute('uv')
    boule.deleteAttribute('normal')
    this.bouffees = new Essaim(mergeVertices(boule), BOUFFEES, { depart: 3, lancee: 3, vie: 4, nature: 3 })
    loge.ajouter({
      aplats: materiau([BOUFFEE, SOMMETS_DE_BOUFFEE], [BOUFFEE, TROUS, COULEURS_DE_BOUFFEE], { ...this.temps, uSoleil: loge.soleil }),
      encre: materiau([BOUFFEE, SOMMETS_DE_BOUFFEE], [BOUFFEE, TROUS, ENCRE, ENCRE_DE_BOUFFEE], this.temps),
    })(this.bouffees.forme)

    const feuille = new THREE.BufferGeometry()
    feuille.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(12), 3))
    feuille.setAttribute('coin', new THREE.Float32BufferAttribute([-1, -1, 1, -1, 1, 1, -1, 1], 2))
    feuille.setIndex([0, 1, 2, 0, 2, 3])
    this.eclats = new Essaim(feuille, ECLATS, { depart: 3, lancee: 3, vie: 4, genre: 1 })
    const options = { side: THREE.DoubleSide }
    loge.ajouter({
      aplats: materiau(SOMMETS_D_ECLAT, [HASARD, ECLAT, COULEURS_D_ECLAT], this.temps, options),
      encre: materiau(SOMMETS_D_ECLAT, [HASARD, ECLAT, ENCRE, ENCRE_D_ECLAT], this.temps, options),
    })(this.eclats.forme)
  }

  vider(): void {
    this.bouffees.vider()
    this.eclats.vider()
    this.temps.uTemps.value = 0
  }

  avancer(dt: number): void {
    const { uTemps } = this.temps
    uTemps.value += dt
    // Plus rien ne brûle : plus rien à dessiner, et son temps repart de zéro.
    if (uTemps.value > Math.max(this.bouffees.fin, this.eclats.fin)) this.vider()
  }

  /** Une nouvelle explosion : ses boules seront cernées d'un seul trait. */
  allumer(): void {
    this.numero = (this.numero + 3) % NUMEROS
  }

  /** `feu` : de 0, toute en fumée, à 1, toute en flammes. `groupe` : dans la même explosion, un trait sépare deux groupes. `etire` : 1, deux fois plus longue dans le sens où elle part. */
  bouffee(ou: THREE.Vector3, vitesse: THREE.Vector3, duree: number, taille: number, feu: number, groupe = 0, etire = 0): void {
    const debut = this.temps.uTemps.value
    this.bouffees.naitre(debut + duree, ou.toArray(), vitesse.toArray(), [debut, duree, taille, this.tirage()], [feu, PREMIER_NUMERO + ((this.numero + groupe) % NUMEROS), etire])
  }

  /** `sens` : d'une étincelle, sa vitesse. De l'étoile et du cercle, la direction du souffle, de longueur 1. */
  eclat(genre: GenreDEclat, ou: THREE.Vector3, sens: THREE.Vector3, duree: number, taille: number): void {
    const debut = this.temps.uTemps.value
    this.eclats.naitre(debut + duree, ou.toArray(), sens.toArray(), [debut, duree, taille, this.tirage()], [GENRES.indexOf(genre)])
  }
}
