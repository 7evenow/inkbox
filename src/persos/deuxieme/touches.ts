import type { Touche } from '../../commandes/touches'

const SAUTER = 'Sauter en lâchant. Gardé au sol, même en courant : super saut. Encore une fois en l’air : second saut, ou voler s’il est gardé'
const SE_PROPULSER = 'Propulsion : une explosion l’envoie sur le bord que tu regardes, et sauter au bon moment l’en fait repartir. Sans bord, une seule en l’air'
const CHARGER = 'Gardé : elle fonce, poussée par ses explosions, au ras du sol, et droit vers le haut des murs'

/** Ses touches de déplacement sont aux mêmes places que celles du premier : R1 pour partir loin, R2 pour aller vite. */
export const TOUCHES: readonly Touche[] = [
  { action: 'saut', aide: { clavier: ['[Espace]', SAUTER], manette: ['[A][✕]', SAUTER] } },
  {
    action: 'propulsion',
    clavier: ['KeyE'],
    manette: [5],
    aide: { clavier: ['[E]', SE_PROPULSER], manette: ['[RB][R1]', SE_PROPULSER] },
  },
  {
    action: 'charge',
    clavier: ['ShiftLeft', 'ShiftRight'],
    manette: [7],
    aide: { clavier: ['[Maj]', CHARGER], manette: ['[RT][R2]', CHARGER] },
  },
]
