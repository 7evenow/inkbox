import type { Touche } from '../../commandes/touches'

const PLANER = 'Gardé en l’air : planer. Gardé à l’arrêt : super saut'
const ESQUIVER = 'Glisser, ou lâcher prise. En combat : esquiver là où tu pousses. Quand les traits autour de sa tête sont jaunes, l’adversaire en reste sonné'
const FRAPPER = 'Coups rapides sur l’adversaire le plus proche : trois, puis un quatrième qui le finit. Gardé : l’envoyer en l’air, ou ouvrir sa garde s’il se couvre'
const ARMER = 'Attaque de l’arme, à mélanger avec les coups rapides. Gardé : un coup lourd, qui se charge et part quand tu lâches'
const DEVIER = 'pile quand les traits autour de sa tête sont jaunes : il dévie le coup et couche l’adversaire, sonné, même en plein enchaînement. Marteler ne marche pas'
const OUVRIR = 'il ouvre son territoire, une grande flaque où tout le monde s’englue, contre deux gouttes d’encre. Dedans,'
const SURGIR = 'sa lame ou ses tentacules sortent sous celui que tu vises.'
const PLONGER = 'il plonge et surgit derrière lui'
const FINIR = 'Quand la barre est pleine : un finisher. Frapper, contrer et esquiver au dernier moment la remplissent'
const CHANGER = 'Changer d’arme, lame ou tentacules, même en plein enchaînement'
const COURIR = 'course d’encre, bien plus vite, même droit vers le haut d’un mur'
const FOUETTER = 'Fouet vers le bord marqué, gardé au sol pour partir plus fort. Sur un adversaire : il le ramène devant toi.'
const DASHER = 'Dash là où tu regardes, même en hauteur ou à travers un mur mince'
const enTete = (texte: string): string => texte[0]!.toUpperCase() + texte.slice(1)

/**
 * Ses touches. À la manette, tout ce qui se fait en regardant est sous les index : le pouce droit reste sur la caméra.
 * Les coups, eux, se donnent du pouce, comme dans tous les jeux de combat.
 */
export const TOUCHES: readonly Touche[] = [
  // Il plane en gardant le saut, et esquive avec la glissade.
  {
    action: 'saut',
    aide: {
      clavier: ['[Espace]', `Sauter, puis encore une fois en l’air. ${PLANER}`],
      manette: ['[A][✕]', `Sauter, puis encore une fois en l’air. ${PLANER}`],
      doigts: ['Bouton Saut', `Une deuxième fois en l’air aussi. ${PLANER}`],
    },
  },
  { action: 'glisse', aide: { clavier: ['[Ctrl] ou [C]', ESQUIVER], manette: ['[B][○]', ESQUIVER], doigts: ['Bouton Glisse', ESQUIVER] } },
  {
    action: 'frappe',
    clavier: ['KeyJ'],
    souris: 0,
    manette: [2],
    doigts: { id: 'frapper', texte: 'Frappe', regarde: true },
    aide: { clavier: ['Clic gauche', FRAPPER], manette: ['[X][□]', FRAPPER], doigts: ['Bouton Frappe', FRAPPER] },
  },
  {
    action: 'arme',
    clavier: ['KeyL'],
    souris: 2,
    manette: [3],
    doigts: { id: 'armer', texte: 'Arme', regarde: true },
    aide: { clavier: ['Clic droit', ARMER], manette: ['[Y][△]', ARMER], doigts: ['Bouton Arme', ARMER] },
  },
  {
    // Gardé, il se couvre. À la manette, il servira aussi avec d'autres boutons.
    action: 'contre',
    clavier: ['KeyX'],
    souris: 1,
    manette: [4],
    doigts: { id: 'contrer', texte: 'Contre' },
    aide: { clavier: ['[X] ou clic molette', `Gardé : se protéger. Pressé ${DEVIER}`], manette: ['[LB][L1]', `Gardé : se protéger. Pressé ${DEVIER}`], doigts: ['Bouton Contre', enTete(DEVIER)] },
  },
  {
    aide: {
      clavier: ['[X] gardé + clic', `Clic gauche : ${OUVRIR} clic droit : ${SURGIR} [Ctrl] ou [C] : ${PLONGER}`],
      manette: ['[LB][L1] + coup', `[X][□] : ${OUVRIR} [Y][△] : ${SURGIR} [B][○] : ${PLONGER}`],
    },
  },
  { action: 'finisher', clavier: ['KeyG'], ensemble: ['arme', 'glisse'], aide: { clavier: ['[G]', FINIR], manette: ['[Y] + [B] ou [△] + [○]', FINIR] } },
  {
    action: 'fouet',
    clavier: ['KeyE'],
    manette: [5],
    doigts: { id: 'fouetter', texte: 'Fouet', regarde: true },
    aide: {
      clavier: ['[E]', `${FOUETTER} Espace en arrivant te propulse`],
      manette: ['[RB][R1]', `${FOUETTER} Saut en arrivant te propulse`],
      doigts: ['Bouton Fouet', 'Vers le bord marqué, gardé au sol pour partir plus fort. Saut en arrivant te propulse'],
    },
  },
  {
    action: 'encre',
    clavier: ['ShiftLeft', 'ShiftRight'],
    manette: [7],
    doigts: { id: 'encrer', texte: 'Encre', regarde: true },
    aide: { clavier: ['[Maj]', `Gardé : ${COURIR}`], manette: ['[RT][R2]', `Gardée : ${COURIR}`], doigts: ['Bouton Encre', `Gardé : ${COURIR}`] },
  },
  {
    action: 'dash',
    clavier: ['KeyF', 'k'],
    manette: [6],
    doigts: { id: 'dasher', texte: 'Dash' },
    aide: { clavier: ['[F]', DASHER], manette: ['[LT][L2]', DASHER], doigts: ['Bouton Dash', 'Là où tu regardes, même en hauteur ou à travers un mur mince'] },
  },
  {
    // Le A d'un clavier français.
    action: 'changer',
    clavier: ['KeyQ'],
    souris: 'molette',
    manette: [12],
    doigts: { id: 'changer', texte: 'Change' },
    aide: { clavier: ['[A] ou molette', CHANGER], manette: ['Croix, haut', CHANGER], doigts: ['Bouton Change', 'Lame ou tentacules'] },
  },
  { action: 'capuche', clavier: ['h'], manette: [14], aide: { clavier: ['[H]', 'Capuche'], manette: ['Croix, gauche', 'Capuche'] } },
  {
    action: 'rail',
    clavier: ['KeyV'],
    manette: [13, 15],
    doigts: { id: 'railler', texte: 'Rail', regarde: true },
    aide: {
      clavier: ['[V]', 'Gardé : un rail d’encre se dessine sous tes pieds, là où tu regardes. Espace pour en sauter'],
      manette: ['Croix, bas ou droite', 'Gardée : rail d’encre, là où tu regardes. Saut pour le quitter'],
      doigts: ['Bouton Rail', 'Gardé : un rail d’encre se dessine sous tes pieds, là où tu regardes'],
    },
  },
]
