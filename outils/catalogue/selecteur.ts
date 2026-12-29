/**
 * Choisir une animation : rangée par perso puis par catégorie, et on la voit jouer avant de la prendre. Un module à part :
 * les deux éditeurs ouvrent le même.
 */
import './selecteur.css'
import type { Perso } from '../../src/affichage/perso'
import { sansPreteur } from '../../src/cinematique/emprunts'
import { creer } from '../../src/interface/elements'
import { creerApercu } from './apercu'
import { type Proprietaire, PROPRIETAIRES, rangDe, ranger } from './classement'

export interface Entree {
  readonly valeur: string
  readonly nom: string
  readonly perso: Proprietaire
  readonly categorie: string
  /** L'animation à montrer. Absente : rien à jouer. */
  readonly anim?: string
  /** Une pose : l'instant de l'animation qu'on tient, en part de sa durée. */
  readonly tenue?: number
  /** Il sert à plusieurs : qui, écrit. Voir `partage.ts`. */
  readonly commun?: string
}

/** Les animations de ces noms, rangées. `propre` : à qui est chaque mouvement, voir `ranger`. */
export const entreesDe = (noms: readonly string[], propre: (nom: string) => 'lui' | 'elle' | null, partage?: (nom: string) => string | undefined): Entree[] =>
  noms.map((nom) => {
    const commun = partage?.(nom)
    return { valeur: nom, nom: sansPreteur(nom), anim: nom, ...ranger(sansPreteur(nom), propre(nom)), ...(commun ? { commun } : {}) }
  })

export interface Demande {
  readonly titre: string
  /** Le perso qui jouera le geste : son onglet s'ouvre en premier. */
  readonly qui: 'lui' | 'elle'
  /** Son corps, habillé, avec tous les mouvements proposés : c'est lui qu'on voit jouer. */
  readonly corps: Perso
  readonly entrees: readonly Entree[]
  readonly valeur: string
  choisir(valeur: string): void
}

const sansAccents = (t: string) => t.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

export function ouvrirSelecteur({ titre, qui, corps, entrees, valeur, choisir }: Demande): void {
  const { moule } = corps
  document.querySelector('#selecteur')?.remove()
  const actuelle = entrees.find((e) => e.valeur === valeur)
  let perso: Proprietaire = actuelle?.perso ?? qui
  if (!entrees.some((e) => e.perso === perso)) perso = entrees[0]?.perso ?? qui
  let categorie = actuelle?.categorie ?? ''
  let vue: Entree | null = actuelle ?? null

  const toile = creer('canvas', { class: 'apercu' })
  const nom = creer('p', { class: 'nom-vu' })
  const prendre = creer('button', { type: 'button', class: 'prendre' }, 'Prendre ce geste')
  const cherche = creer('input', { type: 'search', placeholder: 'Chercher…', 'aria-label': 'Chercher une animation' })
  const onglets = creer('div', { class: 'onglets' })
  const categories = creer('div', { class: 'categories' })
  const grille = creer('div', { class: 'grille' })
  const fermerBouton = creer('button', { type: 'button', class: 'fermer', 'aria-label': 'Fermer' }, '×')
  const boite = creer(
    'div',
    { id: 'selecteur', role: 'dialog', 'aria-label': titre },
    creer(
      'div',
      { class: 'fenetre' },
      creer('header', {}, creer('h2', {}, titre), cherche, fermerBouton),
      onglets,
      creer('div', { class: 'corps' }, categories, grille, creer('div', { class: 'vu' }, toile, nom, prendre)),
    ),
  )
  document.body.append(boite)
  const apercu = creerApercu(toile, corps)

  const fermer = () => {
    apercu?.fermer()
    boite.remove()
  }
  const prend = (e: Entree) => {
    fermer()
    choisir(e.valeur)
  }
  const voir = (e: Entree) => {
    vue = e
    const duree = e.anim ? moule.animations.get(e.anim)?.duration : undefined
    const titreVu = duree && e.tenue === undefined ? `${e.nom} · ${duree.toFixed(2).replace('.', ',')} s` : e.nom
    nom.textContent = e.commun ? `${titreVu} · commun à ${e.commun}` : titreVu
    prendre.disabled = false
    if (e.anim) apercu?.montrer(e.anim, e.tenue)
    else apercu?.montrer('')
    for (const b of grille.querySelectorAll<HTMLButtonElement>('button')) b.classList.toggle('vue', b.dataset.valeur === e.valeur)
  }

  const bouton = (texte: string, choisi: boolean, faire: () => void) => {
    const b = creer('button', { type: 'button', class: choisi ? 'choisi' : '' }, texte)
    b.addEventListener('click', faire)
    return b
  }

  const dessiner = () => {
    const mots = sansAccents(cherche.value.trim())
    // Quand on cherche, on cherche partout.
    const persos = (['elle', 'lui', 'commun'] as const).filter((p) => entrees.some((e) => e.perso === p))
    const ordre = [qui, ...persos.filter((p) => p !== qui)].filter((p) => persos.includes(p))
    onglets.replaceChildren(...ordre.map((p) => bouton(PROPRIETAIRES[p], !mots && p === perso, () => {
      perso = p
      categorie = ''
      cherche.value = ''
      dessiner()
    })))
    const ici = entrees.filter((e) => e.perso === perso)
    const noms = [...new Set(ici.map((e) => e.categorie))].sort((a, b) => rangDe(a) - rangDe(b))
    if (!noms.includes(categorie)) categorie = noms[0] ?? ''
    categories.replaceChildren(...(mots ? [] : noms.map((c) => bouton(c, c === categorie, () => {
      categorie = c
      dessiner()
    }))))
    const montrees = (mots ? entrees.filter((e) => sansAccents(e.nom).includes(mots)) : ici.filter((e) => e.categorie === categorie)).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'))
    grille.replaceChildren(
      ...montrees.map((e) => {
        const b = creer('button', { type: 'button', 'data-valeur': e.valeur }, e.nom, ...(mots ? [creer('small', {}, `${PROPRIETAIRES[e.perso]} · ${e.categorie}`)] : []), ...(e.commun ? [creer('small', { class: 'commun' }, `Commun : ${e.commun}`)] : []))
        b.classList.toggle('actuelle', e.valeur === valeur)
        b.classList.toggle('vue', e.valeur === vue?.valeur)
        b.addEventListener('click', () => voir(e))
        b.addEventListener('dblclick', () => prend(e))
        return b
      }),
    )
  }

  prendre.disabled = true
  prendre.addEventListener('click', () => vue && prend(vue))
  fermerBouton.addEventListener('click', fermer)
  cherche.addEventListener('input', dessiner)
  boite.addEventListener('pointerdown', (e) => {
    e.stopPropagation()
    if (e.target === boite) fermer()
  })
  // Les touches de l'éditeur ne doivent rien faire derrière.
  boite.addEventListener('keydown', (e) => {
    e.stopPropagation()
    if (e.key === 'Escape') fermer()
    else if (e.key === 'Enter' && vue && e.target !== prendre) prend(vue)
  })
  boite.tabIndex = -1
  dessiner()
  if (vue) voir(vue)
  boite.focus()
}
