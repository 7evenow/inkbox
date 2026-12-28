import { hasard } from '../../commun/maths'
import type { Element, Lampe, Matiere } from '../elements'
import { boite, cloture, cylindre, pente } from '../formes'
import { grue } from '../grue'
import { arbre, banc, escalier, rebuts } from '../pieces'
import { antenne, applique, assembler, devant, type Facade, facade, lampadaire, type Morceau, morceau } from '../rue'
import { CHANTIER, facadeEst, IMMEUBLES, PARC, PARKING } from './immeubles'
import { escalierDuParking, TREMIE } from './cage-escalier'
import { CAGE, PLACES_PEINTES, SOLIDES_DU_TOIT, TOIT } from './toit-du-parking'
import { BORDS, DECROCHE, enX, enZ, GRANDE, MOYENNE, TROTTOIR } from './plan'

/** Les endroits qui ne ressemblent à aucun autre : ce sont eux qui disent où l'on est. */

const DECOR = { role: 'decor', fin: true } as const
/** Une boîte posée sur le plan : de quel `u` à quel `u`, de quel `v` à quel `v`. */
const pose = ([u1, u2]: readonly [number, number], [v1, v2]: readonly [number, number], bas: number, haut: number, matiere: Matiere, plus = {}): Element =>
  boite([enX((u1 + u2) / 2), bas, enZ((v1 + v2) / 2)], [u2 - u1, haut - bas, v2 - v1], matiere, plus)

/** Un étal de marché, sous sa toile. */
function etal(u: number, v: number, cap: number, toile: Matiere): Morceau {
  const pied: Facade = { x: enX(u), z: enZ(v), cap, largeur: 3 }
  const marchandises: Matiere[] = ['corail', 'jaune', 'vertAuto', 'violet', 'corail']
  return morceau({
    elements: [
      boite(devant(pied, 0, TROTTOIR, 0), [3, 0.85, 1.1], 'briqueSombre', { cap }),
      ...marchandises.map((matiere, i) => boite(devant(pied, (i - 2) * 0.56, TROTTOIR + 0.85, 0), [0.5, 0.16, 0.9], matiere, { cap, ...DECOR })),
      ...[-1.55, 1.55].flatMap((cote) => [-0.8, 1.1].map((dehors) => cylindre(devant(pied, cote, TROTTOIR, dehors), 0.05, dehors > 0 ? 2.2 : 2.7, 'encre', DECOR))),
      pente(devant(pied, 0, TROTTOIR + 2.2, 0.15), [3.6, 0.55, 2.3], toile, { cap: cap + 180 }),
      cylindre(devant(pied, 0, TROTTOIR + 1.85, 0.4), 0.16, 0.3, 'neonJaune', DECOR),
    ],
    lampes: [{ x: devant(pied, 0, 0, 0.6)[0], y: TROTTOIR + 1.8, z: devant(pied, 0, 0, 0.6)[2], matiere: 'neonJaune', force: 0.6, portee: 9, cap, penche: 50 }],
  })
}

