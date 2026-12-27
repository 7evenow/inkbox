import './studio.css'
import * as THREE from 'three'
import { mouvementsDeBase } from '../../src/affichage/moule'
import { borner } from '../../src/commun/maths'
import { creer, trouver } from '../../src/interface/elements'
import { PERSOS, QUI, type Qui } from '../../src/persos/tous'
import { reglagesDeDepart } from '../../src/reglages'
import { Acteur, type Poignee } from './acteur'
import { ARRETS, RueDArret } from './arrets'
import type { Maniere } from '../../src/persos/deuxieme/simulation/voiture'
import { Carnet, claude, type Fiche, type Note } from './carnet'
import { vole } from './emportee'
import { ANGLES as VUES, ecouter, Oeil } from './oeil'
import { Plateau, PRISES, type Prise } from './plateau'
import { ANGLES, arrondir, lireValeurs, type NomDeValeur, pareilles, POINTS, type Pose, POSES, retouchable, TOUTES, type Valeur, type Valeurs } from './poses'
import { question } from './question'
import { ESSAI } from '../../src/persos/deuxieme/affichage/gerbes'

/** Une ligne de la liste : une animation seule, une prise dans le jeu, ou les deux. */
interface Entree {
  readonly cle: string
  readonly qui: Qui
  readonly nom: string
  readonly groupe: string
  readonly seul: boolean
  readonly prise?: Prise
  /** Un arrêt de voiture : elle, et la voiture avec. */
  readonly arret?: Maniere
}

const GROUPES: Readonly<Record<string, string>> = {
  ...{ coups_de_grace: 'Coups de grâce', coups_poings: 'Poings', coups_pieds: 'Pieds', coups_situations: 'Selon la situation', coups_en_l_air: 'En l’air', coups_elances: 'Élancés' },
  ...{ garde_et_contres: 'Garde et contres', esquives: 'Esquives', entre_deux_coups: 'Entre deux coups', speciaux: 'Éclipse', attentes: 'Attentes' },
}
const COMMUN = 'Mouvements de tous'
/** Ce que Théo doit regarder en premier. À vider quand il a répondu. */
const A_VALIDER = { titre: 'À valider', gestes: ['Son attente', 'Son poing dans la paume', 'Ses petards', 'Son baillement'] as readonly string[] }
const IMAGE = 1 / 60
const LES_ARRETS = 'Arrêts de voiture'
const TOUS_LES_NOMS: Readonly<Partial<Record<Poignee['nom'], string>>> = { ...POINTS, buste: 'Buste', tete: 'Tête' }

const $ = <T extends HTMLElement = HTMLElement>(id: string) => trouver<T>(`#${id}`)
const toiles = { seul: $<HTMLCanvasElement>('toile-seul'), rue: $<HTMLCanvasElement>('toile-rue'), jeu: $<HTMLCanvasElement>('toile-jeu') }
const [curseur, reperes, montre, mot, texte] = [$<HTMLInputElement>('curseur'), $('reperes'), $('montre'), $('mot'), $<HTMLTextAreaElement>('texte')]
const reglages = reglagesDeDepart()
const carnet = new Carnet()
const oeil = new Oeil()

const acteurs = new Map<Qui, Promise<Acteur>>()
let acteur: Acteur | null = null
let plateau: Promise<Plateau> | null = null
let scene: Plateau | null = null
let rue: Promise<RueDArret> | null = null
let chantier: RueDArret | null = null

let entrees: Entree[] = []
let entree: Entree | null = null
let dansLeJeu = false
let cameraDuJeu = true
let temps = 0
let duree = 1
let joue = true
let vitesse = 1
let aRefaire = true
let montreLOriginal = false
/** Le rang de la pose qu'on retouche. */
let rang = -1
let retouches = new Map<number, Valeurs>()
let passe: string[] = []
/** Chaque choix annule celui d'avant, s'il n'a pas fini de se charger. */
let choix = 0

const allumer = (bouton: Element, oui: boolean) => bouton.setAttribute('aria-pressed', String(oui))
const secondes = (t: number) => `${t.toFixed(2).replace('.', ',')} s`
const ecrit = () => (dansLeJeu || entree?.arret ? undefined : acteur?.ecrit)
const pose = (): Pose | undefined => ecrit()?.poses[rang]
const surUnePose = () => {
  const ici = pose()
  return ici !== undefined && !joue && Math.abs(ici.u * duree - temps) < IMAGE / 2
}

let silence = 0
function dire(quoi: string): void {
  mot.textContent = quoi
  mot.hidden = false
  clearTimeout(silence)
  silence = window.setTimeout(() => (mot.hidden = true), 6000)
}

// ------------------------------------------------------------------ la liste

