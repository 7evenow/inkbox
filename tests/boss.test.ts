import { describe, expect, it } from 'vitest'
import { REPOS_DE_VRILLE } from '../src/persos/deuxieme/simulation/combat/grande-esquive'
import { TRAITRE } from '../src/persos/premier/simulation/boss'
import { borner } from '../src/commun/maths'
import { type Danger, dansLaBande, estFigee } from '../src/simulation/boss/dangers'
import type { Signal } from '../src/simulation/evenements'
import { PAS } from '../src/simulation/horloge'
import { CAGE, TOIT } from '../src/ville/grand-quartier/toit-du-parking'
import { salleEssai } from '../src/ville/salle-essai'
import { Robot } from './deuxieme/robots'

/** Elle, face à lui, sur le toit du parking. */
function defier(): Robot {
  const robot = new Robot(salleEssai())
  // Ce combat est réglé sur ses anciens enchaînements : à revoir quand le nouveau combo sera validé.
  robot.jeu.pouvoirs.reglages.combat.boxe = 0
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

/**
 * Une joueuse qui ne se trompe jamais : elle court en travers de lui, change de route quand le sol l'annonce, vrille au dernier moment
 * ce qui ne s'évite pas à pied, et ne frappe que quand il est à découvert.
 */
function sansFaute(robot: Robot): void {
  const { jeu, corps } = robot
  const { boss, dangers, definition } = combat(robot)
  const { menace } = jeu.adversaires
  regarder(robot)
  jeu.diriger(0, 0)
  const { voiture, encre } = combat(robot)
  if (voiture?.aPresser || encre?.prise) jeu.presser('pieds')
  if (combat(robot).final) combat(robot).conclureLeFinal(jeu, true)
  if (jeu.mouvement === 'renvoi de voiture') return
  if (menace.attaquant === boss && menace.reste < 0.16 && menace.reste > 0) return jeu.presser('glisse') as unknown as void
  if ((boss.ouvert || (combat(robot).clones.length > 0 && boss.debout)) && !combat(robot).menaceSur(corps.x, corps.z)) {
    const [x, z] = [boss.x - corps.x, boss.z - corps.z]
    if (Math.hypot(x, z) > 1.6) jeu.diriger(x, z)
    jeu.presser(Math.floor(jeu.temps * 3) % 2 === 0 ? 'poings' : 'pieds')
    return
  }
  // Devant sa lame, elle reste en place et vrille au dernier moment : ses grandes attaques partent une à une.
  if (combat(robot).phase === 0) {
    const grosse = combat(robot).menaceSur(corps.x, corps.z)
    if (grosse && grosse.temps < 0.3) jeu.presser('glisse')
    return
  }
  const carre = encre && { x: [encre.centre.x - encre.rayon * 0.7, encre.centre.x + encre.rayon * 0.7], z: [encre.centre.z - encre.rayon * 0.7, encre.centre.z + encre.rayon * 0.7] }
  const { x: [x0, x1], z: [z0, z1] } = (carre ?? definition.arene) as { x: readonly [number, number]; z: readonly [number, number] }
  const milieu = [(x0 + x1) / 2 - corps.x, (z0 + z1) / 2 - corps.z] as const
  /** La cage d'escalier : courir dedans, c'est rester sur place. */
  const bouche = (dx: number, dz: number) => (encre !== null && encre.contient(corps.x + dx * 1.6, corps.z + dz * 1.6)) || [1, 2, 3].some((loin) => Math.abs(corps.x + dx * loin - TOIT.x - CAGE.a) < CAGE.large / 2 + 0.6 && Math.abs(corps.z + dz * loin - TOIT.z - CAGE.b) < CAGE.long / 2 + 0.6)
  /** Ce qui l'attend si elle part par là : d'autant plus que c'est proche. */
  const risque = (dx: number, dz: number): number =>
    dangers.reduce((total, danger) => {
      if (danger.passee || danger.genre === 'arc' || !estFigee(danger)) return total
      const dans = Math.max(0, danger.annonce - danger.age) + (danger.genre === 'cercle' ? 0 : Math.hypot(corps.x - danger.x, corps.z - danger.z) / danger.vite)
      // Elle ne tourne pas sur place : son élan l'emporte encore un instant.
      const [elan, ensuite] = [Math.min(dans, 0.12), 5.5 * Math.max(0, dans - 0.12)]
      const [x, z] = [borner(corps.x + corps.vx * elan + dx * ensuite, x0 + 0.4, x1 - 0.4), borner(corps.z + corps.vz * elan + dz * ensuite, z0 + 0.4, z1 - 0.4)]
      return dansLaBande(danger, x, z, 0.35) === null ? total : total + 10 / (0.2 + dans)
    }, bouche(dx, dz) ? 1 : 0)
  // En travers de lui, en faisant demi-tour avant le bord. Rien à l'horizon : elle reste là.
  let route: readonly [number, number] = [0, 0]
  if (dangers.length) {
    const travers = Math.atan2(corps.x - boss.x, corps.z - boss.z) + Math.PI / 2
    route = [Math.sin(travers), Math.cos(travers)]
    // Du côté du milieu du toit : elle ne se laisse pas coincer.
    if (bouche(...route) || route[0] * milieu[0] + route[1] * milieu[1] < -3) route = [-route[0], -route[1]]
  }
  // Au sec : elle n'attend pas qu'il la pousse dans son encre.
  if (encre && (encre.contient(corps.x, corps.z) || (!dangers.length && encre.contient(corps.x * 1 + Math.sign(milieu[0]) * -2, corps.z + Math.sign(milieu[1]) * -2)))) route = [milieu[0] / (Math.hypot(...milieu) || 1), milieu[1] / (Math.hypot(...milieu) || 1)]
  // Son bras tendu pour l'attraper, elle l'attend : vrillé au dernier moment, elle le saisira.
  const saisie = dangers.some((danger) => danger.genre === 'saisie' && !danger.passee)
  if (saisie) route = [0, 0]
  if (!saisie && risque(...route) > 0) {
    const autres = Array.from({ length: 16 }, (_, i) => [Math.sin((i / 16) * Math.PI * 2), Math.cos((i / 16) * Math.PI * 2)] as const)
    route = [route, [0, 0] as const, ...autres].reduce((mieux, autre) => (risque(...autre) < risque(...mieux) ? autre : mieux))
  }
  jeu.diriger(...route)
  const grosse = combat(robot).menaceSur(corps.x, corps.z)
  const prete = jeu.mouvement !== 'grande esquive' && (jeu.pouvoirs as unknown as { depuisLaVrille: number }).depuisLaVrille >= REPOS_DE_VRILLE
  if (prete && grosse && grosse.temps < 0.25 && (grosse.danger.genre === 'arc' || grosse.danger.genre === 'saisie' || (combat(robot).phase === 2 && (grosse.danger.genre === 'vague' || grosse.danger.genre === 'ruee')) || risque(...route) > 0)) jeu.presser('glisse')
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
    expect([boss.pv, boss.pvMax]).toEqual([160, 160])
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
    combat(robot).boss.pv = 120
    const vus = jouer(robot, 60, () => {}, () => robot.jeu.vie.aTerre !== null)
    expect(nombre(vus, 'à terre')).toBe(1)
    jouer(robot, 6, () => {}, () => robot.jeu.vie.aTerre === null)
    expect(combat(robot).boss.pv).toBe(160)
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
    expect(nombre(vus, 'boss phase')).toBe(3)
    expect(nombre(vus, 'boss parti')).toBe(1)
    expect(robot.jeu.boss).toBeNull()
  })
})