/** La place : le marché, des arbres, et les deux bouches de métro au milieu. */
function place(): Morceau[] {
  const [sud, nord, est] = [-62 + MOYENNE, -MOYENNE, -130 - MOYENNE]
  const elements: Element[] = []
  // Son sol suit l'avenue en biais, marche après marche. Il s'ouvre sur les escaliers du métro.
  const [m1, m2] = [-149.6, -146.4]
  for (let v = sud; v < nord - 0.1; v += 2.825) {
    const ouest = facadeEst(v + 2.825)
    if (ouest < m1) elements.push(pose([Math.max(ouest, -999), Math.min(m1, est)], [v, v + 2.825], 0, TROTTOIR, 'trottoir'))
  }
  elements.push(pose([m2, est], [sud, nord], 0, TROTTOIR, 'trottoir'))
  for (const [v1, v2] of [[sud, -51], [-39.5, -23.5], [-12, nord]] as const) elements.push(pose([m1, m2], [v1, v2], 0, TROTTOIR, 'trottoir'))
  // Au milieu, un bassin et sa colonne : un repère, et de quoi grimper.
  const [x, z] = [enX(-160), enZ(-22)]
  elements.push(
    cylindre([x, TROTTOIR, z], 3.4, 0.55, 'beton'),
    cylindre([x, TROTTOIR + 0.55, z], 3, 0.05, 'verreAuto', DECOR),
    cylindre([x, TROTTOIR, z], 1.1, 1.5, 'trottoir'),
    cylindre([x, TROTTOIR + 1.5, z], 0.42, 7.2, 'metal', { prise: 'poteau', fin: true }),
    ...[3.2, 5.2, 7.2].map((y, i) => cylindre([x, TROTTOIR + y, z], 0.75 - i * 0.12, 0.2, 'neonCyan', DECOR)),
    cylindre([x, TROTTOIR + 8.7, z], 0.9, 0.5, 'neonCyan', { fin: true }),
  )
  for (const [i, [u, v]] of ([[-141.6, -48], [-141.6, -36], [-141.6, -24], [-154, -46], [-166, -34], [-171, -13], [-182, -11.5]] as const).entries()) elements.push(...arbre(enX(u), enZ(v), TROTTOIR, 1.2 + (i % 3) * 0.15, 800 + i))
  for (const [u, v, cap] of [[-155.6, -26, -90], [-155.6, -18, -90], [-164.4, -22, 90], [-142.5, -30, -90], [-142.5, -42, -90]] as const) elements.push(...banc(enX(u), enZ(v), cap, TROTTOIR))
  return [
    morceau({ elements, lampes: [{ x, y: 8.6, z, matiere: 'neonCyan', force: 1.3, portee: 22, cap: 0, penche: 88 }] }),
    etal(-160, -34, 0, 'corail'), etal(-155.4, -34, 0, 'jaune'), etal(-160, -39, 180, 'violet'), etal(-155.4, -39, 180, 'corail'),
    etal(-172, -18.5, 60, 'jaune'), etal(-176.5, -10.8, 60, 'corail'),
    lampadaire(enX(-152), enZ(-30), 270, TROTTOIR), lampadaire(enX(-170), enZ(-26), 150, TROTTOIR),
  ]
}

/** La tour de la radio, au bout de la rue du pont : on la voit de tout le quartier. */
function tour(): Morceau[] {
  const pied = IMMEUBLES.find(({ nom }) => nom === 'tour')!
  const [x, z, cap] = [(pied.x[0] + pied.x[1]) / 2, (pied.z[0] + pied.z[1]) / 2, pied.cap!]
  const [l, p] = [pied.x[1] - pied.x[0], pied.z[1] - pied.z[0]]
  const elements: Element[] = []
  let bas = pied.haut
  const ceinture = (y: number, large: number, profond: number, neon: Matiere) => boite([x, y, z], [large + 0.3, 0.3, profond + 0.3], neon, { cap, ...DECOR })
  for (const [retrait, haut, matiere] of [[2.4, 58, 'briqueSombre'], [5.2, 74, 'verre'], [7.4, 82, 'briqueSombre']] as const) {
    const [large, profond] = [l - 2 * retrait, p - 2 * retrait]
    elements.push(boite([x, bas, z], [large, haut - bas, profond], matiere, { cap }), boite([x, haut, z], [large + 0.5, 0.6, profond + 0.5], 'trottoir', { cap }), ceinture(haut - 0.4, large, profond, haut > 70 ? 'neonRose' : 'neonCyan'))
    bas = haut + 0.6
  }
  elements.push(ceinture(pied.haut - 0.5, l, p, 'neonCyan'), ...antenne(x, bas, z, 22))
  // Son nom descend sur la façade, du côté de la rue du pont.
  const mur = facade(pied, 'est')
  const texte = 'RADIO'
  const lettres = [...texte].map((signe, i) => ({ motif: 'texte' as const, texte: signe, x: devant(mur, 0, 0, 0.62)[0], y: 32 - i * 5.2, z: devant(mur, 0, 0, 0.62)[2], taille: 4.4, cap: mur.cap, matiere: 'neonRose' as const }))
  elements.push(
    boite(devant(mur, 0, 8.6, 0.3), [5, 26.6, 0.6], 'encre', { cap: mur.cap, ...DECOR }),
    ...[-2.55, 2.55].map((cote) => boite(devant(mur, cote, 8.6, 0.3), [0.14, 26.6, 0.7], 'neonRose', { cap: mur.cap, ...DECOR })),
    // L'entrée, sous une marquise où se poser.
    boite(devant(mur, 0, 5.2, 1.4), [12, 0.5, 2.8], 'metal', { cap: mur.cap }),
    boite(devant(mur, 0, 5.05, 2.75), [12.1, 0.2, 0.14], 'neonJaune', { cap: mur.cap, ...DECOR }),
    boite(devant(mur, 0, 0.1, 0.05), [9, 4.2, 0.14], 'vitrine', { cap: mur.cap, ...DECOR }),
  )
  const [lx, , lz] = devant(mur, 0, 0, 3)
  return [
    morceau({ elements, peintures: lettres, lampes: [{ x: lx, y: 21, z: lz, matiere: 'neonRose', force: 2.4, portee: 40, cap: mur.cap, penche: 30 }, { x: lx, y: 4.8, z: lz, matiere: 'neonJaune', force: 1, portee: 15, cap: mur.cap, penche: 70 }] }),
    applique(facade(pied, 'ouest'), 4, 4.6, 'neonJaune'), applique(facade(pied, 'nord'), 0, 4.6, 'neonRouge'),
  ]
}