async function dresserLaListe(): Promise<void> {
  entrees.push(...ARRETS.map(([arret, nom]): Entree => ({ cle: `deuxieme/arret-${arret}`, qui: 'deuxieme', nom, groupe: LES_ARRETS, seul: true, arret })))
  const deBase = new Set((await mouvementsDeBase()).animations.keys())
  for (const qui of QUI) {
    const { moule } = await appeler(qui)
    const prises = new Map(PRISES.filter((prise) => prise.qui === qui).map((prise) => [prise.nom, prise]))
    const siennes = [...moule.animations.keys()].map((nom): Entree => {
      const fichier = qui === 'deuxieme' ? POSES.gestes[nom]?.fichier?.replace('.py', '') : undefined
      const prise = prises.get(nom)
      prises.delete(nom)
      const groupe = (fichier || qui === 'premier') && A_VALIDER.gestes.includes(nom) ? A_VALIDER.titre : fichier ? GROUPES[fichier]! : deBase.has(nom) ? COMMUN : qui === 'deuxieme' ? 'Déplacements' : 'Combat et pouvoirs'
      return { cle: `${qui}/${nom}`, qui, nom, groupe, seul: true, ...(prise && { prise }) }
    })
    const enPlus = [...prises.values()].map((prise): Entree => ({ cle: `${qui}/${prise.nom}`, qui, nom: prise.nom, groupe: prise.groupe, seul: false, prise }))
    entrees.push(...enPlus, ...siennes)
  }
}

function montrerLaListe(): void {
  const cherche = $<HTMLInputElement>('chercher').value.trim().toLowerCase()
  const simple = (nom: string) => nom.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  const groupes = new Map<string, Entree[]>(entree?.qui === 'deuxieme' ? [LES_ARRETS, A_VALIDER.titre, ...Object.values(GROUPES)].map((nom) => [nom, []]) : [[A_VALIDER.titre, []]])
  for (const une of entrees) {
    if (une.qui !== entree?.qui || !simple(une.nom).includes(simple(cherche))) continue
    groupes.set(une.groupe, [...(groupes.get(une.groupe) ?? []), une])
  }
  const marquees = new Set([...carnet.notes.map(({ cle }) => cle), ...[...carnet.fiches.keys()].map((geste) => `deuxieme/${geste}`)])
  $('noms').replaceChildren(
    // Ce que tous les persos partagent vient en dernier.
    ...[...groupes].sort(([a], [b]) => Number(a === COMMUN) - Number(b === COMMUN)).filter(([, liste]) => liste.length > 0).flatMap(([groupe, liste]) => [
      creer('h2', {}, groupe),
      ...liste.map(({ cle, nom }) => {
        const bouton = creer('button', { type: 'button', 'data-cle': cle, 'aria-pressed': String(cle === entree?.cle) }, nom)
        if (marquees.has(cle)) bouton.append(creer('i', { title: 'Commentée ou retouchée' }))
        return bouton
      }),
    ]),
  )
}

// ------------------------------------------------------------------ ce qu'on montre

function appeler(qui: Qui): Promise<Acteur> {
  let pret = acteurs.get(qui)
  if (!pret) {
    // Une seule toile, un seul rendu : chaque perso a la sienne, et une seule se montre.
    const toile = qui === QUI[0] ? toiles.seul : (toiles.seul.cloneNode() as HTMLCanvasElement)
    if (toile !== toiles.seul) {
      toile.removeAttribute('id')
      toile.hidden = true
      toiles.seul.after(toile)
    }
    ecouter(toile, () => oeil, quandLOeilBouge)
    pret = Acteur.ouvrir(qui, toile)
    acteurs.set(qui, pret)
  }
  return pret
}

async function choisir(voulue: Entree, options: { jeu?: boolean; temps?: number; joue?: boolean } = {}): Promise<void> {
  const mien = ++choix
  const jeu = voulue.prise !== undefined && (options.jeu ?? (dansLeJeu || !voulue.seul))
  const autre = voulue.cle !== entree?.cle
  entree = voulue
  $('titre').textContent = `${PERSOS[voulue.qui].nom} · ${voulue.nom}`
  montrerLaListe()
  for (const bouton of $('persos').children) allumer(bouton, (bouton as HTMLElement).dataset.qui === voulue.qui)
  const prochain = await appeler(voulue.qui)
  if (jeu) {
    if (!plateau) attendre('Le jeu se charge…')
    plateau ??= Plateau.ouvrir(toiles.jeu, voulue.qui).then((ouvert) => {
      ecouter(toiles.jeu, () => oeil, quandLOeilBouge)
      return ouvert
    })
    const ouvert = await plateau
    if (mien !== choix) return
    toiles.jeu.hidden = false
    ouvert.redimensionner()
    await ouvert.choisir(voulue.prise!)
    scene = ouvert
  }
  if (voulue.arret) {
    if (!rue) attendre('La voiture arrive…')
    rue ??= RueDArret.ouvrir(toiles.rue).then((ouverte) => {
      ecouter(toiles.rue, () => oeil, quandLOeilBouge)
      return ouverte
    })
    chantier = await rue
  }
  if (mien !== choix) return
  acteur = prochain
  dansLeJeu = jeu
  attendre('')
  for (const toile of $('toiles').querySelectorAll('canvas')) toile.hidden = toile !== (jeu ? toiles.jeu : voulue.arret ? toiles.rue : prochain.toile)
  duree = (jeu ? scene!.duree : voulue.arret ? chantier!.choisir(voulue.arret) : prochain.choisir(voulue.nom)) || 1
  temps = borner(options.temps ?? 0, 0, duree)
  joue = options.joue ?? true
  if (autre) {
    passe = []
    rang = -1
    montreLOriginal = false
  }
  relireLesRetouches()
  for (const bouton of $('ou').children as HTMLCollectionOf<HTMLButtonElement>) {
    allumer(bouton, (bouton.dataset.ou === 'jeu') === jeu)
    bouton.disabled = bouton.dataset.ou === 'jeu' ? !voulue.prise : !voulue.seul
  }
  // Dans le jeu, tout est plus grand : ils sont deux.
  if (autre && voulue.arret) {
    // De profil, un peu de haut : on voit les deux, et ce que font ses jambes.
    angle = 'profil'
    ;[oeil.tour, oeil.hausse] = VUES.profil!
    oeil.tour += chantier!.cap
    oeil.hausse = 0.12
    // Pour le moteur, elle monte haut : on voit plus large.
    const haut = voulue.arret === 'moteur'
    oeil.vise.set(0, haut ? 1.7 : 0.9, 0)
    oeil.large = haut ? 6.6 : 4.6
  } else if (autre && !jeu) oeil.vise.set(0, 0.9, 0.2)
  if (!voulue.arret && (autre || jeu)) oeil.large = jeu || vole(voulue.nom) ? Math.max(oeil.large, 3.4) : Math.min(oeil.large, 2.6)
  $('effets').hidden = !voulue.arret
  $('essais').hidden = !voulue.arret && !(jeu && voulue.qui === 'deuxieme')
  ajuster()
  montrerTout()
}

