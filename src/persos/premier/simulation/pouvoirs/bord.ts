import { angleCourt, borner } from '../../../../commun/maths'
import { degage } from '../../../../simulation/abords'
import { MAINS_LEVEES, MARCHE } from '../../../../simulation/corps'
import type { Jeu } from '../jeu'

/** Il vise depuis cette hauteur au-dessus de ses pieds. */
const YEUX = 1.4
/** Il vise entre ces deux écarts avec le regard, en radians : du milieu de l'écran jusqu'un peu au-dessus de lui. */
const [SOUS, SUR] = [-0.2, 0.15]
/** Un bord plus loin que ça de cette visée n'est pas pour lui. En radians. */
const CONE = 0.42
/** Plus près, sauter suffit. */
const PRES = 3
/** À visée égale, il préfère le plus proche. */
const LOINTAIN = 0.4
/** Un bord : le vide doit descendre d'au moins ça devant lui. */
const VIDE = 0.9
/** Sur un bord, il n'attrape pas le coin lui-même. */
const DU_COIN = 0.4
/** Ses pieds arrivent juste devant le bord, un peu au-dessus. */
const [DEVANT, AU_DESSUS] = [0.36, 0.14]
/** La place qu'il lui faut sur le bord : à cette distance, et de cette hauteur. */
const [DERRIERE, PLACE] = [0.4, 1.5]
/** Il ne vérifie que les meilleurs. */
const ESSAIS = 14

/** Un endroit que le fouet peut attraper. */
export interface Bord {
  readonly genre: 'bord' | 'barre' | 'poteau'
  /** Là où le fouet s'enroule. */
  readonly x: number
  readonly y: number
  readonly z: number
  /** Direction vers laquelle le bord est tourné. */
  readonly nx: number
  readonly nz: number
  /** Là où arrivent ses pieds. */
  readonly piedsX: number
  readonly piedsY: number
  readonly piedsZ: number
}

/** Le bord que regarde le joueur, ou null s'il n'y en a pas à portée. */
export function chercherUnBord(jeu: Jeu): Bord | null {
  const { corps, terrain, prises, ordres } = jeu
  const { reglages } = jeu.pouvoirs
  const cap = ordres.regard ?? corps.cap
  const [ox, oy, oz] = [corps.x, corps.y + YEUX, corps.z]
  const [fx, fz] = [Math.sin(cap), Math.cos(cap)]
  const { fouet: portee } = reglages.grappins
  const trouves: { bord: Bord; note: number }[] = []

  const proposer = (genre: Bord['genre'], x: number, y: number, z: number, nx: number, nz: number): void => {
    const [ex, ey, ez] = [x - ox, y - oy, z - oz]
    const distance = Math.hypot(ex, ey, ez)
    if (distance < PRES || distance > portee) return
    const pente = Math.atan2(ey, Math.hypot(ex, ez))
    const cote = angleCourt(Math.atan2(ex, ez) - cap) * Math.cos(pente)
    const haut = Math.max(ordres.hausse + SOUS - pente, pente - ordres.hausse - SUR, 0)
    const ecart = Math.hypot(cote, haut) / CONE
    if (ecart > 1) return
    const pieds =
      genre === 'bord'
        ? { piedsX: x + nx * DEVANT, piedsY: y + AU_DESSUS, piedsZ: z + nz * DEVANT }
        : { piedsX: x, piedsY: y - MAINS_LEVEES + 0.3, piedsZ: z }
    trouves.push({ bord: { genre, x, y, z, nx, nz, ...pieds }, note: ecart + (LOINTAIN * distance) / portee })
  }

  /** Le long d'une ligne : là où elle croise son regard, et le point le plus proche de lui. */
  const longer = (genre: Bord['genre'], x: number, y: number, z: number, ax: number, az: number, demi: number, nx: number, nz: number): void => {
    const ex = x - ox
    const ez = z - oz
    // Tout entière derrière lui, ou hors de portée.
    if (ex * fx + ez * fz + demi < 0 || ex * ex + ez * ez > (portee + demi) ** 2) return
    const croise = ax * fz - az * fx
    const limite = Math.max(0, demi - DU_COIN)
    const places = [-(ex * ax + ez * az)]
    if (Math.abs(croise) > 0.05) places.push((ez * fx - ex * fz) / croise)
    for (const place of places) {
      const leLong = borner(place, -limite, limite)
      proposer(genre, x + ax * leLong, y, z + az * leLong, nx, nz)
    }
  }

  for (const { x, y, z, axeX, axeZ, demi, nx, nz } of prises.aretes) {
    // Seuls les bords tournés vers lui : les autres sont de l'autre côté du toit.
    if ((ox - x) * nx + (oz - z) * nz > 0.3) longer('bord', x, y, z, axeX, axeZ, demi, nx, nz)
  }
  for (const { x, y, z, rayon } of prises.ronds) {
    const loin = Math.hypot(ox - x, oz - z)
    if (loin < rayon + 0.3) continue
    const [nx, nz] = [(ox - x) / loin, (oz - z) / loin]
    proposer('bord', x + nx * rayon, y, z + nz * rayon, nx, nz)
  }
  for (const { x, y, z, axeX, axeZ, demi } of prises.barres) longer('barre', x, y, z, axeX, axeZ, demi, 0, 0)
  for (const { x, z, bas, haut } of prises.poteaux) proposer('poteau', x, Math.max(bas + 1, Math.min(haut - 0.2, oy + 2)), z, 0, 0)

  const convient = ({ genre, x, y, z, nx, nz, piedsX, piedsY, piedsZ }: Bord): boolean => {
    if (genre === 'bord') {
      const dessus = terrain.sol(x - nx * 0.06, z - nz * 0.06, 0.02, y + MARCHE)
      if (!dessus || Math.abs(dessus.hauteur - y) > 0.05) return false
      const dessous = terrain.sol(x + nx * 0.3, z + nz * 0.3, 0.02, y + MARCHE)
      if (dessous && dessous.hauteur > y - VIDE) return false
      if (!degage(terrain, x - nx * DERRIERE, z - nz * DERRIERE, y, PLACE) || !degage(terrain, piedsX, piedsZ, piedsY, PLACE)) return false
    }
    // Rien entre lui et le bord, ni pour le fouet, ni pour lui.
    const [ex, ey, ez] = [x + nx * 0.12 - ox, y + 0.1 - oy, z + nz * 0.12 - oz]
    const distance = Math.hypot(ex, ey, ez)
    const marge = genre === 'poteau' ? 0.6 : 0.05
    return terrain.rayon(ox, oy, oz, ex / distance, ey / distance, ez / distance, distance - marge) === null
  }

  trouves.sort((a, b) => a.note - b.note)
  return trouves.slice(0, ESSAIS).find(({ bord }) => convient(bord))?.bord ?? null
}