/** Le parc : une butte de pierre au-dessus des toits bas, percée d'un passage. On y monte par trois escaliers. */
function parc(): Morceau[] {
  const [[u1, u2], [v1, v2]] = [PARC.u, PARC.v]
  const [haut, cime] = [4.2, 7.6]
  const [est, sud, nord] = [u2 - 7, v1 + 7, v2 - 7]
  const passage = [-378, -374] as const
  const milieu = -31
  const elements: Element[] = [
    pose([u1, u2], [v1, v2], 0, TROTTOIR, 'trottoir'),
    pose([u1, passage[0]], [sud, nord], 0, haut, 'beton'),
    pose([passage[1], est], [sud, nord], 0, haut, 'beton'),
    pose([passage[0], passage[1]], [sud, nord], 3.2, haut, 'beton'),
    pose([u1, passage[0] - 4], [-20, nord - 4], haut, cime, 'beton'),
    // Un muret court au bord, sauf devant les escaliers.
    ...([[sud, milieu - 5], [milieu + 5, nord]] as const).map((v) => pose([est - 0.4, est], v, haut, haut + 0.6, 'trottoir')),
    pose([u1, -360], [sud, sud + 0.4], haut, haut + 0.6, 'trottoir'), pose([-352, est], [sud, sud + 0.4], haut, haut + 0.6, 'trottoir'),
    pose([u1, est], [nord - 0.4, nord], haut, haut + 0.6, 'trottoir'),
    ...escalier(enX(est + 6.3), enZ(milieu), -90, TROTTOIR, haut, 6.3, 10, 'trottoir'),
    ...escalier(enX(-356), enZ(sud - 6.3), 0, TROTTOIR, haut, 6.3, 8, 'trottoir'),
    ...escalier(enX(passage[0] - 4 + 5.4), enZ(-8), -90, haut, cime, 5.4, 5, 'trottoir'),
  ]
  // De l'herbe, coupée par les allées qui vont d'un escalier à l'autre.
  const herbe = (u: readonly [number, number], v: readonly [number, number], bas: number) => elements.push(pose(u, v, bas, bas + 0.05, 'vertAuto', { role: 'decor' }))
  for (const v of [[sud + 1, milieu - 3], [milieu + 3, nord - 1]] as const) {
    herbe([-371, -358.5], v, haut)
    herbe([-355, est - 3.2], v, haut)
  }
  herbe([u1 + 1, passage[0] - 1.5], [sud + 1, -21], haut)
  herbe([u1 + 1, passage[0] - 5], [-19, nord - 5], cime)
  const lampes: Morceau[] = []
  for (let v = sud + 8; v < nord - 4; v += 14) {
    elements.push(boite([enX(-376), 3.06, enZ(v)], [0.3, 0.14, 1.6], 'neonJaune', DECOR))
    lampes.push(morceau({ lampes: [{ x: enX(-376), y: 2.95, z: enZ(v), matiere: 'neonJaune', force: 0.7, portee: 11, cap: 0, penche: 88 }] }))
  }
  // En haut, un kiosque à musique.
  const [kx, kz] = [enX(-391), enZ(4)]
  elements.push(cylindre([kx, cime, kz], 4.2, 0.5, 'trottoir'), cylindre([kx, cime + 3.9, kz], 4.6, 0.35, 'corail'), cylindre([kx, cime + 4.25, kz], 2.6, 0.7, 'corail'))
  for (let i = 0; i < 8; i++) elements.push(cylindre([kx + Math.sin((i * Math.PI) / 4) * 3.8, cime + 0.5, kz + Math.cos((i * Math.PI) / 4) * 3.8], 0.1, 3.4, 'metal', { fin: true, prise: 'poteau' }))
  lampes.push(morceau({ lampes: [{ x: kx, y: cime + 3.6, z: kz, matiere: 'neonJaune', force: 1.1, portee: 15, cap: 0, penche: 88 }] }))
  const tirage = hasard(77)
  for (let v = sud + 5; v < nord - 3; v += 9.5) {
    for (const u of [-399, -390, -369, -360, -351.5]) {
      if (Math.abs(v - milieu) < 6 && u > -365) continue
      const enHaut = u < -382 && v > -20
      if ((enHaut && Math.hypot(u + 391, v - 4) < 8) || (u < -372 && Math.abs(v + 8) < 5) || tirage() < 0.22) continue
      elements.push(...arbre(enX(u + tirage() * 3 - 1.5), enZ(v + tirage() * 3 - 1.5), enHaut ? cime : haut, 1.05 + tirage() * 0.55, Math.round(u * 7 + v * 3 + 5000)))
    }
  }
  for (const v of [-70, -52, -44, -16, -4, 10]) elements.push(...banc(enX(est - 1.6), enZ(v), -90, haut))
  for (const v of [-66, -31, 6]) lampes.push(lampadaire(enX(est - 1), enZ(v + 6), -90, haut))
  lampes.push(lampadaire(enX(-364), enZ(-46), 90, haut), lampadaire(enX(-365), enZ(-20), 90, haut), lampadaire(enX(-364), enZ(-72), 90, haut), lampadaire(enX(-357), enZ(-58), 90, haut), lampadaire(enX(-357), enZ(-8), 90, haut), lampadaire(enX(-384), enZ(-60), 90, haut), lampadaire(enX(-384), enZ(-32), 90, haut))
  return [morceau({ elements }), ...lampes]
}

