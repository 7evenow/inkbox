import { describe, expect, it } from 'vitest'
import { hasard } from '../src/commun/maths'
import { salleEssai } from '../src/ville/salle-essai'
import { ARRIVEE, DEPART } from '../src/ville/cheminee'
import { OUVERTURE } from '../src/ville/avenue'
import { PASSAGE } from '../src/ville/grand-quartier'
import { ENTREE } from '../src/ville/quartier'
import { RETOUR, SORTIE } from '../src/ville/toits'
import { pourChaquePerso, type RobotDe } from './robots'

pourChaquePerso((Robot, qui) => {
  /** Place un robot quelque part dans la salle et le fait courir tout droit. */
  function robotEn(x: number, y: number, z: number, vers: [number, number], duree = 0): RobotDe {
    const robot = new Robot(salleEssai())
    robot.corps.placer(x, y, z, Math.atan2(vers[0], vers[1]))
    robot.jeu.diriger(vers[0], vers[1])
    robot.jouer(duree)
    return robot
  }

  describe('la salle d’essai', () => {
    it('laisse décoller du tremplin, au bout de la piste graduée', () => {
      const robot = robotEn(7.4, 0, -12, [0, 1])
      robot.jusqua(() => robot.corps.y > 1.5, 4)
      robot.jusqua(() => !robot.corps.auSol, 1)
      expect(robot.corps.vy).toBeGreaterThan(2)
    })

    it('laisse monter l’escalier en courant', () => {
      const robot = robotEn(28, 0, 32, [0, -1])
      robot.jusqua(() => robot.corps.y >= 3.5 - 1e-6, 3)
      expect(robot.corps.vitesse).toBeGreaterThan(8)
    })

    it('laisse sauter les vides de 6, 9 et 11 mètres', () => {
      const robot = robotEn(-27, 2.5, -23, [0, 1])
      // Départ lancé : c'est le saut qu'on mesure ici, pas la prise d'élan.
      robot.jeu.elan = 1
      robot.corps.vz = 12.2
      for (const bord of [-19, -6, 10]) {
        robot.jusqua(() => robot.corps.z > bord - 0.1, 3)
        robot.sauter(1)
        expect(robot.corps.y, `après le bord ${bord}`).toBe(2.5)
      }
    })

    it('laisse monter la rampe douce et redescendre la raide', () => {
      const robot = robotEn(-10, 0, -21.2, [-1, 0])
      robot.jusqua(() => robot.corps.y === 2.5, 3)
      expect(robot.corps.auSol).toBe(true)
    })

    it('laisse passer du dernier toit à la longue pente, sans accroc', () => {
      const robot = robotEn(-27, 2.5, 24, [1, 0])
      while (robot.corps.x < -15) {
        robot.pas()
        expect(robot.corps.y).toBe(2.5)
        expect(robot.corps.auMur).toBe(false)
      }
    })

    it('laisse glisser de la longue pente jusque sous les trois barres', () => {
      const robot = robotEn(-15, 2.5, 26, [0, -1])
      robot.jeu.elan = 1
      robot.corps.vz = -12.2
      robot.jusqua(() => robot.corps.z < 21.5)
      robot.jeu.presser('glisse')
      robot.jeu.ordres.glisseGarde = true
      robot.jusqua(() => robot.corps.z < 11)
      // La deuxième esquive d'abord, et ne se met à glisser qu'en arrivant aux barres.
      expect(robot.corps.vitesse).toBeGreaterThan(qui === 'deuxieme' ? 11 : 15)
      robot.jusqua(() => robot.corps.z < 1.5)
      expect(robot.jeu.mouvement).toBe('glissade')
      expect(robot.corps.vitesse).toBeGreaterThan(qui === 'deuxieme' ? 8 : 9)
    })

    it('passe sous les barres en glissant, pas debout', () => {
      const debout = robotEn(-15, 0, -8, [0, 1])
      debout.jusqua(() => debout.corps.z > 2)
      expect(debout.corps.y).toBeGreaterThan(1)

      const robot = robotEn(-15, 0, -8, [0, 1])
      robot.jusqua(() => robot.corps.z > -1.5)
      robot.jeu.presser('glisse')
      robot.jeu.ordres.glisseGarde = true
      while (robot.corps.z < 7.5) {
        robot.pas()
        expect(robot.corps.y).toBe(0)
      }
    })

    it('résiste à des robots qui courent, sautent et glissent n’importe comment', () => {
      for (let numero = 1; numero <= 32; numero++) {
        const robot = new Robot(salleEssai())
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
          robot.jeu.regarder(angle, Math.sin(temps) * 0.6)
          robot.jeu.ordres.sautGarde = Math.sin(temps * 5 + numero) > 0
          robot.jeu.ordres.glisseGarde = Math.sin(temps * 2.3 + numero * 2) > 0.3

          expect([x, y, z, vx, vy, vz, retard].every(Number.isFinite)).toBe(true)
          // Il ne quitte la terrasse que par les ouvertures, ou par-dessus le grillage, et n'en traverse jamais le sol.
          const sorti = Math.abs(x) > 34 || z < -24 || z > 62
          const aGauche = x > 33 && [SORTIE, RETOUR].some(({ de, a }) => z > de && z < a)
          const aDroite = x < -33 && [ARRIVEE, DEPART, PASSAGE].some(({ de, a }) => z > de && z < a)
          const derriere = z < -23 && x > OUVERTURE.de && x < OUVERTURE.a
          const devant = z > 61 && x > ENTREE.de && x < ENTREE.a
          if (sorti && !dehors) expect(aGauche || aDroite || derriere || devant || y > 5.5, `sorti en ${x}, ${y}, ${z}`).toBe(true)
          dehors = sorti
          if (!dehors) expect(y).toBeGreaterThan(-0.01)
          expect(vitesse).toBeLessThan(55)
          // Coincé : plus d'une seconde et demie sans avancer, même en tournant le dos au mur.
          bloque = vitesse < 0.3 && robot.jeu.ordres.force > 0 ? bloque + 1 : 0
          expect(bloque, `robot ${numero} à ${x.toFixed(1)}, ${y.toFixed(1)}, ${z.toFixed(1)}`).toBeLessThan(180)
        })
      }
    }, 120_000) // 32 robots de 40 s : sur la machine de GitHub, 30 s ne suffisent pas toujours.
  })
})
