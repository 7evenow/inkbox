import { describe, expect, it } from 'vitest'
import { Ambiance } from '../src/affichage/ambiance'
import { enRadians } from '../src/commun/maths'
import { reglagesDeDepart } from '../src/reglages'
import { HAUTEURS } from '../src/simulation/metro'
import { DEPART, LIGNE } from '../src/ville/grand-quartier'
import { CARREFOURS } from '../src/ville/grand-quartier/chaussees'
import { type Gouttiere, GOUTTIERES } from '../src/ville/grand-quartier/facades'
import { type Bati, IMMEUBLES } from '../src/ville/grand-quartier/immeubles'
import { BOUCHES, enX, enZ, METRO, ORIGINE, TROTTOIR } from '../src/ville/grand-quartier/plan'
import { devant, facade } from '../src/ville/rue'
import { salleEssai } from '../src/ville/salle-essai'
import { pourChaquePerso, type RobotDe } from './robots'

const VILLE = salleEssai()
const QUAI = LIGNE.bas + HAUTEURS.plancher

pourChaquePerso((Robot) => {
  const robot = new Robot({ ...VILLE, mannequins: [] })

  function poser(x: number, y: number, z: number, [dx, dz]: readonly [number, number] = [0, 0]): RobotDe {
    robot.corps.placer(x, y, z, Math.atan2(dx, dz))
    robot.jeu.regarder(Math.atan2(dx, dz), 0)
    robot.jeu.diriger(dx, dz)
    return robot
  }

  /** Il marche d'un point au suivant, sans sauter. */
  function suivre(points: readonly (readonly [x: number, z: number])[], delai = 12): void {
    for (const [x, z] of points) {
      const { corps, jeu } = robot
      const loin = () => Math.hypot(x - corps.x, z - corps.z)
      for (let temps = 0; loin() > 0.6; temps += 1 / 120) {
        if (temps > delai) throw new Error(`Arrêté en ${corps.x.toFixed(1)}, ${corps.y.toFixed(1)}, ${corps.z.toFixed(1)}, en route vers ${x.toFixed(1)}, ${z.toFixed(1)}`)
        const force = Math.min(1, 0.35 + loin() / 6)
        jeu.diriger(((x - corps.x) / loin()) * force, ((z - corps.z) / loin()) * force)
        robot.pas()
      }
    }
    // Il reprend son souffle, le temps que ses pieds se posent.
    robot.jeu.diriger(0, 0)
    robot.jouer(0.4)
  }

  describe('le premier quartier', () => {
    it('on y entre en courant, tout droit depuis la terrasse', () => {
      poser(-26, 0, ORIGINE.z, [-1, 0])
      robot.jusqua(() => robot.corps.x < enX(-50), 14)
      expect(robot.corps.y).toBeGreaterThanOrEqual(0)
    })

    it('au bout de chaque rue, il s’arrête dans le noir du porche', () => {
      const bouts = CARREFOURS.filter(({ bout, bras }) => bout && !bras[0]!.troncon.pieton)
      expect(bouts.length).toBeGreaterThan(6)
      for (const { x, z, bras: [bras] } of bouts) {
        const { x: dx, z: dz } = bras!
        poser(x + dx * 28, 0.2, z + dz * 28, [-dx, -dz])
        robot.jouer(5)
        const reste = (robot.corps.x - x) * dx + (robot.corps.z - z) * dz
        expect(reste).toBeGreaterThan(-1)
        expect(reste).toBeLessThan(16)
        expect(robot.corps.y).toBeGreaterThanOrEqual(0)
      }
    })

    it('chaque gouttière mène au toit', () => {
      const ratees: string[] = []
      for (const { bati, cote, u } of GOUTTIERES as readonly Gouttiere[]) {
        const mur = facade(bati, cote)
        const [x, , z] = devant(mur, u, 0, 0)
        const [lx, ly, lz] = devant(mur, u, TROTTOIR, 1.8)
        poser(lx, ly, lz, [(x - lx) / 1.8, (z - lz) / 1.8])
        let temps = 0
        for (; temps < 22 && !(robot.corps.auSol && robot.corps.y >= bati.haut - 0.01); temps += 1 / 120) robot.pas()
        if (temps >= 22) ratees.push(`${(mur.x - enX(0)).toFixed(0)}, ${(mur.z - enZ(0)).toFixed(0)} ${cote}, u ${u.toFixed(1)}, haut ${bati.haut} : ${robot.corps.y.toFixed(1)}, ${robot.jeu.mouvement}`)
      }
      expect(GOUTTIERES.length).toBeGreaterThan(80)
      expect(ratees).toEqual([])
    }, 60_000)

    it('le retour au départ le laisse dans le quartier s’il y est', () => {
      poser(enX(-200), 0.2, enZ(-62))
      robot.jeu.revenir()
      expect([robot.corps.x, robot.corps.z]).toEqual([DEPART.x, DEPART.z])
    })
  })

  describe('le métro', () => {
    const X = enX(METRO.u)

    it.each(BOUCHES.map(({ haut, bas }) => [haut, bas] as const))('la bouche en %s : on descend au quai et on remonte, sans sauter', (haut, bas) => {
      const sens = Math.sign(haut - bas)
      poser(X, TROTTOIR, enZ(haut + sens * 3))
      suivre([[X, enZ(haut + sens)], [X, enZ(bas - sens * 1.5)]])
      expect(robot.corps.y).toBeCloseTo(QUAI, 1)
      suivre([[X, enZ(bas)], [X, enZ(haut + sens * 2)]])
      expect(robot.corps.y).toBeGreaterThan(-0.01)
    })

    it('on monte dans une rame à quai, elle nous emmène à l’autre station, et on en descend', () => {
      const rame = robot.jeu.metro!.rames.find(({ sens }) => sens === 1)!
      const [sud, nord] = LIGNE.stations as [number, number]
      poser(X, QUAI, sud + 3.6)
      robot.jusqua(() => rame.arret > 0 && rame.arret < 7.5 && rame.portes === 1 && Math.abs(rame.z - sud) < 1, 120)
      suivre([[rame.x + rame.quai * 2.6, sud + 3.6], [rame.x, sud + 3.6]], 4)
      expect(robot.corps.y).toBeCloseTo(QUAI, 1)
      robot.jusqua(() => rame.arret <= 0, 12)
      robot.jusqua(() => rame.arret > 0 && rame.portes === 1, 40)
      expect(Math.abs(rame.z - nord)).toBeLessThan(1)
      expect(Math.abs(robot.corps.z - nord - 3.6)).toBeLessThan(1.5)
      suivre([[rame.x, nord + 3.6], [X, nord + 3.6]], 5)
      expect(robot.corps.y).toBeCloseTo(QUAI, 1)
    })

    it('sur les rails, la rame s’arrête devant lui sans le toucher', () => {
      const rame = robot.jeu.metro!.rames.find(({ sens }) => sens === 1)!
      const la = enZ(40)
      let contact = Infinity
      for (let temps = 0; temps < 90; temps += 1 / 120) {
        poser(rame.x, LIGNE.bas, la)
        robot.pas()
        if (rame.presente && rame.z < la) contact = Math.min(contact, la - rame.z)
      }
      // La moitié d'une rame, puis l'écart qu'elle lui laisse.
      expect(contact).toBeGreaterThan(21.5 + 0.8)
      expect(contact).toBeLessThan(21.5 + 5)
    })

    it('tombé sur les voies, il remonte sur le quai par les marches', () => {
      const bout = enZ(METRO.stations[0]! - METRO.demiStation)
      poser(X - 4.4, LIGNE.bas, bout - 4)
      suivre([[X - 2.2, bout - 3], [X - 2.2, bout + 2]])
      expect(robot.corps.y).toBeCloseTo(QUAI, 1)
    })
  })
})