/** Le parking : quatre dalles ouvertes à tous les vents, et des rampes de l'une à l'autre. */
function parking(): Morceau[] {
  const [u1, u2, v1, v2] = [PARKING.u[0] + 3, PARKING.u[1] - 4, PARKING.v[0] + 5, PARKING.v[1] - 1.5]
  const [pas, rampe, large] = [3.4, 17, 5.4]
  const elements: Element[] = []
  const lampes: Morceau['lampes'] = []
  const interieur = u2 - large
  const moitie = (v1 + v2) / 2
  /** La rampe d'un étage : une fois au sud, une fois au nord. */
  const debutDe = (n: number) => (n % 2 ? moitie + 3 : v1 + 4)
  for (let n = 0; n <= 4; n++) {
    const y = n * pas
    if (n < 4) {
      const debut = debutDe(n)
      elements.push(pente([enX(interieur + large / 2), y, enZ(debut + rampe / 2)], [large - 0.4, pas, rampe], 'asphalte'))
    }
    if (n === 0) continue
    const trou = debutDe(n - 1)
    if (n < 4) elements.push(pose([u1, interieur], [v1, v2], y - 0.35, y, 'trottoir'))
    else {
      // Le toit s'ouvre au-dessus de l'escalier : la dalle se pose en quatre, autour de la trémie.
      const enU = (a: number) => TOIT.x + a - enX(0)
      const enV = (b: number) => TOIT.z + b - enZ(0)
      const [g, d] = [enU(TREMIE.a[0]), enU(TREMIE.a[1])]
      const [h, b] = [enV(TREMIE.b[0]), enV(TREMIE.b[1])]
      for (const [us, vs] of [[[u1, g], [v1, v2]], [[d, interieur], [v1, v2]], [[g, d], [v1, h]], [[g, d], [b, v2]]] as const) elements.push(pose(us, vs, y - 0.35, y, 'trottoir'))
    }
    elements.push(pose([interieur, u2], [v1, trou], y - 0.35, y, 'trottoir'), pose([interieur, u2], [trou + rampe, v2], y - 0.35, y, 'trottoir'))
    const garde = { fin: true }
    elements.push(pose([u1, u1 + 0.25], [v1, v2], y, y + 0.9, 'beton', garde), pose([u2 - 0.25, u2], [v1, v2], y - 0.35, y + 0.9, 'beton', garde), pose([u1, u2], [v1, v1 + 0.25], y, y + 0.9, 'beton', garde), pose([u1, u2], [v2 - 0.25, v2], y, y + 0.9, 'beton', garde))
    for (const v of [v1 + 8, moitie, v2 - 8]) {
      for (const u of [u1 + 9, u1 + 24]) {
        elements.push(pose([u - 1.2, u + 1.2], [v - 0.09, v + 0.09], y - 0.47, y - 0.35, n % 2 ? 'neonCyan' : 'neonBlanc', DECOR))
        lampes.push({ x: enX(u), y: y - 0.55, z: enZ(v), matiere: n % 2 ? 'neonCyan' : 'neonBlanc', force: 0.65, portee: 13, cap: 0, penche: 88 })
      }
    }
  }
  for (let u = u1 + 0.5; u < interieur + 0.5; u += (interieur - u1 - 0.8) / 4) for (let v = v1 + 0.5; v < v2; v += (v2 - v1 - 1) / 6) elements.push(pose([u - 0.25, u + 0.25], [v - 0.25, v + 0.25], 0, 4 * pas - 0.35, 'beton', { fin: true }))
  const facadeDuParking: Facade = { x: enX((u1 + u2) / 2), z: enZ(v2), cap: 0, largeur: u2 - u1 }
  const ouvrage = morceau({
    elements: [...elements, ...escalierDuParking(pas), ...SOLIDES_DU_TOIT, boite(devant(facadeDuParking, -8, 4 * pas + 1.4, 0), [12, 2.6, 0.4], 'encre', { fin: true }), ...[-13, -3].map((cote) => boite(devant(facadeDuParking, cote, 4 * pas, 0), [0.2, 1.5, 0.2], 'encre', DECOR))],
    peintures: [{ motif: 'texte', texte: 'PARKING', x: devant(facadeDuParking, -8, 0, 0)[0], y: 4 * pas + 2.7, z: enZ(v2) + 0.21, taille: 1.6, cap: 0, matiere: 'neonJaune' }, ...PLACES_PEINTES],
    lampes: [...lampes, { x: devant(facadeDuParking, -8, 0, 0)[0], y: 4 * pas + 2.7, z: enZ(v2) + 1, matiere: 'neonJaune', force: 1.2, portee: 20, cap: 0, penche: 40 }],
  })
  return [ouvrage, ...eclairageDuToit()]
}

