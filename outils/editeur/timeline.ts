/** La timeline : une ligne par sorte de chose, un bloc par élément. On tire un bloc pour le déplacer, ses bords pour l'étirer. */
import { creer } from '../../src/interface/elements'
import { type Contexte, secondes } from './contexte'
import { posesDe } from '../../src/cinematique/film/jouer'
import type { Retouche, Prise } from '../../src/cinematique/film/format'
import { quandPose } from './pose'
import { ajouter, arrondi, debutDe, deplacer, type Element, etirable, etirer, finDe, fixe, type Piste, pousser, ecrit, changerDeLigne, lignesDe } from './pistes'

/** En deçà de tant de pixels, un bloc qu'on tire se colle à un repère. */
const AIMANT = 7

/** La largeur d'un repère de caméra à l'écran, en pixels (`editeur.css`). */
const REPERE = 17

export class Timeline {
  /** Pixels par seconde. */
  private echelle = 26
  private readonly lignes = creer('div', { class: 'lignes' })
  private readonly regle = creer('div', { class: 'regle' })
  private readonly tete = creer('i', { class: 'tete', 'aria-hidden': 'true' })
  private readonly contenu = creer('div', { class: 'contenu' }, this.regle, this.lignes, this.tete)

  constructor(
    private readonly boite: HTMLElement,
    private readonly c: Contexte,
  ) {
    boite.append(this.contenu)
    this.regle.addEventListener('pointerdown', (e) => this.defiler(e))
    boite.addEventListener(
      'wheel',
      (e) => {
        if (!e.ctrlKey && !e.metaKey) return
        e.preventDefault()
        this.zoomer(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX)
      },
      { passive: false },
    )
  }

  /** `sous` : la place de la souris, qui garde son instant sous elle. Sans elle, on garde la tête de lecture à l'écran. */
  zoomer(facteur: number, sous?: number): void {
    const vise = sous === undefined ? null : (sous - this.regle.getBoundingClientRect().left) / this.echelle
    const avant = this.echelle
    this.echelle = Math.min(160, Math.max(6, this.echelle * facteur))
    this.dessiner()
    if (vise === null) this.suivre(true)
    else this.boite.scrollLeft += vise * (this.echelle - avant)
  }

  toutVoir(): void {
    this.echelle = Math.max(6, (this.boite.clientWidth - 250) / this.c.film.duree)
    this.dessiner()
  }

  /** L'instant sous le curseur. */
  private instant(e: PointerEvent): number {
    return (e.clientX - this.regle.getBoundingClientRect().left) / this.echelle
  }

  private defiler(e: PointerEvent): void {
    e.preventDefault()
    this.c.aller(this.instant(e))
    const bouger = (e: PointerEvent) => this.c.aller(this.instant(e))
    const lacher = () => {
      removeEventListener('pointermove', bouger)
      removeEventListener('pointerup', lacher)
    }
    addEventListener('pointermove', bouger)
    addEventListener('pointerup', lacher)
  }

  dessiner(): void {
    const { film, choix } = this.c
    const large = film.duree * this.echelle
    this.contenu.style.setProperty('--large', `${large}px`)

    const pas = [1, 2, 5, 10].find((pas) => pas * this.echelle >= 46) ?? 20
    const marques: HTMLElement[] = []
    // Une heure cachée sous le bouton d'un décor ne s'écrit pas.
    const cachee = (t: number) => film.decors.some((de) => Math.abs((t - de) * this.echelle + 15) < 45)
    for (let t = 0; t <= film.duree; t += pas) if (!cachee(t)) marques.push(creer('span', { style: `left:${t * this.echelle}px` }, `${t} s`))
    for (const [i, t] of film.decors.entries()) {
      const marque = creer('button', { type: 'button', class: 'decor', style: `left:${t * this.echelle}px`, title: 'Changement de décor : tire pour le déplacer, la suite glisse avec' }, `Décor ${i + 2}`)
      marque.addEventListener('pointerdown', (e) => this.tirerLeDecor(e, i))
      marques.push(marque)
    }
    this.regle.replaceChildren(...marques)

    this.lignes.replaceChildren(
      ...this.c.pistes.map((piste) => {
        if (piste.type === 'prise') return this.cameras(piste)
        const plus = creer('button', { type: 'button', class: 'plus', title: piste.type === 'plan' ? 'Couper ici : un nouveau plan à l’instant montré' : 'Ajouter à l’instant montré', 'aria-label': `Ajouter : ${piste.nom}` }, '+')
        plus.addEventListener('click', () => this.ajouter(piste))
        // Deux blocs qui se chevauchent vont sur deux étages : aucun ne cache l'autre.
        const etages: number[] = []
        const blocs = piste.liste(film).map((element) => {
          let etage = etages.findIndex((fin) => fin <= debutDe(element) + 1e-6)
          if (etage < 0) etage = etages.length
          etages[etage] = finDe(piste, film, element)
          const bloc = this.bloc(piste, element, choix?.element === element)
          bloc.style.setProperty('--etage', String(etage))
          return bloc
        })
        const voie = creer('div', { class: 'voie' }, ...blocs)
        voie.addEventListener('pointerdown', (e) => {
          if (e.target !== voie) return
          this.c.choisir(null)
          this.defiler(e)
        })
        voie.addEventListener('dblclick', (e) => {
          if (e.target !== voie || ecrit(piste)) return
          this.c.aller(this.instant(e as PointerEvent))
          this.ajouter(piste)
        })
        const ligne = creer('div', { class: `ligne ${piste.type}${piste.qui ? ` ${piste.qui}` : ''}` }, creer('div', { class: 'nom' }, creer('span', {}, piste.nom), ...this.lignesDeRetouche(piste), ...(ecrit(piste) ? [] : [plus])), voie)
        if (piste.type === 'retouche') Object.assign(ligne.dataset, { qui: piste.qui, rang: String(piste.rang ?? 0) })
        ligne.style.setProperty('--etages', String(Math.max(1, etages.length)))
        return ligne
      }),
    )
    this.suivre()
  }