function attendre(quoi: string): void {
  $('attente').textContent = quoi
  $('attente').hidden = quoi === ''
}

function ajuster(): void {
  if (dansLeJeu) scene?.redimensionner()
  else if (entree?.arret) chantier?.redimensionner(oeil)
  else acteur?.redimensionner(oeil)
  aRefaire = true
}

function montrerTout(): void {
  montrerLesReperes()
  montrerLAngle()
  montrerLeCarnet()
  montrerLaRetouche()
  $('jouer').textContent = joue ? 'Pause' : 'Jouer'
  curseur.max = String(duree)
  aRefaire = true
}

function jouer(oui: boolean): void {
  joue = oui
  $('jouer').textContent = joue ? 'Pause' : 'Jouer'
  montrerLaRetouche()
  aRefaire = true
}

function aller(t: number): void {
  temps = borner(t, 0, duree)
  jouer(false)
}

// ------------------------------------------------------------------ l'œil

const regardDuJeu = () => dansLeJeu && cameraDuJeu
let angle = 'trois-quarts'
function quandLOeilBouge(): void {
  if (dansLeJeu) cameraDuJeu = false
  angle = ''
  montrerLAngle()
  aRefaire = true
}
function montrerLAngle(): void {
  for (const bouton of $('angles').children as HTMLCollectionOf<HTMLButtonElement>) {
    const { angle: lequel } = bouton.dataset
    bouton.hidden = lequel === 'jeu' && !dansLeJeu
    allumer(bouton, lequel === 'jeu' ? regardDuJeu() : !regardDuJeu() && lequel === angle)
  }
}

// ------------------------------------------------------------------ le temps

function montrerLesReperes(): void {
  const la = (t: number) => `${(100 * t) / duree}%`
  const poses = (ecrit()?.poses ?? []).map(({ u, valeurs }, i) => {
    const nom = valeurs ? `Pose ${i + 1}, ${secondes(u * duree)}` : `Pose ${i + 1}, partagée avec d’autres gestes`
    return creer('button', { type: 'button', 'data-pose': String(i), class: retouches.has(i) ? 'touchee' : valeurs ? '' : 'partagee', style: `left:${la(u * duree)}`, title: nom, 'aria-label': nom })
  })
  const notes = notesDIci().map(({ id, temps: t, texte: dit }) => creer('button', { type: 'button', 'data-note': id, class: 'note', style: `left:${la(borner(t, 0, duree))}`, title: dit, 'aria-label': `Commentaire : ${dit}` }))
  reperes.replaceChildren(...poses, ...notes)
}

// ------------------------------------------------------------------ les commentaires

const notesDIci = () => carnet.notes.filter(({ cle, jeu }) => cle === entree?.cle && jeu === dansLeJeu)

function montrerLeCarnet(): void {
  const { notes, fiches } = carnet.aEnvoyer
  const combien = notes.length + fiches.length
  const envoyer = $<HTMLButtonElement>('envoyer')
  envoyer.disabled = combien === 0
  envoyer.textContent = combien > 0 ? `Envoyer à Claude (${combien})` : 'Envoyer à Claude'
  const ordre = [...carnet.notes].sort((a, b) => Number(b.cle === entree?.cle) - Number(a.cle === entree?.cle) || b.quand.localeCompare(a.quand))
  $('carnet').replaceChildren(
    ...ordre.map((note) =>
      creer(
        'li',
        {},
        creer('button', { type: 'button', class: 'ou', 'data-note': note.id }, `${note.titre}, ${secondes(note.temps)}`),
        creer('p', {}, note.texte),
        ...(note.reponse ? [creer('p', { class: 'reponse' }, note.reponse)] : []),
        creer('div', { class: 'bas' }, creer('span', {}, note.etat === 'fait' ? 'Traité' : note.etat === 'envoyé' ? 'Envoyé' : 'Pas encore envoyé'), creer('button', { type: 'button', 'data-efface': note.id }, 'Effacer')),
      ),
    ),
    ...(ordre.length === 0 ? [creer('li', { class: 'vide' }, 'Mets en pause là où quelque chose te gêne, et écris-le. Le commentaire garde l’instant et l’angle.')] : []),
  )
}