/** Le dernier étage est à ciel ouvert : des lampadaires derrière les voitures, et un projecteur sur la cage d'escalier. On s'y bat de nuit. */
function eclairageDuToit(): Morceau[] {
  const rangees = [{ b: -17.4, cap: 0 }, { b: 21, cap: 180 }]
  const lampadaires = rangees.flatMap(({ b, cap }) =>
    [-14, -1, 12].map((a) => {
      const { elements, lampes } = lampadaire(TOIT.x + a, TOIT.z + b, cap, TOIT.y)
      // Plus forts que ceux des rues : ils doivent porter jusqu'au milieu du toit.
      return morceau({ elements, lampes: lampes.map((lampe) => ({ ...lampe, force: 1.5, portee: 24, penche: 62 })) })
    }),
  )
  const projecteur: Lampe = { x: TOIT.x + CAGE.a - CAGE.large / 2 - 0.35, y: TOIT.y + CAGE.haut + 0.5, z: TOIT.z + CAGE.b, matiere: 'neonJaune', force: 1.1, portee: 22, cap: -90, penche: 28 }
  // Le projecteur, lui, est déjà dessiné sur la cage.
  return [...lampadaires, morceau({ lampes: [projecteur] })]
}

/** Le chantier : un immeuble dont il n'y a que les dalles et les poteaux, sa grue, et ce qu'il reste à monter. */
function chantier(): Morceau[] {
  const [[u1, u2], [v1, v2]] = [CHANTIER.u, CHANTIER.v]
  const [g, d, b, h] = [u1 + 22, u1 + 58, v1 + 3, v2 - 5]
  const etage = 3.6
  const elements: Element[] = []
  for (let n = 1; n <= 5; n++) {
    // Chaque dalle s'arrête un peu avant celle d'en dessous.
    const fin = d - Math.max(0, n - 2) * 7
    const y = n * etage
    elements.push(pose([g, fin], [b, h], y - 0.3, y, 'beton'))
    if (n > 1) elements.push(pose([g + (n % 2 ? 1 : fin - g - 1.4), g + (n % 2 ? 1.4 : fin - g - 1)], [b, h], y - etage, y - 0.3, 'beton', { fin: true }))
    const [pied, cap] = n % 2 ? [g + 2, 90] : [Math.min(fin, d) - 2, -90]
    // Une planche monte d'une dalle à l'autre, par l'extérieur.
    elements.push(pente([enX(pied + (cap > 0 ? 4 : -4)), y - etage, enZ(h + 0.9)], [1.6, etage, 8], 'crepi', { cap }))
  }
  for (let u = g + 0.5; u <= d; u += 7) for (const v of [b + 0.5, (b + h) / 2, h - 0.5]) {
    const niveaux = 5 - Math.max(0, Math.ceil((u - (d - 21)) / 7))
    elements.push(pose([u - 0.22, u + 0.22], [v - 0.22, v + 0.22], 0, Math.max(2, Math.min(5, niveaux)) * etage + 1.3, 'briqueSombre', { fin: true }))
  }
  // La palissade, ouverte deux fois.
  for (const [de, a] of [[u1, u1 + 14], [u1 + 19, u1 + 52], [u1 + 57, u2 - 2]] as const) {
    elements.push(pose([de, a], [v2 - 0.6, v2 - 0.45], 0, 2.3, 'verreAuto', { fin: true }), pose([de, a], [v2 - 0.63, v2 - 0.42], 1.7, 1.95, 'jaune', DECOR))
  }
  // Des conteneurs, des tuyaux, des tas.
  const conteneurs: Matiere[] = ['bleuAuto', 'orangeAuto', 'vertAuto']
  for (const [i, matiere] of conteneurs.entries()) elements.push(boite([enX(u2 - 10 + (i === 2 ? 1 : 0)), i === 2 ? 2.6 : 0, enZ(v1 + 5 + (i % 2) * 3.4)], [6.1, 2.6, 2.44], matiere, { cap: i === 1 ? 4 : 0 }))
  elements.push(pente([enX(u1 + 9), 0, enZ(v1 + 9)], [7, 2.4, 6], 'crepi', { cap: 30 }), pente([enX(u1 + 12), 0, enZ(v1 + 12.5)], [6, 1.7, 5], 'crepi', { cap: 205 }), ...rebuts(enX(u2 - 16), enZ(v1 + 11), 0, 5), ...rebuts(enX(u1 + 17), enZ(v2 - 4), 0, 9))
  elements.push(...grue({ x: enX(u1 + 16), mat: enZ(v1 + 2), bout: enZ(v2 + 6), rue: 0 }, [{ y: 9.4, z: enZ(v1 + 15) }, { y: 11.2, z: enZ(v2 - 1) }]))
  const lampe = (u: number, y: number, v: number, matiere: Matiere): Morceau => morceau({
    elements: [boite([enX(u), y, enZ(v)], [0.5, 0.4, 0.3], matiere, DECOR)],
    lampes: [{ x: enX(u), y: y - 0.1, z: enZ(v), matiere: matiere, force: 1.3, portee: 22, cap: 0, penche: 65 }],
  })
  return [morceau({ elements }), lampe(g + 6, 3.4, h - 1, 'neonBlanc'), lampe(d - 6, 3.4, b + 3, 'neonJaune'), lampe(g + 10, 10.4, h - 1, 'neonBlanc'), lampe(u2 - 14, 5.4, v1 + 8, 'neonJaune')]
}

