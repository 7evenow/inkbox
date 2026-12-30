import * as THREE from 'three'
import { CorpsCommun } from '../../src/affichage/corps-commun'
import { Moule, mouvementsDeBase } from '../../src/affichage/moule'
import type { Perso } from '../../src/affichage/perso'
import { Rendu, sansEclair } from '../../src/affichage/rendu'
import { Souplesse } from '../../src/persos/deuxieme/affichage/souplesse'
import { CorpsDuPremier } from '../../src/persos/premier/affichage/corps'
import { PERSOS, type Qui } from '../../src/persos/tous'
import type { Reglages } from '../../src/reglages'
import type { Ville } from '../../src/ville/elements'
import { emporter } from './emportee'
import type { Oeil } from './oeil'
import { arrondir, ecrite, type GesteEcrit, type NomDeValeur, type Pose, POSES, retouchable, type Valeurs } from './poses'
import { changements, enDegres, type Lieu, Retoucheur, type Retouches } from './retouche'

/** Le corps de chaque perso, et ce qui ballotte sur lui quand il bouge. Un nouveau perso a sa ligne ici. */
const CORPS: Readonly<Record<Qui, (moule: Moule) => { corps: Perso; souple?: Souplesse }>> = {
  premier: (moule) => ({ corps: new CorpsDuPremier(moule) }),
  deuxieme(moule) {
    const corps = new CorpsCommun(moule)
    return { corps, souple: new Souplesse(corps) }
  },
}
const PLATEAU: Ville = {
  nom: 'Studio',
  elements: [{ forme: 'cylindre', x: 0, y: -0.12, z: 0, rayon: 2.4, hauteur: 0.12, matiere: 'sol' }],
  peintures: [],
  depart: { x: 0, y: 0, z: 0, cap: 0 },
  fond: -100,
  brume: -200,
}
const AUCUN = sansEclair()

type Lecture = { evaluate(temps: number): ArrayLike<number> }

/** Une poignée posée sur lui, qu'on attrape pour retoucher. */
export interface Poignee {
  readonly nom: NomDeValeur | 'buste' | 'tete'
  readonly ou: THREE.Vector3
}

/** Un perso seul sur un plateau : n'importe laquelle de ses animations, à n'importe quel instant. */
export class Acteur {
  private readonly corps: Perso
  private readonly souple: Souplesse | undefined
  private readonly retoucheur: Retoucheur
  private readonly repos: { os: THREE.Object3D; place: THREE.Vector3; tour: THREE.Quaternion; taille: THREE.Vector3 }[] = []
  private pistes: { cible: THREE.Quaternion | THREE.Vector3; lecture: Lecture }[] = []
  private nom = ''
  private duree = 1
  private readonly deja = new Map<string, readonly number[]>()

  constructor(
    readonly qui: Qui,
    readonly toile: HTMLCanvasElement,
    readonly moule: Moule,
    private readonly rendu: Rendu,
  ) {
    const { corps, souple } = CORPS[qui](moule)
    this.corps = corps
    this.souple = souple
    this.retoucheur = new Retoucheur(corps)
    corps.modele.traverse((os) => this.repos.push({ os, place: os.position.clone(), tour: os.quaternion.clone(), taille: os.scale.clone() }))
    rendu.ouvrir().habiter(corps)
  }

  static async ouvrir(qui: Qui, toile: HTMLCanvasElement): Promise<Acteur> {
    const moule = await Moule.entier(PERSOS[qui].apparence, await mouvementsDeBase())
    return new Acteur(qui, toile, moule, new Rendu(toile, PLATEAU, 'haute'))
  }

  /** Ses gestes de combat, écrits pose par pose, sont ceux du deuxième. */
  get ecrit(): GesteEcrit | undefined {
    return this.qui === 'deuxieme' ? POSES.gestes[this.nom] : undefined
  }

  /** Choisit une animation, et renvoie sa durée. */
  choisir(nom: string): number {
    const animation = this.moule.animations.get(nom)
    if (!animation) return 0
    this.nom = nom
    this.duree = animation.duration || 1
    this.pistes = animation.tracks.flatMap((piste) => {
      const [os = '', quoi] = piste.name.split('.')
      const cible = this.corps.modele.getObjectByName(os)?.[quoi as 'quaternion' | 'position' | 'scale']
      return cible ? [{ cible, lecture: (piste as unknown as { createInterpolant(): Lecture }).createInterpolant() }] : []
    })
    this.souple?.oublier()
    return animation.duration
  }