async function allerANote({ cle, temps: t, jeu, angle: vue }: Note): Promise<void> {
  const la = entrees.find((une) => une.cle === cle)
  if (!la) return dire('Cette animation n’existe plus.')
  Object.assign(oeil, vue)
  angle = ''
  cameraDuJeu = false
  await choisir(la, { jeu, temps: t, joue: false })
}

/** Ce que Claude lira dans la discussion. Tout est aussi dans la base, avec les nombres exacts. */
function message(): string {
  const { notes, fiches } = carnet.aEnvoyer
  const valeur = (v: Valeur) => (typeof v === 'number' ? String(v) : `(${v.join(', ')})`)
  const lignes = fiches.flatMap(({ geste, poses }) =>
    Object.entries(poses).map(([i, valeurs]) => `- ${geste}, pose ${Number(i) + 1} (rang ${i}) : ${(Object.entries(valeurs) as [NomDeValeur, Valeur][]).map(([nom, v]) => `${nom} = ${valeur(v)}`).join(' ; ')}`),
  )
  return [
    'Depuis le studio d’animation.',
    ...(notes.length ? ['Commentaires :', ...notes.map((note) => `- ${note.titre}, à ${secondes(note.temps)}${note.jeu ? ', dans le jeu' : ''} : ${note.texte}`)] : []),
    ...(lignes.length ? ['Retouches à écrire dans les sources (base, collection « retouches ») :', ...lignes] : []),
  ].join('\n')
}

// ------------------------------------------------------------------ les retouches

/** Reprend celles qui sont gardées, sans ce qui est déjà dans les sources. */
function relireLesRetouches(): void {
  const poses = ecrit()?.poses
  retouches = new Map()
  const fiche: Fiche | undefined = poses && carnet.fiches.get(entree!.nom)
  if (!poses || !fiche) return
  for (const [i, brut] of Object.entries(fiche.poses)) {
    const ici = poses[Number(i)]
    const valeurs = nettoyer(ici, lireValeurs(ici, brut))
    if (Object.keys(valeurs).length > 0) retouches.set(Number(i), valeurs)
  }
}

/** Sans les valeurs revenues à celles d'origine. */
const nettoyer = (ici: Pose | undefined, valeurs: Valeurs): Valeurs =>
  Object.fromEntries((Object.entries(valeurs) as [NomDeValeur, Valeur][]).filter(([nom, v]) => ici && !pareilles(v, arrondir(acteur!.origine(nom, ici))))) as Valeurs

const actuelle = (nom: NomDeValeur): Valeur => retouches.get(rang)?.[nom] ?? acteur!.origine(nom, pose()!)

function retenir(): void {
  passe.push(JSON.stringify([...retouches]))
  if (passe.length > 200) passe.shift()
}

function changer(i: number, nouvelles: Valeurs): void {
  const valeurs = nettoyer(ecrit()!.poses[i], { ...retouches.get(i), ...nouvelles })
  retouches = new Map(retouches)
  if (Object.keys(valeurs).length > 0) retouches.set(i, valeurs)
  else retouches.delete(i)
  montreLOriginal = false
  aRefaire = true
}

/** Change ces valeurs, et ses bras suivent. */
function suivre(i: number, valeurs: Valeurs): void {
  changer(i, valeurs)
  if (retouches.has(i)) changer(i, lireValeurs(ecrit()!.poses[i], acteur!.accorder(i, retouches, Object.keys(valeurs))))
}

let bientot = 0
/** Garde les retouches de ce geste, une fois la main posée. */
function garder(): void {
  const [geste, poses] = [entree!.nom, Object.fromEntries([...retouches].map(([i, valeurs]) => [String(i), valeurs]))]
  montrerLesReperes()
  montrerLaRetouche()
  clearTimeout(bientot)
  bientot = window.setTimeout(() => {
    carnet.ecrireFiche(geste, poses).catch(rate)
    montrerLeCarnet()
    montrerLaListe()
  }, 500)
}
const rate = (erreur: unknown) => {
  console.error(erreur)
  dire('Ça n’a pas pu être gardé. Réessaie dans un instant.')
}

function viserUnePose(i: number): void {
  const poses = ecrit()?.poses
  if (!poses?.[i]) return
  rang = i
  aller(poses[i].u * duree)
}

/** La pose retouchable la plus proche de l'instant montré. */
function laPlusProche(): number {
  const poses = ecrit()?.poses ?? []
  return poses.reduce((mieux, { u, valeurs }, i) => (valeurs && (mieux < 0 || Math.abs(u * duree - temps) < Math.abs(poses[mieux]!.u * duree - temps)) ? i : mieux), -1)
}

const enRetouche = () => !$('retouche').hidden

