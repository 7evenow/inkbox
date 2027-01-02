/** Le corps vivant du premier : les mêmes transitions que l'autre, et rien de neuf pendant qu'il se bat. */
import { describe, expect, it } from 'vitest'
import { filmer, plusSec } from '../deuxieme/filmer'
import type { Robot } from '../deuxieme/robots'

const aller = (robot: Robot, degres: number, force = 1) => robot.jeu.diriger(Math.sin((degres * Math.PI) / 180) * force, Math.cos((degres * Math.PI) / 180) * force)
const SCENES: Record<string, (robot: Robot, t: number, i: number) => void> = {
  'demi-tours répétés': (robot, t) => aller(robot, Math.floor(t / 0.5) % 2 ? 0 : 180),
  'départ, course, arrêt': (robot, t) => aller(robot, 0, t < 1 ? 1 : 0),
  'demi-tour arrêté': (robot, t) => aller(robot, 180, t < 0.1 ? 0 : 0.2),
  zigzag: (robot, t) => aller(robot, t < 1 ? 0 : Math.floor(t / 0.35) % 2 ? 50 : -50),
  'saut sur place': (robot, _, i) => {
    if (i === 20) robot.jeu.presser('saut')
  },
}

describe('le premier, d’un geste à l’autre', () => {
  // Son saut sur place vient encore d'un ancien geste, plus vif.
  for (const [nom, ordres] of Object.entries(SCENES)) it(nom, () => {
    const pire = plusSec(filmer(2.5, ordres, { premier: true }), 0.1)
    expect(pire.cm, `${pire.os} à ${pire.t.toFixed(2)} s : ${pire.montre}`).toBeLessThan(nom === 'saut sur place' ? 24 : 15)
  })

  it('pendant ses coups, son corps vivant et son regard ne changent rien', () => {
    const jouer = (force: number) => filmer(0.9, (robot, _, i) => {
      if (i === 5 || i === 25) robot.jeu.presser('frappe')
      robot.jeu.garder('frappe', false)
    }, { premier: true, avant: 0.1, regler: (_, robot) => Object.assign(robot.reglages.perso, { vivant: force, regard: force, frole: Math.min(100, force), terrain: Math.min(100, force) }) })
    const [avec, sans] = [jouer(200), jouer(0)]
    const enCoup = avec.map((image, i) => [image, sans[i]!] as const).filter(([image]) => image.mouvement === 'coup' || image.mouvement === 'attaque')
    expect(enCoup.length).toBeGreaterThan(10)
    // Le temps que son calme s'efface, puis plus rien.
    for (const [a, b] of enCoup.slice(12)) expect(a.elle.mainD.distanceTo(b.elle.mainD)).toBeLessThan(0.03)
  })
})
