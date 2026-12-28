import { describe, expect, it } from 'vitest'
import { TRAITRE } from '../src/persos/premier/simulation/boss'
import type { Danger } from '../src/simulation/boss/dangers'
import type { Signal } from '../src/simulation/evenements'
import { PAS } from '../src/simulation/horloge'
import { salleEssai } from '../src/ville/salle-essai'
import { Robot } from './deuxieme/robots'

/** Elle, face à lui, sur le toit du parking. */
function defier(): Robot {
  const robot = new Robot(salleEssai())
  robot.jeu.defier(TRAITRE)
  robot.jeu.relever()
  return robot
}

const combat = (robot: Robot) => robot.jeu.boss!

/** Vers lui. */
function regarder(robot: Robot): void {
  const { jeu, corps } = robot
  const { boss } = combat(robot)
  jeu.regarder(Math.atan2(boss.x - corps.x, boss.z - corps.z), 0)
}

/** Une joueuse qui ne se trompe jamais : elle esquive au dernier moment, et ne frappe que quand il est à découvert. */
function sansFaute(robot: Robot): void {
  const { jeu, corps } = robot
  const { boss } = combat(robot)
  const { menace } = jeu.adversaires
  regarder(robot)
  jeu.diriger(0, 0)
  const grosse = combat(robot).menaceSur(corps.x, corps.z)
  if (grosse && grosse.temps < 0.3) return jeu.presser('glisse') as unknown as void
  if (menace.attaquant === boss && menace.reste < 0.16 && menace.reste > 0) return jeu.presser('glisse') as unknown as void
  if (!boss.ouvert || grosse) return
  const [x, z] = [boss.x - corps.x, boss.z - corps.z]
  if (Math.hypot(x, z) > 1.6) jeu.diriger(x, z)
  jeu.presser(Math.floor(jeu.temps * 3) % 2 === 0 ? 'poings' : 'pieds')
}

/** Joue jusque-là, et rend tout ce qui est arrivé. */
function jouer(robot: Robot, duree: number, ordres: () => void, fini: () => boolean = () => false): Signal[] {
  const vus: Signal[] = []
  for (let t = 0; t < duree && !fini(); t += PAS) {
    ordres()
    robot.pas()
    vus.push(...robot.jeu.relever())
  }
  return vus
}

const nombre = (vus: readonly Signal[], nom: string) => vus.filter((vu) => vu.nom === nom).length