function montrerLaRetouche(): void {
  if (!enRetouche()) return void $('poignees').replaceChildren()
  const poses = ecrit()?.poses
  const ici = pose()
  const consigne = !poses
    ? dansLeJeu
      ? 'Les retouches se font sur elle seule : passe sur « Seul », en haut de l’image.'
      : 'Cette animation ne se retouche pas encore à la main. Écris plutôt un commentaire. Les coups du nouveau perso, eux, se retouchent.'
    : poses.every(({ valeurs }) => !valeurs)
      ? 'Les poses de ce geste sont calculées. Il se commente, mais ne se retouche pas à la main.'
      : !ici
        ? 'Choisis une pose clé, puis attrape un point jaune sur elle.'
        : ici.valeurs
          ? 'Attrape un point jaune et fais-le glisser. Le mouvement s’adapte entre cette pose et ses voisines.'
          : 'Cette pose est partagée avec d’autres gestes, pour qu’ils s’enchaînent. Elle ne se retouche pas ici.'
  $('consigne').textContent = consigne
  $('poses').replaceChildren(
    ...(poses ?? []).flatMap(({ valeurs }, i) => {
      if (!valeurs) return []
      const bouton = creer('button', { type: 'button', 'data-pose': String(i), 'aria-pressed': String(i === rang), 'aria-label': `Pose ${i + 1}` }, String(i + 1))
      bouton.classList.toggle('touchee', retouches.has(i))
      return [bouton]
    }),
  )
  const peut = poses?.some(({ valeurs }) => valeurs) ?? false
  $('actions').hidden = !peut
  $<HTMLButtonElement>('annuler').disabled = passe.length === 0
  $<HTMLButtonElement>('effacer').disabled = $<HTMLButtonElement>('comparer').disabled = retouches.size === 0
  allumer($('comparer'), montreLOriginal)
  $('demander').hidden = !peut || !carnet.demander
  montrerLesValeurs()
}

function montrerLesValeurs(): void {
  const ici = pose()
  if (!ici?.valeurs) return $('valeurs').replaceChildren()
  const siennes = retouches.get(rang) ?? {}
  const champ = (nom: NomDeValeur, i: number, v: number, quoi: string, genre = 'number') => {
    const input = creer('input', { type: genre, id: `v-${genre}-${nom}-${i}`, 'data-nom': nom, 'data-i': String(i), 'aria-label': quoi, step: genre === 'range' ? '1' : nom in ANGLES ? '2' : '10' })
    if (genre === 'range') Object.assign(input, { min: '-140', max: '140' })
    input.value = String(Math.round(v))
    input.classList.toggle('touchee', siennes[nom] !== undefined)
    return input
  }
  const deja = document.activeElement?.id
  $('valeurs').replaceChildren(
    creer('div', { class: 'entete' }, creer('span', {}, ''), ...['Côté', 'Devant', 'Haut'].map((nom) => creer('span', {}, nom))),
    ...TOUTES.filter((nom) => retouchable(ici, nom)).map((nom) => {
      const v = actuelle(nom)
      const titre = (POINTS[nom] ?? ANGLES[nom])!
      if (typeof v === 'number') return creer('div', { class: 'ligne angle' }, creer('span', {}, titre), champ(nom, 0, v, titre, 'range'), champ(nom, 0, v, `${titre}, en degrés`))
      return creer('div', { class: 'ligne' }, creer('span', {}, titre), ...v.map((n, i) => champ(nom, i, n, `${titre}, ${['côté', 'devant', 'haut'][i]}`)))
    }),
    creer('p', {}, `Écrit dans ${ecrit()!.fichier}, ligne ${ici.ligne}. 100 = 18 cm.`),
  )
  if (deja?.startsWith('v-')) document.getElementById(deja)?.focus()
}

let prise: { nom: Poignee['nom']; x: number; y: number; metre: number; depart: Map<NomDeValeur, Valeur>; avant: Valeurs } | null = null

/** Les points jaunes, là où sont ses mains, ses pieds, sa tête. */
function montrerLesPoignees(): void {
  const couche = $('poignees')
  const ici = pose()
  if (!enRetouche() || !ici?.valeurs || !surUnePose() || montreLOriginal) return couche.replaceChildren()
  const { clientWidth: l, clientHeight: h } = couche
  const voulues = acteur!.poignees(ici)
  if (couche.childElementCount !== voulues.length) {
    couche.replaceChildren(...voulues.map(({ nom }) => creer('button', { type: 'button', 'data-nom': nom, 'aria-label': TOUS_LES_NOMS[nom]! }, creer('span', {}, TOUS_LES_NOMS[nom]!))))
  }
  voulues.forEach(({ nom, ou }, i) => {
    const bouton = couche.children[i] as HTMLElement
    const { x, y } = ou.clone().project(oeil.camera)
    bouton.style.left = `${((x + 1) / 2) * l}px`
    bouton.style.top = `${((1 - y) / 2) * h}px`
    bouton.dataset.nom = nom
    const tenues: readonly NomDeValeur[] = nom === 'buste' ? ['avant', 'gauche'] : nom === 'tete' ? ['menton', 'regarde'] : [nom]
    bouton.classList.toggle('touchee', tenues.some((tenue) => retouches.get(rang)?.[tenue] !== undefined))
  })
}