  /**
   * La ligne des caméras : un repère par caméra, à son instant, et un trait là où l'on glisse jusqu'à la suivante. La dernière
   * d'un plan s'écrit à gauche de la coupe.
   */
  private cameras(piste: Piste): HTMLElement {
    const { film, choix } = this.c
    const liste = piste.liste(film) as Prise[]
    // Chaque repère prend le premier rang où il ne touche personne : aucun n'en cache un autre, à tous les zooms.
    const rangs: number[] = []
    const reperes = liste.flatMap((prise, i) => {
      const suivante = liste[i + 1]
      const fin = suivante?.coupe === true && suivante.t - prise.t < 0.05
      const bloc = creer('div', { class: `bloc prise${prise.coupe ? ' coupe' : ''}${fin ? ' fin' : ''}${choix?.element === prise ? ' choisi' : ''}`, style: `left:${prise.t * this.echelle}px`, title: `Caméra ${i + 1} · ${secondes(prise.t)}${prise.coupe ? ' · coupe' : ''}` }, creer('span', {}, String(i + 1)))
      bloc.addEventListener('pointerdown', (e) => this.tirer(e, piste, prise))
      const gauche = prise.t * this.echelle - (fin ? REPERE : 0)
      let rang = rangs.findIndex((droite) => droite <= gauche + 1)
      if (rang < 0) rang = rangs.length
      rangs[rang] = gauche + REPERE
      bloc.style.setProperty('--etage', String(rang))
      if (!suivante || suivante.coupe) return [bloc]
      return [creer('div', { class: 'glisse', style: `left:${prise.t * this.echelle}px;width:${(suivante.t - prise.t) * this.echelle}px` }), bloc]
    })
    const voie = creer('div', { class: 'voie' }, ...reperes)
    voie.addEventListener('pointerdown', (e) => {
      if (e.target !== voie) return
      this.c.choisir(null)
      this.defiler(e)
    })
    voie.addEventListener('dblclick', (e) => {
      if ((e.target as HTMLElement).closest('.bloc')) return
      this.c.aller(this.instant(e as PointerEvent))
      this.c.poserCamera()
    })
    const plus = creer('button', { type: 'button', class: 'plus', title: 'Poser une caméra à l’instant montré', 'aria-label': 'Ajouter : Caméra' }, '+')
    plus.addEventListener('click', () => this.c.poserCamera())
    const ligne = creer('div', { class: 'ligne prise' }, creer('div', { class: 'nom' }, creer('span', {}, piste.nom), plus), voie)
    ligne.style.setProperty('--etages', String(Math.max(1, rangs.length)))
    return ligne
  }

