import { beforeAll, describe, expect, it } from 'vitest'
import { MANNEQUIN } from '../src/affichage/mannequin'
import { Moule, mouvementsDeBase } from '../src/affichage/moule'
import { hasard } from '../src/commun/maths'
import { ENNEMI } from '../src/ennemis/apparence'
import { habiller, NOMS, recruter } from '../src/ennemis/garde-robe'
import { gestesDe, TENU } from '../src/ennemis/gestes'
import type { Mannequin } from '../src/simulation/adversaires/mannequin'
import { PAS } from '../src/simulation/horloge'
import { Pouvoirs } from '../src/simulation/pouvoirs'
import type { Arme } from '../src/ville/elements'
import { RECOINS } from '../src/ville/grand-quartier/bandes'
import { enX, enZ, RESEAU } from '../src/ville/grand-quartier/plan'
import { GROUPES, GUET } from '../src/ville/quartier'
import { Plan } from '../src/ville/reseau'
import { salleEssai } from '../src/ville/salle-essai'
import { RobotDe } from './robots'

const ARMES: readonly Arme[] = ['poings', 'poing américain', 'couteau', 'batte', 'tuyau']
const TOUS = NOMS.flatMap((nom) => ARMES.flatMap((arme) => Array.from({ length: 30 }, (_, n) => habiller(nom, arme, hasard(n * 13 + 1)))))

describe('les ennemis', () => {
  let moule: Moule
  beforeAll(async () => {
    moule = await Moule.lire(ENNEMI, await Moule.lire(MANNEQUIN, await mouvementsDeBase()))
  })

  it('ne portent que des pièces qui existent, et toutes servent à quelqu’un', () => {
    const connues = new Set(moule.pieces.flatMap(({ formes }) => formes))
    const portees = new Set(TOUS.flatMap(({ pieces }) => pieces))
    expect([...portees].filter((nom) => !connues.has(nom))).toEqual([])
    expect([...connues].filter((nom) => !portees.has(nom))).toEqual([])
  })

  it('restent plus légers qu’un mannequin d’encre', () => {
    for (const { pieces, teintes } of TOUS.filter((_, n) => n % 7 === 0)) {
      expect(moule.composer(pieces, teintes).pieces.reduce((somme, { triangles }) => somme + triangles.length / 3, 0)).toBeLessThan(19_500)
    }
  })

  it('ont tous les gestes de leur arme, et ceux de leur victime', () => {
    for (const nom of [...ARMES.flatMap(gestesDe), TENU.cogne, TENU.menace]) {
      expect(moule.animations.has(nom), nom).toBe(true)
      expect(moule.infos[nom]!.duree, nom).toBeGreaterThan(0)
    }
    // Ceux qui le déplacent disent à quelle vitesse, pour que ses pieds ne glissent pas.
    for (const nom of ARMES.flatMap(gestesDe)) if (/^(Avance|Contourne|Marche|Course|Detale)/.test(nom)) expect(moule.infos[nom]!.vitesse, nom).toBeGreaterThan(0)
  })

  it('chaque arme trouve quelqu’un pour la porter', () => {
    for (const arme of ARMES) for (let n = 0; n < 20; n++) expect(NOMS).toContain(recruter(arme, hasard(n)))
  })
})

/** Quelqu'un qui sait se battre, mais ne fait rien. */
class Costaud extends Pouvoirs {
  override get seBat(): boolean {
    return true
  }
}
const VILLE = salleEssai()
const PLACE = GROUPES[5]!

