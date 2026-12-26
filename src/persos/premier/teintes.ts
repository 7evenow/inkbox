import type { Teinte } from '../../affichage/moule'

/** Ses couleurs, une par matière de son modèle. */
export const TEINTES: Record<string, Teinte> = {
  Hoodie: { clair: [150, 105, 210], ombre: [88, 52, 137] },
  HoodieOmbre: { clair: [88, 52, 137], ombre: [88, 52, 137] },
  Pantalon: { clair: [52, 49, 54], ombre: [20, 18, 23], lisere: 0.55 },
  PantalonOmbre: { clair: [20, 18, 23], ombre: [20, 18, 23] },
  Ceinture: { clair: [34, 32, 36], ombre: [16, 14, 18] },
  Metal: { clair: [228, 228, 232], ombre: [158, 154, 170] },
  Os: { clair: [250, 243, 232], ombre: [205, 195, 212] },
  Peau: { clair: [253, 226, 209], ombre: [238, 192, 174], debut: -0.05 },
  PeauOmbre: { clair: [228, 160, 140], ombre: [228, 160, 140] },
  Basket: { clair: [252, 247, 240], ombre: [208, 198, 214] },
  Semelle: { clair: [240, 232, 222], ombre: [196, 184, 202] },
  Cheveux: { clair: [250, 247, 242], ombre: [214, 205, 220], debut: -0.25, trait: 'cheveux' },
  Criniere: { clair: [252, 249, 244], ombre: [186, 170, 226], debut: -0.12 },
  TraitCheveux: { clair: [74, 60, 54], ombre: [74, 60, 54] },
  Trait: { clair: [8, 7, 11], ombre: [8, 7, 11] },
  Noir: { clair: [17, 14, 24], ombre: [5, 4, 8], lisere: 1 },
  Blanc: { clair: [255, 255, 255], ombre: [255, 255, 255] },
  Iris: { clair: [170, 140, 214], ombre: [170, 140, 214] },
  IrisFonce: { clair: [118, 86, 176], ombre: [118, 86, 176] },
}
