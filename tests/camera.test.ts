import { describe, expect, it } from 'vitest'
import { Camera } from '../src/affichage/camera'
import { Vue } from '../src/affichage/vue'
import { angleCourt, borner, hasard } from '../src/commun/maths'
import { PAS } from '../src/simulation/horloge'
import type { Solide } from '../src/simulation/terrain'
import type { Ville } from '../src/ville/elements'
import { salleEssai } from '../src/ville/salle-essai'
import { Robot, terrainVague } from './robots'

const IMAGE = 2 * PAS
const cacheLaVue = ({ element }: Solide) => !element.fin && element.role !== 'invisible'

/** Un robot filmé par la caméra du jeu, à 60 images par seconde. */
class RobotFilme extends Robot {
  readonly vue = new Vue()
  readonly camera = new Camera(this.jeu.terrain)

  constructor(ville: Ville) {
    super(ville)
    this.camera.oeil.aspect = 16 / 9
    this.vue.retenir(this.jeu)
    this.vue.placer(this.jeu, 1)
    this.camera.poser(this.vue, this.reglages)
  }

  /** Une image qui dure `pas` pas de calcul : 2 pour 60 images par seconde. */
  image(pas = 2): void {
    for (let i = 0; i < pas; i++) {
      this.vue.retenir(this.jeu)
      this.pas()
    }
    this.vue.placer(this.jeu, 1)
    this.camera.avancer(this.vue, this.reglages, pas * PAS)
  }

  /** Vrai s'il y a un mur entre sa tête et la caméra. */
  get cache(): boolean {
    const { x, y, z } = this.camera.oeil.position
    const [dx, dy, dz] = [x - this.vue.x, y - this.vue.y - 1.2, z - this.vue.z]
    const loin = Math.hypot(dx, dy, dz)
    return this.jeu.terrain.rayon(this.vue.x, this.vue.y + 1.2, this.vue.z, dx / loin, dy / loin, dz / loin, loin - 0.05, cacheLaVue) !== null
  }
}

describe('la caméra', () => {
  it('garde le perso en vue, même entre les blocs et les murs', () => {
    let images = 0
    let cachees = 0
    for (let numero = 1; numero <= 20; numero++) {
      const robot = new RobotFilme(salleEssai())
      const { camera, vue, jeu } = robot
      const tirage = hasard(numero)
      let voulu = 0
      let tourne = 0
      let suite = 0
      for (let i = 0; i < 60 * 30; i++, images++) {
        // Un joueur : il court devant lui, tourne la caméra, et vise le milieu quand un bord approche.
        if (i % 40 === 0) voulu = (tirage() - 0.5) * 2.4
        const bord = Math.abs(vue.x) > 27 || vue.z < -17 || vue.z > 28
        if (bord) voulu = borner(angleCourt(Math.atan2(-vue.x, 6 - vue.z) - camera.lacet) * 3, -2.5, 2.5)
        tourne += (voulu - tourne) * 0.12
        camera.regarder(tourne * IMAGE, 0)
        jeu.diriger(Math.sin(camera.lacet), Math.cos(camera.lacet))
        if (tirage() < 0.03) jeu.demanderSaut()
        if (tirage() < 0.02) jeu.demanderGlisse()
        jeu.ordres.sautGarde = true
        jeu.ordres.glisseGarde = i % 100 < 40
        robot.image()

        suite = robot.cache ? suite + 1 : 0
        if (robot.cache) cachees++
        expect(suite, `robot ${numero} après ${i} images`).toBeLessThan(40)
      }
    }
    expect(cachees / images).toBeLessThan(0.01)
  })

  it('ne tremble pas : sa vitesse change toujours en douceur', () => {
    const robot = new RobotFilme(terrainVague())
    robot.image()
    const { position } = robot.camera.oeil
    const avant = position.clone()
    const vitesse = position.clone().set(0, 0, 0)
    for (let i = 0; i < 60 * 8; i++) {
      const angle = Math.sin(i / 50) * 1.5
      robot.jeu.diriger(Math.sin(angle), Math.cos(angle))
      if (i % 90 === 60) robot.jeu.demanderSaut()
      if (i % 90 === 0) robot.jeu.demanderGlisse()
      robot.image()
      const nouvelle = position.clone().sub(avant).divideScalar(IMAGE)
      expect(nouvelle.distanceTo(vitesse), `image ${i}`).toBeLessThan(2)
      vitesse.copy(nouvelle)
      avant.copy(position)
    }
  })

  it('garde sa distance en ligne droite, même quand les images arrivent irrégulièrement', () => {
    const robot = new RobotFilme(terrainVague())
    robot.jeu.diriger(0, 1)
    for (let i = 0; i < 60 * 5; i++) robot.image()
    // 4,45 m, plus le recul à pleine vitesse, vus d'un peu plus haut.
    const voulu = (4.45 + 0.085 * 12.2) * Math.cos(0.2)
    const tirage = hasard(4)
    for (let i = 0; i < 200; i++) {
      robot.image(1 + Math.floor(tirage() * 6))
      expect(robot.vue.z - robot.camera.oeil.position.z, `image ${i}`).toBeCloseTo(voulu, 1)
    }
  })

  it('change de cadrage sans changer le sens des commandes', () => {
    const robot = new RobotFilme(terrainVague())
    const { camera } = robot
    camera.cadrage = { tour: Math.PI, hausse: 0, zoom: 0.5, x: 0.2, y: 0 }
    for (let i = 0; i < 120; i++) {
      camera.cadrer(IMAGE)
      robot.image()
    }
    expect(camera.lacet).toBe(0)
    // Il est montré de face, deux fois plus près.
    expect(camera.oeil.position.z).toBeCloseTo(0.5 * 4.45 * Math.cos(0.2), 1)
    camera.passerDerriere(robot.vue.cap)
    expect(camera.lacet).toBe(robot.vue.cap)
  })
})
