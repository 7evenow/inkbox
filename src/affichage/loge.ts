import * as THREE from 'three'
import type { Eclat, Eclats, Onde } from './eclats'
import { materiau, type Uniformes } from './materiau'
import CORPS_ENCRE from './nuanceurs/corps-encre.glsl?raw'
import CORPS from './nuanceurs/corps.glsl?raw'
import ENCRE from './nuanceurs/encre.glsl?raw'
import OMBRE from './nuanceurs/ombre.glsl?raw'
import type { Reflechi } from './heros/miroir'
import LUMIERE from './nuanceurs/lumiere.glsl?raw'
import SQUELETTE from './nuanceurs/squelette.glsl?raw'
import type { Perso } from './perso'

/** Ordre de dessin : les peintures se posent sur les murs, les motifs sur le perso, puis le ciel remplit ce qui reste. Les lueurs se posent sur tout. */
export const ORDRE = { peinture: 1, motif: 2, ciel: 3, grillage: 4, lueur: 5 }

/** Pour les ombres, seule la distance compte. Les ombres douces la lisent pour savoir ce qui cache, et de loin ou de près. */
export const SANS_COULEUR = `${OMBRE}void main() { noter(); }`
export const OPTIONS_OMBRE: THREE.ShaderMaterialParameters = { polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 4 }
export const FORME_SEULE = 'void main() { gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.); }'

/** Vrai si ses sommets changent de place d'une image à l'autre. */
const estVive = (forme: THREE.BufferGeometry | null): boolean => {
  const place = forme?.getAttribute('position')
  return place instanceof THREE.BufferAttribute && place.usage === THREE.DynamicDrawUsage
}

/** Un objet se dessine deux fois : ses aplats de couleur, et les données de son trait. */
export interface DeuxPasses {
  aplats: THREE.Material
  encre: THREE.Material
}

/** Ce que toutes les loges partagent : les scènes où l'on dessine, la lumière, et de quoi peindre comme le décor. */
export interface Plateau {
  /** Les aplats de couleur, les données du trait, et ce qui a une ombre nette. */
  readonly image: THREE.Scene
  readonly encre: THREE.Scene
  readonly ombre: THREE.Scene
  readonly lumiere: Uniformes
  readonly decor: DeuxPasses
  /** Le matériau de toutes les ombres simples : en changer à chaque objet coûterait plus que les dessiner. */
  readonly noir: THREE.Material
  /** Les objets des effets : ils sont toujours là, et vides presque tout le temps. */
  readonly effets: Set<THREE.Mesh>
  readonly eclats: Eclats
  /** Tous ceux qui sont dans la ville. */
  readonly persos: Set<Perso>
  /** Leurs corps, que le sol mouillé reflète. */
  readonly reflechis: Set<Reflechi>
  /** Quelqu'un va partir d'un coup vers là : la ville s'y prépare. */
  readonly preparer: (x: number, z: number) => void
  /** Rend un matériau qui ne sert plus. */
  readonly rendre: (materiau: THREE.Material) => void
}

/**
 * La place de quelqu'un dans l'image, avec tout ce qu'il y pose : son corps, ses effets.
 * Chaque perso a la sienne, et la quitte en la fermant : il ne laisse rien derrière lui.
 */
export class Loge {
  private readonly objets: THREE.Mesh<THREE.BufferGeometry, THREE.Material>[] = []
  private readonly habitants: Perso[] = []
  private readonly reflets: Reflechi[] = []

  constructor(private readonly plateau: Plateau) {}

  /** Ajoute un objet, dessiné comme le décor si rien n'est précisé, avec une `ombre` s'il le demande, à son `ordre`. Renvoie de quoi changer sa forme, ou le cacher avec `null`. */
  ajouter({ aplats, encre, ombre = false, ordre = 0 }: DeuxPasses & { ombre?: boolean; ordre?: number } = this.plateau.decor): (forme: THREE.BufferGeometry | null) => void {
    const { plateau } = this
    const objets = [
      { scene: plateau.image, matiere: aplats },
      { scene: plateau.encre, matiere: encre },
      ...(ombre ? [{ scene: plateau.ombre, matiere: plateau.noir }] : []),
    ].map(({ scene, matiere }) => {
      const objet = new THREE.Mesh(new THREE.BufferGeometry(), matiere)
      objet.frustumCulled = false
      objet.visible = false
      objet.renderOrder = ordre
      plateau.effets.add(objet)
      return this.poser(scene, objet)
    })
    return (forme) => {
      objets[0]!.geometry.dispose()
      for (const objet of objets) {
        objet.visible = forme !== null
        if (forme) objet.geometry = forme
      }
    }
  }

  /** Un de ses effets éclaire ce qui l'entoure, le temps de cette image : à redemander à la suivante. */
  luire(eclat: Eclat): void {
    this.plateau.eclats.allumer(eclat)
  }

  /** Il va filer d'un coup jusque-là, plus vite que la ville ne se construit : elle s'y prépare. */
  preparer(x: number, z: number): void {
    this.plateau.preparer(x, z)
  }

  /** Un gros pouvoir plonge la ville dans la pénombre, de 0 à 1, le temps de cette image. */
  assombrir(force: number): void {
    this.plateau.eclats.assombrir(force)
  }

