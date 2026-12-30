import type { Teinte } from '../../affichage/moule'

/** Ses couleurs, une par matière de son modèle. */
export const TEINTES: Record<string, Teinte> = {
  PeauBrune: { clair: [191, 124, 99], ombre: [160, 94, 74], debut: -0.12, masse: 'peau' },
  PeauBruneCou: { clair: [164, 97, 76], ombre: [148, 84, 66], debut: -0.12, masse: 'peau' },
  Sable: { clair: [229, 189, 153], ombre: [190, 143, 107], debut: -0.2, trait: 'cheveux' },
  TraitSable: { clair: [92, 62, 42], ombre: [92, 62, 42] },
  TraitBrun: { clair: [74, 36, 28], ombre: [74, 36, 28] },
  Trait: { clair: [8, 7, 11], ombre: [8, 7, 11] },
  Blanc: { clair: [255, 255, 255], ombre: [255, 255, 255] },
  IrisRouge: { clair: [206, 30, 14], ombre: [206, 30, 14] },
  IrisRougeFonce: { clair: [140, 8, 4], ombre: [140, 8, 4] },
  IrisRougeClair: { clair: [252, 92, 34], ombre: [252, 92, 34] },
  Orange: { clair: [255, 116, 12], ombre: [214, 82, 6] },
  OrangeOmbre: { clair: [178, 64, 4], ombre: [150, 50, 4] },
  Menthe: { clair: [119, 249, 175], ombre: [66, 190, 138] },
  MentheOmbre: { clair: [40, 150, 104], ombre: [40, 150, 104] },
  Cuir: { clair: [76, 43, 14], ombre: [50, 27, 9] },
  Charbon: { clair: [56, 53, 57], ombre: [34, 32, 37], lisere: 0.32 },
  CharbonOmbre: { clair: [25, 23, 27], ombre: [18, 16, 21] },
  Nuit: { clair: [22, 20, 26], ombre: [10, 9, 13], lisere: 0.6 },
}
