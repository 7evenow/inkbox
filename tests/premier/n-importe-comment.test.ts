import { describe, expect, it } from 'vitest'
import { hasard } from '../../src/commun/maths'
import { MOUVEMENTS } from '../../src/persos/premier/simulation/mouvements'
import { OUVERTURE } from '../../src/ville/avenue'
import { ARRIVEE, DEPART } from '../../src/ville/cheminee'
import { PASSAGE } from '../../src/ville/grand-quartier'
import { enX, enZ } from '../../src/ville/grand-quartier/plan'
import { ENTREE } from '../../src/ville/quartier'
import { salleEssai } from '../../src/ville/salle-essai'
import { RETOUR, SORTIE } from '../../src/ville/toits'
import { Robot } from './robots'

describe('tous ses pouvoirs à la fois, n’importe comment', () => {
  it('résiste à des robots lâchés n’importe où, qui attrapent tout ce qui passe', () => {
    const ville = salleEssai()
    const vus = new Set<string>()
    for (let numero = 1; numero <= 100; numero++) {
      // Les vingt derniers cherchent la bagarre : ils partent au milieu des mannequins, et ne font presque que frapper.
      const bagarreur = numero > 80
      const robot = new Robot(ville)
      const { jeu, corps } = robot
      const tirage = hasard(numero * 31)
      const x = [0, 15, 4][numero % 3]! + (tirage() - 0.5) * [6, 3, 50][numero % 3]!
      const z = tirage() * 78 - 20
      // Un bagarreur sur deux tombe d'abord de haut, sans rien faire : autrement, un robot se rattrape presque toujours avant de se briser les jambes.
      const tombe = bagarreur && numero % 2 === 1
      if (bagarreur) corps.placer(4 + tirage() * 5, tombe ? 14 : 0, -12 + tirage() * 5, 0)
      else corps.placer(x, jeu.terrain.sol(x, z, 0.2, 30)!.hauteur, z, 0)
      let immobile = 0
      robot.jouer(30, (temps) => {
        if (tombe && temps < 1.5) return void vus.add(jeu.mouvement)
        // Le plus souvent, il suit la boucle.
        if (bagarreur) {
          if (Math.round(temps * 120) % 60 === 0) jeu.diriger(0, 0)
          if (tirage() < 0.05) jeu.presser('frappe')
        } else if (Math.round(temps * 120) % 60 === 0) {
          const [versX, versZ] = corps.x > 7 ? [15 - corps.x, -8] : [-corps.x, 8]
          const angle = tirage() < 0.6 ? Math.atan2(versX, versZ) : tirage() * 6.3
          const force = tirage() < 0.3 ? 0 : 1
          jeu.diriger(Math.sin(angle) * force, Math.cos(angle) * force)
        }
        const part = bagarreur ? 0.05 : 1
        if (tirage() < 0.025 * part) jeu.presser('saut')
        if (tirage() < 0.015 * part) jeu.presser('dash')
        if (tirage() < 0.005 * part) jeu.presser('fouet')
        if (tirage() < 0.008 * part) jeu.presser('rail')
        if (tirage() < 0.01) jeu.presser('frappe')
        if (tirage() < 0.01) jeu.presser('arme')
        if (tirage() < 0.004) jeu.presser('changer')
        if (bagarreur && tirage() < 0.02) jeu.presser('contre')
        if (bagarreur && jeu.pouvoirs.combat.finisher.pret) jeu.presser('finisher')
        if (tirage() < 0.008) jeu.presser('glisse')
        jeu.pouvoirs.gardes.frappe = Math.sin(temps * 1.1 + numero * 4) > (bagarreur ? 0.8 : 0.2)
        jeu.pouvoirs.gardes.arme = Math.sin(temps * 0.8 + numero * 6) > 0.3
        jeu.pouvoirs.gardes.contre = bagarreur && Math.sin(temps * 1.5 + numero) > 0.6
        jeu.pouvoirs.gardes.rail = Math.sin(temps * 1.7 + numero * 5) > -0.3
        jeu.pouvoirs.gardes.fouet = Math.sin(temps * 1.3 + numero) > 0.5
        jeu.ordres.sautGarde = Math.sin(temps * 5 + numero) > (numero % 2 ? 0.6 : -0.4)
        jeu.ordres.glisseGarde = Math.sin(temps * 2.3 + numero * 2) > 0.85
        jeu.pouvoirs.gardes.encre = Math.sin(temps * 0.9 + numero * 3) > 0.3
        vus.add(jeu.mouvement)

        const nom = `robot ${numero}, ${jeu.mouvement} en ${corps.x.toFixed(1)}, ${corps.y.toFixed(1)}, ${corps.z.toFixed(1)}`
        const vitesse = Math.hypot(corps.vitesse, corps.vy)
        // Seuls le dash, et lui quand il est sous son encre, passent à travers les murs. En rejoignant une barre par le bout, il peut frôler le montant qui la porte. Arrivé droit sur un poteau, il part de son milieu.
        const auMur = jeu.mouvement !== 'dash' && !jeu.pouvoirs.combat.flaque.dessous && jeu.terrain.mur(corps.x, corps.z, 0.12, corps.y + 0.55, corps.y + corps.hauteur - 0.1, ({ element }) => !['barre', 'poteau'].includes(jeu.mouvement) || !element.fin)
        // Contre un mur ou pendu à un rebord, c'est normal de ne plus bouger.
        immobile = vitesse < 0.3 && jeu.ordres.force > 0 && !corps.auSol && jeu.mouvement !== 'suspendu' ? immobile + 1 : 0
        // Il peut quitter la terrasse par les ouvertures, mais pas passer à travers son sol. Tombé dehors, un dash peut couper le coin de l'immeuble, pas y rester.
        const sousLeSol = jeu.mouvement !== 'dash' && corps.y < -0.01 && Math.abs(corps.x) < 34 && corps.z > -24 && corps.z < 62
        if (!(vitesse < 75) || auMur || immobile > 120 || sousLeSol) throw new Error(nom)
      })
    }
    // Ces deux-là, c'est la rue qui les demande : voir `rue.test.ts`.
    expect(MOUVEMENTS.map(({ nom }) => nom).filter((nom) => !vus.has(nom) && !['donne', 'ramasse'].includes(nom))).toEqual([])
  }, 30_000)

  it('résiste à des robots qui courent, sautent, glissent et dashent n’importe comment', () => {
    const ville = salleEssai()
    for (let numero = 1; numero <= 32; numero++) {
      const robot = new Robot(ville)
      // Les derniers commencent dans le quartier des combats.
      if (numero > 24) robot.corps.placer(0, 0, 90, 0)
      const tirage = hasard(numero)
      let angle = 0
      let bloque = 0
      let dehors = numero > 24
      robot.jouer(40, (temps) => {
        const pas = Math.round(temps * 120)
        const { x, y, z, vx, vy, vz, vitesse, retard, murX, murZ } = robot.corps
        if (pas % 45 === 0) {
          // Arrêté contre un mur, il lui tourne le dos.
          angle = bloque > 90 ? Math.atan2(murX, murZ) : angle + (tirage() - 0.5) * 3.4
          // De temps en temps, il s'arrête : c'est là qu'il peut charger un super saut.
          const force = tirage() < 0.15 ? 0 : 1
          robot.jeu.diriger(Math.sin(angle) * force, Math.cos(angle) * force)
        }
        if (tirage() < 0.02) robot.jeu.presser('saut')
        if (tirage() < 0.02) robot.jeu.presser('glisse')
        if (tirage() < 0.02) robot.jeu.presser('dash')
        robot.jeu.regarder(angle, Math.sin(temps) * 0.6)
        if (tirage() < 0.01) robot.jeu.presser('fouet')
        if (tirage() < 0.01) robot.jeu.presser('rail')
        robot.jeu.pouvoirs.gardes.rail = Math.sin(temps * 1.7 + numero * 5) > -0.3
        robot.jeu.pouvoirs.gardes.fouet = Math.sin(temps * 1.3 + numero) > 0.5
        robot.jeu.ordres.sautGarde = Math.sin(temps * 5 + numero) > 0
        robot.jeu.ordres.glisseGarde = Math.sin(temps * 2.3 + numero * 2) > 0.3
        robot.jeu.pouvoirs.gardes.encre = Math.sin(temps * 0.9 + numero * 3) > 0.3

        expect([x, y, z, vx, vy, vz, retard].every(Number.isFinite)).toBe(true)
        // Il ne quitte la terrasse que par les ouvertures, ou par-dessus le grillage, et n'en traverse jamais le sol.
        const sorti = Math.abs(x) > 34 || z < -24 || z > 62
        const aGauche = x > 33 && [SORTIE, RETOUR].some(({ de, a }) => z > de && z < a)
        const aDroite = x < -33 && [ARRIVEE, DEPART, PASSAGE].some(({ de, a }) => z > de && z < a)
        const derriere = z < -23 && x > OUVERTURE.de && x < OUVERTURE.a
        const devant = z > 61 && x > ENTREE.de && x < ENTREE.a
        if (sorti && !dehors) expect(aGauche || aDroite || derriere || devant || y > 5.5, `sorti en ${x}, ${y}, ${z}`).toBe(true)
        dehors = sorti
        // Seul le dash coupe à travers le rebord, en remontant.
        if (!dehors && robot.jeu.mouvement !== 'dash') expect(y).toBeGreaterThan(-0.01)
        expect(vitesse).toBeLessThan(55)
        // Coincé : plus d'une seconde et demie sans avancer, même en tournant le dos au mur.
        bloque = vitesse < 0.3 && robot.jeu.ordres.force > 0 ? bloque + 1 : 0
        expect(bloque, `robot ${numero} à ${x.toFixed(1)}, ${y.toFixed(1)}, ${z.toFixed(1)}`).toBeLessThan(180)
      })
    }
  }, 30_000)

  it('dans le premier quartier, il ne passe jamais sous la rue ni à travers un mur, et ne reste jamais coincé', () => {
    const DEPARTS = [[-60, 0], [-160, -30], [-262, -80], [-100, 73], [-250, 130], [-45, 130], [-355, -31], [-360, -170], [-78, -140], [-148, -31], [-300, 60], [-170, -120]] as const
    const robot = new Robot({ ...salleEssai(), mannequins: [] })
    const { jeu, corps } = robot
    for (let numero = 1; numero <= 36; numero++) {
      const tirage = hasard(numero * 53)
      const [u, v] = DEPARTS[numero % DEPARTS.length]!
      const sous = u === -148
      corps.placer(enX(u), jeu.terrain.sol(enX(u), enZ(v), 0.2, sous ? -3 : 9)!.hauteur, enZ(v), 0)
      let [angle, bloque] = [tirage() * 6.3, 0]
      robot.jouer(20, (temps) => {
        const pas = Math.round(temps * 120)
        if (pas % 60 === 0) {
          angle = bloque > 60 ? Math.atan2(corps.murX, corps.murZ) : angle + (tirage() - 0.5) * 2.2
          jeu.diriger(Math.sin(angle), Math.cos(angle))
          jeu.regarder(angle, Math.sin(temps) * 0.6)
        }
        if (tirage() < 0.02) jeu.presser('saut')
        if (tirage() < 0.008) jeu.presser('glisse')
        if (tirage() < 0.01) jeu.presser('dash')
        if (tirage() < 0.01) jeu.presser('fouet')
        jeu.pouvoirs.gardes.fouet = Math.sin(temps * 1.3 + numero) > 0.5
        jeu.ordres.sautGarde = Math.sin(temps * 5 + numero) > 0
        const [du, dv] = [corps.x - enX(0), corps.z - enZ(0)]
        const nom = `robot ${numero}, ${jeu.mouvement} en ${du.toFixed(1)}, ${corps.y.toFixed(1)}, ${dv.toFixed(1)}`
        const dedans = du < -0.5 && !(du > -26 && dv < -26)
        // Sous la rue, il n'y a que le métro.
        const metro = Math.abs(du + 148) < 7.5
        if (dedans && !metro && corps.y < -0.05 && jeu.mouvement !== 'dash') throw new Error(`sous la rue : ${nom}`)
        if (metro && corps.y < -7.5) throw new Error(`sous le métro : ${nom}`)
        if (du < -405.5 || (dedans && Math.abs(dv) > 205.5)) throw new Error(`hors du quartier : ${nom}`)
        bloque = corps.vitesse < 0.3 && Math.abs(corps.vy) < 0.3 && jeu.ordres.force > 0 && jeu.mouvement !== 'suspendu' ? bloque + 1 : 0
        if (bloque > 240) throw new Error(`coincé : ${nom}`)
      })
    }
  }, 60_000)
})
