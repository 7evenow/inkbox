import { describe, expect, it } from 'vitest'
import { Camera } from '../src/affichage/camera'
import { Consignes } from '../src/affichage/consignes'
import { Vue } from '../src/affichage/vue'
import { angleCourt, borner, hasard } from '../src/commun/maths'
import { reglagesDeDepart } from '../src/reglages'
import { salleEssai } from '../src/ville/salle-essai'
import { faireLaBoucle } from './boucle'
import { neufs, pourChaquePerso, RobotDe, terrainVague } from './robots'
import { IMAGE, Tournage } from './tournage'

const VILLE = salleEssai()

pourChaquePerso((Robot) => {
  describe('la caméra', () => {
    it('garde le perso en vue, même entre les blocs et les murs', () => {
      let images = 0
      let cachees = 0
      for (let numero = 1; numero <= 20; numero++) {
        const robot = new Robot(VILLE)
        const film = new Tournage(robot)
        const { camera, vue } = film
        const { jeu } = robot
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
          film.image()

          suite = film.cache ? suite + 1 : 0
          if (film.cache) cachees++
          expect(suite, `robot ${numero} après ${i} images`).toBeLessThan(20)
        }
      }
      expect(cachees / images).toBeLessThan(0.005)
    }, 30_000)

    it('suit la boucle d’obstacles sans secousse', () => {
      const robot = new Robot(VILLE)
      const film = new Tournage(robot)
      const { position } = film.camera.oeil
      const avant = position.clone()
      const derniere = avant.clone().set(0, 0, 0)
      const pas = robot.pas.bind(robot)
      let nombre = 0
      robot.pas = () => {
        film.vue.retenir(robot.jeu)
        pas()
        if (++nombre % 2 === 1) return
        film.filmer()
        const vitesse = position.clone().sub(avant).divideScalar(IMAGE)
        // La première seconde, elle se met en place.
        if (robot.jeu.temps > 1) expect(vitesse.distanceTo(derniere), `${robot.jeu.mouvement} à ${robot.jeu.temps.toFixed(2)} s`).toBeLessThan(6)
        derniere.copy(vitesse)
        avant.copy(position)
      }
      faireLaBoucle(robot, 1)
    })

    it('le long d’un mur, garde ses distances même quand le joueur tourne un peu la vue vers l’extérieur', () => {
      for (const degres of [-20, 3, 10, 20, 30]) {
        const robot = new Robot(terrainVague({ forme: 'boite', x: 2, y: 0, z: 50, largeur: 2, hauteur: 8, profondeur: 200, matiere: 'mur' }))
        const film = new Tournage(robot)
        robot.reglages.camera.retour = 0
        // Sans le panoramique de la vitesse, qui décale l'image exprès.
        robot.reglages.camera.dynamisme = 0
        robot.corps.placer(0.3, 0, 0, 0)
        robot.corps.vz = 11
        robot.jeu.diriger(0.2, 1)
        robot.jeu.presser('saut')
        robot.jeu.ordres.sautGarde = true
        film.camera.lacet = (-degres / 180) * Math.PI
        for (let i = 0; i < 60; i++) film.image()
        expect(robot.jeu.mouvement).toBe('course murale')
        const { position } = film.camera.oeil
        expect(Math.hypot(position.x - film.vue.x, position.z - film.vue.z), `${degres}°`).toBeGreaterThan(4.5)
        // La vue, elle, tourne exactement comme le joueur le demande.
        const devant = film.camera.oeil.getWorldDirection(position.clone())
        expect(Math.atan2(devant.x, devant.z)).toBeCloseTo(film.camera.lacet, 3)
      }
    })

    it('regard levé, ne passe pas sous le sol quand il retombe', () => {
      const robot = new Robot(terrainVague())
      const film = new Tournage(robot)
      const { camera } = film
      const { jeu } = robot
      jeu.diriger(0, 1)
      jeu.ordres.sautGarde = true
      let plusBas = Infinity
      for (let i = 0; i < 400; i++) {
        camera.regarder(0, -1)
        // Un saut, puis un second en l'air : il retombe de plus de trois mètres.
        if (i % 80 === 0 || i % 80 === 25) jeu.presser('saut')
        film.image()
        plusBas = Math.min(plusBas, camera.oeil.position.y)
      }
      expect(plusBas).toBeGreaterThan(0.03)
    })

    it('ne se balance pas avec lui, pendu à une barre', () => {
      const robot = new Robot(terrainVague({ forme: 'barre', x: 0, y: 3, z: 6, longueur: 6, rayon: 0.05, matiere: 'encre' }))
      const film = new Tournage(robot)
      robot.jeu.diriger(0, 1)
      robot.corps.vz = 9
      robot.jusqua(() => robot.corps.z > 2.6)
      robot.jeu.presser('saut')
      robot.jeu.ordres.sautGarde = true
      robot.jusqua(() => robot.jeu.mouvement === 'barre')
      for (let i = 0; i < 60 * 3; i++) film.image()
      const avant = film.camera.oeil.position.clone()
      for (let i = 0; i < 60; i++) {
        film.image()
        expect(film.camera.oeil.position.distanceTo(avant)).toBeLessThan(0.1)
      }
      expect(robot.jeu.mouvement).toBe('barre')
    })

    it('ne tremble pas : sa vitesse change toujours en douceur', () => {
      const robot = new Robot(terrainVague())
      const film = new Tournage(robot)
      film.image()
      const { position } = film.camera.oeil
      const avant = position.clone()
      const vitesse = position.clone().set(0, 0, 0)
      for (let i = 0; i < 60 * 8; i++) {
        const angle = Math.sin(i / 50) * 1.5
        robot.jeu.diriger(Math.sin(angle), Math.cos(angle))
        if (i % 90 === 60) robot.jeu.presser('saut')
        if (i % 90 === 0) robot.jeu.presser('glisse')
        film.image()
        const nouvelle = position.clone().sub(avant).divideScalar(IMAGE)
        expect(nouvelle.distanceTo(vitesse), `image ${i}`).toBeLessThan(2)
        vitesse.copy(nouvelle)
        avant.copy(position)
      }
    })

    it('coincée près d’un mur, d’un objet ou sous un auvent, elle se pose : elle ne tremble jamais sur place', () => {
      // Le croisement s'arrête de vivre : une voiture qui passe derrière lui la ferait bouger pour de bon.
      const { rues: _, metro: __, ...ville } = salleEssai()
      const robot = new Robot({ ...ville, mannequins: [] })
      const tirage = hasard(5)
      let genees = 0
      for (let n = 0; n < 700; n++) {
        const [x, z] = n % 2 ? [-150 + tirage() * 80, 15 + tirage() * 80] : [-40 + tirage() * 80, -40 + tirage() * 110]
        const [cap, tangage, tourne] = [tirage() * 2 * Math.PI, tirage() * 1.1 - 0.5, (tirage() - 0.5) * 1.6]
        const { terrain } = robot.jeu
        const sol = terrain.sol(x, z, 0.3, 3)
        if (!sol || terrain.plafond(x, z, 0.4, sol.hauteur + 0.3) < sol.hauteur + 2 || terrain.mur(x, z, 0.35, sol.hauteur + 0.5, sol.hauteur + 1.8)) continue
        robot.corps.placer(x, sol.hauteur, z, cap)
        const film = new Tournage(robot)
        const { camera } = film
        camera.tangage = tangage
        // Il ne bouge pas : seule elle se place.
        for (let i = 0; i < 120; i++) film.filmer()
        const { position } = camera.oeil
        const avant = position.clone()
        if (position.distanceTo({ x, y: sol.hauteur + 1.4, z }) < 4) genees++
        for (let i = 0; i < 30; i++) {
          film.filmer()
          expect(position.distanceTo(avant), `en ${x.toFixed(1)}, ${z.toFixed(1)}, cap ${cap.toFixed(2)}, ${tangage.toFixed(2)}`).toBeLessThan(0.002)
        }
        // Le joueur tourne la vue : elle glisse le long des murs, sans aller et venir d'une image à l'autre.
        const [vitesse, elan, elanAvant] = [position.clone().set(0, 0, 0), position.clone().set(0, 0, 0), position.clone().set(0, 0, 0)]
        let suite = 0
        for (let i = 0; i < 60; i++) {
          avant.copy(position)
          camera.regarder(tourne * IMAGE, 0)
          film.filmer()
          elan.copy(position).sub(avant).sub(vitesse)
          vitesse.add(elan)
          suite = i > 1 && elan.dot(elanAvant) < -0.0004 ? suite + 1 : 0
          expect(suite, `en ${x.toFixed(1)}, ${z.toFixed(1)}, cap ${cap.toFixed(2)}, ${tangage.toFixed(2)}`).toBeLessThan(4)
          elanAvant.copy(elan)
        }
      }
      expect(genees).toBeGreaterThan(40)
    })

    it('garde sa distance en ligne droite, même quand les images arrivent irrégulièrement', () => {
      const robot = new Robot(terrainVague())
      // Sans le recul que la vitesse lui ajoute : il a son test plus bas.
      robot.reglages.camera.dynamisme = 0
      const film = new Tournage(robot)
      robot.jeu.diriger(0, 1)
      for (let i = 0; i < 60 * 5; i++) film.image()
      // 4,45 m, plus le recul à pleine vitesse, vus d'un peu plus haut.
      const voulu = (4.45 + 0.085 * 12.2) * Math.cos(0.2)
      const tirage = hasard(4)
      for (let i = 0; i < 200; i++) {
        film.image(1 + Math.floor(tirage() * 6))
        expect(film.vue.z - film.camera.oeil.position.z, `image ${i}`).toBeCloseTo(voulu, 1)
      }
    })

    it('change de cadrage sans changer le sens des commandes', () => {
      const robot = new Robot(terrainVague())
      const film = new Tournage(robot)
      const { camera } = film
      camera.cadrage = { tour: Math.PI, hausse: 0, zoom: 0.5, x: 0.2, y: 0 }
      for (let i = 0; i < 120; i++) {
        camera.cadrer(IMAGE)
        film.image()
      }
      expect(camera.lacet).toBe(0)
      // Il est montré de face, deux fois plus près.
      expect(camera.oeil.position.z).toBeCloseTo(0.5 * 4.45 * Math.cos(0.2), 1)
      camera.passerDerriere(film.vue.cap)
      expect(camera.lacet).toBe(film.vue.cap)
    })
  })
})