  /** Sur la dernière ligne de poses retouchées d'un perso : en ouvrir une autre, ou la refermer tant qu'elle est vide. */
  private lignesDeRetouche(piste: Piste): HTMLElement[] {
    const { film } = this.c
    const qui = piste.qui
    if (piste.type !== 'retouche' || !qui) return []
    const combien = lignesDe(film, qui)
    if ((piste.rang ?? 0) !== combien - 1) return []
    const bouton = (texte: string, titre: string, lignes: number) => {
      const b = creer('button', { type: 'button', class: 'ouvrir', title: titre, 'aria-label': `${titre} : ${piste.nom}` }, texte)
      b.addEventListener('click', () => this.c.carnet.modifier('carnet', (f) => void ((f.lignes ??= {})[qui] = lignes)))
      return b
    }
    return [...(combien > 1 && !piste.liste(film).length ? [bouton('×', 'Retirer cette ligne', combien - 1)] : []), bouton('+ ligne', 'Ouvrir une autre ligne de poses', combien + 1)]
  }

  private ajouter(piste: Piste): void {
    let neuf!: Element
    this.c.carnet.modifier('timeline', (film) => (neuf = ajouter(piste, film, this.c.t, this.c.allure)))
    this.c.choisir({ piste, element: neuf })
  }

  private bloc(piste: Piste, element: Element, choisi: boolean): HTMLElement {
    const { film } = this.c
    const [de, a] = [debutDe(element), finDe(piste, film, element)]
    const texte = piste.texte(element)
    const qui = 'qui' in element ? (element as { qui: string }).qui : (piste.qui ?? '')
    const bloc = creer('div', { class: `bloc ${qui}${choisi ? ' choisi' : ''}`, style: `left:${de * this.echelle}px;width:${Math.max(4, (a - de) * this.echelle - 1)}px`, title: `${texte}\n${secondes(de)} → ${secondes(a)}` }, creer('span', {}, texte))
    if (etirable(piste)) bloc.append(creer('i', { class: 'bord debut' }), creer('i', { class: 'bord fin' }))
    bloc.addEventListener('pointerdown', (e) => this.tirer(e, piste, element))
    if (piste.type === 'retouche' && (element as Retouche).poses?.length) {
      posesDe(element as Retouche).forEach((pose, i) => {
        const losange = creer('b', { class: 'losange', title: `Pose ${i + 1}`, style: `left:${pose.apres * this.echelle}px` })
        losange.addEventListener('pointerdown', (e) => this.tirerLaPose(e, piste, element as Retouche, i))
        bloc.append(losange)
      })
    }
    return bloc
  }

  /** La ligne de poses retouchées de ce perso à cette hauteur de l'écran. */
  private rangSous(y: number, qui: string): number | null {
    for (const ligne of this.lignes.querySelectorAll<HTMLElement>('.ligne.retouche')) {
      const { top, bottom } = ligne.getBoundingClientRect()
      if (ligne.dataset.qui === qui && y >= top && y < bottom) return Number(ligne.dataset.rang)
    }
    return null
  }

  /** Un clic sur un losange montre sa pose ; le tirer la change de moment, entre ses voisines. */
  private tirerLaPose(e: PointerEvent, piste: Piste, retouche: Retouche, rang: number): void {
    e.preventDefault()
    e.stopPropagation()
    const x = e.clientX
    const poses = posesDe(retouche)
    const depart = poses[rang]!.apres
    const pose = retouche.poses?.[rang - 1]
    let tire = false
    this.c.pause()
    this.c.choisir({ piste, element: retouche })
    this.c.aller(quandPose(retouche, rang))
    const bouger = (e: PointerEvent) => {
      if (!pose || (!tire && Math.abs(e.clientX - x) < 3)) return
      tire = true
      const [min, max] = [poses[rang - 1]!.apres + 0.15, (poses[rang + 1]?.apres ?? retouche.a - retouche.de + 0.15) - 0.15]
      this.c.carnet.retenir()
      pose.apres = arrondi(Math.min(max, Math.max(min, depart + (e.clientX - x) / this.echelle)))
      this.c.aller(retouche.de + pose.apres)
      this.c.carnet.touche('tirer')
    }
    const lacher = () => {
      removeEventListener('pointermove', bouger)
      removeEventListener('pointerup', lacher)
      this.c.carnet.finir()
      this.c.choisir({ piste, element: retouche })
    }
    addEventListener('pointermove', bouger)
    addEventListener('pointerup', lacher)
  }

  /** Les instants où un bloc tiré se colle. */
  private reperes(sauf: Element): number[] {
    const { film, t } = this.c
    const reperes = [0, film.duree, t, ...film.decors]
    for (const piste of this.c.pistes) for (const element of piste.liste(film)) if (element !== sauf) reperes.push(debutDe(element), finDe(piste, film, element))
    return reperes
  }

  private coller(instant: number, reperes: readonly number[]): number {
    let [mieux, ecart] = [arrondi(Math.round(instant * 20) / 20), AIMANT / this.echelle]
    for (const r of reperes) {
      if (Math.abs(r - instant) < ecart) [mieux, ecart] = [r, Math.abs(r - instant)]
    }
    return mieux
  }

