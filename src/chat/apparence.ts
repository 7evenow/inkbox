import type { Apparence } from '../affichage/moule'

/** Le chat perdu : un tigré roux, les pattes blanches, un collier bleu et son grelot. Son modèle vient de `sources-perso/chat/`. */
export const CHAT: Apparence = {
  modele: () => import('./chat.glb?inline'),
  trait: 'sur sombre',
  teintes: {
    Poil: { clair: [244, 164, 88], ombre: [196, 108, 72] },
    Raye: { clair: [206, 104, 50], ombre: [150, 66, 50] },
    Blanc: { clair: [255, 246, 232], ombre: [214, 194, 206] },
    Rose: { clair: [244, 150, 148], ombre: [212, 112, 122] },
    Trait: { clair: [44, 26, 32], ombre: [44, 26, 32] },
    Iris: { clair: [150, 214, 96], ombre: [116, 184, 88] },
    Pupille: { clair: [24, 18, 28], ombre: [24, 18, 28] },
    Eclat: { clair: [255, 255, 255], ombre: [240, 234, 246] },
    Collier: { clair: [64, 128, 224], ombre: [44, 84, 170] },
    Grelot: { clair: [255, 214, 92], ombre: [220, 156, 60] },
  },
}
