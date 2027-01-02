/** Ce que la vitesse, le poids, le terrain et les autres font à son corps, par-dessus ses gestes. */
import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { CorpsCommun } from '../../src/affichage/corps-commun'
import type { VueDeMannequin } from '../../src/affichage/vue'
import { GestesDuDeuxieme } from '../../src/persos/deuxieme/affichage/gestes'
import { VueDuDeuxieme } from '../../src/persos/deuxieme/affichage/vue'
import { reglagesDeDepart } from '../../src/reglages'
import { filmer, moule } from './filmer'

const DT = 1 / 60
function elle(vivant = 100, regard = 100, terrain = 100) {
  const corps = new CorpsCommun(moule)
  const [gestes, vue, reglages] = [new GestesDuDeuxieme(corps), new VueDuDeuxieme(), reglagesDeDepart()]
  Object.assign(reglages.perso, { vivant, regard, terrain })
  const pas = (n: number) => { for (let i = 0; i < n; i++) gestes.avancer(vue, reglages, DT); corps.place.updateMatrixWorld(true) }
  const ou = (os: string) => corps.os(os).getWorldPosition(new THREE.Vector3())
  const sens = (os: string, x: number, y: number, z: number) => new THREE.Vector3(x, y, z).applyQuaternion(corps.os(os).getWorldQuaternion(new THREE.Quaternion()))
  /** Vers où regarde sa tête, comparé à sa pose sans rien. */
  return { corps, gestes, vue, reglages, pas, ou, sens }
}
const tourne = (regard: number, x: number, z: number) => {
  const [avec, sans] = [elle(100, regard), elle(100, 0)]
  for (const { vue } of [avec, sans]) vue.mannequins = [{ x, y: 0, z, etat: 'garde' } as VueDeMannequin]
  avec.pas(90)
  sans.pas(90)
  const q = avec.corps.os('tete').getWorldQuaternion(new THREE.Quaternion()).multiply(sans.corps.os('tete').getWorldQuaternion(new THREE.Quaternion()).invert())
  return 2 * Math.atan2(q.y, q.w)
}

describe('son corps vit', () => {
  it('sa tête suit un adversaire, du bon côté, sans se dévisser', () => {
    expect(tourne(100, 4, 4)).toBeGreaterThan(0.4)
    expect(tourne(100, -4, 4)).toBeLessThan(-0.4)
    expect(Math.abs(tourne(100, 6, 0.5))).toBeLessThan(1.1)
    expect(Math.abs(tourne(100, 0.5, -5))).toBeLessThan(0.05)
  })

  it('une grosse chute plie ses genoux plus qu’une petite, et ses pieds restent au sol', () => {
    const bas = (choc: number, vivant = 100) => {
      const une = elle(vivant)
      une.pas(60)
      une.gestes.reagir({ nom: 'reception', choc, amortie: false, aSaFacon: false } as never, une.vue)
      let [bassin, pied] = [Infinity, Infinity]
      for (let i = 0; i < 40; i++) {
        une.pas(1)
        bassin = Math.min(bassin, une.ou('bassin').y)
        pied = Math.min(pied, une.ou('pointeG').y, une.ou('pointeD').y)
      }
      return { bassin, pied }
    }
    const [petite, grosse, sans] = [bas(8), bas(20), bas(20, 0)]
    expect(petite.bassin - grosse.bassin).toBeGreaterThan(0.06)
    expect(sans.bassin - grosse.bassin).toBeGreaterThan(0.06)
    expect(grosse.pied).toBeGreaterThan(sans.pied - 0.01)
  })

  it('à pleine vitesse, son buste se couche un peu ; en virage, sa tête reste plus droite que son corps', () => {
    const penche = (vivant: number) => {
      const une = elle(vivant)
      une.vue.vz = une.vue.vitesse = 12.2
      une.vue.force = 1
      une.pas(120)
      let somme = 0
      for (let i = 0; i < 60; i++) {
        une.pas(1)
        somme += une.ou('tete').z - une.ou('bassin').z
      }
      return somme / 60
    }
    const de = penche(100) - penche(0)
    expect(de).toBeGreaterThan(0.01)
    expect(de).toBeLessThan(0.08)
  })

  it('sur une marche, chaque pied se pose à sa hauteur', () => {
    const une = elle()
    // Le sol est 20 cm plus haut sous sa gauche.
    une.vue.solSous = (x) => (x > 0 ? 0.2 : 0)
    const plat = elle()
    plat.vue.solSous = () => 0
    une.pas(90)
    plat.pas(90)
    expect(une.ou('piedG').y - plat.ou('piedG').y).toBeCloseTo(0.2, 1)
    expect(Math.abs(une.ou('piedD').y - plat.ou('piedD').y)).toBeLessThan(0.02)
  })

  it('dans une pente, ses pieds la suivent', () => {
    const une = elle()
    const plat = elle()
    plat.vue.solSous = () => 0
    une.vue.solSous = (_, z) => z * 0.35
    une.pas(90)
    plat.pas(90)
    // Sa pointe monte avec la pente.
    const monte = (qui: ReturnType<typeof elle>) => qui.ou('pointeG').y - qui.ou('piedG').y
    expect(monte(une)).toBeGreaterThan(monte(plat) + 0.02)
  })

  it('en longeant un mur, sa main le frôle ; loin du mur, ou sans le réglage, non', () => {
    const main = (loin: number, frole: number) => {
      const une = elle()
      Object.assign(une.reglages.perso, { frole })
      une.vue.vz = une.vue.vitesse = 1.6
      une.vue.force = 1
      // Le mur est à sa gauche, tourné vers elle.
      une.vue.murProche = { x: loin, z: 0, nx: -1, nz: 0 }
      une.pas(90)
      return une.ou('mainG')
    }
    expect(main(0.5, 100).x).toBeGreaterThan(0.36)
    expect(main(0.5, 100).x).toBeLessThan(0.5)
    expect(main(0.5, 100).y).toBeGreaterThan(main(0.5, 0).y + 0.05)
    expect(main(0.8, 100).distanceTo(main(0.8, 0))).toBeLessThan(0.02)
  })

  it('en courant, sa main frôle encore le mur à sa croisière, et le lâche à mesure qu’elle se lance', () => {
    const main = (vitesse: number) => {
      const une = elle()
      une.gestes.temoins.actif = true
      une.vue.vz = une.vue.vitesse = vitesse
      une.vue.force = 1
      une.vue.murProche = { x: 0.5, z: 0, nx: -1, nz: 0 }
      une.pas(90)
      return une.gestes.temoins.tous.get('Main sur le mur')!.part
    }
    expect(main(6)).toBeGreaterThan(0.9)
    expect(main(9.9)).toBeGreaterThan(0.05)
    expect(main(9.9)).toBeLessThan(0.4)
  })

  it('à zéro, il ne reste que ses gestes', () => {
    const [sans, sansNon] = [filmer(1.5, (r) => r.jeu.diriger(0, 1), { regler: (_, r) => Object.assign(r.reglages.perso, { vivant: 0, regard: 0, terrain: 0 }) }), filmer(1.5, (r) => r.jeu.diriger(0, 1))]
    expect(sans.at(-1)!.elle.tete.distanceTo(sansNon.at(-1)!.elle.tete)).toBeGreaterThan(0.002)
  })
})
