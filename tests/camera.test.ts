import { describe, expect, it } from 'vitest'
import { Camera } from '../src/affichage/camera'
import { angleCourt, borner, hasard } from '../src/commun/maths'
import { ConsignesDuPremier } from '../src/persos/premier/affichage/consignes'
import { VueDuPremier } from '../src/persos/premier/affichage/vue'
import { PAS } from '../src/simulation/horloge'
import type { Solide } from '../src/simulation/terrain'
import type { Element, Ville } from '../src/ville/elements'
import { salleEssai } from '../src/ville/salle-essai'
import { faireLaBoucle } from './boucle'
import { Robot, terrainVague } from './robots'

const IMAGE = 2 * PAS
const cacheLaVue = ({ element: { fin, role } }: Solide) => !fin && role !== 'invisible' && role !== 'limite'

/** Un robot filmé par la caméra du jeu, à 60 images par seconde. */
class RobotFilme extends Robot {
  readonly vue = new VueDuPremier()
  readonly consignes = new ConsignesDuPremier()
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
    this.camera.avancer(this.vue, this.reglages, this.consignes, pas * PAS)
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
        const bord = Math.abs(vue.x) > 27 || vue.z < -17 || vue.z > 53
        if (bord) voulu = borner(angleCourt(Math.atan2(-vue.x, 18 - vue.z) - camera.lacet) * 3, -2.5, 2.5)
        tourne += (voulu - tourne) * 0.12
        camera.regarder(tourne * IMAGE, 0)
        jeu.diriger(Math.sin(camera.lacet), Math.cos(camera.lacet))
        if (tirage() < 0.03) jeu.presser('saut')
        if (tirage() < 0.02) jeu.presser('glisse')
        jeu.ordres.sautGarde = true
        jeu.ordres.glisseGarde = i % 100 < 40
        robot.image()

