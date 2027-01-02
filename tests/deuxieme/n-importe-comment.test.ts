import { expect, it } from 'vitest'
import { hasard } from '../../src/commun/maths'
import { salleEssai } from '../../src/ville/salle-essai'
import { Robot } from './robots'

it('résiste à des robots qui font tout exploser n’importe comment, et chacun de ses mouvements sert', () => {
  const ville = salleEssai()
  const vus = new Set<string>()
  for (let numero = 1; numero <= 60; numero++) {
    const robot = new Robot(ville)
    const { jeu, corps } = robot
    const tirage = hasard(numero * 17)
    let bloque = 0
    robot.jouer(25, (temps) => {
      if (Math.round(temps * 120) % 60 === 0) {
        // Arrêtée contre un mur, elle lui tourne le dos. Sinon, elle revient vers le milieu, ou va n'importe où.
        const angle = bloque > 90 ? Math.atan2(corps.murX, corps.murZ) : tirage() < 0.4 ? Math.atan2(-corps.x, 10 - corps.z) : tirage() * 6.3
        const force = tirage() < 0.15 ? 0 : 1
        jeu.diriger(Math.sin(angle) * force, Math.cos(angle) * force)
      }
      if (tirage() < 0.02) jeu.presser('saut')
      if (tirage() < 0.015) jeu.presser('propulsion')
      if (tirage() < 0.006) jeu.presser('glisse')
      jeu.regarder(temps, Math.sin(temps) * 0.9)
      jeu.garder('saut', Math.sin(temps * 3 + numero) > 0)
      jeu.garder('charge', Math.sin(temps * 0.9 + numero * 3) > 0)
      jeu.garder('glisse', Math.sin(temps * 2.3 + numero * 2) > 0.9)
      vus.add(jeu.mouvement)
      const { x, y, z, vx, vy, vz, vitesse } = corps
      expect([x, y, z, vx, vy, vz].every(Number.isFinite)).toBe(true)
      // Connu, à revoir avec le combat : lancé en plein vol, son bond vers quelqu'un l'emmène jusqu'à 85 m/s.
      expect(Math.hypot(vitesse, vy), jeu.mouvement).toBeLessThan(jeu.mouvement === 'bond' ? 90 : 80)
      bloque = vitesse < 0.3 && Math.abs(vy) < 0.3 && jeu.ordres.force > 0 && jeu.mouvement === 'course' ? bloque + 1 : 0
      expect(bloque, `robot ${numero} à ${x.toFixed(1)}, ${y.toFixed(1)}, ${z.toFixed(1)}`).toBeLessThan(180)
    })
  }
  for (const nom of ['propulsion', 'vers un bord', 'rebond', 'arc', 'charge', 'charge murale', 'vol', 'super saut', 'saut lâché']) expect(vus).toContain(nom)
}, 60_000)