describe('le plan du quartier', () => {
  it('aucun immeuble n’en touche un autre au sol', () => {
    const coins = ({ x, z, cap = 0 }: Bati): [number, number][] => {
      const [s, c] = [Math.sin(enRadians(cap)), Math.cos(enRadians(cap))]
      const [mx, mz, l, p] = [(x[0] + x[1]) / 2, (z[0] + z[1]) / 2, (x[1] - x[0]) / 2 - 0.05, (z[1] - z[0]) / 2 - 0.05]
      return ([[-l, -p], [l, -p], [l, p], [-l, p]] as const).map(([dx, dz]) => [mx + dx * c + dz * s, mz - dx * s + dz * c])
    }
    /** Deux rectangles sont séparés si l'un des axes de l'un ou de l'autre passe entre eux. */
    const touchent = (un: Bati, autre: Bati) => {
      const [a, b] = [coins(un), coins(autre)]
      return [un.cap ?? 0, autre.cap ?? 0].flatMap((cap) => [cap, cap + 90]).every((cap) => {
        const [dx, dz] = [Math.sin(enRadians(cap)), Math.cos(enRadians(cap))]
        const [pa, pb] = [a, b].map((points) => points.map(([x, z]) => x * dx + z * dz)) as [number[], number[]]
        return Math.max(...pa) > Math.min(...pb) && Math.max(...pb) > Math.min(...pa)
      })
    }
    const auSol = IMMEUBLES.filter(({ bas = 0 }) => bas === 0)
    const genants = auSol.flatMap((un, i) => auSol.slice(i + 1).filter((autre) => touchent(un, autre)).map((autre) => [un, autre].map(({ x, z }) => [x[0] - enX(0), z[0] - enZ(0)].map(Math.round))))
    expect(genants).toEqual([])
  })

  it('ses toits ne sont jamais tous à la même hauteur', () => {
    const hauteurs = new Set(IMMEUBLES.map(({ haut }) => Math.round(haut)))
    expect(hauteurs.size).toBeGreaterThan(20)
  })
})

describe('la nuit', () => {
  const passer = (ambiance: Ambiance, x: number, duree: number, reglages = reglagesDeDepart()) => {
    for (let t = 0; t < duree; t += 1 / 60) ambiance.avancer({ x, y: 0, z: ORIGINE.z }, reglages, 1 / 60)
    return ambiance.nuit
  }

  it('tombe doucement quand il entre, et le jour revient quand il sort', () => {
    const ambiance = new Ambiance(VILLE.nuit)
    expect(passer(ambiance, 0, 3)).toBe(0)
    const entre = passer(ambiance, enX(-20), 1)
    expect(entre).toBeGreaterThan(0)
    expect(entre).toBeLessThan(1)
    expect(passer(ambiance, enX(-20), 3)).toBe(1)
    expect(passer(ambiance, 0, 3)).toBe(0)
  })

  it('peut tomber partout, si on le demande', () => {
    const reglages = reglagesDeDepart()
    reglages.ambiance.partout = 1
    expect(passer(new Ambiance(undefined), 0, 3, reglages)).toBe(1)
  })
})