describe('un combat de boss', () => {
  it('met chacun à sa place, lui avec toute sa vie, et la sienne ne remonte plus seule', () => {
    const robot = defier()
    const { boss, definition } = combat(robot)
    expect(robot.corps.x).toBeCloseTo(definition.heros.x)
    expect([boss.pv, boss.pvMax]).toEqual([240, 240])
    expect(robot.jeu.adversaires.mannequins).toContain(boss)
    expect(robot.jeu.vie.remonte).toBe(false)
    robot.jeu.quitterLeBoss()
    expect(robot.jeu.adversaires.mannequins).not.toContain(boss)
    expect(robot.jeu.vie.remonte).toBe(true)
  })

  it('on ne sort pas du toit, même en courant droit dehors', () => {
    const robot = defier()
    const { x: [x0, x1], z: [z0, z1], y, haut } = TRAITRE.arene
    for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      robot.jeu.vie.revenir()
      jouer(robot, 5, () => {
        robot.jeu.vie.revenir()
        robot.jeu.diriger(x, z)
        robot.jeu.presser('saut')
      })
      const { corps } = robot
      expect(corps.x).toBeGreaterThanOrEqual(x0)
      expect(corps.x).toBeLessThanOrEqual(x1)
      expect(corps.z).toBeGreaterThanOrEqual(z0)
      expect(corps.z).toBeLessThanOrEqual(z1)
      expect(corps.y).toBeLessThanOrEqual(y + haut + 0.01)
      expect(corps.y).toBeGreaterThan(y - 1)
    }
  })

  it('R1 suit le regard : sur une voiture qu’on regarde, sur lui quand on le regarde, et nulle part sinon', () => {
    const vers = (robot: Robot, { x, z }: { x: number; z: number }) => Math.atan2(x - robot.corps.x, z - robot.corps.z)
    const lancer = (cible: (robot: Robot) => number) => {
      const robot = defier()
      jouer(robot, 0.5, () => {})
      robot.jeu.regarder(cible(robot), -0.1)
      robot.jeu.presser('propulsion')
      robot.pas()
      return robot
    }

    // Toutes les voitures, une par une : on la regarde, et elle finit sur son toit.
    const manquees: string[] = []
    for (const voiture of TRAITRE.arene.perchoirs!) {
      const robot = lancer((r) => vers(r, voiture))
      if (robot.jeu.mouvement !== 'vers un bord') continue
      jouer(robot, 2.5, () => {}, () => robot.jeu.mouvement !== 'vers un bord' && robot.corps.auSol)
      const loin = Math.hypot(robot.corps.x - voiture.x, robot.corps.z - voiture.z)
      if (loin > 2.6 || robot.corps.y < TRAITRE.arene.y + 0.8) manquees.push(`${voiture.x.toFixed(1)} ${voiture.z.toFixed(1)} : à ${loin.toFixed(1)} m, ${(robot.corps.y - TRAITRE.arene.y).toFixed(1)} m de haut`)
    }
    expect(manquees).toEqual([])
    const surVoiture = TRAITRE.arene.perchoirs!.filter((voiture) => lancer((r) => vers(r, voiture)).jeu.mouvement === 'vers un bord')
    expect(surVoiture.length).toBeGreaterThan(TRAITRE.arene.perchoirs!.length * 0.6)

    expect(lancer((r) => vers(r, combat(r).boss)).jeu.mouvement).toBe('bond')
    // Vers l'est, là où il n'y a ni lui ni voiture : la cage d'escalier.
    expect(['bond', 'vers un bord']).not.toContain(lancer(() => Math.PI / 2).jeu.mouvement)
  })

  it('sans bouger, on finit à terre, et le combat reprend avec toute sa vie à lui', () => {
    const robot = defier()
    combat(robot).boss.pv = 200
    const vus = jouer(robot, 60, () => {}, () => robot.jeu.vie.aTerre !== null)
    expect(nombre(vus, 'à terre')).toBe(1)
    jouer(robot, 6, () => {}, () => robot.jeu.vie.aTerre === null)
    expect(combat(robot).boss.pv).toBe(240)
    expect(combat(robot).dangers).toEqual([])
    expect(robot.corps.x).toBeCloseTo(TRAITRE.heros.x)
  })

  it('collé à lui à le marteler, il riposte par un cercle de pics, sans s’être mis à découvert', () => {
    const robot = defier()
    const { boss } = combat(robot)
    const marteler = () => {
      const { jeu, corps } = robot
      jeu.vie.revenir()
      regarder(robot)
      const [x, z] = [boss.x - corps.x, boss.z - corps.z]
      jeu.diriger(Math.hypot(x, z) > 1.5 ? x : 0, Math.hypot(x, z) > 1.5 ? z : 0)
      jeu.presser('poings')
    }
    const vus = jouer(robot, 30, marteler, () => combat(robot).dangers.some(({ genre }) => genre === 'cercle'))
    expect(combat(robot).dangers.map(({ genre }) => genre)).toContain('cercle')
    // En garde, ses coups ne coûtent que la moitié : il n'a presque rien perdu.
    expect(boss.pvMax - boss.pv).toBeLessThan(8)
    expect(nombre(vus, 'boss ouvert')).toBe(0)
    // Elle reste à marteler : le cercle la touche.
    const suite = jouer(robot, 1.5, marteler)
    expect(suite.some((vu) => vu.nom === 'attaque' && (vu as unknown as { touche: boolean }).touche)).toBe(true)
  })

  it('bien jouée, on ne prend aucun coup, et sa vie descend d’une phase à l’autre, puis il s’en va', () => {
    const robot = defier()
    const touches: string[] = []
    const attaques = new Set<string>()
    let grandes = 0
    const vus = jouer(
      robot,
      300,
      () => sansFaute(robot),
      () => robot.jeu.boss === null,
    )
    for (const vu of vus) {
      if (vu.nom === 'attaque' && (vu as unknown as { touche: boolean }).touche) touches.push(vu.nom)
      if (vu.nom === 'boss annonce') attaques.add((vu as unknown as { genre: string }).genre)
      if (vu.nom === 'grande esquive') grandes++
    }
    expect(touches).toEqual([])
    expect(attaques.size).toBeGreaterThanOrEqual(3)
    expect(nombre(vus, 'boss ouvert')).toBeGreaterThan(3)
    expect(grandes).toBeGreaterThan(3)
    expect(nombre(vus, 'menace')).toBeGreaterThan(0)
    expect(nombre(vus, 'boss phase')).toBe(2)
    expect(nombre(vus, 'boss parti')).toBe(1)
    expect(robot.jeu.boss).toBeNull()
  })
})