$('poignees').addEventListener('pointerdown', (evenement) => {
  const bouton = (evenement.target as HTMLElement).closest('button')
  const ici = pose()
  if (!bouton || !ici) return
  evenement.preventDefault()
  bouton.setPointerCapture(evenement.pointerId)
  bouton.classList.add('prise')
  const nom = bouton.dataset.nom as Poignee['nom']
  const ou = acteur!.poignees(ici).find((une) => une.nom === nom)!.ou
  const loin = ou.clone().applyMatrix4(oeil.camera.matrixWorldInverse).z
  const metre = (2 * Math.abs(loin) * Math.tan((oeil.camera.fov * Math.PI) / 360)) / $('poignees').clientHeight
  const depart = new Map(TOUTES.filter((une) => retouchable(ici, une)).map((une) => [une, actuelle(une)]))
  // Son bras ne va pas toujours exactement où c'est écrit : on part de là où on le voit, pour qu'il reste sous la souris.
  if (['g', 'd', 'cg', 'cd'].includes(nom)) depart.set(nom as NomDeValeur, acteur!.enDessin(ou))
  retenir()
  prise = { nom, x: evenement.clientX, y: evenement.clientY, metre, depart, avant: retouches.get(rang) ?? {} }
})
$('poignees').addEventListener('pointermove', ({ clientX, clientY }) => {
  if (!prise) return
  const { nom, x, y, metre, depart, avant } = prise
  const { elements: e } = oeil.camera.matrixWorld
  const bouge = new THREE.Vector3(e[0], e[1], e[2]).multiplyScalar((clientX - x) * metre).addScaledVector(new THREE.Vector3(e[4], e[5], e[6]), (y - clientY) * metre)
  retouches = new Map(retouches).set(rang, avant)
  suivre(rang, lireValeurs(pose(), acteur!.glisser(nom, bouge, (une) => depart.get(une)!)))
  montrerLesValeurs()
})
for (const fin of ['pointerup', 'pointercancel'] as const) {
  $('poignees').addEventListener(fin, () => {
    if (!prise) return
    prise = null
    for (const bouton of $('poignees').children) bouton.classList.remove('prise')
    // Un simple clic n'est pas une retouche.
    if (passe.at(-1) === JSON.stringify([...retouches])) passe.pop()
    else garder()
  })
}

// ------------------------------------------------------------------ les boutons

$('noms').addEventListener('click', ({ target }) => {
  const cle = (target as HTMLElement).closest<HTMLElement>('[data-cle]')?.dataset.cle
  const voulue = entrees.find((une) => une.cle === cle)
  if (voulue) choisir(voulue).catch(echouer)
})
$('chercher').addEventListener('input', montrerLaListe)
$('ou').addEventListener('click', ({ target }) => {
  const { ou } = (target as HTMLElement).dataset
  if (ou && entree) choisir(entree, { jeu: ou === 'jeu' }).catch(echouer)
})
$('angles').addEventListener('click', ({ target }) => {
  const voulu = (target as HTMLElement).dataset.angle
  if (!voulu) return
  cameraDuJeu = voulu === 'jeu'
  if (!cameraDuJeu) {
    angle = voulu
    ;[oeil.tour, oeil.hausse] = VUES[voulu]!
    if (entree?.arret) oeil.tour += chantier!.cap
    oeil.vise.set(0, 0.9, dansLeJeu || entree?.arret ? 0 : 0.2)
  }
  montrerLAngle()
  aRefaire = true
})
$('jouer').addEventListener('click', () => jouer(!joue))
$('effets').addEventListener('click', ({ currentTarget }) => {
  const oui = (currentTarget as HTMLElement).getAttribute('aria-pressed') !== 'true'
  allumer(currentTarget as HTMLElement, oui)
  chantier?.montrerLesEffets(oui)
  aRefaire = true
})
$('essais').addEventListener('click', ({ target }) => {
  const bouton = (target as HTMLElement).closest<HTMLElement>('[data-essai]')
  if (!bouton) return
  const oui = bouton.getAttribute('aria-pressed') !== 'true'
  allumer(bouton, oui)
  ESSAI[bouton.dataset.essai as keyof typeof ESSAI] = oui
  // Tout est rejoué depuis le début, avec ou sans.
  chantier?.montrerLesEffets($('effets').getAttribute('aria-pressed') === 'true')
  scene?.rejouer()
  aRefaire = true
})
$('recule').addEventListener('click', () => aller(temps - IMAGE))
$('avance').addEventListener('click', () => aller(temps + IMAGE))
curseur.addEventListener('input', () => aller(Number(curseur.value)))
$('vitesses').addEventListener('click', ({ target }) => {
  const voulue = Number((target as HTMLElement).dataset.vitesse)
  if (voulue) reglerLaVitesse(voulue)
})
function reglerLaVitesse(voulue: number): void {
  vitesse = voulue
  for (const bouton of $('vitesses').children) allumer(bouton, Number((bouton as HTMLElement).dataset.vitesse) === vitesse)
}
reperes.addEventListener('click', ({ target }) => {
  const { pose: i, note } = (target as HTMLElement).dataset
  if (i !== undefined) viserUnePose(Number(i))
  const une = carnet.notes.find(({ id }) => id === note)
  if (une) allerANote(une).catch(echouer)
})
addEventListener('keydown', (evenement) => {
  if ((evenement.target as HTMLElement).closest('input:not([type="range"]), textarea')) return
  if (evenement.key === ' ' && !(evenement.target as HTMLElement).closest('button')) jouer(!joue)
  else if (evenement.key === 'ArrowLeft') aller(temps - IMAGE)
  else if (evenement.key === 'ArrowRight') aller(temps + IMAGE)
  else if (evenement.key === 'z' && (evenement.ctrlKey || evenement.metaKey) && enRetouche()) annuler()
  else return
  evenement.preventDefault()
})

