import type { Teinte } from '../affichage/moule'
import type { Couleur } from '../affichage/palette'
import { CHEVEUX, ETOFFES, type Peau, PEAUX, plie, TEINTES as DES_PNJ } from '../pnj/teintes'

/** La couleur de leur bande : on la voit sur chacun d'eux, et sur personne d'autre dans la rue. */
const CORAIL: Couleur = [255, 92, 62]
const vif = (clair: Couleur, ombre: Couleur): Teinte => ({ clair, ombre })
const etoffe = (clair: Couleur, lisere = 0): Teinte => ({ clair, ombre: [clair[0] * 0.5, clair[1] * 0.46, clair[2] * 0.58 + 6], lisere })

/** Un crâne rasé : l'ombre des cheveux sur la peau. */
export const rase = ({ Peau: { clair, ombre } }: Peau, cheveux: Teinte): Teinte => {
  const entre = (peau: Couleur, poil: Couleur): Couleur => [0, 1, 2].map((n) => peau[n]! * 0.5 + poil[n]! * 0.5) as unknown as Couleur
  return { ...cheveux, clair: entre(clair, cheveux.clair), ombre: entre(ombre, cheveux.ombre) }
}

/** Leurs vêtements : sombres, usés, jamais gais. */
export const CUIRS_ET_JEANS: readonly Teinte[] = [etoffe([46, 42, 56], 0.55), etoffe([60, 54, 62], 0.5), etoffe([84, 88, 70]), etoffe([98, 44, 54]), etoffe([58, 70, 108], 0.4), etoffe([112, 82, 62]), etoffe([92, 88, 104])]
export const MAILLOTS: readonly Teinte[] = [etoffe([206, 200, 192]), etoffe([54, 50, 62], 0.5), etoffe([138, 132, 142]), etoffe([120, 48, 56])]
export const NOIR: Teinte = etoffe([40, 36, 48], 0.6)

export const SIGNE: Teinte = vif(CORAIL, [206, 52, 58])

/** Les matières des PNJ, et les leurs. */
export const TEINTES: Record<string, Teinte> = {
  ...DES_PNJ,
  Haut: CUIRS_ET_JEANS[0]!,
  HautOmbre: plie(CUIRS_ET_JEANS[0]!),
  Dessous: MAILLOTS[0]!,
  Maillot: MAILLOTS[0]!,
  Accent: NOIR,
  Masque: NOIR,
  Rase: rase(PEAUX[0]!, CHEVEUX.bruns.Cheveux),
  Crete: SIGNE,
  Marque: SIGNE,
  Tatouage: vif([58, 54, 88], [40, 34, 64]),
  Acier: { clair: [150, 152, 168], ombre: [88, 86, 112], lisere: 0.6 },
  Lame: { clair: [236, 242, 250], ombre: [158, 166, 196], lisere: 0.5 },
  Bois: vif([206, 158, 104], [150, 100, 82]),
  Ruban: ETOFFES[8]!,
  Laiton: vif([240, 196, 92], [184, 128, 72]),
}