describe('la souplesse de la caméra', () => {
  const IMAGES = [30, 60, 144]

  /** Une caméra posée au milieu de rien, et ce qu'elle filme, qu'on fait bouger à la main. */
  function seule(souplesse = 100) {
    const reglages = reglagesDeDepart()
    reglages.camera.souplesse = souplesse
    const camera = new Camera(new RobotDe(neufs('premier'), terrainVague()).jeu.terrain)
    camera.oeil.aspect = 16 / 9
    const vue = new Vue()
    camera.poser(vue, reglages)
    const consignes = new Consignes()
    const jouer = (parSeconde: number, duree: number) => {
      for (let i = 0; i < Math.round(duree * parSeconde); i++) camera.avancer(vue, reglages, consignes, 1 / parSeconde)
    }
    /** Comme `jouer`, mais il avance vraiment à sa vitesse. */
    const filer = (parSeconde: number, duree: number) => {
      for (let i = 0; i < Math.round(duree * parSeconde); i++) {
        vue.x += vue.vx / parSeconde
        vue.z += vue.vz / parSeconde
        camera.avancer(vue, reglages, consignes, 1 / parSeconde)
      }
    }
    return { camera, vue, reglages, jouer, filer }
  }

  const courir = (vue: Vue, vx: number, vz: number) => Object.assign(vue, { vx, vz, vitesse: Math.hypot(vx, vz) })

  it('se tourne vers une voiture lancée sans à-coup, pareil à 30, 60 et 144 images par seconde', () => {
    const lui = { x: 0, z: 0 }
    const voiture = { x: 10, z: 0 }
    const apres = IMAGES.map((parSeconde) => {
      const { camera, reglages } = seule()
      let avant = 0
      for (let i = 0; i < parSeconde / 2; i++) {
        camera.suivreDesYeux(voiture, lui, reglages, 1 / parSeconde)
        // Elle part doucement, et ne dépasse jamais.
        if (i === 0) expect(camera.lacet).toBeLessThan(0.15)
        expect(camera.lacet).toBeGreaterThanOrEqual(avant)
        expect(camera.lacet).toBeLessThanOrEqual(Math.PI / 2 + 1e-9)
        avant = camera.lacet
      }
      return camera.lacet
    })
    expect(apres[1]).toBeGreaterThan(1.3)
    for (const lacet of apres) expect(lacet).toBeCloseTo(apres[1]!, 6)
  })

  it('tout près de lui, la voiture ne lui fait pas tourner la tête', () => {
    const { camera, reglages } = seule()
    for (let i = 0; i < 60; i++) camera.suivreDesYeux({ x: 1, z: -0.5 }, { x: 0, z: 0 }, reglages, 1 / 60)
    expect(camera.lacet).toBe(0)
  })

  it('repasse derrière sa course en prenant de la vitesse, pareil quel que soit le nombre d’images', () => {
    const apres = IMAGES.map((parSeconde) => {
      const { camera, vue, jouer } = seule()
      courir(vue, 9, 0)
      jouer(parSeconde, 1 / parSeconde)
      expect(camera.lacet).toBeLessThan(0.006)
      jouer(parSeconde, 1 - 1 / parSeconde)
      return camera.lacet
    })
    expect(apres[1]).toBeGreaterThan(0.5)
    for (const lacet of apres) expect(Math.abs(lacet - apres[1]!)).toBeLessThan(0.02)
  })

  it('quand il s’arrête net, le champ se referme sans à-coup', () => {
    const { camera, vue, jouer } = seule()
    courir(vue, 0, 12)
    jouer(60, 4)
    const large = camera.oeil.fov
    courir(vue, 0, 0)
    jouer(60, 1 / 60)
    expect(large - camera.oeil.fov).toBeLessThan(0.2)
    jouer(60, 2)
    expect(camera.oeil.fov).toBeCloseTo(62, 0)
  })

  it('à pleine vitesse, recule et ouvre à peine le champ, et le laisse filer au départ', () => {
    const mesurer = (dynamisme: number, parSeconde: number) => {
      const { camera, vue, reglages, filer } = seule()
      reglages.camera.dynamisme = dynamisme
      const ecart = () => vue.z - camera.oeil.position.z
      courir(vue, 0, 12.2)
      filer(parSeconde, 1 / 2)
      const depart = ecart()
      filer(parSeconde, 4)
      return { depart, croisiere: ecart(), champ: camera.oeil.fov }
    }
    const [sans, avec] = [mesurer(0, 60), mesurer(100, 60)]
    expect(avec.croisiere - sans.croisiere).toBeGreaterThan(0.5)
    expect(avec.champ).toBeGreaterThanOrEqual(sans.champ)
    expect(avec.champ - 62).toBeLessThanOrEqual(7.01)
    // Au départ, l'avance s'ajoute au recul de la vitesse.
    expect(avec.depart - sans.depart).toBeGreaterThan(avec.croisiere - sans.croisiere)
    for (const parSeconde of [30, 144]) {
      const autre = mesurer(100, parSeconde)
      expect(autre.depart).toBeCloseTo(avec.depart, 0)
      expect(autre.croisiere).toBeCloseTo(avec.croisiere, 2)
    }
  })

  it('dans un virage rapide, tourne en retard et le laisse filer vers ce bord', () => {
    const place = (dynamisme: number, vx: number) => {
      const { camera, vue, reglages, filer } = seule()
      reglages.camera.dynamisme = dynamisme
      reglages.camera.retour = 0
      courir(vue, vx, 6)
      filer(60, 2)
      // Sa place dans la largeur de l'image : 0,5 au milieu.
      return camera.situer(vue.x, 1.4, vue.z)!.x
    }
    expect(place(100, 0)).toBeCloseTo(0.5, 3)
    expect(place(0, -10)).toBeCloseTo(0.5, 3)
    // Vers sa droite (x négatif quand on regarde vers +z), puis vers sa gauche.
    expect(place(100, -10)).toBeGreaterThan(0.66)
    expect(place(100, 10)).toBeLessThan(0.34)
  })

  it('plus haut le réglage, plus elle prend son temps, et le regard reste direct', () => {
    const tours = [0, 100, 200].map((souplesse) => {
      const { camera, reglages } = seule(souplesse)
      camera.regarder(0.5, 0)
      expect(camera.lacet).toBe(0.5)
      for (let i = 0; i < 12; i++) camera.suivreDesYeux({ x: 10, z: 0 }, { x: 0, z: 0 }, reglages, 1 / 60)
      return camera.lacet
    })
    expect(tours[0]).toBeGreaterThan(tours[1]!)
    expect(tours[1]).toBeGreaterThan(tours[2]!)
  })
})