  private tirer(e: PointerEvent, piste: Piste, element: Element): void {
    e.preventDefault()
    e.stopPropagation()
    const bord = (e.target as HTMLElement).classList.contains('bord') ? ((e.target as HTMLElement).classList.contains('debut') ? 'debut' : 'fin') : null
    const pousse = e.shiftKey && !bord && !fixe(piste, this.c.film, element)
    const [x, de, a] = [e.clientX, debutDe(element), finDe(piste, this.c.film, element)]
    const reperes = this.reperes(element)
    const depart = JSON.stringify(this.c.film)
    let tire = false
    this.c.choisir({ piste, element })
    // Ce qui est écrit dans une partition ne se tire pas : on va le voir.
    if (ecrit(piste)) return this.c.aller(de + Math.min(0.5, (a - de) / 2))
    const y = e.clientY
    const bouger = (e: PointerEvent) => {
      const dt = (e.clientX - x) / this.echelle
      // Une pose retouchée se tire aussi d'une ligne à l'autre.
      const rang = piste.type === 'retouche' && !bord && Math.abs(e.clientY - y) > 10 ? this.rangSous(e.clientY, (element as Retouche).qui) : null
      if (!tire && rang === null && Math.abs(e.clientX - x) < 3) return
      tire = true
      const { carnet } = this.c
      carnet.retenir()
      if (rang !== null && !pousse) changerDeLigne(carnet.film, element as Retouche, rang)
      if (bord) etirer(piste, carnet.film, element, bord, this.coller((bord === 'debut' ? de : a) + dt, reperes))
      else if (pousse) {
        // On repart à chaque fois de l'état de départ : sinon les écarts s'ajoutent.
        const neuf = this.coller(de + dt, []) - de
        const origine = JSON.parse(depart) as typeof carnet.film
        pousser(origine, de, neuf)
        Object.assign(carnet.film, origine)
        const retrouve = piste.liste(carnet.film).find((x) => Math.abs(debutDe(x) - arrondi(de + neuf)) < 0.02)
        if (retrouve) this.c.choisir({ piste, element: (element = retrouve) })
      } else {
        let t = this.coller(de + dt, reperes)
        const fin = this.coller(a + dt, reperes)
        if (etirable(piste) && Math.abs(fin - (a + dt)) < Math.abs(t - (de + dt))) t = fin - (a - de)
        deplacer(piste, carnet.film, element, t)
      }
      carnet.touche('tirer')
    }
    const lacher = () => {
      removeEventListener('pointermove', bouger)
      removeEventListener('pointerup', lacher)
      this.c.carnet.finir()
      // Un clic sans tirer montre le début de ce qu'on choisit, s'il n'est pas à l'image.
      // Une caméra s'est déjà montrée en la choisissant : sa place n'a pas de durée.
      if (!tire && piste.type !== 'prise' && (this.c.t < de || this.c.t >= a)) this.c.aller(Math.min(de + Math.min(0.5, (a - de) / 2), a))
    }
    addEventListener('pointermove', bouger)
    addEventListener('pointerup', lacher)
  }

  private tirerLeDecor(e: PointerEvent, rang: number): void {
    e.preventDefault()
    e.stopPropagation()
    const t = this.c.film.decors[rang]!
    const depart = JSON.stringify(this.c.film)
    const x = e.clientX
    const bouger = (e: PointerEvent) => {
      const { carnet } = this.c
      carnet.retenir()
      const origine = JSON.parse(depart) as typeof carnet.film
      const min = (origine.decors[rang - 1] ?? 0) + 1
      const delta = arrondi(Math.max(min - t, Math.round(((e.clientX - x) / this.echelle) * 10) / 10))
      pousser(origine, t, delta)
      Object.assign(carnet.film, origine)
      carnet.touche('tirer')
      this.c.choisir(null)
    }
    const lacher = () => {
      removeEventListener('pointermove', bouger)
      removeEventListener('pointerup', lacher)
      this.c.carnet.finir()
    }
    addEventListener('pointermove', bouger)
    addEventListener('pointerup', lacher)
  }

  /** Place la tête de lecture, et la garde à l'écran pendant qu'on joue. */
  suivre(voir = false): void {
    const x = this.c.t * this.echelle
    this.tete.style.transform = `translateX(${x}px)`
    if (!voir) return
    const large = this.boite.clientWidth - 250
    if (x < this.boite.scrollLeft || x > this.boite.scrollLeft + large) this.boite.scrollLeft = x - large * 0.2
  }
}