describe('la phase 2 : les tentacules', () => {
  /** Lui, au début de la seconde phase. */
  function enPhase2(): Robot {
    const robot = defier()
    jouer(robot, 1, () => robot.jeu.vie.revenir())
    combat(robot).boss.pv = 80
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
      if (boss.pv > 50 && !boss.hors) boss.pv = 39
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
      if (!boss.hors) boss.pv = 39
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

  it('fondu sous le toit, il ressort au milieu, et la dalle ne le chasse pas vers le bord', () => {
    const robot = enPhase2()
    const { boss } = combat(robot)
    const sorties: [number, number][] = []
    let sous = false
    jouer(robot, 60, () => {
      robot.jeu.vie.revenir()
      robot.jeu.diriger(Math.sin(robot.jeu.temps * 0.3), Math.cos(robot.jeu.temps * 0.3))
      if (!boss.hors) boss.pv = 115
      const dessous = boss.y < TRAITRE.arene.y - 0.5
      if (sous && !boss.hors) sorties.push([boss.x - TOIT.x, boss.z - TOIT.z])
      sous = dessous || (sous && boss.hors)
    })
    expect(sorties.length).toBeGreaterThan(2)
    expect(sorties.filter(([a, b]) => Math.abs(a) > 8.5 || b < -8.5 || b > 11.5)).toEqual([])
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

  it('qui ne se trompe jamais n’y prend aucun dégât, et vide sa barre', () => {
    const robot = enPhase2()
    const vus = jouer(robot, 400, () => sansFaute(robot), () => combat(robot).phase === 2)
    expect(nombre(vus, 'saisie retournée')).toBeGreaterThan(0)
    expect(vus.filter((vu) => vu.nom === 'attaque' && (vu as unknown as { touche: boolean }).touche)).toEqual([])
    // La troisième commence, la barre pleine.
    expect([combat(robot).phase, combat(robot).boss.pv]).toEqual([2, 100])
  })
})

describe('la phase 3 : sa dernière forme', () => {
  function enPhase3(): Robot {
    const robot = defier()
    jouer(robot, 1, () => robot.jeu.vie.revenir())
    combat(robot).boss.pv = 80
    jouer(robot, 1 / 30, () => {})
    combat(robot).boss.pv = 0
    jouer(robot, 1 / 30, () => {})
    expect(combat(robot).phase).toBe(2)
    return robot
  }

  /** Attend qu’une voiture soit en vol, touche comprise. */
  const attendreUneVoiture = (robot: Robot) => jouer(robot, 40, () => robot.jeu.vie.revenir(), () => combat(robot).voiture?.aPresser === true)

  it('sa barre repart pleine, et l’encre gagne le toit', () => {
    const robot = enPhase3()
    expect([combat(robot).boss.pv, combat(robot).boss.pvMax]).toEqual([100, 100])
    jouer(robot, 10, () => robot.jeu.vie.revenir())
    expect(combat(robot).encre!.rayon).toBeCloseTo(13, 1)
    combat(robot).boss.pv = 30
    combat(robot).dejaFait.add('clones')
    jouer(robot, 12, () => robot.jeu.vie.revenir())
    expect(combat(robot).encre!.rayon).toBeCloseTo(8, 1)
  })

  it('renvoyée, sa voiture lui coûte cher, la sonne, et elle retombe au sec sans rien prendre', () => {
    const robot = enPhase3()
    attendreUneVoiture(robot)
    const { boss } = combat(robot)
    const avant = boss.pv
    robot.jeu.vie.revenir()
    robot.jeu.presser('pieds')
    const vus = jouer(robot, 2, () => {}, () => boss.desarconne > 0)
    expect(avant - boss.pv).toBe(13)
    expect(vus.some((vu) => vu.nom === 'attaque')).toBe(false)
    jouer(robot, 0.6, () => {})
    expect(combat(robot).encre!.contient(robot.corps.x, robot.corps.z)).toBe(false)
  })

  it('pas renvoyée, elle l’écrase, et la voiture ne revient pas à sa place', () => {
    const robot = enPhase3()
    attendreUneVoiture(robot)
    const rang = combat(robot).voiture!.rang
    const vus = jouer(robot, 2, () => {}, () => combat(robot).voiture === null)
    expect(vus.some((vu) => vu.nom === 'attaque')).toBe(true)
    expect(combat(robot).jetees.has(rang)).toBe(true)
  })

  it('mort, il reprend la phase 3 : toutes les voitures à leur place, sa barre pleine', () => {
    const robot = enPhase3()
    attendreUneVoiture(robot)
    robot.jeu.vie.perdre(1000)
    jouer(robot, 8, () => {}, () => robot.jeu.vie.aTerre === null)
    expect([combat(robot).phase, combat(robot).boss.pv, combat(robot).jetees.size]).toEqual([2, 100, 0])
  })

  it('dans l’encre, on est agrippé ; la touche à temps en arrache, sinon le tentacule frappe', () => {
    const dedans = () => {
      const robot = enPhase3()
      jouer(robot, 9, () => robot.jeu.vie.revenir())
      const { x: [x0] } = TRAITRE.arene
      robot.corps.placer(x0 + 2, TRAITRE.arene.y, TRAITRE.heros.z + 7, 90)
      combat(robot).dangers = []
      jouer(robot, 1.5, () => robot.jeu.vie.revenir(), () => combat(robot).encre!.prise !== null)
      expect(combat(robot).encre!.prise).not.toBeNull()
      return robot
    }
    const prise = dedans()
    prise.jeu.presser('pieds')
    jouer(prise, 1.5, () => {})
    expect(combat(prise).encre!.contient(prise.corps.x, prise.corps.z)).toBe(false)

    const lente = dedans()
    const vus = jouer(lente, 1.3, () => {}, () => combat(lente).encre!.prise === null)
    expect(vus.some((vu) => vu.nom === 'boss encre' && (vu as unknown as { quoi: string }).quoi === 'frappe')).toBe(true)
    expect(lente.jeu.vie.points).toBeLessThan(100)
  })

  /** Au dernier tiers : il se dédouble. */
  function chezLesClones(): Robot {
    const robot = enPhase3()
    jouer(robot, 1, () => robot.jeu.vie.revenir())
    combat(robot).boss.pv = 34
    jouer(robot, 60, () => robot.jeu.vie.revenir(), () => combat(robot).clones.length > 0)
    expect(combat(robot).clones.length).toBe(3)
    return robot
  }

  /** Le touche, lui, comme le ferait un coup. */
  const toucher = (robot: Robot) => combat(robot).boss.foudroyer(1, 0, 0, 0)

  /** Jusqu’à la fin mise en scène. */
  function jusquAuFinal(): Robot {
    const robot = chezLesClones()
    for (let n = 0; n < 3; n++) {
      jouer(robot, 30, () => robot.jeu.vie.revenir(), () => !combat(robot).boss.hors && combat(robot).clones.length === 3)
      jouer(robot, 0.5, () => robot.jeu.vie.revenir())
      toucher(robot)
      jouer(robot, 0.2, () => robot.jeu.vie.revenir())
    }
    jouer(robot, 5, () => robot.jeu.vie.revenir(), () => combat(robot).final !== null)
    expect(combat(robot).final).not.toBeNull()
    expect(combat(robot).clones).toEqual([])
    return robot
  }

  it('au dernier tiers, les coups ne suffisent pas : il se dédouble, et un double touché se défait puis revient', () => {
    const robot = chezLesClones()
    const clone = combat(robot).clones[0]!
    clone.recevoir(null as never, 0, 0, 0)
    expect(clone.debout).toBe(false)
    jouer(robot, 8, () => robot.jeu.vie.revenir(), () => clone.creve === null)
    expect(clone.creve).toBeNull()
    combat(robot).boss.foudroyer(1000, 0, 0, 0)
    expect(combat(robot).boss.pv).toBeCloseTo(15, 5)
  })

  it('le final attend sa scène ; réussie, sa barre est vide et il s’enfuit', () => {
    const robot = jusquAuFinal()
    expect(combat(robot).final?.rangs).toHaveLength(3)
    jouer(robot, 2, () => {})
    expect(combat(robot).final).not.toBeNull()
    combat(robot).conclureLeFinal(robot.jeu, true)
    expect(combat(robot).boss.pv).toBe(0)
    jouer(robot, 5, () => {}, () => combat(robot).depuisLaFin !== null)
    expect(combat(robot).depuisLaFin).not.toBeNull()
  })

  it('le final manqué : il ne lui reste presque rien, et on le finit à la main', () => {
    const robot = jusquAuFinal()
    combat(robot).conclureLeFinal(robot.jeu, false)
    expect(robot.jeu.vie.points).toBe(9)
    expect(combat(robot).boss.pv).toBeCloseTo(15, 5)
    expect(combat(robot).boss.plancher).toBe(0)
  })
})