  /** Il prend la pose de cet instant. `dt` : le temps passé depuis l'image d'avant, pour ce qui ballotte. */
  prendre(temps: number, dt: number, retouches?: Retouches, libres?: readonly Lieu[]): void {
    if (this.qui === 'deuxieme') emporter(this.corps.place, this.nom, temps / this.duree)
    this.poserSansRien(temps)
    const { ecrit } = this
    if (ecrit && retouches?.size) {
      const change = changements(ecrit, retouches, temps / ecrit.duree, (nom, pose) => this.affiche(nom, pose, ecrit), libres)
      // Lire une place a pu le faire changer de pose.
      this.poserSansRien(temps)
      if (change) this.retoucheur.appliquer(change)
    }
    this.corps.place.updateMatrixWorld(true)
    this.souple?.avancer(dt)
  }

  private poserSansRien(temps: number): void {
    for (const { os, place, tour, taille } of this.repos) {
      os.position.copy(place)
      os.quaternion.copy(tour)
      os.scale.copy(taille)
    }
    for (const { cible, lecture } of this.pistes) cible.fromArray(lecture.evaluate(temps) as number[])
  }

  /** Où ce poing ou ce coude est vraiment sur cette pose, sans retouche, dans le repère du dessin. */
  private affiche(nom: Lieu, pose: Pose, ecrit: GesteEcrit): readonly number[] {
    const cle = `${this.nom}/${pose.u}/${nom}`
    let ici = this.deja.get(cle)
    if (!ici) {
      this.poserSansRien(pose.u * ecrit.duree)
      this.corps.place.updateMatrixWorld(true)
      const bras = this.retoucheur.bras[nom === 'g' || nom === 'cg' ? 'G' : 'D']
      ici = this.retoucheur.enDessin(nom.length === 1 ? bras.poing() : bras.coude())
      this.deja.set(cle, ici)
    }
    return ici
  }

  /** La valeur d'avant toute retouche. */
  origine(nom: NomDeValeur, pose: Pose): number | readonly number[] {
    return ecrite(pose, nom) ?? pose.lieux[nom as Lieu] ?? this.affiche(nom as Lieu, pose, this.ecrit!).map(Math.round)
  }

  enDessin(ou: THREE.Vector3): readonly number[] {
    return this.retoucheur.enDessin(ou)
  }

  /** Celles qu'on peut attraper dans cette pose. */
  poignees(pose: Pose): Poignee[] {
    const { retoucheur } = this
    const [bassin, torse, tete] = [retoucheur.ou('bassin'), retoucheur.ou('torse'), retoucheur.ou('tete')]
    const devant = new THREE.Vector3(0, 0.12, 0.13).applyQuaternion(this.regard())
    const ou: Partial<Record<Poignee['nom'], THREE.Vector3>> = {
      ...{ ou: bassin, g: retoucheur.bras.G.poing(), d: retoucheur.bras.D.poing(), cg: retoucheur.ou('avantbrasG'), cd: retoucheur.ou('avantbrasD') },
      ...{ pasG: retoucheur.ou('piedG'), pasD: retoucheur.ou('piedD') },
    }
    const liste = (Object.keys(ou) as NomDeValeur[]).filter((nom) => retouchable(pose, nom)).map((nom): Poignee => ({ nom, ou: ou[nom]! }))
    if (retouchable(pose, 'avant') && retouchable(pose, 'gauche')) liste.push({ nom: 'buste', ou: torse.lerp(tete, 0.55) })
    if (retouchable(pose, 'menton') && retouchable(pose, 'regarde')) liste.push({ nom: 'tete', ou: tete.add(devant) })
    return liste
  }

  /** Vers où sa tête est tournée, par rapport au repos. */
  private regard(): THREE.Quaternion {
    const tete = this.repos.find(({ os }) => os.name === 'tete')!
    const parent = new THREE.Quaternion()
    for (let os = tete.os.parent; os; os = os.parent) {
      const un = this.repos.find((repos) => repos.os === os)
      if (un) parent.premultiply(un.tour)
    }
    const repos = parent.multiply(tete.tour)
    return tete.os.getWorldQuaternion(new THREE.Quaternion()).multiply(repos.invert())
  }