/** Les cours, au milieu des pâtés de maisons : un terrain de basket, des jardins, des garages. */
function cours(): Morceau[] {
  const elements: Element[] = []
  const morceaux: Morceau[] = []
  // Un terrain de basket entouré de logements.
  const [bu, bv] = [-91, 114]
  elements.push(pose([bu - 14, bu + 14], [bv - 7.5, bv + 7.5], 0, 0.03, 'corail', { role: 'decor' }), pose([bu - 13, bu + 13], [bv - 6.6, bv + 6.6], 0.03, 0.045, 'violet', { role: 'decor' }))
  for (const sens of [-1, 1]) {
    const x = enX(bu + sens * 13.4)
    elements.push(
      cylindre([x, 0, enZ(bv)], 0.1, 3.6, 'metal', { fin: true, prise: 'poteau' }),
      boite([x - sens * 0.7, 2.9, enZ(bv)], [0.08, 1.1, 1.8], 'mur', { fin: true }),
      boite([x - sens * 1.1, 3.05, enZ(bv)], [0.6, 0.05, 0.6], 'neonRouge', DECOR),
    )
    morceaux.push(lampadaire(enX(bu + sens * 9), enZ(bv + sens * 9), sens > 0 ? 180 : 0))
    elements.push(...banc(enX(bu + sens * 5), enZ(bv - sens * 9), sens > 0 ? 0 : 180, 0))
  }
  elements.push(...cloture([enX(bu - 15), enZ(bv - 9)], [enX(bu - 15), enZ(bv + 5)], 0.01).filter(({ role }) => role !== 'limite'))
  // Des jardins derrière les logements.
  for (const [u, v, n] of [[-300, -72, 3], [-299, -22, 3], [-301, 20, 2], [-319, 128, 2], [-300, 178, 3], [-367, 134, 2], [-368, 186, 3], [-205, 112, 2], [-243, -22, 2], [-271, 40, 1], [-256, 47, 1]] as const) {
    elements.push(pose([u - 4, u + 4], [v - 4.5, v + 4.5], 0, 0.35, 'briqueSombre'), pose([u - 3.7, u + 3.7], [v - 4.2, v + 4.2], 0.35, 0.4, 'vertAuto', { role: 'decor' }))
    for (let i = 0; i < n; i++) elements.push(...arbre(enX(u + (i - (n - 1) / 2) * 2.6), enZ(v + (i % 2 ? 2 : -1.6)), 0.38, 1 + (i % 2) * 0.3, Math.round(u * 5 + v + i * 17 + 9000)))
    elements.push(...banc(enX(u), enZ(v + 5.4), 0, 0))
    morceaux.push(lampadaire(enX(u + 4.8), enZ(v), -90))
  }
  return [morceau({ elements }), ...morceaux]
}

