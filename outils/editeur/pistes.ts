/** Les lignes de la timeline : ce que chacune contient dans le film, et comment on le déplace, l'étire, l'ajoute ou l'efface. */
import { retirer } from './prises'
import { nomClair } from '../../src/cinematique/emprunts'
import type { Cle, Film, Fondu, GesteDuFilm, Lampe, Place, Plan, Prise, Qui, RegardDuFilm, Replique, Retouche } from '../../src/cinematique/film/format'
import { etatDe, placeDeLaCle, rangDuPlan, finDuPlan, placer, suivre } from '../../src/cinematique/film/jouer'

/**
 * `fige` : ce qu'une scène écrite en partition fait jouer, et qu'on lit sans le changer. `jeu` : ses animations, dont on
 * ne change que le passage de l'une à l'autre.
 */
export type Type = 'replique' | 'geste' | 'place' | 'regard' | 'retouche' | 'plan' | 'prise' | 'lampe' | 'fondu' | 'fige' | 'jeu'
export type Element = Replique | GesteDuFilm | Place | RegardDuFilm | Retouche | Plan | Prise | Lampe | Fondu

/** Un bloc d'animation d'une scène du toit. `defaut` : son lissage dans la scène. */
export interface BlocJeu {
  de: number
  a: number
  texte: string
  qui: Qui
  t: number
  defaut: number
  /** Posé dans l'éditeur : il se règle et se retire. */
  raccord?: boolean
}

/** Écrit dans une partition : ça ne se déplace pas sur la timeline. */
export const ecrit = (piste: Piste): boolean => piste.type === 'fige' || piste.type === 'jeu'

export interface Piste {
  readonly id: string
  readonly nom: string
  readonly type: Type
  readonly qui?: Qui
  /** Les poses retouchées se rangent sur plusieurs lignes : laquelle, à partir de 0. */
  readonly rang?: number
  /** Ce qu'elle montre, dans l'ordre du temps. */
  liste(film: Film): Element[]
  /** La liste du film où ça se range. */
  tiroir(film: Film): Element[]
  texte(element: Element): string
}

export const arrondi = (t: number): number => Math.round(t * 100) / 100
export const COURT = (texte: string): string => nomClair(texte).replace(/^Cine |^Son /, '')
export const NOMS: Readonly<Record<Qui, string>> = { lui: 'Lui', elle: 'Elle' }
export const POSTURES = { attend: 'Attend', debout: 'Debout', marche: 'Marche', assis: 'Assis' } as const

export const debutDe = (e: Element): number => ('duree' in e && 'qui' in e ? (e as Replique).a : 'oeil' in e && 't' in e ? (e as Prise).t : (e as Place).de)

export function finDe(piste: Piste, film: Film, element: Element): number {
  if (piste.type === 'replique' || piste.type === 'geste') return (element as Replique).a + (element as Replique).duree
  if (piste.type === 'place' || piste.type === 'plan' || piste.type === 'prise') {
    const liste = piste.liste(film)
    const suivant = liste[liste.indexOf(element) + 1]
    return suivant ? debutDe(suivant) : film.duree
  }
  return (element as Lampe).a
}

/** Le premier d'une suite de places ou de plans reste au début : sans lui, il n'y aurait rien à l'image. */
export const fixe = (piste: Piste, film: Film, element: Element): boolean => ecrit(piste) || ((piste.type === 'place' || piste.type === 'plan' || piste.type === 'prise') && piste.liste(film)[0] === element)

/** `true` : une durée qu'on peut étirer. Une place ou un plan durent jusqu'au suivant. */
export const etirable = (piste: Piste): boolean => piste.type !== 'place' && piste.type !== 'plan' && piste.type !== 'prise' && !ecrit(piste)

export function deplacer(piste: Piste, film: Film, element: Element, debut: number): void {
  if (fixe(piste, film, element)) return
  const t = arrondi(Math.max(0, Math.min(film.duree - 0.1, debut)))
  if (piste.type === 'replique' || piste.type === 'geste') (element as Replique).a = t
  else if (etirable(piste)) {
    const e = element as Lampe
    const duree = e.a - e.de
    e.de = t
    e.a = arrondi(t + duree)
  } else if (piste.type === 'prise') (element as Prise).t = Math.max(0.01, t)
  else (element as Place).de = Math.max(0.01, t)
  ranger(piste, film)
}

