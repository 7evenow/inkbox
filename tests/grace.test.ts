import { describe, expect, it } from 'vitest'
import type { Camera } from '../src/affichage/camera'
import type { Rendu } from '../src/affichage/rendu'
import { CoupDeGrace } from '../src/persos/premier/affichage/grace'
import { FICHES_DU_PREMIER } from '../src/persos/premier/reglages'
import type { Arme } from '../src/persos/premier/simulation/combat/formes'
import type { Evenement } from '../src/persos/premier/simulation/evenements'
import { valeursDeDepart } from '../src/reglages'
import { armer, calme, charger, soulever, taper } from './combattre'
import type { Robot } from './robots'

type Grace = Extract<Evenement, { nom: 'coup de grâce' }>

/** Presse la touche jusqu'à en achever un, et rend les coups de grâce de cet instant et du suivant. */
function achever(robot: Robot, attaque: 'rapide' | 'arme' = 'rapide', attend = 1.2): Grace[] {
  const { jeu } = robot
  const vus: Grace[] = []
  const relever = () => vus.push(...jeu.relever().filter((vu): vu is Grace => vu.nom === 'coup de grâce'))
  relever()
  robot.jusqua(() => {
    jeu.presser(attaque === 'arme' ? 'arme' : 'frappe')
    relever()
    return vus.length > 0
  }, 8)
  jeu.pouvoirs.combat.demande = 0
  robot.jouer(attend)
  relever()
  return vus
}

describe('le coup de grâce', () => {
  it('ne vient qu’avec le coup qui achève, à mains nues', () => {
    const robot = calme([[2]])
    taper(robot, 4)
    expect(robot.jeu.adversaires.mannequins[0]!.fini).toBe(false)
    const [grace, ...autres] = achever(robot)
    expect(grace).toMatchObject({ dernier: true })
    expect(grace!.arret).toBeGreaterThan(0.1)
    expect(autres).toHaveLength(0)
  })

  it('vient aussi avec chaque arme', () => {
    for (const arme of ['lame', 'tentacules'] satisfies Arme[]) expect(achever(armer(calme([[2.5]]), arme), 'arme')[0], arme).toMatchObject({ dernier: true })
  })

  it('en l’air, il vient avec celui qui écrase l’autre au sol, pas avant', () => {
    const robot = calme([[2]])
    soulever(robot)
    expect(robot.relever().some(({ nom }) => nom === 'coup de grâce')).toBe(false)
    expect(achever(robot)).toHaveLength(1)
  })

  it('dit si quelqu’un tient encore debout', () => {
    expect(achever(calme([[2], [2, 12]]))[0]).toMatchObject({ dernier: false })
  })

  it('traversé par la lame, l’autre ne le reçoit qu’en s’ouvrant', () => {
    const robot = armer(calme([[2.5]]), 'lame')
    robot.jeu.pouvoirs.combat.enchainement['fin'] = 1
    const { touches } = taper(robot, 4, 'arme')
    expect(touches.at(-1)).toBe('Lame eclair')
    expect(robot.relever().some(({ nom }) => nom === 'coup de grâce')).toBe(false)
    robot.jouer(0.7)
    expect(robot.relever().filter(({ nom }) => nom === 'coup de grâce')).toHaveLength(1)
  })

  it('un coup lourd à fond en vaut un, même s’il en emporte plusieurs', () => {
    const robot = armer(calme([[2.5], [2.6, 1.2]]), 'lame')
    charger(robot, 1.1)
    robot.relever()
    robot.jouer(1)
    expect(robot.relever().filter(({ nom }) => nom === 'coup de grâce')).toHaveLength(1)
  })
})

describe('le ralenti du coup de grâce', () => {
  const IMAGE = 1 / 60
  const grace = (dernier: boolean): Evenement => ({ nom: 'coup de grâce', x: 0, y: 1, z: 2, arret: 0.15, dernier })

  /** Fait passer ce temps au joueur, et rend le temps perdu par le jeu, sa vitesse la plus basse, et ce qu'a duré l'éclair. En secondes. */
  function regarder(effet: CoupDeGrace, temps: number, reglages = valeursDeDepart(FICHES_DU_PREMIER), pendant: (n: number) => void = () => {}) {
    const rendu = { eclair: { force: 0, dessin: 0, x: 0, y: 0 } } as unknown as Rendu
    const camera = { approcher: () => {}, situer: () => ({ x: 0.5, y: 0.5 }) } as unknown as Camera
    let [perdu, lent, eclair] = [0, 1, 0]
    for (let n = 0; n * IMAGE < temps; n++) {
      pendant(n)
      effet.avancer(reglages, camera, IMAGE)
      effet.eclairer(reglages, camera, rendu)
      perdu += (1 - effet.rythme) * IMAGE
      lent = Math.min(lent, effet.rythme)
      if (rendu.eclair.force > 0) eclair += IMAGE
    }
    return { perdu, lent, eclair }
  }

  it('est très bref, un peu plus long pour le dernier, puis le jeu retrouve sa vitesse', () => {
    const [un, dernier] = [false, true].map((oui) => {
      const effet = new CoupDeGrace()
      effet.reagir(grace(oui))
      const vu = regarder(effet, 1)
      expect(effet.rythme).toBeCloseTo(1)
      return vu
    }) as [ReturnType<typeof regarder>, ReturnType<typeof regarder>]
    expect(un.lent).toBeLessThan(0.45)
    expect(un.perdu).toBeLessThan(0.15)
    expect(dernier.perdu).toBeGreaterThan(un.perdu)
    expect(dernier.perdu).toBeLessThan(0.3)
    expect(dernier.eclair).toBeLessThan(0.15)
  })

  it('s’efface dès qu’il fait autre chose', () => {
    const effet = new CoupDeGrace()
    effet.reagir(grace(true))
    regarder(effet, 0.22)
    expect(effet.rythme).toBeLessThan(0.4)
    effet.reagir({ nom: 'dash' })
    regarder(effet, 0.12)
    expect(effet.rythme).toBeGreaterThan(0.95)
  })

  it('un seul éclair à la fois, même s’ils tombent les uns après les autres', () => {
    const effet = new CoupDeGrace()
    const { eclair } = regarder(effet, 0.85, undefined, (n) => n % 6 === 0 && effet.reagir(grace(false)))
    expect(eclair).toBeLessThan(0.12)
  })

  it('se coupe dans les réglages, et pour qui préfère une image calme', () => {
    const reglages = valeursDeDepart(FICHES_DU_PREMIER)
    Object.assign(reglages.combat, { ralenti: 0, eclair: 0 })
    const effet = new CoupDeGrace()
    effet.reagir(grace(true))
    expect(regarder(effet, 1, reglages)).toMatchObject({ perdu: 0, eclair: 0 })
    const autre = new CoupDeGrace()
    autre.calme = true
    autre.reagir(grace(true))
    expect(regarder(autre, 1).eclair).toBe(0)
  })
})
