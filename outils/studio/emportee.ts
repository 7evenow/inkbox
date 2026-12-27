import * as THREE from 'three'
import { cote } from '../../src/affichage/animations'
import { palier } from '../../src/commun/maths'
import { type Figure, jetee, relance } from '../../src/persos/deuxieme/affichage/figures'
import { SE_RETOURNE } from '../../src/persos/deuxieme/affichage/gestes'
import { Tour } from '../../src/persos/deuxieme/affichage/tour'

/** Quand l'explosion la frappe, et la part de son vol où elle finit de tourner, comme dans le jeu. */
const [PART, FINI] = [0.08, 0.9]
/** Elle tourne autour de son ventre, et monte de ce peu-là, pour rester dans l'image, en mètres. */
const [VENTRE, HAUT] = [0.95, 0.28]
const [LONGTEMPS, EN_MONTANT] = [0.8, 0.5]

/** Ce que ses explosions ajoutent à ces gestes : dans le jeu, c'est lui qui la fait tourner et l'emporte. Les mêmes figures, demandées à la même règle. */
const FIGURES = new Map<string, Figure>(
  [false, true].flatMap((droite) => [
    jetee(LONGTEMPS, 0, droite, false, EN_MONTANT),
    jetee(LONGTEMPS, 0, droite),
    jetee(LONGTEMPS, 0, droite, true),
    relance(0, droite),
    jetee(0.2, 0, droite),
    { ...jetee(LONGTEMPS, 0, droite), nom: cote('Virage', droite), vrille: 0 },
    jetee(LONGTEMPS, droite ? -Math.PI : Math.PI, droite),
  ]).map((figure) => [figure.nom, figure]),
)

/** Ce geste-là quitte le sol : on le regarde d'un peu plus loin. */
export const vole = (nom: string): boolean => FIGURES.has(nom)

/** Elle joue ce geste à cette part, de 0 à 1 : son vol la porte et la tourne. Les autres gestes restent au sol, droits. */
export function emporter(place: THREE.Object3D, nom: string, part: number): void {
  place.position.set(0, 0, 0)
  place.quaternion.identity()
  const figure = FIGURES.get(nom)
  if (!figure) return
  const tourne = (tours = 0): number => {
    if (!tours || part <= PART) return 0
    const tour = new Tour()
    tour.lancer(tours, FINI - PART)
    tour.avancer(part - PART)
    return tour.angle
  }
  if (nom.startsWith('Volte')) place.quaternion.setFromAxisAngle(Y, Math.PI * (1 - palier(...SE_RETOURNE, part)) * (nom === 'Volte' ? -1 : 1))
  place.quaternion.premultiply(TOUR.setFromAxisAngle(X, tourne(figure.salto))).premultiply(TOUR.setFromAxisAngle(Z, -tourne(figure.vrille)))
  place.position.set(0, VENTRE, 0).sub(new THREE.Vector3(0, VENTRE, 0).applyQuaternion(place.quaternion))
  // La première des deux explosions la laisse en haut, et la seconde la prend là.
  const monte = nom.startsWith('Renversee') ? part / 2 : nom.startsWith('Relancee') ? 0.5 + part / 2 : part
  place.position.y += HAUT * Math.sin(Math.PI * monte)
}

const TOUR = new THREE.Quaternion()
const [X, Y, Z] = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)]
