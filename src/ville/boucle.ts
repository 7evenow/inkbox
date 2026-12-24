import { barreSurMontants, bloc, boite, fleche, gouttiere, mot, type Partie, poteau } from './formes'

/**
 * La boucle : un parcours d'obstacles qui part du départ, va jusqu'à la fresque et revient.
 * Il se traverse d'une traite. Les mots peints au sol disent ce qui arrive.
 *
 * L'aller suit x = 0 vers la fresque, le retour suit x = RETOUR dans l'autre sens.
 */
const RETOUR = 15
const LARGEUR = 7
/** La hauteur des toits de l'aller, et de l'immeuble du retour. */
const TOIT = 3.2
const IMMEUBLE = 6.2

/** Un muret à franchir. */
const muret = (x: number, z: number, hauteur: number, epaisseur: number, base = 0) => bloc(x, z, LARGEUR, hauteur, epaisseur, base)

/** `fresque` : le z de la face de la fresque. */
export function boucle(fresque: number): Partie {
  const aller = [
    ...muret(0, -5, 0.9, 0.35),
    ...muret(0, 2.5, 1.15, 0.6),
    // Une longue caisse : il bondit dessus et court.
    ...bloc(0, 11, LARGEUR, 1.05, 4.6),
    // Deux marches de géant, jusqu'au premier toit.
    ...bloc(0, 21, LARGEUR, 1.4, 4),
    ...bloc(0, 27, LARGEUR, TOIT, 8),
    // Le vide, avec deux barres au-dessus.
    ...barreSurMontants(0, TOIT + 3.05, 34.6, LARGEUR),
    ...barreSurMontants(0, TOIT + 3.05, 38, LARGEUR),
    ...bloc(0, 47, LARGEUR, TOIT, 8),
    // Le poteau du virage. En tournant autour, il arrive le long de la fresque.
    ...poteau(0.8, fresque - 1.1, 7.6),
  ]

  const haut = fresque - 13
  const retour = [
    ...bloc(RETOUR, haut - 4, 8, IMMEUBLE, 8),
    ...gouttiere(RETOUR, haut, IMMEUBLE - 0.05, 0),
    // Le couloir : deux murs face à face, et un toit au bout.
    boite([RETOUR - 2.1, 0, 20], [0.6, 5.4, 15], 'mur'),
    boite([RETOUR + 2.1, 0, 20], [0.6, 5.4, 15], 'mur'),
    boite([RETOUR - 2.1, 5.4, 20], [0.7, 0.14, 15.1], 'corail'),
    boite([RETOUR + 2.1, 5.4, 20], [0.7, 0.14, 15.1], 'corail'),
    ...bloc(RETOUR, 9, LARGEUR, TOIT, 7),
    // Assez loin du toit pour finir sa roulade avant.
    ...muret(RETOUR, -7, 0.6, 0.35),
    ...muret(RETOUR, -12.5, 1.15, 0.6),
  ]

  return {
    elements: [...aller, ...retour],
    peintures: [
      fleche(0, 0, -9.5, 0, 2.2),
      mot('FRANCHIR', 0, 0, -1.4, 0.9, 0),
      mot('MONTER', 0, 0, 6.6, 0.9, 0),
      mot('SE HISSER', 0, 0, 16.6, 0.9, 0),
      mot('ESPACE', 0, TOIT, 28.4, 0.9, 0, 'mur'),
      mot('BARRES', 0, TOIT, 26.8, 0.9, 0),
      mot('ESPACE', 0, TOIT, 49.4, 0.9, 0, 'mur'),
      mot('POTEAU', 0, TOIT, 47.8, 0.9, 0),
      fleche(6, 0, fresque - 3.4, 90),
      mot('COURSE', 11.1, 0, fresque - 3.2, 0.8, 90),
      mot('MURALE', 9.9, 0, fresque - 3.2, 0.8, 90),
      fleche(RETOUR + 2.6, 0, fresque - 5, 180),
      mot('GOUTTIÈRE', RETOUR, 0, haut + 3, 0.9, 180),
      fleche(RETOUR, IMMEUBLE, haut - 5.4, 180),
      mot('MUR À MUR', RETOUR, 0, 29.6, 0.9, 180),
      mot('ESPACE', RETOUR, 0, 28.2, 0.9, 180, 'corail'),
      fleche(RETOUR, TOIT, 7.4, 180),
      mot('FRANCHIR', RETOUR, 0, -3.6, 0.9, 180),
      fleche(9.5, 0, -18.5, -90),
    ],
  }
}