$('onglets').addEventListener('click', ({ target }) => {
  const { id } = target as HTMLElement
  if (id.startsWith('onglet-')) ouvrirLOnglet(id === 'onglet-retouche')
})
function ouvrirLOnglet(retouche: boolean): void {
  $('notes').hidden = retouche
  $('retouche').hidden = !retouche
  $('onglet-notes').setAttribute('aria-selected', String(!retouche))
  $('onglet-retouche').setAttribute('aria-selected', String(retouche))
  if (retouche && rang < 0) viserUnePose(laPlusProche())
  montrerLaRetouche()
  aRefaire = true
}

$('ecrire').addEventListener('submit', (evenement) => {
  evenement.preventDefault()
  const dit = texte.value.trim()
  if (!dit || !entree) return
  joue = false
  const { tour, hausse, large } = oeil
  const note: Note = {
    ...{ id: crypto.randomUUID(), cle: entree.cle, titre: `${PERSOS[entree.qui].nom}, ${entree.nom}`, jeu: dansLeJeu, temps: Math.round(temps * 1000) / 1000 },
    ...{ angle: { tour, hausse, large }, texte: dit, quand: new Date().toISOString(), etat: 'à envoyer' },
  }
  texte.value = ''
  carnet.ecrireNote(note).catch((erreur: unknown) => {
    texte.value ||= dit
    rate(erreur)
  })
  montrerTout()
  montrerLaListe()
})
$('carnet').addEventListener('click', ({ target }) => {
  const { note, efface } = (target as HTMLElement).dataset
  const une = carnet.notes.find(({ id }) => id === note)
  if (une) allerANote(une).catch(echouer)
  if (!efface) return
  carnet.effacerNote(efface).catch(rate)
  montrerTout()
  montrerLaListe()
})

$('envoyer').addEventListener('click', async ({ currentTarget }) => {
  const bouton = currentTarget as HTMLButtonElement
  const quoi = message()
  bouton.disabled = true
  try {
    if (await carnet.envoyer(quoi, bouton)) {
      await carnet.marquerEnvoye()
      dire('Envoyé. Claude répond dans la discussion du studio.')
    } else {
      ouvrirLOnglet(false)
      $('copie').hidden = false
      const aCopier = trouver<HTMLTextAreaElement>('textarea', $('copie'))
      aCopier.value = quoi
      aCopier.select()
      dire('Claude n’est pas joignable d’ici. Copie le message, à droite, et colle-le dans la discussion.')
    }
  } catch (erreur) {
    console.error(erreur)
    dire('Rien n’est parti. Tout est gardé ici, réessaie dans un instant.')
  }
  montrerLeCarnet()
})

$('poses').addEventListener('click', ({ target }) => {
  const i = (target as HTMLElement).dataset.pose
  if (i !== undefined) viserUnePose(Number(i))
})
let enTrain = ''
$('valeurs').addEventListener('input', ({ target }) => {
  const champ = target as HTMLInputElement
  const nom = champ.dataset.nom as NomDeValeur
  const n = champ.valueAsNumber
  if (!Number.isFinite(n)) return
  if (enTrain !== champ.id) retenir()
  enTrain = champ.id
  const v = actuelle(nom)
  suivre(rang, lireValeurs(pose(), { [nom]: typeof v === 'number' ? n : v.map((un, i) => (i === Number(champ.dataset.i) ? n : un)) }))
  for (const autre of $('valeurs').querySelectorAll<HTMLInputElement>(`[data-nom="${nom}"]`)) if (autre !== champ && typeof v === 'number') autre.value = champ.value
})
$('valeurs').addEventListener('change', () => {
  enTrain = ''
  garder()
})
function annuler(): void {
  const avant = passe.pop()
  if (avant === undefined) return
  retouches = new Map(JSON.parse(avant) as [number, Valeurs][])
  montreLOriginal = false
  garder()
  aRefaire = true
}
$('annuler').addEventListener('click', annuler)
$('comparer').addEventListener('click', () => {
  montreLOriginal = !montreLOriginal
  allumer($('comparer'), montreLOriginal)
  aRefaire = true
})
$('effacer').addEventListener('click', () => {
  retenir()
  retouches = new Map()
  garder()
  aRefaire = true
})

