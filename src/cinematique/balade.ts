/**
 * La première cinématique, comme un scénario : où ils sont, ce qu'ils disent, ce qu'ils font de leurs mains, et d'où on les regarde.
 * Tout se lit à partir du temps de la scène, en secondes. `lui` attend au bout du pont, `elle` l'y rejoint.
 *
 * Pour changer une réplique : `REPLIQUES`. Pour un plan de caméra : `PLANS`. La scène se rejoue en revenant lui parler.
 */

export type Qui = 'lui' | 'elle'
export type Point = readonly [x: number, y: number, z: number]

export interface Replique {
  a: number
  duree: number
  qui: Qui
  texte: string
}

export const REPLIQUES: readonly Replique[] = [
  // Au bout du pont.
  { a: 5.4, duree: 2.2, qui: 'lui', texte: 'T’es en retard.' },
  { a: 8.3, duree: 2.8, qui: 'elle', texte: 'J’ai pris le plus court. Par les toits.' },
  { a: 11.5, duree: 2, qui: 'lui', texte: 'Allez, viens. On marche.' },
  // Dans la rue.
  { a: 14.6, duree: 2.3, qui: 'elle', texte: 'Bon. C’est quoi, l’urgence ?' },
  { a: 17.6, duree: 4, qui: 'lui', texte: 'La bande des ruelles. Hier soir, ils ont vidé une vitrine près du marché.' },
  { a: 22.3, duree: 1.7, qui: 'elle', texte: 'Et la police ?' },
  { a: 24.6, duree: 2.9, qui: 'lui', texte: 'Arrivée quand il restait que le verre.' },
  { a: 28.2, duree: 2.4, qui: 'elle', texte: 'Donc c’est pour nous.' },
  { a: 31.5, duree: 2.1, qui: 'lui', texte: 'J’ai jamais dit ça.' },
  { a: 35, duree: 4.4, qui: 'elle', texte: 'Tu m’as donné rendez-vous à onze heures du soir. Tu l’as dit.' },
  { a: 41, duree: 3.3, qui: 'lui', texte: 'Viens. Je te montre d’où je regarde.' },
  // Sur le toit.
  { a: 49.6, duree: 2.2, qui: 'elle', texte: 'C’est calme, vu d’ici.' },
  { a: 53, duree: 4.6, qui: 'lui', texte: 'C’est pour ça que je monte. D’en bas, on voit que les problèmes.' },
  { a: 59.3, duree: 2.8, qui: 'elle', texte: 'Tu te prends pour un héros, maintenant ?' },
  { a: 63.6, duree: 3.8, qui: 'lui', texte: 'Non. Les héros ont un badge. Et des horaires.' },
  { a: 69, duree: 2.6, qui: 'elle', texte: 'Tant mieux. Les horaires et moi…' },
  { a: 72.6, duree: 2, qui: 'lui', texte: 'Demain, même heure ?' },
  { a: 76.2, duree: 2.6, qui: 'elle', texte: 'Je serai en retard.' },
]

/** Les gestes de la parole : quand, qui, lequel, et combien de temps. `buste` : le torse suit aussi. */
export const GESTES: readonly { a: number; qui: Qui; nom: string; duree: number; buste?: boolean }[] = [
  { a: 5, qui: 'elle', nom: 'Cine salut', duree: 1.6 },
  { a: 8.4, qui: 'elle', nom: 'Cine hausse', duree: 1.9, buste: true },
  { a: 11.4, qui: 'lui', nom: 'Cine pointe', duree: 2.2 },
  { a: 14.6, qui: 'elle', nom: 'Cine insiste', duree: 2.2 },
  { a: 17.6, qui: 'lui', nom: 'Cine explique', duree: 2.6 },
  { a: 20.3, qui: 'lui', nom: 'Cine insiste', duree: 1.8 },
  { a: 24.7, qui: 'lui', nom: 'Cine hausse', duree: 1.9 },
  { a: 28.1, qui: 'elle', nom: 'Cine insiste', duree: 2.3 },
  { a: 31.4, qui: 'lui', nom: 'Cine hausse', duree: 1.9 },
  { a: 35, qui: 'elle', nom: 'Cine explique', duree: 2.6 },
  { a: 37.9, qui: 'elle', nom: 'Cine nuque', duree: 3.8, buste: true },
  { a: 41.6, qui: 'lui', nom: 'Cine pointe', duree: 2.6 },
  { a: 53.6, qui: 'lui', nom: 'Cine explique', duree: 2.8 },
  { a: 59.4, qui: 'elle', nom: 'Cine moi', duree: 2.1 },
  { a: 63.8, qui: 'lui', nom: 'Cine hausse', duree: 2 },
  { a: 70, qui: 'elle', nom: 'Cine rit', duree: 1.9, buste: true },
  { a: 72.7, qui: 'lui', nom: 'Cine explique', duree: 2 },
  { a: 77.6, qui: 'elle', nom: 'Cine rit', duree: 1.8, buste: true },
]

