import { describe, expect, it } from 'vitest'
import { hasard } from '../../src/commun/maths'
import { ConsignesDuDeuxieme } from '../../src/persos/deuxieme/affichage/consignes'
import { MiseEnScene } from '../../src/persos/deuxieme/affichage/mise-en-scene'
import { VueDuDeuxieme } from '../../src/persos/deuxieme/affichage/vue'
import type { Attaque } from '../../src/persos/deuxieme/simulation/combat/coups'
import { SCENES } from '../../src/persos/deuxieme/simulation/combat/jauge'
import type { Solide, Terrain } from '../../src/simulation/terrain'
import { salleEssai } from '../../src/ville/salle-essai'
import { IMAGE, Tournage } from '../tournage'
import { Robot } from './robots'

const TOUTES = (['poings', 'pieds'] satisfies Attaque[]).flatMap((avec) => SCENES[avec].map((_, laquelle) => ({ avec, laquelle })))
const massif = ({ element: { fin, role } }: Solide) => !fin && role !== 'invisible' && role !== 'limite'

/** Rien entre ces deux points. */
function seVoient(terrain: Terrain, a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }): boolean {
  const [dx, dy, dz] = [b.x - a.x, b.y - a.y, b.z - a.z]
  const loin = Math.hypot(dx, dy, dz)
  return loin < 0.05 || !terrain.rayon(a.x, a.y, a.z, dx / loin, dy / loin, dz / loin, loin - 0.02, massif)
}

describe('la caméra de ses coups de grâce', () => {
  it('dans les ruelles et contre les murs, elle se place là où on les voit tous les deux', () => {
    const { rues: _, metro: __, ...ville } = salleEssai()
    const robot = new Robot({ ...ville, mannequins: [{ x: 0, y: 0, z: 0, cap: 0 }] })
    const { jeu, corps } = robot
    const { terrain } = jeu
    const lui = jeu.adversaires.mannequins[0]!
    Object.assign(robot.reglages.adversaires, { attaque: 0, parade: 0 })
    const tirage = hasard(9)
    let [scenes, images, cachees] = [0, 0, 0]
    while (scenes < 90) {
      // Une place au pied d'un mur du quartier de nuit, avec quelqu'un devant elle.
      const [x, z, cap, loin] = [-150 + tirage() * 80, 15 + tirage() * 80, tirage() * 2 * Math.PI, 1.5 + tirage()]
      const la = { x: x + Math.sin(cap) * loin, z: z + Math.cos(cap) * loin }
      const [sol, solDeLui] = [terrain.sol(x, z, 0.3, 3)?.hauteur, terrain.sol(la.x, la.z, 0.3, 3)?.hauteur]
      if (sol === undefined || solDeLui === undefined || Math.abs(sol - solDeLui) > 0.2 || terrain.plafond(x, z, 0.4, sol + 0.3) < sol + 2.2) continue
      if (terrain.mur(x, z, 0.4, sol + 0.5, sol + 1.8) || terrain.mur(la.x, la.z, 0.4, sol + 0.5, sol + 1.8) || !seVoient(terrain, { x, y: sol + 1, z }, { ...la, y: sol + 1 })) continue
      const murs = Array.from({ length: 12 }, (_, i) => terrain.rayon(la.x, sol + 1, la.z, Math.sin(i / 2), 0, Math.cos(i / 2), 4))
      if (!murs.some((mur) => mur)) continue

      lui.revenir()
      Object.assign(lui, { ...la, y: solDeLui, cap: cap + Math.PI, vx: 0, vy: 0, vz: 0, enPlace: false })
      corps.placer(x, sol, z, cap)
      corps.vx = corps.vy = corps.vz = 0
      jeu.diriger(0, 0)
      jeu.regarder(cap, 0)
      const { avec, laquelle } = TOUTES[scenes % TOUTES.length]!
      const { jauge } = jeu.pouvoirs.combat
      Object.assign(jauge, { part: 1, avec, tour: { poings: laquelle, pieds: laquelle } })
      robot.relever()
      const vue = new VueDuDeuxieme()
      const film = new Tournage(robot, vue, new ConsignesDuDeuxieme())
      const scene = new MiseEnScene(terrain)
      if (!jeu.presser('finisher')) continue
      scenes++
      for (let i = 0; i < 300 && jauge.scene; i++) {
        film.image()
        for (const evenement of robot.relever()) scene.reagir(evenement, vue)
        scene.filmer(film.camera.oeil, vue, false, IMAGE)
        const ici = film.camera.oeil.position
        images++
        if ([vue, vue.mannequins[0]!].some((qui) => !seVoient(terrain, { x: qui.x, y: qui.y + 1.1, z: qui.z }, ici))) cachees++
      }
    }
    expect(images).toBeGreaterThan(5000)
    expect(cachees / images).toBeLessThan(0.012)
  })
})
