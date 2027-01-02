/**
 * Les réglages que tous les persos partagent, et de quoi en écrire d'autres.
 * Ceux qui ne sont qu'à un perso sont dans son dossier : pour le premier, `persos/premier/reglages.ts`.
 *
 * Le jeu relit ces valeurs à chaque pas de calcul : en changer une agit tout de suite.
 * Le panneau de réglages se construit tout seul à partir de ces listes.
 * Unités : mètres, secondes, degrés.
 */

import { CURSEURS, EFFETS, nomDuCurseur } from './affichage/heros/effets'

export interface Fiche {
  nom: string
  /** Valeur de départ. */
  depart: number
  min: number
  max: number
  pas: number
  unite: string
  aide: string
  /** Des choix nommés, à la place d'un curseur : la valeur est leur rang. */
  choix?: readonly string[]
  /** L'effet du rendu dont il fait partie. Son interrupteur, lui, porte le nom de l'effet et ouvre la section. */
  effet?: string
}

/** Des groupes de réglages, dans l'ordre du panneau. */
export type Groupes = Readonly<Record<string, { readonly titre: string; readonly fiches: Readonly<Record<string, Fiche>> }>>

/** Les valeurs en cours de ces groupes : `reglages.course.croisiere`, par exemple. */
export type ValeursDe<G extends Groupes> = { -readonly [N in keyof G]: { -readonly [R in keyof G[N]['fiches']]: number } }

export const fiche = (
  nom: string,
  depart: number,
  [min, max, pas]: readonly [min: number, max: number, pas: number],
  unite: string,
  aide: string,
): Fiche => ({ nom, depart, min, max, pas, unite, aide })

/** Un réglage à choisir parmi quelques noms, le premier au départ. */
export const choix = (nom: string, noms: readonly string[], aide: string): Fiche => ({ ...fiche(nom, 0, [0, noms.length - 1, 1], '', aide), choix: noms })

/** Pour chaque effet du rendu, son interrupteur puis ses curseurs. Leur départ est ce que dit effets.ts, et le jeu les y remet (`appliquer`). */
function reglagesDesEffets(): Record<string, Fiche> {
  const fiches: Record<string, Fiche> = {}
  for (const [effet, nomDeLEffet, curseurs] of CURSEURS) {
    fiches[effet] = choix(nomDeLEffet, ['Allumé', 'Éteint'], '')
    for (const [cle, nom, bornes, unite, par, aide] of curseurs) {
      const depart = Number((((EFFETS[effet] as unknown as Record<string, number>)[cle]! * par).toFixed(2)))
      fiches[nomDuCurseur(effet, cle)] = { ...fiche(nom, depart, bornes, unite, aide), effet: nomDeLEffet }
    }
  }
  return fiches
}

/** La pluie qui tombe : aucune par temps sec. */
export const averse = ({ meteo, pluie }: { meteo: number; pluie: number }): number => (meteo ? 0 : pluie)