        suite = robot.cache ? suite + 1 : 0
        if (robot.cache) cachees++
        expect(suite, `robot ${numero} après ${i} images`).toBeLessThan(20)
      }
    }
    expect(cachees / images).toBeLessThan(0.005)
  }, 30_000)

  it('suit la boucle d’obstacles sans secousse', () => {
    class RobotSuivi extends RobotFilme {
      private aFilmer = false
      private readonly avant = this.camera.oeil.position.clone()
      private readonly vitesse = this.avant.clone().set(0, 0, 0)

      override pas(): void {
        this.vue.retenir(this.jeu)
        super.pas()
        this.aFilmer = !this.aFilmer
        if (this.aFilmer) return
        this.vue.placer(this.jeu, 1)
        this.camera.avancer(this.vue, this.reglages, this.consignes, IMAGE)
        const { position } = this.camera.oeil
        const vitesse = position.clone().sub(this.avant).divideScalar(IMAGE)
        // La première seconde, elle se met en place.
        if (this.jeu.temps > 1) expect(vitesse.distanceTo(this.vitesse), `${this.jeu.mouvement} à ${this.jeu.temps.toFixed(2)} s`).toBeLessThan(6)
        this.vitesse.copy(vitesse)
        this.avant.copy(position)
      }
    }
    faireLaBoucle(new RobotSuivi(salleEssai()), 1)
  })

  it('le long d’un mur, garde ses distances même quand le joueur tourne un peu la vue vers l’extérieur', () => {
    for (const degres of [-20, 3, 10, 20, 30]) {
      const robot = new RobotFilme(terrainVague({ forme: 'boite', x: 2, y: 0, z: 50, largeur: 2, hauteur: 8, profondeur: 200, matiere: 'mur' }))
      robot.reglages.camera.retour = 0
      robot.corps.placer(0.3, 0, 0, 0)
      robot.corps.vz = 11
      robot.jeu.diriger(0.2, 1)
      robot.jeu.presser('saut')
      robot.jeu.ordres.sautGarde = true
      robot.camera.lacet = (-degres / 180) * Math.PI
      for (let i = 0; i < 60; i++) robot.image()
      expect(robot.jeu.mouvement).toBe('course murale')
      const { position } = robot.camera.oeil
      expect(Math.hypot(position.x - robot.vue.x, position.z - robot.vue.z), `${degres}°`).toBeGreaterThan(4.5)
      // La vue, elle, tourne exactement comme le joueur le demande.
      const devant = robot.camera.oeil.getWorldDirection(position.clone())
      expect(Math.atan2(devant.x, devant.z)).toBeCloseTo(robot.camera.lacet, 3)
    }
  })

  it('regard levé, ne passe pas sous le sol quand il retombe', () => {
    const robot = new RobotFilme(terrainVague())
    const { camera, jeu } = robot
    jeu.diriger(0, 1)
    jeu.ordres.sautGarde = true
    let plusBas = Infinity
    for (let i = 0; i < 400; i++) {
      camera.regarder(0, -1)
      // Un saut, puis un second en l'air : il retombe de plus de trois mètres.
      if (i % 80 === 0 || i % 80 === 25) jeu.presser('saut')
      robot.image()
      plusBas = Math.min(plusBas, camera.oeil.position.y)
    }
    expect(plusBas).toBeGreaterThan(0.03)
  })

  it('ne se balance pas avec lui, pendu à une barre', () => {
    const robot = new RobotFilme(terrainVague({ forme: 'barre', x: 0, y: 3, z: 6, longueur: 6, rayon: 0.05, matiere: 'encre' }))
    robot.jeu.diriger(0, 1)
    robot.corps.vz = 9
    robot.jusqua(() => robot.corps.z > 2.6)
    robot.jeu.presser('saut')
    robot.jeu.ordres.sautGarde = true
    robot.jusqua(() => robot.jeu.mouvement === 'barre')
    for (let i = 0; i < 60 * 3; i++) robot.image()
    const avant = robot.camera.oeil.position.clone()
    for (let i = 0; i < 60; i++) {
      robot.image()
      expect(robot.camera.oeil.position.distanceTo(avant)).toBeLessThan(0.1)
    }
    expect(robot.jeu.mouvement).toBe('barre')
  })

  it('propulsé par un bord, il la distance d’abord, puis elle vient plus près, et voit plus large', () => {
    const robot = new RobotFilme(terrainVague({ forme: 'boite', x: 0, y: 0, z: 22, largeur: 20, hauteur: 9, profondeur: 20, matiere: 'mur' }))
    const { camera, corps, jeu, vue } = robot
    corps.vz = 8
    jeu.diriger(0, 1)
    jeu.regarder(0, 0.55)
    jeu.presser('fouet')
    robot.jusqua(() => jeu.mouvement === 'catapulte', 2)
    const suivre = (jusque: () => boolean) => {
      const vues: { loin: number; champ: number }[] = []
      for (let i = 0; i < 180 && !jusque(); i++) {
        robot.image()
        vues.push({ loin: camera.oeil.position.distanceTo({ x: vue.x, y: vue.y + 1, z: vue.z }), champ: camera.oeil.fov })
      }
      return vues
    }
    suivre(() => jeu.pouvoirs.fouet.reste < 0.2)
    jeu.presser('saut')
    const avant = suivre(() => jeu.mouvement === 'fusée').at(-1)!
    const pendant = suivre(() => jeu.mouvement !== 'fusée' || jeu.depuisDebut > 0.6)
    expect(Math.max(...pendant.map(({ loin }) => loin))).toBeGreaterThan(avant.loin + 0.5)
    expect(Math.max(...pendant.map(({ champ }) => champ))).toBeGreaterThan(avant.champ + 14)
    expect(pendant.at(-1)!.loin).toBeLessThan(avant.loin)
  })

  it('montre un duel en l’air de côté, sans toucher aux commandes, puis revient dans son dos', () => {
    const mannequins = [{ x: 0, y: 0, z: 2, cap: 180 }]
    const mur: Element = { forme: 'boite', x: 1.7, y: 0, z: 3, largeur: 1, hauteur: 9, profondeur: 20, matiere: 'mur' }
    // Loin de tout, puis avec un mur juste du côté où elle voudrait passer.
    const decales = [terrainVague(), terrainVague(mur)].map((ville) => {
      const robot = new RobotFilme({ ...ville, mannequins })
      const { camera, vue, jeu } = robot
      Object.assign(robot.reglages.adversaires, { attaque: 0, parade: 0 })
      let decale = 0
      for (let i = 0; i < 60 * 5; i++) {
        jeu.pouvoirs.gardes.frappe = i < 24
        if (i === 0 || (i < 100 && !robot.corps.auSol)) jeu.presser('frappe')
        robot.image()
        const { x, z } = camera.oeil.position
        decale = Math.max(decale, Math.abs(Math.atan2(x - vue.x, vue.z - z)))
        expect(robot.cache, `image ${i}`).toBe(false)
      }
      expect(camera.lacet).toBeCloseTo(0, 5)
      expect(camera.oeil.position.x).toBeCloseTo(0, 1)
      return decale
    })
    expect(decales[0]).toBeGreaterThan(0.7)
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
      if (i % 90 === 60) robot.jeu.presser('saut')
      if (i % 90 === 0) robot.jeu.presser('glisse')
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