/** Quand la scène s'achève, quand on change de décor, et les fondus au noir : de quand, à quand, et de quel noir à quel noir. */
export const FIN = 83
export const [LA_RUE, LE_TOIT] = [13.6, 46]
export const FONDUS: readonly (readonly [de: number, a: number, noirDe: number, noirA: number])[] = [
  [0, 0.9, 1, 0],
  [44.6, LE_TOIT, 0, 1],
  [LE_TOIT, LE_TOIT + 1.3, 1, 0],
  [FIN - 1.4, FIN, 0, 1],
]

/** La hauteur du trottoir, et du bord du toit où ils s'assoient. */
const TROTTOIR = 0.15
/** Le dessus du muret, au sud du toit : on y pose les hanches, un peu au-dessus. */
export const REBORD = { y: 13, z: 63.42 }
/** Là où chacun s'assoit, le long du muret. */
export const ASSIS_EN: Readonly<Record<Qui, number>> = { lui: -145.15, elle: -146.2 }

/** Où il l'attend, au bout du pont, tourné vers ceux qui arrivent. */
export const RENDEZ = { x: -76.2, y: TROTTOIR, z: 57, cap: Math.PI / 2 }
/** D'où elle vient, et là où elle s'arrête devant lui. */
const [VIENT_DE, DEVANT_LUI] = [[-67.6, 55.4], [-75, 56.4]] as const

/** La promenade : où elle commence, et la place de chacun. Elle va devant, d'un rien. */
const PROMENADE = { x: -84, lui: { x: 0, z: 54.9 }, elle: { x: -0.42, z: 56.05 } }

export type Posture = 'attend' | 'debout' | 'marche' | 'assis'

export interface Etat {
  x: number
  y: number
  z: number
  cap: number
  posture: Posture
  /** Le chemin parcouru depuis qu'il marche, en mètres : ses pas en dépendent, ils ne glissent pas. */
  chemin: number
  /** L'assise qu'il prend. */
  assise?: string
}

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t
const borne = (t: number): number => Math.min(1, Math.max(0, t))
const doux = (t: number): number => {
  const u = borne(t)
  return u * u * (3 - 2 * u)
}
/** D'un cap à un autre, par le plus court. */
const tourne = (de: number, a: number, t: number): number => de + Math.atan2(Math.sin(a - de), Math.cos(a - de)) * doux(t)
const vers = (dx: number, dz: number): number => Math.atan2(dx, dz)

/** La distance couverte à `vitesse`, en partant et en s'arrêtant en douceur. */
function parcours(t: number, duree: number, vitesse: number, mise = 0.5): number {
  const u = Math.min(duree, Math.max(0, t))
  if (u < mise) return (vitesse * u * u) / (2 * mise)
  if (u <= duree - mise) return vitesse * (u - mise / 2)
  const reste = duree - u
  return vitesse * (duree - mise) - (vitesse * reste * reste) / (2 * mise)
}