export const FICHES = {
  course: {
    titre: 'Course',
    fiches: {
      croisiere: fiche('Vitesse de croisière', 6, [3, 20, 0.1], 'm/s', 'Atteinte presque tout de suite.'),
      lancee: fiche('Vitesse lancée', 9.9, [3, 30, 0.1], 'm/s', 'Atteinte en continuant de courir.'),
      dureeElan: fiche('Temps pour se lancer', 0.5, [0.1, 5, 0.05], 's', 'De la croisière à la vitesse lancée.'),
      depart: fiche('Départ', 42, [5, 120, 1], 'm/s²', 'Plus haut : il démarre plus sec.'),
      relance: fiche('Relance', 38, [5, 120, 1], 'm/s²', 'Accélération entre 5 m/s et la croisière.'),
      freinage: fiche('Freinage', 20, [4, 80, 1], 'm/s²', 'Quand on lâche la direction.'),
      virageLent: fiche('Virage à petite vitesse', 890, [100, 2000, 10], '°/s', 'Plus haut : il tourne plus sec.'),
      virageLance: fiche('Virage à pleine vitesse', 395, [60, 1500, 5], '°/s', 'Plus bas : de grandes courbes.'),
      perteVirage: fiche('Vitesse perdue en virage', 4, [0, 40, 1], '%', 'Pour un virage à angle droit.'),
      demiTour: fiche('Freinage du demi-tour', 25, [10, 120, 1], 'm/s²', 'Quand on repart dans l’autre sens.'),
      angleDemiTour: fiche('Angle du demi-tour', 120, [90, 180, 5], '°', 'Au-delà, il freine. À 180, il tourne toujours.'),
      record: fiche('Vitesse maximale', 14.5, [8, 40, 0.5], 'm/s', 'Glissades, roulades et bonds ne lancent pas au-delà.'),
      usure: fiche('Perte de la vitesse gagnée', 3, [0, 20, 0.5], 'm/s²', 'Au-dessus de la vitesse lancée. À 0, il la garde.'),
    },
  },
  saut: {
    titre: 'Saut',
    fiches: {
      impulsion: fiche('Force du saut', 5, [3, 20, 0.1], 'm/s', 'Plus haut : il monte plus haut.'),
      montee: fiche('Gravité en montée', 23.5, [5, 60, 0.5], 'm/s²', 'Plus haut : un saut plus sec.'),
      sommet: fiche('Gravité au sommet', 14.5, [2, 60, 0.5], 'm/s²', 'Plus bas : il flotte en haut du saut.'),
      chute: fiche('Gravité en chute', 29, [5, 80, 0.5], 'm/s²', 'Plus haut : il retombe plus vite.'),
      appuiCourt: fiche('Coupe du petit saut', 42, [0, 120, 1], 'm/s²', 'En courant, freine la montée dès qu’on lâche Espace.'),
      controle: fiche('Contrôle en l’air', 24, [0, 80, 1], 'm/s²', 'Pour corriger sa trajectoire.'),
      chuteMax: fiche('Chute maximale', 27, [8, 60, 1], 'm/s', 'Il ne tombe jamais plus vite.'),
      tolAvant: fiche('Tolérance avant le sol', 0.14, [0, 0.4, 0.01], 's', 'Un appui un peu trop tôt compte quand même.'),
      tolApres: fiche('Tolérance après le bord', 0.12, [0, 0.4, 0.01], 's', 'Un appui un peu trop tard compte quand même.'),
      elanPente: fiche('Élan des pentes', 60, [0, 150, 5], '%', 'Hauteur gagnée en sautant sur une montée.'),
      bond: fiche('Vitesse gagnée par bond', 5.5, [0, 30, 0.5], '%', 'Quand il ressaute dès qu’il touche le sol.'),
      delaiBond: fiche('Tolérance du bond', 0.16, [0, 0.5, 0.01], 's', 'Après avoir touché le sol.'),
      superSaut: fiche('Force du super saut', 6.2, [0, 20, 0.1], 'm/s', 'En plus, avec Espace gardé à l’arrêt.'),
      charge: fiche('Temps pour le charger', 0.6, [0.1, 3, 0.05], 's', 'Avant, le saut monte déjà un peu plus haut.'),
      second: fiche('Force du second saut', 9, [3, 20, 0.1], 'm/s', 'Espace encore une fois, en l’air.'),
      enLAir: fiche('Sauts en l’air', 0, [0, 5, 1], '', 'Le sol et chaque nouvelle prise les rendent. À 0 : aucun.'),
    },
  },
  glisse: {
    titre: 'Glisse',
    fiches: {
      gain: fiche('Vitesse gagnée en glissant', 12, [0, 60, 1], '%', 'Au début de la glissade.'),
      elan: fiche('Temps sans frottement', 0.45, [0, 3, 0.05], 's', 'Ensuite, le sol le ralentit.'),
      frottement: fiche('Frottement', 9, [0, 40, 0.5], 'm/s²', 'Plus bas : il glisse plus loin si Ctrl est gardé.'),
      dureeMin: fiche('Glissade la plus courte', 0.4, [0.1, 1.5, 0.05], 's', 'Quand Ctrl est à peine touché.'),
      virage: fiche('Virage en glissant', 80, [0, 400, 5], '°/s', 'Plus haut : il tourne plus sec.'),
      pente: fiche('Élan des descentes', 20, [0, 60, 1], 'm/s²', 'Plus haut : les pentes le lancent.'),
      tolerance: fiche('Tolérance avant le sol', 0.2, [0, 0.6, 0.01], 's', 'Ctrl pressé un peu trop tôt compte quand même.'),
      hauteurRoulade: fiche('Roulade : hauteur de chute', 2.4, [0.5, 12, 0.1], 'm', 'Tombé d’au moins cette hauteur, il roule.'),
      airRoulade: fiche('Roulade : temps en l’air', 1.2, [0.3, 4, 0.05], 's', 'Ou après un vol au moins aussi long.'),
      gainRoulade: fiche('Vitesse gagnée en roulant', 10, [0, 60, 1], '%', 'La chute le relance.'),
      dureeRoulade: fiche('Durée de la roulade', 0.36, [0.2, 1.2, 0.01], 's', 'Plus bas : il se relève plus vite.'),
    },
  },
  parkour: {
    titre: 'Parkour',
    fiches: {
      franchir: fiche('Hauteur à franchir', 1.6, [0.5, 2, 0.05], 'm', 'Plus haut que ça, il se hisse.'),
      allure: fiche('Vitesse gardée au minimum', 7.6, [3, 14, 0.1], 'm/s', 'Un obstacle ou un mur le relance à cette vitesse.'),
      hisser: fiche('Vitesse pour se hisser', 100, [40, 250, 5], '%', 'Plus haut : il est plus vite sur le toit.'),
      grimpe: fiche('Hauteur grimpée', 3, [0, 8, 0.1], 'm', 'En courant droit dans un mur.'),
      descente: fiche('Descente contre un mur', 3.2, [0, 15, 0.1], 'm/s', 'Quand il freine contre lui.'),
      dureeMur: fiche('Durée d’une course murale', 1.9, [0.3, 6, 0.1], 's', 'Ensuite, il retombe.'),
      poidsMur: fiche('Poids en course murale', 5, [0, 30, 0.5], 'm/s²', 'Plus bas : il court plus à plat.'),
      rebondHaut: fiche('Appui mural : hauteur', 8.8, [3, 20, 0.1], 'm/s', 'Quand il repousse un mur.'),
      rebondLoin: fiche('Appui mural : distance', 6.7, [2, 16, 0.1], 'm/s', 'De combien il s’écarte du mur.'),
      allonge: fiche('Allonge pour les barres', 0.34, [0, 2, 0.02], 'm', 'En plus de ses bras : il les attrape de plus loin.'),
      lancer: fiche('Élan en quittant une barre', 6.8, [2, 16, 0.1], 'm/s', 'Au moins cette vitesse, ou la sienne.'),
      poteau: fiche('Vitesse autour d’un poteau', 100, [30, 250, 5], '%', 'Plus haut : il tourne plus vite.'),
      gouttiere: fiche('Vitesse sur une gouttière', 5.6, [1, 15, 0.1], 'm/s', 'En montant.'),
    },
  },
  adversaires: {
    titre: 'Adversaires',
    fiches: {
      attaque: fiche('Temps entre deux attaques', 1.8, [0, 8, 0.1], 's', 'Une fois frappés, ils se défendent. À 0 : jamais.'),
      signe: fiche('Temps pour réagir', 0.75, [0.3, 2, 0.05], 's', 'Entre le signe et le coup.'),
      degats: fiche('Force de leurs coups', 100, [0, 300, 10], '%', 'À 0 : ils ne te font rien perdre.'),
      chute: choix('Leurs chutes', ['Ragdoll', 'Anciennes animations'], 'Projetés ou battus, leur corps tombe pour de vrai.'),
      duo: fiche('Ils attaquent à deux', 50, [0, 100, 5], '%', 'Quand ils sont au moins trois autour de toi.'),
      parade: fiche('Ils se couvrent', 25, [0, 100, 5], '%', 'Une fois frappés. Le coup gardé ouvre leur garde.'),
      retour: fiche('Temps pour se reformer', 2.5, [0.5, 20, 0.5], 's', 'Une fois qu’il s’est défait en encre.'),
    },
  },
  camera: {
    titre: 'Caméra',
    fiches: {
      distance: fiche('Distance', 4.45, [2, 12, 0.05], 'm', 'À l’arrêt.'),
      recul: fiche('Recul avec la vitesse', 0.085, [0, 0.4, 0.005], 'm par m/s', '3 m de plus au maximum.'),
      hauteur: fiche('Hauteur visée', 1.4, [0.3, 3, 0.05], 'm', 'Le point que la caméra regarde.'),
      hauteurBasse: fiche('Hauteur visée au ras du sol', 1.05, [0.3, 3, 0.05], 'm', 'En glissade et en roulade.'),
      champ: fiche('Champ de vision', 62, [40, 100, 1], '°', 'Plus haut : on voit plus large.'),
      champVitesse: fiche('Champ avec la vitesse', 1.5, [0, 4, 0.1], '° par m/s', 'Donne l’impression de vitesse.'),
      suivi: fiche('Suivi', 12.5, [2, 40, 0.5], '', 'Plus haut : la caméra colle au perso.'),
      suiviHauteur: fiche('Suivi en hauteur', 9, [2, 40, 0.5], '', 'Pendant les sauts et les chutes.'),
      souris: fiche('Vitesse de la souris', 1, [0.2, 3, 0.05], '×', 'Sensibilité du regard.'),
      retour: fiche('Retour derrière lui', 1.5, [0, 6, 0.1], '', '0 : la caméra ne tourne jamais seule.'),
      dynamisme: fiche('Dynamisme', 100, [0, 200, 10], '%', 'Quand il file, elle reste un peu en arrière et le champ claque, puis elle le rattrape. À 0 : rien de tout ça.'),
    },
  },
  dessin: {
    titre: 'Dessin',
    fiches: {
      finesse: choix('Finesse de l’image', ['1080 points de haut', 'Comme avant'], '1080 : l’image est calculée à cette hauteur, puis agrandie à l’écran.'),
      enseignes: choix('Lumière des enseignes', ['Les plus proches', 'Toutes comme avant'], 'Les trois plus proches gardent des ombres douces. Les autres, des ombres simples.'),
      douce: choix('Lumière douce', ['Allégée', 'Point par point'], 'Lumière qui rebondit, creux et brume du décor. Allégée : calculés en plus petit, puis lissés sans toucher aux traits.'),
      contour: fiche('Épaisseur du trait', 1, [0, 2.5, 0.05], '×', 'Les contours à l’encre.'),
      poussiere: fiche('Poussière', 1, [0, 2.5, 0.05], '×', 'Les petits nuages sous ses pieds.'),
      soleil: fiche('Direction du soleil', 108, [0, 360, 1], '°', 'Fait tourner les ombres.'),
      hauteurSoleil: fiche('Hauteur du soleil', 52, [15, 88, 1], '°', 'Plus bas : des ombres plus longues.'),
    },
  },
  ambiance: {
    titre: 'Ambiance',
    fiches: {
      heure: choix('Heure', ['Comme le jeu', 'Matin', 'Midi', 'Fin de journée', 'Soir'], 'Comme le jeu : la nuit dans la ville, le jour ailleurs.'),
      meteo: choix('Météo', ['Pluie', 'Temps sec'], 'Au sec : ni gouttes, ni flaques, ni reflets, ni bruit de pluie.'),
      partout: fiche('Nuit partout', 0, [0, 1, 1], '', 'À 0, elle ne tombe que dans la ville. À 1, elle est partout.'),
      pluie: fiche('Pluie', 1, [0, 2, 0.05], '×', 'À 0 : il ne pleut plus.'),
      reflets: fiche('Sol mouillé', 1, [0, 1.8, 0.05], '×', 'Force des reflets dans les flaques.'),
      // Le rendu My Hero, effet par effet.
      ...reglagesDesEffets(),
    },
  },
  perso: {
    titre: 'Perso',
    fiches: {
      cadence: fiche('Cadence des pas', 1.35, [0.8, 2.6, 0.05], '×', 'Vitesse maximale des jambes.'),
      penche: fiche('Penché en virage', 1, [0, 2.5, 0.05], '×', 'Il s’incline dans les courbes.'),
      buste: fiche('Penché au départ', 1, [0, 2.5, 0.05], '×', 'Il se jette en avant quand il accélère.'),
      souplesse: fiche('Écrasement', 1, [0, 2.5, 0.05], '×', 'À l’impulsion et à la réception.'),
      fondu: fiche('Fondu des gestes', 0.25, [0.01, 0.4, 0.01], 's', 'Passage d’un mouvement au suivant.'),
      vivant: fiche('Corps vivant', 100, [0, 250, 10], '%', 'Vitesse, chutes et souffle se lisent sur son corps. À 0 : ses gestes seuls.'),
      regard: fiche('Regard', 100, [0, 200, 10], '%', 'Sa tête suit un adversaire, ou quelqu’un qu’il croise.'),
      terrain: fiche('Pieds sur le terrain', 100, [0, 100, 10], '%', 'Chaque pied se pose à sa hauteur sur les marches et les pentes.'),
      vol: choix('Figures en vol', ['Calculées', 'Anciennes animations'], 'Le nouveau : propulsion, vol et arrêt, tirés de huit poses et de sa vitesse.'),
      frole: fiche('Main sur les murs', 100, [0, 100, 10], '%', 'En marchant le long d’un mur, sa main le frôle. De moins en moins en courant vite.'),
      debout: choix('Forme de base', ['Neutre', 'Main sur la hanche'], 'Le nouveau, à l’arrêt. Neutre : droite, les bras le long du corps, et la main sur la hanche vient après un moment.'),
      releve: fiche('Relevé après une chute', 100, [0, 200, 10], '%', 'Le nouveau : plus elle tombe de haut, plus elle met de temps à se redresser. À 0 : toujours aussi vite.'),
      plongee: fiche('Air dans une chute tête en bas', 100, [0, 150, 10], '%', 'Ce que la vitesse fait à ses bras, ses épaules et ses jambes quand elle tombe la tête la première.'),
      coups: fiche('Petits coups en vol', 100, [0, 150, 10], '%', 'Ce que ses jambes et ses bras font à chaque petit coup de R2.'),
      aide: choix('Montrer les effets', ['Non', 'Oui'], 'Écrit à l’écran le nom et la force de chaque effet calculé, quand il se déclenche.'),
    },
  },
  son: {
    titre: 'Son',
    fiches: {
      volume: fiche('Volume', 70, [0, 100, 5], '%', 'Tous les bruitages. M coupe ou remet le son.'),
      pas: fiche('Bruit des pas', 100, [0, 200, 5], '%', 'Plus il court vite, plus ils claquent.'),
    },
  },
  temps: {
    titre: 'Temps',
    fiches: {
      vitesse: fiche('Vitesse du jeu', 100, [5, 200, 5], '%', 'Plus bas : tout au ralenti, pour bien voir.'),
    },
  },
} as const satisfies Groupes