describe('la phase 2 : les tentacules', () => {
  /** Lui, au début de la seconde phase. */
  function enPhase2(): Robot {
    const robot = defier()
    jouer(robot, 1, () => robot.jeu.vie.revenir())
    combat(robot).boss.pv = 160
    jouer(robot, 1 / 30, () => {})
    expect(combat(robot).phase).toBe(1)
    return robot
  }

  it('il se change sans que rien ne l’atteigne, puis montre ses grandes attaques', () => {
    const robot = enPhase2()
    const { boss } = combat(robot)
    jouer(robot, 1, () => robot.jeu.vie.revenir())
    expect(boss.debout).toBe(false)
    const genres = new Set<string>()
    const gestes = new Set<string>()
    jouer(robot, 90, () => {
      robot.jeu.vie.revenir()
      if (boss.pv > 130 && !boss.hors) boss.pv = 119
      for (const danger of combat(robot).dangers) genres.add(danger.genre)
      gestes.add(boss.geste)
    })
    expect([...genres].sort()).toEqual(expect.arrayContaining(['arc', 'cercle', 'saisie']))
    expect([...gestes]).toContain('Echasses')
    // Redescendu de ses échasses.
    expect(boss.y).toBeLessThan(TRAITRE.arene.y + 3.1)
  })

  it('ce qui est au sol reste au sol et où c’est né, le balayage couvre tout le toit, et ses pieds ne glissent pas', () => {
    const robot = enPhase2()
    const { boss } = combat(robot)
    const { x: [x0, x1], z: [z0, z1], y } = TRAITRE.arene
    const naissances = new Map<Danger, [number, number]>()
    const fautes = new Set<string>()
    let juche = false
    jouer(robot, 90, () => {
      robot.jeu.vie.revenir()
      // Il court après elle, qui fuit en rond.
      robot.jeu.diriger(Math.sin(robot.jeu.temps * 0.6), Math.cos(robot.jeu.temps * 0.6))
      if (!boss.hors) boss.pv = 115
      juche ||= boss.y > y + 1
      for (const danger of combat(robot).dangers) {
        if (danger.y !== y) fautes.add(`${danger.genre} en l’air`)
        const [ax, az] = naissances.get(danger) ?? naissances.set(danger, [danger.x, danger.z]).get(danger)!
        if (danger.genre === 'cercle' && Math.hypot(danger.x - ax, danger.z - az) > 0.01) fautes.add('un rond qui glisse')
        const coin = Math.hypot(Math.max(danger.x - x0, x1 - danger.x), Math.max(danger.z - z0, z1 - danger.z))
        if (danger.genre === 'arc' && danger.age === 0 && danger.large < coin - 0.5) fautes.add('un balayage trop court')
      }
      const marche = ['Marche', 'Tentacules en course'].includes(boss.geste) && !boss.hors && boss.desarconne <= 0 && boss.sursaut <= 0
      if (marche && Math.hypot(boss.vx, boss.vz) > 0.5 && (boss.vx * Math.sin(boss.cap) + boss.vz * Math.cos(boss.cap)) / Math.hypot(boss.vx, boss.vz) < 0.9) fautes.add('il marche de travers')
    })
    expect(juche).toBe(true)
    expect([...fautes]).toEqual([])
  })

  it('exactement à la même place qu’elle, il ne se perd pas', () => {
    const robot = enPhase2()
    const { boss } = combat(robot)
    jouer(robot, 20, () => {
      robot.jeu.vie.revenir()
      if (!boss.hors) Object.assign(boss, { x: robot.corps.x, z: robot.corps.z })
    })
    expect([boss.x, boss.z, boss.cap].every(Number.isFinite)).toBe(true)
  })

  it('qui ne se trompe jamais n’y prend aucun dégât, et finit par le mettre à un tiers', () => {
    const robot = enPhase2()
    const vus = jouer(robot, 400, () => sansFaute(robot), () => combat(robot).depuisLaFin !== null)
    expect(nombre(vus, 'saisie retournée')).toBeGreaterThan(0)
    expect(vus.filter((vu) => vu.nom === 'attaque' && (vu as unknown as { touche: boolean }).touche)).toEqual([])
    expect(combat(robot).depuisLaFin).not.toBeNull()
  })
})