  /** Un de ses effets tord l'air autour de lui, le temps de cette image. */
  onder(onde: Onde): void {
    this.plateau.eclats.ondes.push(onde)
  }

  /** La direction du soleil, pour ce qui se colorie à sa façon. */
  get soleil(): THREE.IUniform {
    return this.plateau.lumiere.uSoleil!
  }

  /** Pose un objet qui se déplace, dessiné comme le décor, avec son ombre. Renvoie ses images, une par passe : elles bougent ensemble. */
  porter(forme: THREE.BufferGeometry | null): THREE.Mesh<THREE.BufferGeometry, THREE.Material>[] {
    const { image, encre, ombre, decor, noir } = this.plateau
    return ([[image, decor.aplats], [encre, decor.encre], [ombre, noir]] as const).map(([scene, matiere]) => {
      const objet = new THREE.Mesh(forme ?? new THREE.BufferGeometry(), matiere)
      // Hors du champ, ou loin d'une lampe, il ne se dessine pas. Mais une forme dont les sommets bougent n'a pas d'étendue connue.
      objet.frustumCulled = !estVive(forme)
      return this.poser(scene, objet)
    })
  }

  /** Fait entrer quelqu'un dans la ville. Renvoie de quoi le cacher, lui donner une forme plus simple, ou lui retirer son ombre, quand il est loin. */
  habiter(perso: Perso): (visible: boolean, forme?: THREE.BufferGeometry, ombre?: boolean) => void {
    const { plateau } = this
    plateau.persos.add(perso)
    this.habitants.push(perso)
    const { nuanceurs, uniformes, moule: { couleurs } } = perso
    const defines = { MATIERES: couleurs.uClair.value.length }
    const deuxFaces = { defines, side: THREE.DoubleSide }
    const eclaires = { ...plateau.lumiere, ...couleurs, ...uniformes }
    const [sommets, tons] = [[SQUELETTE, ...nuanceurs.sommets], [LUMIERE, CORPS, ...nuanceurs.aplats]]
    const aplats = materiau(sommets, tons, eclaires, deuxFaces)
    // Un motif est posé sur une pièce : ses nuanceurs le tirent vers la caméra pour qu'il ne s'y enfonce pas.
    const aplatsMotifs = materiau(sommets, tons, eclaires, { ...deuxFaces, depthWrite: false, ...nuanceurs.motifs, defines: { ...defines, ...nuanceurs.motifs.defines, POSE: 1 } })
    const traits = materiau(sommets, [ENCRE, CORPS_ENCRE, ...nuanceurs.trait], { ...couleurs, ...uniformes, uAuRepos: { value: perso.moule.auRepos } }, deuxFaces)
    const ombre = materiau(sommets, ['in vec3 vPosition;', OMBRE, ...nuanceurs.ombre], uniformes, { ...OPTIONS_OMBRE, ...deuxFaces })

    const pleins = this.poser(plateau.image, perso.objet(perso.pleins, aplats))
    const motifs = this.poser(plateau.image, perso.objet(perso.motifs, aplatsMotifs))
    motifs.renderOrder = ORDRE.motif
    const trace = this.poser(plateau.encre, perso.objet(perso.pleins, traits))
    const projete = this.poser(plateau.ombre, perso.objet(perso.pleins, ombre))
    const reflechi = { perso, pleins, motifs }
    plateau.reflechis.add(reflechi)
    this.reflets.push(reflechi)
    return (visible, forme = perso.pleins, avecOmbre = visible) => {
      perso.visible = visible
      for (const objet of [pleins, motifs, trace]) objet.visible = visible
      projete.visible = avecOmbre
      for (const objet of [pleins, trace, projete]) objet.geometry = forme
    }
  }

  /** Retire de l'image tout ce qui a été posé ici, et en rend la mémoire. */
  fermer(): void {
    const { lumiere, decor, noir, effets, rendre } = this.plateau
    const partages = new Set(Object.values(lumiere))
    for (const objet of this.objets) {
      const { geometry, material } = objet
      objet.removeFromParent()
      effets.delete(objet)
      geometry.dispose()
      if (objet instanceof THREE.SkinnedMesh) objet.skeleton.dispose()
      // Le décor et la lumière sont à tout le monde. Le reste est à lui, avec les images qu'il a peintes pour ses effets.
      if (!(material instanceof THREE.ShaderMaterial) || material === decor.aplats || material === decor.encre || material === noir) continue
      for (const uniforme of Object.values(material.uniforms)) if (!partages.has(uniforme) && uniforme.value instanceof THREE.Texture && !uniforme.value.userData.aTous) uniforme.value.dispose()
      rendre(material)
    }
    this.objets.length = 0
    for (const perso of this.habitants) this.plateau.persos.delete(perso)
    this.habitants.length = 0
    for (const reflechi of this.reflets) this.plateau.reflechis.delete(reflechi)
    this.reflets.length = 0
  }

  private poser<T extends THREE.Mesh<THREE.BufferGeometry, THREE.Material>>(scene: THREE.Scene, objet: T): T {
    scene.add(objet)
    this.objets.push(objet)
    return objet
  }
}
