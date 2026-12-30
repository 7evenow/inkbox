import * as THREE from 'three'
import type { Perso } from '../../src/affichage/perso'
import { EN_TOILE, type Releve, Toile } from '../../src/affichage/toile'

/** Pour la page d'essai : les deux pans et leur maille à l'écran. Dans le jeu, c'est `src/affichage/corps-commun.ts` qui les dessine. `maille` remplace celle du modèle, qui suivait des os. */
export class Toiles {
  readonly maille: THREE.Mesh
  /** À quelle vitesse l'air arrive, en plus de ce que le corps fait lui-même : pour un perso qui court sur place. */
  readonly vent = new THREE.Vector3()
  souplesse = EN_TOILE
  private readonly deux: Toile[]
  private readonly lien: Int32Array
  private readonly retour: Float32Array
  private readonly modele: THREE.Object3D
  private readonly bassin: THREE.Object3D
  private pose = false
  private readonly ou = new THREE.Vector3()

  constructor(perso: Perso, pixel: number) {
    let trouve: THREE.Mesh | undefined, texte = ''
    perso.modele.traverse((o) => {
      if (o.userData['toile']) texte = o.userData['toile'] as string
      if ((o as THREE.Mesh).isMesh && (o.userData['toile'] || o.parent?.userData['toile'])) trouve = o as THREE.Mesh
    })
    const lu = JSON.parse(texte) as Releve, modele = this.modele = perso.modele, bassin = this.bassin = perso.os('bassin')
    const repos = ([a, d, h]: readonly number[]): THREE.Vector3 => new THREE.Vector3(a, h, d).multiplyScalar(pixel).applyMatrix4(modele.matrixWorld)
    this.deux = ([1, -1] as const).map((cote) => {
      const os = lu.os.map((n) => perso.os(cote === 1 ? n : n.replace(/G$/, '_').replace(/D$/, 'G').replace(/_$/, 'D')))
      return new Toile(lu, cote, os, bassin, repos, pixel)
    })
    // Chaque point de la maille retrouve le sien dans le tissu fin.
    const vieille = trouve!, geo = vieille.geometry, pos = geo.attributes['position']!, total = lu.fils * lu.long
    this.lien = new Int32Array(pos.count)
    this.retour = new Float32Array(pos.count)
    const nor = geo.attributes['normal']!
    for (const t of this.deux) { t.poser(); }
    const fins = [1, -1].map((cote) => Array.from({ length: total }, (_, k) => [lu.grille[k * 3]! * cote * pixel, lu.grille[k * 3 + 2]! * pixel, lu.grille[k * 3 + 1]! * pixel]))
    const normale = (cote: number, k: number): THREE.Vector3 => {
      const f = fins[cote]!, i = Math.floor(k / lu.long), j = k % lu.long, a = Math.max(0, i - 1), b = Math.min(lu.fils - 1, i + 1), c = Math.max(0, j - 1), d = Math.min(lu.long - 1, j + 1)
      const u = new THREE.Vector3().fromArray(f[b * lu.long + j]!).sub(new THREE.Vector3().fromArray(f[a * lu.long + j]!)), w = new THREE.Vector3().fromArray(f[i * lu.long + d]!).sub(new THREE.Vector3().fromArray(f[i * lu.long + c]!))
      return u.cross(w)
    }
    for (let k = 0; k < pos.count; k++) {
      const cote = pos.getX(k) > 0 ? 0 : 1, f = fins[cote]!
      let mieux = 0, d = Infinity
      for (let q = 0; q < total; q++) { const e = (f[q]![0]! - pos.getX(k)) ** 2 + (f[q]![1]! - pos.getY(k)) ** 2 + (f[q]![2]! - pos.getZ(k)) ** 2; if (e < d) { d = e; mieux = q } }
      this.lien[k] = cote * total + mieux
      this.retour[k] = Math.sign(normale(cote, mieux).dot(ici.fromBufferAttribute(nor, k))) || 1
    }
    const neuve = new THREE.BufferGeometry()
    neuve.setIndex(geo.index)
    for (const n of ['uv', 'uv1']) if (geo.attributes[n]) neuve.setAttribute(n, geo.attributes[n])
    neuve.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos.count * 3), 3).setUsage(THREE.DynamicDrawUsage))
    neuve.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(pos.count * 3), 3).setUsage(THREE.DynamicDrawUsage))
    neuve.setAttribute('aHaut', new THREE.BufferAttribute(Float32Array.from({ length: pos.count }, (_, k) => pos.getY(k)), 1))      // sa hauteur au repos, pour la matière (`devant`)
    this.maille = new THREE.Mesh(neuve, vieille.material)
    this.maille.name = 'Pans2_toile'
    this.maille.frustumCulled = false
    modele.add(this.maille)
  }

  oublier(): void { this.pose = false }

  avancer(dt: number): void {
    const la = this.bassin.getWorldPosition(ici)
    if (!this.pose || la.distanceTo(this.ou) > 2) {
      for (const t of this.deux) { t.poser(); for (let i = 0; i < 40; i++) t.avancer(1 / 60, this.souplesse, this.vent) }
      this.pose = true
    }
    this.ou.copy(this.bassin.getWorldPosition(ici))
    if (dt > 0) for (const t of this.deux) t.avancer(Math.min(dt, 0.05), this.souplesse, this.vent)
    const [p, n] = ['position', 'normal'].map((q) => this.maille.geometry.attributes[q] as THREE.BufferAttribute) as [THREE.BufferAttribute, THREE.BufferAttribute]
    for (const t of this.deux) t.tisser()
    retourne.copy(this.modele.matrixWorld).invert()
    const total = this.deux[0]!.fin.length / 3
    for (let k = 0; k < this.lien.length; k++) {
      const l = this.lien[k]!, t = this.deux[l < total ? 0 : 1]!, q = (l % total) * 3
      ici.fromArray(t.fin, q).applyMatrix4(retourne).toArray(p.array, k * 3)
      ici.fromArray(t.normales, q).multiplyScalar(this.retour[k]!).transformDirection(retourne).toArray(n.array, k * 3)
    }
    p.needsUpdate = n.needsUpdate = true
  }
}

const ici = new THREE.Vector3()
const retourne = new THREE.Matrix4()
