import { describe, expect, it } from 'vitest'
import { hasard } from '../src/commun/maths'
import { salleEssai } from '../src/ville/salle-essai'
import { Robot } from './robots'

/** Place un robot quelque part dans la salle et le fait courir tout droit. */
function robotEn(x: number, y: number, z: number, vers: [number, number], duree = 0): Robot {
  const robot = new Robot(salleEssai())
  robot.corps.placer(x, y, z, Math.atan2(vers[0], vers[1]))
  robot.jeu.diriger(vers[0], vers[1])
  robot.jouer(duree)
  return robot
}

describe('la salle d’essai', () => {
  it('se traverse tout droit depuis le départ, par le tremplin', () => {
    const robot = new Robot(salleEssai())
    robot.jeu.diriger(0, 1)
    robot.jusqua(() => robot.corps.y > 1.5)
    robot.jusqua(() => robot.corps.z > 30)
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

  it('résiste à des robots qui courent et sautent n’importe comment', () => {
    for (let numero = 1; numero <= 24; numero++) {
      const robot = new Robot(salleEssai())
      const tirage = hasard(numero)
      let angle = 0
      let bloque = 0
      robot.jouer(40, (temps) => {
        const pas = Math.round(temps * 120)
        if (pas % 45 === 0) {
          angle += (tirage() - 0.5) * 3.4
          robot.jeu.diriger(Math.sin(angle), Math.cos(angle))
        }
        if (tirage() < 0.02) robot.jeu.demanderSaut()
        robot.jeu.ordres.sautGarde = Math.sin(temps * 5 + numero) > 0

        const { x, y, z, vx, vy, vz, vitesse, retard } = robot.corps
        expect([x, y, z, vx, vy, vz, retard].every(Number.isFinite)).toBe(true)
        expect(Math.abs(x)).toBeLessThan(34)
        expect(z).toBeGreaterThan(-24)
        expect(z).toBeLessThan(36)
        expect(y).toBeGreaterThan(-0.01)
        expect(vitesse).toBeLessThan(20)
        // Coincé : plus d'une seconde et demie sans avancer alors qu'on change de direction.
        bloque = vitesse < 0.3 ? bloque + 1 : 0
        expect(bloque, `robot ${numero} à ${x.toFixed(1)}, ${y.toFixed(1)}, ${z.toFixed(1)}`).toBeLessThan(180)
      })
    }
  })
})