/** Le quai, à l'arrivée du pont : un banc de trottoir au-dessus du vide, d'où l'on revoit la salle d'essai. */
function quai(): Morceau[] {
  const elements: Element[] = [pose([-10, 0], [-9, 66], 0, TROTTOIR - 0.02, 'trottoir'), pose([-52, DECROCHE.u], [-104, -9], 0, TROTTOIR - 0.03, 'trottoir'), pose([DECROCHE.u, 0], [DECROCHE.v, -9], 0, TROTTOIR - 0.03, 'trottoir')]
  const morceaux: Morceau[] = []
  for (let v = 14; v < 200; v += 17) {
    elements.push(...banc(enX(-3), enZ(v), 90, v < 66 ? TROTTOIR : 0))
    morceaux.push(lampadaire(enX(-1.2), enZ(v + 6), -90, v < 60 ? TROTTOIR : 0))
  }
  for (const [i, [u, v]] of ([[-20, -17], [-10, -17.5], [-21, -23], [-34, -14]] as const).entries()) elements.push(...arbre(enX(u), enZ(v), TROTTOIR, 1.25, 870 + i))
  return [morceau({ elements }), ...morceaux, lampadaire(enX(-15), enZ(-21), 0, TROTTOIR)]
}

/** Une passerelle enjambe l'avenue, au nord. */
function passerelle(): Morceau {
  const [v, y, large] = [127.5, 6.2, 3]
  const [ouest, est] = [-250 - GRANDE + 3.3, -250 + GRANDE - 3.3]
  const elements: Element[] = [pose([ouest, est], [v - large / 2, v + large / 2], y - 0.4, y, 'trottoir')]
  for (const cote of [-1, 1]) {
    elements.push(pose([ouest, est], [v + (cote * large) / 2 - 0.08, v + (cote * large) / 2 + 0.08], y, y + 1, 'verreAuto', { fin: true }), pose([ouest, est], [v + (cote * large) / 2 - 0.1, v + (cote * large) / 2 + 0.1], y - 0.44, y - 0.3, 'neonCyan', DECOR))
  }
  for (const u of [ouest + 0.9, est - 0.9]) {
    elements.push(...escalier(enX(u), enZ(v + large / 2 + 10), 180, TROTTOIR, y, 10, 1.8, 'beton', false))
    elements.push(pose([u - 0.4, u + 0.4], [v - 0.4, v + 0.4], 0, y - 0.4, 'beton'))
  }
  return morceau({ elements, lampes: [-262, -250, -238].map((u) => ({ x: enX(u), y: y - 0.6, z: enZ(v), matiere: 'neonCyan' as const, force: 0.8, portee: 14, cap: 0, penche: 88 })) })
}

