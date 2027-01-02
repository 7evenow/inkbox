/** Joue une suite d'ordres avec le vrai jeu et ses vrais gestes, sans écran, et relève où sont ses os à chaque image. */
import * as THREE from 'three'
import { vi } from 'vitest'
import { CorpsCommun } from '../../src/affichage/corps-commun'
import { Moule, mouvementsDeBase } from '../../src/affichage/moule'
import { deuxieme } from '../../src/persos/deuxieme'
import { GestesDuDeuxieme } from '../../src/persos/deuxieme/affichage/gestes'
import { VueDuDeuxieme } from '../../src/persos/deuxieme/affichage/vue'
import { reglagesDeDepart, valeursDeDepart } from '../../src/reglages'
import { Horloge } from '../../src/simulation/horloge'
import type { Ville } from '../../src/ville/elements'
import { PERSOS } from '../../src/persos/tous'
import { CorpsDuPremier } from '../../src/persos/premier/affichage/corps'
import { GestesDuPremier } from '../../src/persos/premier/affichage/gestes'
import { VueDuPremier } from '../../src/persos/premier/affichage/vue'
import { RobotDe } from '../robots'
import { Robot } from './robots'

// Ses habits peints sont des images : ici, sans navigateur, on fait comme si elles étaient lues.
vi.stubGlobal('self', globalThis)
vi.stubGlobal('createImageBitmap', async () => ({ width: 1, height: 1, close() {} }))
export const moule = await Moule.entier(deuxieme.apparence, await mouvementsDeBase())

/** L'autre perso, filmé de la même façon. */
const moulePremier = await Moule.entier(PERSOS.premier.apparence, await mouvementsDeBase())
class RobotDuPremier extends RobotDe {
  constructor(ville?: Ville) {
    super(PERSOS.premier.pouvoirs!(valeursDeDepart(PERSOS.premier.reglages!) as never), ville)
  }
}

export const SUIVIS = ['bassin', 'torse', 'tete', 'avantbrasG', 'avantbrasD', 'mainG', 'mainD', 'molletG', 'molletD', 'piedG', 'piedD', 'pointeG', 'pointeD'] as const
export type Suivi = (typeof SUIVIS)[number]

export interface ImageFilmee {
  readonly t: number
  readonly mouvement: string
  readonly auSol: boolean
  readonly vitesse: number
  readonly cap: number
  /** Dans la ville, en mètres. */
  readonly ville: Readonly<Record<Suivi, THREE.Vector3>>
  /** Vus de sa place : ce qu'elle avance est retiré, pas ce qu'elle tourne. */
  readonly elle: Readonly<Record<Suivi, THREE.Vector3>>
  readonly montre: string
}

/** `jouer` donne ses ordres avant chaque image. `t` : le temps depuis le début, en secondes. */
export function filmer(duree: number, ordres: (robot: Robot, t: number, image: number) => void, { ips = 60, ville, regler, avant = 0.5, premier = false }: { premier?: boolean; ips?: number; ville?: Ville; regler?: (gestes: GestesDuDeuxieme, robot: Robot) => void; avant?: number } = {}): ImageFilmee[] {
  const robot = (premier ? new RobotDuPremier(ville) : new Robot(ville)) as Robot
  // Les vrais réglages du jeu : c'est ce qu'on voit en jouant.
  for (const [groupe, valeurs] of Object.entries(reglagesDeDepart())) Object.assign((robot.reglages as unknown as Record<string, object>)[groupe]!, valeurs)
  if (process.env.VOL) robot.reglages.perso.vol = Number(process.env.VOL)
  const corps = premier ? new CorpsDuPremier(moulePremier) : new CorpsCommun(moule)
  const [gestes, vue, horloge] = (premier ? [new GestesDuPremier(corps as CorpsDuPremier), new VueDuPremier(), new Horloge()] : [new GestesDuDeuxieme(corps as CorpsCommun), new VueDuDeuxieme(), new Horloge()]) as [GestesDuDeuxieme, VueDuDeuxieme, Horloge]
  regler?.(gestes, robot)
  vue.retenir(robot.jeu)
  vue.placer(robot.jeu, 1)
  gestes.entrer(vue)
  const images: ImageFilmee[] = []
  const dt = 1 / ips
  for (let i = -Math.round(avant * ips); i < Math.round(duree * ips); i++) {
    if (i >= 0) ordres(robot, i * dt, i)
    const part = horloge.avancer(dt, () => {
      vue.retenir(robot.jeu)
      robot.pas()
    })
    vue.placer(robot.jeu, part)
    for (const evenement of robot.relever()) gestes.reagir(evenement, vue)
    corps.place.position.set(vue.x, vue.y, vue.z)
    corps.place.rotation.y = vue.cap
    gestes.avancer(vue, robot.reglages, dt)
    if (i < 0) continue
    corps.place.updateMatrixWorld(true)
    const [ville_, elle] = [{}, {}] as [Record<string, THREE.Vector3>, Record<string, THREE.Vector3>]
    for (const nom of SUIVIS) {
      ville_[nom] = corps.os(nom).getWorldPosition(new THREE.Vector3())
      elle[nom] = ville_[nom]!.clone().sub(corps.place.position)
    }
    const pistes = (gestes as unknown as { animations: { pistes: Map<string, { part: { valeur: number }; place: number }> } }).animations.pistes
    const montre = [...pistes].filter(([, { part }]) => part.valeur > 0.08).map(([nom, { part, place }]) => `${nom} ${part.valeur.toFixed(2)}@${place.toFixed(2)}`).join(' | ')
    images.push({ t: i * dt, mouvement: vue.mouvement, auSol: vue.auSol, vitesse: vue.vitesse, cap: vue.cap, ville: ville_ as ImageFilmee['ville'], elle: elle as ImageFilmee['elle'], montre })
  }
  return images
}

export interface Pire { readonly cm: number; readonly os: string; readonly t: number; readonly montre: string }
const RIEN: Pire = { cm: 0, os: '', t: 0, montre: '' }

/** Le plus grand déplacement d'un os en une image, vu d'elle, en cm. */
export function plusVite(images: readonly ImageFilmee[], de = 0, a = Infinity): Pire {
  let pire = RIEN
  for (let i = 1; i < images.length; i++) {
    const [avant, ici] = [images[i - 1]!, images[i]!]
    if (ici.t < de || ici.t > a) continue
    for (const os of SUIVIS) {
      const cm = ici.elle[os].distanceTo(avant.elle[os]) * 100
      if (cm > pire.cm) pire = { cm, os, t: ici.t, montre: ici.montre }
    }
  }
  return pire
}

/** La plus grande secousse : ce que l'allure d'un os change d'une image à la suivante, vu d'elle, en cm. C'est elle qu'on voit « claquer ». */
export function plusSec(images: readonly ImageFilmee[], de = 0, a = Infinity): Pire {
  let pire = RIEN
  for (let i = 2; i < images.length; i++) {
    const [loin, avant, ici] = [images[i - 2]!, images[i - 1]!, images[i]!]
    if (ici.t < de || ici.t > a) continue
    for (const os of SUIVIS) {
      const cm = V.copy(ici.elle[os]).addScaledVector(avant.elle[os], -2).add(loin.elle[os]).length() * 100
      if (cm > pire.cm) pire = { cm, os, t: ici.t, montre: ici.montre }
    }
  }
  return pire
}
const V = new THREE.Vector3()