/** Où ils sont à cet instant. `vitesse` : celle de leur pas, en m/s. */
export function placer(t: number, vitesse: number): Record<Qui, Etat> {
  if (t >= LE_TOIT) return { lui: assis('lui', t), elle: assis('elle', t) }
  if (t >= LA_RUE) {
    const fait = (t - LA_RUE) * vitesse
    const de = (qui: Qui): Etat => ({ x: PROMENADE.x + PROMENADE[qui].x - fait, y: TROTTOIR, z: PROMENADE[qui].z, cap: -Math.PI / 2, posture: 'marche', chemin: fait + (qui === 'elle' ? 0.31 : 0) })
    return { lui: de('lui'), elle: de('elle') }
  }
  // Au bout du pont : elle arrive, ils se font face, puis se tournent vers la ville et partent.
  const [dx, dz] = [DEVANT_LUI[0] - VIENT_DE[0], DEVANT_LUI[1] - VIENT_DE[1]]
  const long = Math.hypot(dx, dz)
  const duree = long / vitesse + 0.5
  const fait = parcours(t, duree, vitesse)
  const elle: Etat = { x: VIENT_DE[0] + (dx * fait) / long, y: TROTTOIR, z: VIENT_DE[1] + (dz * fait) / long, cap: vers(dx, dz), posture: t < duree - 0.2 ? 'marche' : 'debout', chemin: fait }
  const versElle = vers(elle.x - RENDEZ.x, elle.z - RENDEZ.z)
  const lui: Etat = { x: RENDEZ.x, y: RENDEZ.y, z: RENDEZ.z, cap: tourne(RENDEZ.cap, versElle, (t - 4.6) / 1.1), posture: t < 4.8 ? 'attend' : 'debout', chemin: 0 }
  elle.cap = tourne(elle.cap, vers(lui.x - elle.x, lui.z - elle.z), (t - duree + 0.7) / 0.9)
  const PART = 12.2
  if (t > PART) {
    const ville = -Math.PI / 2
    lui.cap = tourne(lui.cap, ville, (t - PART) / 0.9)
    elle.cap = tourne(elle.cap, ville, (t - PART - 0.15) / 0.9)
    for (const [qui, etat] of [['lui', lui], ['elle', elle]] as const) {
      const pas = parcours(t - PART - (qui === 'lui' ? 0.35 : 0.55), 20, vitesse, 0.7)
      etat.x -= pas
      etat.chemin = pas + (qui === 'elle' ? fait : 0)
      if (pas > 0) etat.posture = 'marche'
    }
  }
  return { lui, elle }
}

function assis(qui: Qui, t: number): Etat {
  const lui = qui === 'lui'
  // Il se penche sur ses genoux quand elle le taquine ; elle se redresse vers lui à la fin.
  const assise = lui ? (t > 58.8 && t < 72 ? 'Cine assis pensif' : 'Cine assis lui') : t > 68.4 ? 'Cine assis droite' : 'Cine assis elle'
  return { x: ASSIS_EN[qui], y: REBORD.y, z: REBORD.z, cap: Math.PI, posture: 'assis', chemin: 0, assise }
}

/** Sur le toit, ils sont à contre-jour : une lueur venue des néons d'en bas leur rend un visage. */
export const LAMPES: readonly { de: number; a: number; en: Point; portee: number; couleur: Point; force: number }[] = [
  { de: LE_TOIT, a: FIN, en: [-145.7, 14.15, 61.9], portee: 4, couleur: [1, 0.62, 0.66], force: 0.55 },
]

export interface Vue {
  oeil: Point
  vise: Point
  /** Le champ, en degrés, de haut en bas. */
  champ: number
}

export interface Plan {
  de: number
  /** `u` : de 0 à 1 dans le plan. `ou` : où ils sont. */
  vue(u: number, ou: Record<Qui, Etat>): Vue
}

/** Le milieu de tous les deux, à hauteur de leurs pieds. */
const milieu = ({ lui, elle }: Record<Qui, Etat>): Point => [(lui.x + elle.x) / 2, (lui.y + elle.y) / 2, (lui.z + elle.z) / 2]
const de = ([x, y, z]: Point, dx: number, dy: number, dz: number): Point => [x + dx, y + dy, z + dz]
const entre = (a: Point, b: Point, t: number): Point => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]
const pieds = ({ x, y, z }: Etat): Point => [x, y, z]
/** La tête de quelqu'un d'assis, à peu près. */
const TETE_ASSISE = 0.72

