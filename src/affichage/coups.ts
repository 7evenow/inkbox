import * as THREE from 'three'
import type { NomDeCoup } from '../simulation/combat/coups'
import type { Evenement } from '../simulation/jeu'
import type { Main } from './bras'
import type { Camera } from './camera'
import { Eclat } from './eclat'
import { Flash } from './flash'
import type { Gouttes } from './gouttes'
import type { JambesDEncre } from './jambes'
import type { Manches } from './manches'
import type { Perso } from './perso'
import type { Rendu } from './rendu'
import { Sillage } from './sillage'
import type { Vue } from './vue'

/** Jusqu'où l'encre couvre le bras ou la jambe qui frappe, en mètres depuis le poignet, ou depuis la semelle. */
const [SUR_LE_BRAS, SUR_LA_JAMBE] = [0.24, 0.5]
/** Le trait part du bout du poing ou du pied : plus loin que l'os, en mètres. */
const [POING, PIED] = [0.08, 0.02]
/** Autant de gerbes à la fois : un coup peut toucher avant que la précédente ait séché. */
const GERBES = 4
const DUREE_DE_GERBE = 0.34

/** Un coup le touche à cette hauteur, en mètres. */
const POITRINE = 1.15
/** Pendant une esquive, son pied laisse un trait entre ces deux moments, de cette largeur. */
const [ESQUIVE, LARGE] = [[0.12, 0.8], 0.55]

/** À l'image, un coup : le membre qui frappe, de quand à quand il laisse son trait, la largeur du trait, et la direction du choc (à sa gauche, vers le haut, devant). */
interface Dessin {
  membre: 'main' | 'pied'
  cote: 'G' | 'D'
  trait: readonly [debut: number, fin: number]
  large: number
  sens: readonly [gauche: number, haut: number, devant: number]
}

const DESSINS: Record<NomDeCoup, Dessin> = {
  Direct: { membre: 'main', cote: 'D', trait: [0.2, 0.34], large: 0.32, sens: [0, 0.15, 1] },
  Crochet: { membre: 'main', cote: 'G', trait: [0.16, 0.42], large: 0.6, sens: [-0.7, 0.15, 1] },
  Retourne: { membre: 'pied', cote: 'D', trait: [0.24, 0.52], large: 1, sens: [-0.4, 0.15, 1] },
  Uppercut: { membre: 'main', cote: 'D', trait: [0.2, 0.46], large: 0.6, sens: [0, 1, 0.25] },
  'Air direct': { membre: 'main', cote: 'D', trait: [0.2, 0.34], large: 0.32, sens: [0, 0.15, 1] },
  'Air pied': { membre: 'pied', cote: 'G', trait: [0.22, 0.52], large: 1, sens: [0.4, 0.15, 1] },
  Marteau: { membre: 'main', cote: 'D', trait: [0.26, 0.5], large: 1, sens: [0, -1, 0.2] },
}

/** Un trait de pinceau suit le poing ou le pied qui frappe. Quand il touche : un éclair, une gerbe d'encre, et l'image qui tremble. */
export class EffetDesCoups {
  private readonly flash: Flash
  private readonly sillage: Sillage
  private readonly gerbes: { eclat: Eclat; ou: THREE.Vector3 }[]
  private gerbe = 0
  /** Il vient de toucher : l'éclair part de son poing, une fois sa pose choisie. */
  private choc: (Evenement & { nom: 'touché' }) | null = null

  constructor(
    rendu: Rendu,
    private readonly perso: Perso,
    private readonly gouttes: Gouttes,
    private readonly manches: Manches,
    private readonly jambes: JambesDEncre,
  ) {
    this.flash = new Flash(rendu)
    this.sillage = new Sillage(rendu)
    this.gerbes = Array.from({ length: GERBES }, () => ({ eclat: new Eclat(rendu), ou: new THREE.Vector3() }))
  }

  reagir(evenement: Evenement, { x, y, z }: Vue, camera: Camera): void {
    switch (evenement.nom) {
      case 'attaque': {
        if (!evenement.touche) break
        const { dx, dz } = evenement
        SENS.set(dx, 0.1, dz)
        OU.set(x - dx * 0.25, y + POITRINE, z - dz * 0.25)
        this.flash.jaillir(OU, SENS, 0.8)
        this.jaillir(OU, SENS, 0.7, DUREE_DE_GERBE)
        this.gouttes.eclater([OU.x, OU.y, OU.z], [dx, 0.1, dz], 5, 12, y)
        camera.secouer(1)
        break
      }
      case 'esquive':
        // Il pousse sur le sol : son encre y gicle. Au bon moment, elle éclate tout autour de lui.
        this.gouttes.tacher([x, y + 0.02, z], EN_L_AIR, evenement.parfaite ? 14 : 7, evenement.parfaite ? 0.7 : 0.35)
        this.gouttes.eclater([x, y + 0.1, z], EN_L_AIR, evenement.parfaite ? 4 : 2, evenement.parfaite ? 18 : 8, y)
        if (evenement.parfaite) this.jaillir(OU.set(x, y + 0.02, z), EN_HAUT, 0.7)
        break
      case 'touché':
        this.choc = evenement
        camera.secouer(evenement.fort ? 1 : 0.4)
        break
      case 'mannequin écrasé': {
        const { mur, choc } = evenement
        const ici = evenement
        // Contre un mur, il éclate à hauteur de poitrine. Au sol, plus il arrive vite, plus ça gicle.
        const fort = mur || choc > 14
        const ou = OU.set(ici.x, ici.y + (mur ? 0.9 : 0.02), ici.z)
        this.jaillir(ou, EN_HAUT, fort ? 1.7 : 1.1)
        if (!mur) this.gouttes.tacher([ici.x, ou.y, ici.z], [0, 1, 0], 16)
        this.gouttes.eclater([ici.x, ici.y + (mur ? 1 : 0.2), ici.z], [0, 1, 0], 4, 22, ici.y)
        camera.secouer(fort ? 0.9 : 0.3)
        break
      }
      case 'retour':
        this.choc = null
        this.flash.effacer()
        this.sillage.effacer()
        for (const { eclat } of this.gerbes) eclat.effacer()
    }
  }