export function etirer(piste: Piste, film: Film, element: Element, bord: 'debut' | 'fin', instant: number): void {
  if (!etirable(piste)) return
  const t = arrondi(Math.max(0, Math.min(film.duree, instant)))
  const fin = finDe(piste, film, element)
  const debut = debutDe(element)
  const [de, a] = bord === 'debut' ? [Math.min(t, fin - 0.1), fin] : [debut, Math.max(t, debut + 0.1)]
  if (piste.type === 'replique' || piste.type === 'geste') Object.assign(element, { a: arrondi(de), duree: arrondi(a - de) })
  else Object.assign(element, { de: arrondi(de), a: arrondi(a) })
  ranger(piste, film)
}

export function ranger(piste: Piste, film: Film): void {
  piste.tiroir(film).sort((a, b) => debutDe(a) - debutDe(b))
}

export function effacer(piste: Piste, film: Film, element: Element): boolean {
  if (fixe(piste, film, element)) return false
  const tiroir = piste.tiroir(film)
  const rang = tiroir.indexOf(element)
  if (rang < 0) return false
  if (piste.type === 'prise') retirer(tiroir as Prise[], element as Prise)
  else tiroir.splice(rang, 1)
  return true
}

/** Un nouvel élément à cet instant, fait de ce qui s'y passe déjà. */
export function ajouter(piste: Piste, film: Film, instant: number, vitesse: number): Element {
  const t = arrondi(Math.min(instant, film.duree - 0.5))
  const qui = piste.qui ?? 'lui'
  let neuf: Element
  if (piste.type === 'replique') neuf = { a: t, duree: 2, qui: 'lui', texte: 'Nouvelle réplique.' }
  else if (piste.type === 'geste') neuf = { a: t, duree: 2, qui, nom: 'Cine explique' }
  else if (piste.type === 'regard') neuf = { de: t, a: arrondi(t + 2), qui, vers: 'autre', force: 0.8 }
  else if (piste.type === 'retouche') neuf = { de: arrondi(Math.max(0, t - 0.5)), a: arrondi(t + 1), fondu: 0.35, qui, os: {}, ...(piste.rang ? { ligne: piste.rang } : {}) }
  else if (piste.type === 'lampe') {
    const ou = placer(film, t, vitesse)
    neuf = { de: t, a: arrondi(Math.min(film.duree, t + 6)), en: [arrondi(ou.lui.x + 0.5), arrondi(ou.lui.y + 2), arrondi(ou.lui.z - 1)], portee: 4, couleur: [1, 0.8, 0.7], force: 0.7 }
  } else if (piste.type === 'fondu') neuf = { de: t, a: arrondi(t + 1), noirDe: 0, noirA: 1 }
  else if (piste.type === 'place') {
    const ici = etatDe(film, qui, t, vitesse)
    neuf = ici.posture === 'assis' ? { de: Math.max(0.01, t), posture: 'assis', anim: ici.anim } : { de: Math.max(0.01, t), posture: 'debout' }
  } else {
    // Couper ici : la suite repart de ce qu'on voit à cet instant, et continue comme le plan.
    const rang = rangDuPlan(film, t)
    const plan = film.camera[rang]!
    const u = (t - plan.de) / (finDuPlan(film, rang) - plan.de || 1)
    const ou = placer(film, t, vitesse)
    const ici = (cles: readonly Cle[]): Cle[] => {
      const p = suivre(cles, u, ou)
      const en = cles[0]!.en
      const zero = placeDeLaCle({ u: 0, en, p: [0, 0, 0] }, ou)
      return [{ u: 0, en, p: [arrondi(p[0] - zero[0]), arrondi(p[1] - zero[1]), arrondi(p[2] - zero[2])] }]
    }
    neuf = { de: Math.max(0.01, t), champ: plan.champ, oeil: ici(plan.oeil), vise: ici(plan.vise) }
  }
  piste.tiroir(film).push(neuf)
  ranger(piste, film)
  return neuf
}

/** Ce qui commence à partir de `depuis`, sur toutes les lignes, glisse de `delta` secondes. */
export function pousser(film: Film, depuis: number, delta: number): void {
  for (const piste of PISTES) {
    for (const element of piste.liste(film)) {
      const debut = debutDe(element)
      if (debut < depuis - 1e-6 || debut === 0) continue
      const t = arrondi(Math.max(0.01, debut + delta))
      if (piste.type === 'replique' || piste.type === 'geste') (element as Replique).a = t
      else if (etirable(piste)) {
        const e = element as Lampe
        e.a = arrondi(e.a + (t - e.de))
        e.de = t
      } else (element as Place).de = t
    }
  }
  film.decors = film.decors.map((d) => (d >= depuis - 1e-6 ? arrondi(d + delta) : d))
  film.duree = arrondi(Math.max(1, film.duree + delta))
}