$('demander').addEventListener('submit', async (evenement) => {
  evenement.preventDefault()
  const [demande, reponse] = [$<HTMLTextAreaElement>('demande').value.trim(), $('reponse')]
  const geste = ecrit()
  const { nom, cle } = entree!
  if (!demande || !geste || !carnet.demander) return
  const bouton = trouver<HTMLButtonElement>('button', $('demander'))
  bouton.disabled = true
  reponse.textContent = 'Claude réfléchit…'
  try {
    const brut = (await carnet.demander.json(question(nom, geste, retouches, demande, rang), { cache: false })) as { reponse?: unknown; retouches?: unknown }
    // On a pu changer d'animation pendant qu'il réfléchissait.
    if (entree?.cle !== cle || dansLeJeu) return void (reponse.textContent = '')
    const avant = JSON.stringify([...retouches])
    for (const une of Array.isArray(brut?.retouches) ? (brut.retouches as { pose?: unknown; valeurs?: unknown }[]) : []) {
      const i = Number(une?.pose)
      const valeurs = lireValeurs(geste.poses[i], une?.valeurs)
      if (Object.keys(valeurs).length > 0) suivre(i, valeurs)
    }
    const change = avant !== JSON.stringify([...retouches])
    reponse.textContent = typeof brut?.reponse === 'string' ? brut.reponse : change ? 'C’est essayé.' : 'Claude n’a rien proposé pour ce geste.'
    if (!change) return
    passe.push(avant)
    garder()
    jouer(true)
  } catch (erreur) {
    const { code } = erreur as { code?: string }
    reponse.textContent = code === 'not_granted' ? 'Claude n’a pas la permission de répondre dans cette page.' : code === 'rate_limited' ? 'Trop de demandes pour l’instant. Réessaie plus tard.' : 'Claude n’a pas pu répondre. Réessaie.'
  } finally {
    bouton.disabled = false
  }
})

// ------------------------------------------------------------------ l'image

let avant = performance.now()
let montree = -1
function image(maintenant: number): void {
  requestAnimationFrame(image)
  const dt = Math.min(0.05, (maintenant - avant) / 1000)
  avant = maintenant
  if (joue) dessiner(dt * vitesse)
  else if (aRefaire) dessiner(0)
}

/** `dt` : le temps qui passe. À zéro, on montre l'instant choisi. */
function dessiner(dt: number): void {
  if (!acteur || (dansLeJeu && !scene)) return
  aRefaire = false
  if (dt > 0) temps = temps + dt > duree ? 0 : temps + dt
  if (dansLeJeu) {
    scene!.aller(temps)
    scene!.dessiner(regardDuJeu() ? null : oeil)
  } else if (entree?.arret) {
    chantier!.prendre(temps, oeil)
    oeil.placer(oeil.camera, chantier!.centre)
    reglages.dessin.soleil = (oeil.tour * 180) / Math.PI + 38
    chantier!.dessiner(oeil, reglages, temps)
  } else {
    const bouge = Math.abs(temps - montree)
    acteur.prendre(temps, bouge < 0.1 ? bouge : IMAGE, montreLOriginal ? undefined : retouches)
    oeil.placer()
    // Le soleil suit le regard : quel que soit l'angle, il est éclairé pareil.
    reglages.dessin.soleil = (oeil.tour * 180) / Math.PI + 38
    acteur.dessiner(oeil, reglages)
  }
  montree = temps
  montrerLesPoignees()
  curseur.value = String(temps)
  montre.textContent = `${secondes(temps)} sur ${secondes(duree)} · image ${Math.round(temps * 60)}`
}

function echouer(erreur: unknown): void {
  console.error(erreur)
  attendre('La 3D n’a pas pu démarrer sur cet appareil.')
}

interface Reprise {
  cle?: string
  temps?: number
  jeu?: boolean
  texte?: string
}
async function commencer(reprise: Reprise): Promise<void> {
  $('persos').replaceChildren(...QUI.map((qui) => creer('button', { type: 'button', 'data-qui': qui }, PERSOS[qui].nom)))
  $('persos').addEventListener('click', ({ target }) => {
    const { qui } = (target as HTMLElement).dataset
    const sienne = entrees.find((une) => une.qui === qui)
    if (sienne && qui !== entree?.qui) choisir(sienne).catch(echouer)
  })
  reglerLaVitesse(1)
  ouvrirLOnglet(false)
  await dresserLaListe()
  texte.value = reprise.texte ?? ''
  const depart = entrees.find(({ cle }) => cle === reprise.cle) ?? entrees.find(({ cle }) => cle === 'deuxieme/arret-face') ?? entrees[0]!
  await choisir(depart, { ...(reprise.temps !== undefined && { temps: reprise.temps, joue: false }), jeu: reprise.jeu ?? false })
  new ResizeObserver(ajuster).observe($('toiles'))
  requestAnimationFrame(image)
  carnet.change = () => {
    // Pendant qu'il tient un point, rien ne bouge sous sa main.
    if (!prise && !enTrain) relireLesRetouches()
    montrerLaListe()
    montrerTout()
  }
  await carnet.ouvrir()
}

const reprendre = (etat: unknown) => void commencer((etat ?? {}) as Reprise).catch(echouer)
claude?.hot?.snapshot((): Reprise => ({ ...(entree && { cle: entree.cle }), temps, jeu: dansLeJeu, texte: texte.value }))
if (claude?.hot?.ready) claude.hot.ready(reprendre)
else reprendre(undefined)

// Pour l'essayer sans personne devant l'écran.
Object.assign(window, { studio: { choisir: (cle: string, options?: object) => choisir(entrees.find((une) => une.cle === cle)!, options), aller, dessiner: () => dessiner(0), oeil, suivre, garder, entrees: () => entrees, carnet } })
