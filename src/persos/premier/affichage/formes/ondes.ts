import type { Camera } from '../../../../affichage/camera'
import type { Rendu } from '../../../../affichage/rendu'
import type { Terrain } from '../../../../simulation/terrain'
import type { Gouttes } from '../gouttes'
import { Croissant } from './croissant'
import { type Depart, Geyser } from './geyser'
import type { VueDuPremier } from '../vue'

/** Autant de chaque à la fois : il peut en lancer une autre avant que la première ait fini. */
const A_LA_FOIS = 2
/** Sous le croissant, une goutte tombe à chaque fois qu'il a parcouru tant, en mètres. */
const GOUTTE_TOUS_LES = 0.45
/** La lame abattue fend le sol devant lui, à partir de cette distance, à cette vitesse, et jusque-là : lâchée tôt, puis chargée à fond. En mètres. Géante, elle l'ouvre bien plus loin, et de tant de fois plus large et plus haut. */
const FENTE = { de: 0.75, vite: 34, jusque: [2.9, 5.4] } as const
const GEANTE = { nom: 'Final demesure', jusque: 9.5, large: 1.55 } as const

/** À l'image, ce que ses coups lourds envoient devant lui. */
export class OndesDEncre {
  private readonly croissants: readonly Croissant[]
  private readonly geysers: readonly Geyser[]
  /** Le sol que sa lame fend en deux, et jusqu'où il s'est ouvert. */
  private readonly fente: Geyser
  private ouvert = 0
  /** Le chemin du croissant où est tombée la dernière goutte. */
  private seme = 0

  constructor(rendu: Rendu, private readonly gouttes: Gouttes, private readonly terrain: Terrain) {
    this.croissants = Array.from({ length: A_LA_FOIS }, () => new Croissant(rendu))
    this.geysers = Array.from({ length: A_LA_FOIS }, () => new Geyser(rendu))
    this.fente = new Geyser(rendu)
  }

  /** Sa lame vient de s'abattre jusque dans le sol. */
  fendre({ x, y, z, cap, frappe: { nom, charge }, mouvement }: VueDuPremier): void {
    const pleine = charge >= 1 || mouvement === 'finisher'
    const geante = nom === GEANTE.nom
    this.ouvert = FENTE.de
    this.fente.fendre({ x, y, z, dx: Math.sin(cap), dz: Math.cos(cap), pleine, large: geante ? GEANTE.large : 1, fait: FENTE.de, loin: geante ? GEANTE.jusque : FENTE.jusque[pleine ? 1 : 0] })
  }

  effacer(): void {
    for (const forme of [...this.croissants, ...this.geysers, this.fente]) forme.effacer()
  }

  avancer({ ondes }: VueDuPremier, camera: Camera, dt: number): void {
    const fait = (onde: Depart) => ondes.find((autre) => autre.onde === onde)?.fait ?? null
    for (const { onde } of ondes) {
      const formes: readonly (Croissant | Geyser)[] = onde.genre === 'croissant' ? this.croissants : this.geysers
      if (formes.some((forme) => forme.onde === onde)) continue
      const libre = formes.find((forme) => forme.onde === null) ?? formes[0]!
      libre.partir(onde)
      if (onde.genre === 'croissant') this.seme = onde.fait
    }
    for (const croissant of this.croissants) {
      if (!croissant.onde) continue
      const chemin = fait(croissant.onde)
      if (chemin === null) this.crever(croissant)
      else this.goutter(croissant, chemin, dt)
    }
    for (const geyser of this.geysers) {
      if (!geyser.onde) continue
      geyser.avancer(fait(geyser.onde), (x, z, haut) => this.sortir(geyser.onde!, x, z, haut, camera), dt)
    }
    if (this.fente.onde) {
      const fini = this.ouvert >= this.fente.onde.loin
      this.ouvert += FENTE.vite * dt
      this.fente.avancer(fini ? null : this.ouvert, (x, z, haut) => this.sortir(this.fente.onde!, x, z, haut, camera), dt)
    }
  }

  private goutter(croissant: Croissant, chemin: number, dt: number): void {
    const { dx, dz, y, vite, large } = croissant.onde!
    croissant.avancer(chemin, dt)
    while (this.seme + GOUTTE_TOUS_LES < chemin) {
      this.seme += GOUTTE_TOUS_LES
      const { x, z, y: haut } = croissant.ou
      const cote = Math.sin(this.seme * 9.7) * large * 0.7
      this.gouttes.semer([x + dz * cote, haut, z - dx * cote], [dx * vite * 0.3, 0.6, dz * vite * 0.3], y)
    }
  }

  /** Au bout de sa course, il se défait en gouttes. */
  private crever(croissant: Croissant): void {
    const { dx, dz, y } = croissant.onde!
    const { x, y: haut, z } = croissant.ou
    this.gouttes.eclater([x, haut, z], [dx, 0.1, dz], 7, 14, y)
    croissant.effacer()
  }

  /** Une lame crève le sol : il gicle autour d'elle. */
  private sortir({ y, dx, dz }: Depart, x: number, z: number, haut: number, camera: Camera): number {
    const sol = this.terrain.sol(x, z, 0.2, y + 0.5)?.hauteur ?? y
    this.gouttes.tacher([x, sol + 0.02, z], [0, 1, 0], 3, 0.7)
    this.gouttes.eclater([x, sol + 0.1, z], [dx * 0.4, 1, dz * 0.4], 3 + haut, 3, sol)
    camera.secouer(0.3)
    return sol
  }
}