describe('une bande', () => {
  const bande = ({ jeu }: RobotDe, numero: number): Mannequin[] => jeu.adversaires.mannequins.filter(({ depart }) => depart.groupe === numero)
  function face(x: number, y: number, z: number, pouvoirs: Pouvoirs = new Costaud()): RobotDe {
    const robot = new RobotDe(pouvoirs, VILLE)
    robot.jeu.corps.placer(x, y, z, 0)
    return robot
  }
  const attendre = (robot: RobotDe, duree: number, regarder: () => void = () => {}): void => {
    for (let i = 0; i < duree / PAS; i++) {
      robot.pas()
      regarder()
    }
  }
  const battre = (eux: readonly Mannequin[]): void => {
    for (const lui of eux) lui.recevoir({ genre: 'projette', plie: true, pousse: 2, monte: 2 }, 0, 1, 0, 0)
  }

  it('dans la ville, chacune se tient au sol, à l’écart des rues, et personne n’est dans un mur', () => {
    const plan = new Plan(RESEAU)
    RECOINS.forEach(({ u, v, nombre }, n) => {
      const robot = face(enX(u), 0, enZ(v), new Pouvoirs())
      const siens = bande(robot, 10 + n)
      expect(siens).toHaveLength(nombre)
      attendre(robot, 1)
      for (const lui of siens) {
        const { bord, trottoir } = plan.ecart(lui.x, lui.z)
        expect(bord - trottoir, `recoin ${n}`).toBeGreaterThan(0)
        // Le décor ne l'a pas repoussé : il n'était dans rien.
        expect(Math.hypot(lui.x - lui.depart.x, lui.z - lui.depart.z), `recoin ${n}`).toBeLessThan(0.1)
        expect(lui.y, `recoin ${n}`).toBeLessThan(0.3)
        expect(lui.y, `recoin ${n}`).toBeGreaterThan(-0.05)
        for (let sens = 0; sens < 8; sens++) {
          const mur = robot.jeu.terrain.rayon(lui.x, lui.y + 1, lui.z, Math.sin((sens * Math.PI) / 4), 0, Math.cos((sens * Math.PI) / 4), 0.4)
          expect(mur, `recoin ${n}`).toBeNull()
        }
      }
    })
  })

  it('traîne sans s’occuper de quelqu’un qui ne se bat pas', () => {
    const robot = face(PLACE.x, 0, PLACE.z - 8, new Pouvoirs())
    attendre(robot, 4)
    expect(bande(robot, 5).every(({ humeur }) => humeur === 'traine')).toBe(true)
  })

  it('le repère, l’un d’eux le nargue, puis ils l’encerclent et le frappent', () => {
    const robot = face(PLACE.x, 0, PLACE.z - 10)
    attendre(robot, 0.5)
    const eux = bande(robot, 5)
    expect(eux.filter(({ humeur }) => humeur === 'nargue')).toHaveLength(1)
    let frappe = false
    attendre(robot, 14, () => (frappe ||= eux.some(({ etat }) => etat === 'attaque')))
    expect(frappe).toBe(true)
    expect(eux.every(({ humeur }) => humeur === 'combat' || humeur === 'court')).toBe(true)
    const loin = eux.map(({ x, z }) => Math.hypot(x - robot.jeu.corps.x, z - robot.jeu.corps.z))
    expect(Math.max(...loin)).toBeLessThan(6.5)
  })

  it('l’oublie quand il est loin, et rentre à sa place', () => {
    const robot = face(PLACE.x, 0, PLACE.z - 8)
    attendre(robot, 3)
    const eux = bande(robot, 5)
    robot.jeu.corps.placer(0, 0, 20, 0)
    attendre(robot, 25)
    for (const { x, z, humeur, depart } of eux) {
      expect(humeur).toBe('traine')
      expect(Math.hypot(x - depart.x, z - depart.z)).toBeLessThan(1)
    }
  })

  it('presque tous à terre, les derniers s’enfuient et disparaissent', () => {
    const robot = face(PLACE.x, 0, PLACE.z - 6)
    attendre(robot, 2)
    const eux = bande(robot, 5)
    battre(eux.slice(0, 4))
    attendre(robot, 3)
    const fuyards = eux.slice(4)
    expect(fuyards.every(({ fuit }) => fuit)).toBe(true)
    let hors = 0
    attendre(robot, 18, () => (hors = Math.min(hors, ...fuyards.map(({ y, absent }) => (absent ? 0 : y)))))
    expect(fuyards.every(({ absent }) => absent)).toBe(true)
    expect(hors).toBeGreaterThan(-0.5)
  })

  it('sur un toit, personne ne se jette dans le vide pour lui', () => {
    const { x, y, z } = GROUPES[0]!
    const robot = face(x, y, z - 4)
    const eux = bande(robot, 0)
    attendre(robot, 2)
    robot.jeu.corps.placer(x, 0, GUET.z[0] - 3, 0)
    attendre(robot, 12, () => expect(Math.min(...eux.map((lui) => lui.y))).toBeGreaterThan(y - 0.1))
  })
})