/** Plus loin, la ville continue : des façades où on ne peut pas aller. */
export function alentours(): Element[] {
  const tirage = hasard(41)
  const elements: Element[] = []
  const planter = (u: number, v: number, haut: number) => {
    const large = 16 + tirage() * 9
    const matiere = (['immeuble', 'verre', 'briqueSombre', 'immeuble', 'brique'] as const)[Math.floor(tirage() * 5)]!
    const [x, z] = [enX(u), enZ(v)]
    elements.push(boite([x, -8, z], [large, haut + 8, large], matiere, { role: 'decor' }), boite([x, haut, z], [large + 0.7, 0.8, large + 0.7], 'trottoir', { role: 'decor' }))
    if (tirage() < 0.35) elements.push(cylindre([x, haut + 0.8, z], 1.8, 3.4, 'beton', { role: 'decor' }))
  }
  for (const rang of [0, 1]) {
    const loin = 24 + rang * 30
    for (let i = 0; i <= 16; i++) {
      const ou = (i / 16) * 400 + (tirage() - 0.5) * 8
      const haut = () => 20 + rang * 12 + tirage() ** 1.6 * 46
      planter(BORDS.ouest + ou, BORDS.nord + loin + tirage() * 7, haut())
      if (BORDS.ouest + ou < -70) planter(BORDS.ouest + ou, BORDS.sud - loin - tirage() * 7, haut())
      planter(BORDS.ouest - loin - tirage() * 7, BORDS.sud + ou, haut())
    }
  }
  return elements
}

export const lieux = (): Morceau => assembler(...place(), ...tour(), ...parc(), ...parking(), ...chantier(), ...cours(), ...quai(), passerelle())

