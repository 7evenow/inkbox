import type { Touche } from '../../commandes/touches'

const SAUTER = 'Sauter en lâchant. Gardé au sol, même en courant : super saut. Encore une fois en l’air : second saut'
const SE_PROPULSER = 'Propulsion : une explosion l’envoie sur le bord que tu regardes, et sauter au bon moment l’en fait repartir. Sans bord, une seule en l’air'
const TIRER = 'Une petite explosion part de sa main vers ce que tu regardes. Gardé : elle se campe et en charge une grosse, qui part quand tu lâches. Ça se paie sur la réserve de vol, qui revient alors moins vite'
const CHARGER = 'Gardé : elle fonce au ras du sol, et droit vers le haut des murs. En l’air, elle vole là où tu regardes : plonger donne de la vitesse, monter en use, le sol et les murs lui rendent ses forces'

const POINGS = 'Poings et coudes, sur l’adversaire le plus proche. Le cinquième coup d’un enchaînement le finit. Gardé un peu plus longtemps : un coup lourd l’envoie en l’air, et le coup suivant l’y rejoint. Là-haut, un coup lourd le renvoie au sol'
const PIEDS = 'Un tir : une explosion part de sa paume, au sol comme en l’air. Gardé : elle en charge une grosse, qui part quand tu lâches. Après un, deux ou trois coups de poing au sol : il conclut le combo, vers le haut, en face, ou tout autour d’elle'
const LANCEE = 'En tombant, depuis un mur, en glissade ou en pleine charge, son élan lui donne à chaque fois un autre coup, que rien n’arrête'
const GARDER = 'Gardé : elle rentre la tête, et avance encore sous les coups. Pressé pile quand le signe au-dessus de sa tête est jaune : elle arrête le coup et envoie l’adversaire valser, même en plein enchaînement. S’il est rouge, rien ne l’arrête. Marteler ne marche pas'
const ESQUIVER = 'Glisser, ou lâcher prise. En combat : une explosion la jette là où tu pousses, même en plein enchaînement, et vers l’adversaire elle passe dans son dos. Quand le signe au-dessus de sa tête est jaune, l’adversaire frappe dans l’explosion et en reste sonné'
const FINIR = 'Quand la mèche est au bout : un coup de grâce, des poings ou des pieds selon ton dernier coup. Frapper, contrer et esquiver au dernier moment la font brûler'
const SUR_QUELQU_UN = 'Vers un adversaire : une petite explosion la jette contre lui, et le rattrape même au vol. Un coup demandé en route part en arrivant'

const VOITURE = 'Quand la touche s’affiche au-dessus d’elle. Devant : ses paumes l’arrêtent net. Au-dessus : elle crève le moteur. Derrière : elle la retient. Sur le côté : elle part en tête-à-queue'

const ECLIPSE = 'Le temps ralentit et ses mains se chargent : plus tu gardes, plus elle ira loin. Lâché, elle disparaît, et la voilà plus loin, tout droit là où tu regardes, par-dessus les toits s’il le faut. Au sol comme en l’air. Vide la réserve de vol'

/** Ses touches de déplacement sont aux mêmes places que celles du premier : R1 pour partir loin, R2 pour aller vite. Ses coups aussi : un pouce, deux touches. */
export const TOUCHES: readonly Touche[] = [
  { action: 'saut', aide: { clavier: ['[Espace]', SAUTER], manette: ['[A][✕]', SAUTER] } },
  { action: 'poings', clavier: ['KeyJ'], souris: 0, manette: [2], aide: { clavier: ['Clic gauche', POINGS], manette: ['[X][□]', POINGS] } },
  { action: 'pieds', clavier: ['KeyL'], souris: 2, manette: [3], aide: { clavier: ['Clic droit', PIEDS], manette: ['[Y][△]', PIEDS] } },
  { aide: { clavier: ['Un coup, lancée', LANCEE], manette: ['[X][□] ou [Y][△], lancée', LANCEE] } },
  { action: 'contre', clavier: ['KeyX'], souris: 1, manette: [4], aide: { clavier: ['[X] ou clic molette', GARDER], manette: ['[LB][L1]', GARDER] } },
  { action: 'glisse', aide: { clavier: ['[Ctrl] ou [C]', ESQUIVER], manette: ['[B][○]', ESQUIVER] } },
  { action: 'finisher', clavier: ['KeyG'], ensemble: ['pieds', 'glisse'], aide: { clavier: ['[G]', FINIR], manette: ['[Y] + [B] ou [△] + [○]', FINIR] } },
  {
    action: 'propulsion',
    clavier: ['KeyE'],
    manette: [5],
    aide: { clavier: ['[E]', SE_PROPULSER], manette: ['[RB][R1]', SE_PROPULSER] },
  },
  { aide: { clavier: ['[E] vers quelqu’un', SUR_QUELQU_UN], manette: ['[RB][R1] vers quelqu’un', SUR_QUELQU_UN] } },
  { action: 'tir', clavier: ['KeyQ'], manette: [6], aide: { clavier: ['[A]', TIRER], manette: ['[LT][L2]', TIRER] } },
  { action: 'arreter', clavier: ['KeyF'], aide: { clavier: ['[F] près d’une voiture volée', VOITURE], manette: ['[Y][△] près d’une voiture volée', VOITURE] } },
  {
    action: 'charge',
    clavier: ['ShiftLeft', 'ShiftRight'],
    manette: [7],
    aide: { clavier: ['[Maj]', CHARGER], manette: ['[RT][R2]', CHARGER] },
  },
  { aide: { clavier: ['[X] + [Maj]', ECLIPSE], manette: ['[LB] + [RT] ou [L1] + [R2]', ECLIPSE] } },
]