export type Reglages = ValeursDe<typeof FICHES>

/** Des valeurs neuves, égales aux valeurs de départ. */
export function valeursDeDepart<G extends Groupes>(groupes: G): ValeursDe<G> {
  const valeurs = Object.entries(groupes).map(([groupe, { fiches }]) => [
    groupe,
    Object.fromEntries(Object.entries(fiches).map(([nom, { depart }]) => [nom, depart])),
  ])
  return Object.fromEntries(valeurs) as ValeursDe<G>
}
export const reglagesDeDepart = (): Reglages => valeursDeDepart(FICHES)

/** Un tiroir de réglages : ceux de la base, ou ceux d'un perso. Chacun ses groupes et ses valeurs : rien ne peut se mélanger. */
export interface Tiroir<G extends Groupes = Groupes> {
  /** À quel perso il est : le nom de son dossier. Vide pour la base. */
  readonly de: string
  readonly groupes: G
  readonly valeurs: ValeursDe<G>
}

/** Un réglage du jeu : sa fiche, et de quoi lire ou changer sa valeur. */
export interface Reglage {
  /** Son nom dans le code : `course.croisiere`, ou `premier.combat.portee`. */
  cle: string
  /** Le début de cette clé : `course`, ou `premier.combat`. Et ce qui s'écrit sur son onglet. */
  groupe: string
  titre: string
  fiche: Fiche
  valeur: number
}