export const PLANS: readonly Plan[] = [
  // Au bout du pont. Large et bas : l'arche, la ville, lui qui attend, et elle qui entre dans l'image.
  { de: 0, vue: (u) => ({ oeil: entre([-65.2, 1.25, 53.2], [-68.2, 1.15, 53.9], doux(u)), vise: entre([-76, 2.2, 56.6], [-76, 1.3, 56.4], doux(u)), champ: 44 }) },
  // Par-dessus son épaule à elle.
  { de: 5.2, vue: (u, { lui, elle }) => ({ oeil: de(pieds(elle), 1.45 - 0.25 * u, 1.5, -0.95), vise: de(pieds(lui), 0, 1.3, 0), champ: 32 }) },
  // Et l'inverse.
  { de: 8, vue: (u, { lui, elle }) => ({ oeil: de(pieds(lui), -1.64 + 0.2 * u, 1.58, 0.02), vise: de(pieds(elle), -0.15, 1.3, 0.12), champ: 32 }) },
  // Tous les deux de côté, et ils partent.
  { de: 11.2, vue: (u, ou) => ({ oeil: de(milieu(ou), 0.4, 1.25, -3.9 - 0.3 * u), vise: de(milieu(ou), -0.3 * u, 1.05, 0), champ: 36 }) },

  // La rue. De face, la caméra recule avec eux.
  { de: LA_RUE, vue: (u, ou) => ({ oeil: de(milieu(ou), -4.6 + 0.9 * doux(u), 1.6 - 0.25 * u, 0.5 - 0.7 * u), vise: de(milieu(ou), 0, 1.08, 0), champ: 36 }) },
  // De profil, le long des vitrines.
  { de: 21.8, vue: (u, ou) => ({ oeil: de(milieu(ou), -0.9 + 1.5 * u, 1.05, -4.3 + 0.5 * u), vise: de(milieu(ou), 0, 1.02, 0), champ: 34 }) },
  // Elle, de près.
  { de: 27.8, vue: (u, { elle }) => ({ oeil: de(pieds(elle), -1.85 + 0.25 * u, 1.46, 0.95), vise: de(pieds(elle), 0, 1.34, -0.14), champ: 29 }) },
  // Lui, de près.
  { de: 31.1, vue: (u, { lui }) => ({ oeil: de(pieds(lui), -1.85 + 0.25 * u, 1.46, -0.95), vise: de(pieds(lui), 0, 1.34, 0.14), champ: 29 }) },
  // De dos et de haut : deux silhouettes dans les néons.
  { de: 34.6, vue: (u, ou) => ({ oeil: de(milieu(ou), 5.6 + 1.4 * u, 2.4 + 1.4 * doux(u), -1.7), vise: de(milieu(ou), -4, 0.9, 0.3), champ: 40 }) },
  // Au ras du sol, puis on lève les yeux vers les toits.
  { de: 40.6, vue: (u, ou) => ({ oeil: de(milieu(ou), 2.7, 0.55, 0.9), vise: entre(de(milieu(ou), -1, 1.05, 0), de(milieu(ou), -16, 13, 4), doux((u - 0.35) / 0.65)), champ: 44 }) },

  // Le toit. On descend vers eux, la ville sous les pieds.
  { de: LE_TOIT, vue: (u) => ({ oeil: entre([-131, 23, 70], [-140.9, 15.5, 65.3], doux(u)), vise: entre([-160, 9, 52], [-147, 13.2, 62.2], doux(u)), champ: 46 }) },
  // De dos, tous les deux, et la ville.
  { de: 52.6, vue: (u) => ({ oeil: entre([-142.9, 14.45, 66], [-143.5, 14.3, 65.4], u), vise: [-148.2, 13.2, 61], champ: 40 }) },
  // Elle, de face.
  { de: 58.9, vue: (u) => ({ oeil: [-147.55 + 0.25 * u, 13 + TETE_ASSISE + 0.12, 61.25], vise: [ASSIS_EN.elle + 0.12, 13 + TETE_ASSISE - 0.04, 63.4], champ: 32 }) },
  // Lui, de face.
  { de: 63.2, vue: (u) => ({ oeil: [-143.7 - 0.25 * u, 13 + TETE_ASSISE + 0.02, 61.2], vise: [ASSIS_EN.lui - 0.1, 13 + TETE_ASSISE - 0.12, 63.3], champ: 32 }) },
  // De côté, le long du muret.
  { de: 68.4, vue: (u) => ({ oeil: [-150 + 0.4 * u, 13.85, 61.9 + 0.3 * u], vise: [-145.5, 13.4, 63.3], champ: 32 }) },
  // On les laisse là, et on recule au-dessus de la rue.
  { de: 75.8, vue: (u) => ({ oeil: entre([-145, 13.9, 59.2], [-137, 20.5, 52.5], doux(u)), vise: entre([-145.7, 13.45, 63.4], [-150, 13, 66], doux(u)), champ: 36 }) },
]
