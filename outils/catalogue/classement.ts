/**
 * Où se range chaque animation : d'abord le perso à qui elle est liée, puis sa catégorie. Ce qui n'est à personne reste
 * à part. Les deux éditeurs rangent avec ce fichier (règle de Théo, 29 décembre 2026).
 */
export type Proprietaire = 'lui' | 'elle' | 'commun'

export const PROPRIETAIRES: Readonly<Record<Proprietaire, string>> = { elle: 'Elle', lui: 'Lui', commun: 'Sans perso' }

export interface Rangement {
  readonly perso: Proprietaire
  readonly categorie: string
}

type Regle = readonly [RegExp, string]
const en = (...noms: string[]): RegExp => new RegExp(`^(?:${noms.join('|')})$`)

/** Les gestes écrits pour les cinématiques, rangés par leur nom : de qui ils sont ne se lit pas dans leur fichier. */
const SCENES: readonly (readonly [RegExp, Proprietaire, string])[] = [
  [en('Cine balade lui', 'Cine assis lui', 'Cine assis pensif'), 'lui', 'Cinématiques'],
  [en('Cine balade elle', 'Cine assis elle', 'Cine assis droite'), 'elle', 'Cinématiques'],
  [/^Cine /, 'commun', 'Parler et attendre'],
  [en('Duel ricane', 'Duel sort', 'Duel pret'), 'lui', 'Cinématiques'],
  [en('Duel accuse', 'Duel poing', 'Duel toise', 'Duel affale', 'Duel essuie'), 'elle', 'Cinématiques'],
  [/^Duel /, 'commun', 'Scènes du toit'],
  [/^(Mue|Fuite) /, 'lui', 'Cinématiques'],
  [/^Final (appelle|lance .*|pare|ecrase|releve)$/, 'lui', 'Cinématiques'],
  [/^Son /, 'elle', 'Attente'],
]

/** Dans l'ordre : la première règle qui reconnaît le nom l'emporte. */
const A_ELLE: readonly Regle[] = [
  [/^Choc /, 'Encaisser'],
  [/^(Garde|Contre|Esquive|Parfaite|Sonnee|Bond de rue)\b/, 'Gardes, esquives, contres'],
  [/^(Tir|Fusee poing|Fusee pieds|Se charge|Detonation|Feu d'artifice|Eclipse|Son )/, 'Explosions'],
  [en('Final .*', 'Arrete une voiture', 'Creve le moteur', 'Retient une voiture', 'Frappe le flanc'), 'Finals et voitures'],
  [/^(Air |Chute |Mur |Glisse |Charge |Pilon)/, 'En l’air, au mur, en glissant'],
  [en('Renversee', 'Relancee', 'Culbute', 'Toupie', 'Bond', 'Virage', 'Volte', 'Saut de mains', 'Roue', 'Passe', 'Retombe', 'File.*', 'Pied au mur', 'Fusee', 'Grand swing'), 'Se déplacer'],
  [/./, 'Coups'],
]

const A_LUI: readonly Regle[] = [
  [en('Encaisse', 'Choc .*'), 'Encaisser'],
  [/^(Garde lame|Garde tentacules|Lame |Tentacules |Chute lame)/, 'Lame et tentacules'],
  [/^(Garde|Bloque|Contre |Riposte|Esquive|Parfaite)/, 'Gardes, esquives, contres'],
  [/^Final /, 'Finals'],
  [/^(Fouet|Flaque|Charge |Air fouet|Air ciseaux|Encre )|^(Claque|Mitraille|Pique|Ciseaux|Toupie|Pieux|Couronne|Harpon|Echasses|Massue|Chute massue|Paume|Fronde|Attrape|Cyclone|Soleil)$/, 'Encre : fouets et formes'],
  [/^Air /, 'Coups en l’air'],
  [en('Gauche', 'Direct', 'Crochet', 'Revers', 'Foie', 'Genou', 'Pied', 'Haut', 'Talon', 'Roue', 'Rafale', 'Boulet', 'Tornade', 'Coude', 'Genou saute', 'Balayage', 'Salto marteau', 'Repousse', 'Uppercut', 'Marteau', 'Appui', 'Retourne', 'Mur pied', 'Glisse fauche', 'Chute poing'), 'Poings et pieds'],
  [en('Spray', 'Danse', 'Victoire', 'Assis', 'Lasso', 'Attente'), 'Attitudes'],
  [/./, 'Se déplacer'],
]

const A_PERSONNE: readonly Regle[] = [
  [en('Ramasse le sac', 'Cueille', 'Rend le sac', 'Recoit le sac', 'Serre un sac', 'Porte le chat', 'Prend le chat', 'Rend le chat', 'Recoit le chat'), 'Dans la rue'],
  [en('Garde', 'Encaisse.*', 'Souleve', 'Emporte', 'Ecrase', 'Attaque.*', 'Sonne.*', 'Bloque.*', 'Garde cassee', 'Fauche', 'Plaque', 'Air cambre', 'Air plie', 'Vole.*', 'Roule', 'Revient', 'Se releve', 'Ramene', 'Ecartele', 'Serre', 'Martele', 'Traine', 'Pendu'), 'Réactions aux coups'],
  [/./, 'Se déplacer'],
]

/**
 * `propre` : à qui est le modèle où se trouve ce mouvement à lui, ou rien si c'est un mouvement partagé ou de scène.
 * Un geste de scène se range par son nom ; les autres, d'après le modèle qui les porte.
 */
export function ranger(nom: string, propre: 'lui' | 'elle' | null): Rangement {
  const scene = SCENES.find(([motif]) => motif.test(nom))
  if (scene) return { perso: scene[1], categorie: scene[2] }
  const regles = propre === 'elle' ? A_ELLE : propre === 'lui' ? A_LUI : A_PERSONNE
  return { perso: propre ?? 'commun', categorie: regles.find(([motif]) => motif.test(nom))![1] }
}

/** Les catégories d'un même perso, dans l'ordre où on les lit. */
const ORDRE: readonly string[] = [
  'Poses toutes prêtes', 'Cinématiques', 'Scènes du toit', 'Parler et attendre', 'Attente', 'Attitudes', 'Se déplacer', 'Coups', 'Poings et pieds', 'Coups en l’air',
  'Encre : fouets et formes', 'Lame et tentacules', 'Explosions', 'En l’air, au mur, en glissant', 'Gardes, esquives, contres', 'Encaisser', 'Réactions aux coups', 'Finals', 'Finals et voitures', 'Dans la rue',
]
export const rangDe = (categorie: string): number => {
  const rang = ORDRE.indexOf(categorie)
  return rang < 0 ? ORDRE.length : rang
}