const parQui = <T extends { qui: Qui }>(id: string, nom: string, type: Type, tiroir: (film: Film) => T[], texte: (e: T) => string): Piste[] =>
  (['lui', 'elle'] as const).map((qui): Piste => ({
    id: `${id}-${qui}`,
    nom: `${nom} · ${NOMS[qui]}`,
    type,
    qui,
    liste: (film) => tiroir(film).filter((e) => e.qui === qui) as unknown as Element[],
    tiroir: (film) => tiroir(film) as unknown as Element[],
    texte: (e) => texte(e as unknown as T),
  }))

const places: Piste[] = (['lui', 'elle'] as const).map((qui): Piste => ({
  id: `place-${qui}`,
  nom: `Déplacements · ${NOMS[qui]}`,
  type: 'place',
  qui,
  liste: (film) => film.acteurs[qui].places,
  tiroir: (film) => film.acteurs[qui].places,
  texte: (e) => `${POSTURES[(e as Place).posture]}${(e as Place).anim ? ` · ${COURT((e as Place).anim!)}` : ''}`,
}))

export const PISTES: readonly Piste[] = [
  { id: 'repliques', nom: 'Répliques', type: 'replique', liste: (f) => f.repliques, tiroir: (f) => f.repliques, texte: (e) => `${NOMS[(e as Replique).qui]} : ${(e as Replique).texte}` },
  ...places,
  ...parQui<GesteDuFilm>('geste', 'Gestes', 'geste', (f) => f.gestes, (g) => COURT(g.nom)),
  ...parQui<RegardDuFilm>('regard', 'Regard', 'regard', (f) => f.regards, (r) => `vers ${Array.isArray(r.vers) ? 'un point' : r.vers === 'camera' ? 'la caméra' : r.vers === 'autre' ? 'l’autre' : 'devant'}`),
  ...parQui<Retouche>('retouche', 'Pose retouchée', 'retouche', (f) => f.retouches, (r) => (r.os.corps || r.os.deplacement ? 'Perso entier' : `${Object.keys(r.os).length} os`)),
  { id: 'camera', nom: 'Caméra', type: 'plan', liste: (f) => f.camera, tiroir: (f) => f.camera, texte: (e) => `Plan ${Math.round((e as Plan).champ)}°` },
  { id: 'lampes', nom: 'Lumières', type: 'lampe', liste: (f) => f.lampes, tiroir: (f) => f.lampes, texte: () => 'Lampe' },
  { id: 'fondus', nom: 'Noirs', type: 'fondu', liste: (f) => f.fondus, tiroir: (f) => f.fondus, texte: (e) => ((e as Fondu).noirA > (e as Fondu).noirDe ? 'au noir' : 'du noir') },
]

/** Combien de lignes de poses retouchées il y a pour lui : celles qu'on a ouvertes, et celles où il y a quelque chose. */
export const lignesDe = (film: Film, qui: Qui): number => Math.max(film.lignes?.[qui] ?? 1, ...film.retouches.filter((r) => r.qui === qui).map((r) => (r.ligne ?? 0) + 1))

/** Les lignes de la timeline pour ce film : les poses retouchées y prennent autant de lignes qu'il en a. */
export function deplier(pistes: readonly Piste[], film: Film): Piste[] {
  return pistes.flatMap((piste) => {
    if (piste.type !== 'retouche') return [piste]
    const qui = piste.qui!
    return Array.from({ length: lignesDe(film, qui) }, (_, rang): Piste => ({
      ...piste,
      id: rang ? `${piste.id}-${rang + 1}` : piste.id,
      nom: rang ? `${piste.nom} ${rang + 1}` : piste.nom,
      rang,
      liste: (f) => piste.liste(f).filter((r) => ((r as Retouche).ligne ?? 0) === rang),
    }))
  })
}

/** Range une retouche sur une autre ligne. */
export function changerDeLigne(film: Film, retouche: Retouche, rang: number): void {
  // Les lignes ouvertes le restent, même vidées.
  ;(film.lignes ??= {})[retouche.qui] = Math.max(lignesDe(film, retouche.qui), rang + 1)
  if (rang) retouche.ligne = rang
  else delete retouche.ligne
}