  /** Une poignée a glissé de `bouge`, en mètres : ce que deviennent les valeurs qu'elle tient. `depart` : ce qu'elles valaient quand on l'a prise. */
  glisser(nom: Poignee['nom'], bouge: THREE.Vector3, depart: (nom: NomDeValeur) => number | readonly number[]): Partial<Record<NomDeValeur, number | number[]>> {
    if (nom === 'buste') {
      const bras = 0.42
      return { avant: Math.round((depart('avant') as number) + enDegres(bouge.z / bras)), gauche: Math.round((depart('gauche') as number) + enDegres(bouge.x / bras)) }
    }
    if (nom === 'tete') {
      const regard = this.regard()
      const [cote, haut] = [new THREE.Vector3(1, 0, 0).applyQuaternion(regard), new THREE.Vector3(0, 1, 0).applyQuaternion(regard)]
      return { regarde: Math.round((depart('regarde') as number) + enDegres(bouge.dot(cote) / 0.2)), menton: Math.round((depart('menton') as number) - enDegres(bouge.dot(haut) / 0.2)) }
    }
    const de = depart(nom) as readonly number[]
    const signe = nom === 'pasD' ? -1 : 1
    return { [nom]: this.retoucheur.enDessin(bouge).map((v, i) => Math.round(de[i]! + v * (i === 0 ? signe : 1))) }
  }

  /**
   * Ses bras tels qu'on les voit sur cette pose, écrits en valeurs. `tenu` : ce qu'on vient de changer.
   * Un coude suit son poing, et un poing hors de portée revient au bout de son bras : sinon, le vrai calcul ferait un compromis entre un poing déplacé et un coude resté en arrière.
   */
  accorder(rang: number, retouches: Retouches, tenu: readonly string[]): Valeurs {
    const ecrit = this.ecrit!
    const pose = ecrit.poses[rang]!
    const valeurs = { ...retouches.get(rang) }
    if (tenu.every((nom) => ['menton', 'regarde', 'pasG', 'pasD'].includes(nom))) return valeurs
    const corps = tenu.some((nom) => !['g', 'd', 'cg', 'cd'].includes(nom))
    const bouges = (['G', 'D'] as const).filter((cote) => corps || tenu.some((nom) => nom.endsWith(cote.toLowerCase())))
    const coudes = { G: 'cg', D: 'cd' } as const
    this.prendre(pose.u * ecrit.duree, 0, retouches, bouges.map((cote) => coudes[cote]).filter((nom) => !tenu.includes(nom)))
    for (const cote of bouges) {
      const bras = this.retoucheur.bras[cote]
      for (const [nom, ou] of [[cote.toLowerCase() as Lieu, bras.poing()], [coudes[cote], bras.coude()]] as const) {
        // Ce qui n'est écrit nulle part reste libre.
        const nommee = pose.noms?.[nom] !== undefined
        if (!retouchable(pose, nom) || (!pose.lieux[nom] && !valeurs[nom] && !nommee)) continue
        const [ici, dit] = [this.retoucheur.enDessin(ou), (valeurs[nom] ?? pose.lieux[nom]) as readonly number[] | undefined]
        // Une place qui a un nom devient un point : ce qu'on voit est ce qui sera écrit.
        if (!dit || Math.hypot(...ici.map((v, i) => v - dit[i]!)) > 12) valeurs[nom] = arrondir(ici)
      }
    }
    return valeurs
  }

  redimensionner(oeil: Oeil): void {
    const { clientWidth, clientHeight } = this.toile
    if (clientWidth === 0 || clientHeight === 0) return
    this.rendu.redimensionner(clientWidth, clientHeight, Math.min(devicePixelRatio, 2))
    oeil.camera.aspect = clientWidth / clientHeight
  }

  dessiner(oeil: Oeil, reglages: Reglages): void {
    this.rendu.dessiner(oeil.camera, { place: this.corps.place.position, entoure: false, eclair: AUCUN }, reglages, 0)
  }
}