/** Tous les réglages d'un tiroir, dans l'ordre du panneau. Changer `valeur` change le jeu. */
export function lister({ de, groupes, valeurs: toutes }: Tiroir): Reglage[] {
  return Object.entries(groupes).flatMap(([nomDuGroupe, { titre, fiches }]) => {
    const groupe = de ? `${de}.${nomDuGroupe}` : nomDuGroupe
    const valeurs = toutes[nomDuGroupe]!
    return Object.entries(fiches).map(([nom, fiche]) => ({
      cle: `${groupe}.${nom}`,
      groupe,
      titre,
      fiche,
      get valeur() {
        return valeurs[nom]!
      },
      set valeur(valeur: number) {
        valeurs[nom] = arrondir(fiche, valeur)
      },
    }))
  })
}

export const estChange = ({ fiche, valeur }: Reglage): boolean => valeur !== fiche.depart

/** Garde une valeur dans ses limites, sur un cran du curseur. */
function arrondir({ min, max, pas }: Fiche, valeur: number): number {
  const cran = min + Math.round((valeur - min) / pas) * pas
  return Number(Math.min(max, Math.max(min, cran)).toFixed(decimales(pas)))
}

/** Le nombre de chiffres après la virgule d'un pas : 2 pour 0,05. */
const decimales = (pas: number): number => (String(pas).split('.')[1] ?? '').length

/** La valeur telle qu'on la lit : « 8,8 m/s ». */
export function enTexte({ pas, unite, choix }: Fiche, valeur: number): string {
  if (choix) return choix[valeur] ?? ''
  const nombre = valeur.toLocaleString('fr-FR', { minimumFractionDigits: decimales(pas), maximumFractionDigits: decimales(pas) })
  if (unite === '') return nombre
  return unite === '×' ? `× ${nombre}` : `${nombre} ${unite}`
}
