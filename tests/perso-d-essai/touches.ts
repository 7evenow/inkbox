import type { Touche } from '../../src/commandes/touches'

/** Ses touches. C'est exprès qu'il prend celle du fouet du premier : chacun a les siennes, et elles ne se gênent pas. */
export const TOUCHES: readonly Touche[] = [
  {
    action: 'bond',
    clavier: ['KeyE'],
    manette: [5],
    aide: { clavier: ['[E]', 'Bondir vers le ciel, deux fois au plus'], manette: ['[R1]', 'Bondir vers le ciel, deux fois au plus'] },
  },
]