  /** À appeler une fois sa pose choisie. */
  avancer(vue: Vue, oeil: THREE.Camera, dt: number): void {
    if (this.choc) this.eclater(this.choc, vue)
    this.choc = null
    this.peindre(vue, dt)
    this.flash.avancer(oeil, dt)
    for (const { eclat, ou } of this.gerbes) eclat.avancer(ou.x, ou.y, ou.z, dt)
  }

  /** L'encre couvre ce qui frappe, et laisse son trait dans l'air. */
  private peindre(vue: Vue, dt: number): void {
    const { mouvement, frappe: { nom, place } } = vue
    if (mouvement === 'esquive') return this.peindreLEsquive(vue, dt)
    if (mouvement !== 'coup') return this.sillage.avancer(null, LONG, 0, dt)
    const { membre, cote, trait: [debut, fin], large } = DESSINS[nom]
    // Le marteau se donne des deux mains.
    if (membre === 'pied') this.jambes.couvrir(SUR_LA_JAMBE)
    else for (const main of nom === 'Marteau' ? (['G', 'D'] as const) : [cote as Main]) this.manches.couvrir(main, SUR_LE_BRAS)
    const trace = place > debut && place < fin
    if (trace) this.suivre(nom)
    // Un direct file droit dans l'axe de son bras : son trait se voit de côté.
    if (nom === 'Direct' || nom === 'Air direct') LONG.copy(EN_HAUT)
    this.sillage.avancer(trace ? BOUT : null, LONG, large, dt)
  }

  /** Ses mains et ses jambes se couvrent d'encre, et un pied dessine toute sa figure. */
  private peindreLEsquive({ placeDEsquive: place, esquive: { miroir } }: Vue, dt: number): void {
    this.manches.couvrir('G', SUR_LE_BRAS)
    this.manches.couvrir('D', SUR_LE_BRAS)
    this.jambes.couvrir(SUR_LA_JAMBE)
    const trace = place > ESQUIVE[0]! && place < ESQUIVE[1]!
    if (trace) this.prendre('pied', miroir ? 'D' : 'G')
    this.sillage.avancer(trace ? BOUT : null, LONG, LARGE, dt)
  }

  /** Le bout du membre qui frappe, et sa direction. */
  private suivre(nom: NomDeCoup): void {
    const { membre, cote } = DESSINS[nom]
    this.prendre(membre, cote)
  }

  private prendre(membre: 'main' | 'pied', cote: 'G' | 'D'): void {
    const [racine, depasse] = membre === 'main' ? ['avantbras', POING] : ['mollet', PIED]
    BOUT.setFromMatrixPosition(this.perso.os(membre + cote).matrixWorld)
    LONG.setFromMatrixPosition(this.perso.os(racine + cote).matrixWorld).subVectors(BOUT, LONG).normalize()
    BOUT.addScaledVector(LONG, depasse)
  }

  private eclater({ coup, fort, dx, dz }: Evenement & { nom: 'touché' }, { y }: Vue): void {
    const [gauche, haut, devant] = DESSINS[coup].sens
    SENS.set(dz * gauche + dx * devant, haut, -dx * gauche + dz * devant)
    this.suivre(coup)
    this.flash.jaillir(BOUT, SENS, fort ? 0.86 : 0.55)
    this.jaillir(BOUT, SENS, fort ? 0.75 : 0.45, DUREE_DE_GERBE)
    const ou = [BOUT.x, BOUT.y, BOUT.z] as const
    this.gouttes.eclater(ou, [SENS.x, SENS.y, SENS.z], fort ? 6 : 4, fort ? 14 : 7, y)
    for (let i = 0; i < (fort ? 8 : 4); i++) this.gouttes.semer(ou, [SENS.x * 6, SENS.y * 5 + 1, SENS.z * 6], y)
  }

  private jaillir(ou: THREE.Vector3, sens: THREE.Vector3, taille: number, duree?: number): void {
    const gerbe = this.gerbes[this.gerbe]!
    this.gerbe = (this.gerbe + 1) % GERBES
    gerbe.ou.copy(ou)
    gerbe.eclat.jaillir(sens, taille, duree)
  }
}

const vecteur = () => new THREE.Vector3()
const [BOUT, LONG, SENS, OU] = [vecteur(), vecteur(), vecteur(), vecteur()]
const EN_HAUT = new THREE.Vector3(0, 1, 0)
const EN_L_AIR = [0, 1, 0] as const
