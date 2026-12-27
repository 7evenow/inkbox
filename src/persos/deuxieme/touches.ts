import type { Touche } from '../../commandes/touches'

const SAUTER = 'Sauter en lâchant. Gardé au sol, même en courant : super saut. Encore une fois en l’air : second saut'
const SE_PROPULSER = 'Propulsion : une explosion l’envoie sur le bord que tu regardes, et sauter au bon moment l’en fait repartir. Sans bord, une seule en l’air'
const CHARGER = 'Gardé : elle fonce au ras du sol, et droit vers le haut des murs. En l’air, elle vole là où tu regardes : plonger donne de la vitesse, monter en use, le sol et les murs lui rendent ses forces'

const POINGS = 'Poings et coudes, sur l’adversaire le plus proche. Le cinquième coup d’un enchaînement le finit. Gardé un peu plus longtemps : un coup lourd l’envoie en l’air, et le coup suivant l’y rejoint. Là-haut, un coup lourd le renvoie au sol'
const PIEDS = 'Pieds et genoux, à mélanger avec les poings comme tu veux. Sur une garde : la semelle l’enfonce. Gardé un peu plus longtemps : un coup de pied poussé par une explosion l’envoie valser. En l’air, elle lui descend dessus à pieds joints'
const LANCEE = 'En tombant, depuis un mur, en glissade ou en pleine charge, son élan lui donne à chaque fois un autre coup, que rien n’arrête'
const GARDER = 'Gardé : elle rentre la tête, et avance encore sous les coups. Pressé pile quand les traits autour de la tête de l’adversaire sont jaunes : elle arrête son coup et l’envoie valser, même en plein enchaînement. S’ils sont rouges, rien ne l’arrête. Marteler ne marche pas'
const ESQUIVER = 'Glisser, ou lâcher prise. En combat : une explosion la jette là où tu pousses, même en plein enchaînement, et vers l’adversaire elle passe dans son dos. Quand les traits autour de sa tête sont jaunes, il frappe dans l’explosion et en reste sonné'
const FINIR = 'Quand la mèche est au bout : un coup de grâce, des poings ou des pieds selon ton dernier coup. Frapper, contrer et esquiver au dernier moment la font brûler'
const SUR_QUELQU_UN = 'Vers un adversaire : une petite explosion la jette contre lui, et le rattrape même au vol. Un coup demandé en route part en arrivant'

const DE_FACE = 'Mets-toi sur sa route : ses deux paumes la freinent, et la dernière explosion l’arrête net. L’appui compte un peu en avance, et elle se place toute seule devant'
const LE_MOTEUR = 'Regarde la voiture : elle saute sur le capot et fait exploser le moteur. Depuis le toit aussi, ou avec un coup'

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
  { aide: { clavier: ['[E] vers une voiture volée', LE_MOTEUR], manette: ['[RB][R1] vers une voiture volée', LE_MOTEUR] } },
  { aide: { clavier: ['[X] devant une voiture volée', DE_FACE], manette: ['[LB][L1] devant une voiture volée', DE_FACE] } },
  {
    action: 'charge',
    clavier: ['ShiftLeft', 'ShiftRight'],
    manette: [7],
    aide: { clavier: ['[Maj]', CHARGER], manette: ['[RT][R2]', CHARGER] },
  },
  { aide: { clavier: ['[X] + [Maj]', ECLIPSE], manette: ['[LB] + [RT] ou [L1] + [R2]', ECLIPSE] } },
]
