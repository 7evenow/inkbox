/** L'éditeur de cinématiques : la vraie ville, la vraie scène, et de quoi la changer. */
import * as THREE from 'three'
import './editeur.css'
import CORRECTIONS_DES_SCENES from '../../src/cinematique/corrections.json'
import { MANNEQUIN } from '../../src/affichage/mannequin'
import { lireLesMouvements, Moule, mouvementsDeBase } from '../../src/affichage/moule'
import { Perso } from '../../src/affichage/perso'
import { CHAT } from '../../src/chat/apparence'
import type { Role } from '../../src/cinematique/acteur'
import { DecorDuDuel } from '../../src/cinematique/duel/decor'
import { lireLesGestesDuDuel } from '../../src/cinematique/duel/defi'
import { RENDEZ } from '../../src/cinematique/balade'
import { Cinematique } from '../../src/cinematique/cinematique'
import type { Film, Qui, Retouche, Prise } from '../../src/cinematique/film/format'
import { placer } from '../../src/cinematique/film/jouer'
import { avecEmprunts, preteurDe } from '../../src/cinematique/emprunts'
import type { Demande } from '../../src/commandes/commandes'
import { ENNEMI } from '../../src/ennemis/apparence'
import { creer, trouver } from '../../src/interface/elements'
import { Partie } from '../../src/partie'
import type { FicheDePerso } from '../../src/persos/contrat'
import { RENDEZ_VOUS } from '../../src/persos/tous'
import { type Pret, Troupe } from '../../src/persos/troupe'
import { PNJ } from '../../src/pnj/apparence'
import { reglagesDeDepart } from '../../src/reglages'
import { Bruits } from '../../src/son/bruits'
import { salleEssai } from '../../src/ville/salle-essai'
import { brancherLaBarre, DANS_LE_HUB, depot, relireLEssai } from '../depot/barre'
import { poserLesBrouillonsDAnimation } from '../depot/jeu'
import { commun, quiSenSert } from '../catalogue/partage'
import { Carnet } from './carnet'
import { type Choix, type Contexte, secondes } from './contexte'
import { enregistrerLaScene } from './enregistrer'
import { Panneau } from './panneau'
import { debutDe, deplier, effacer, finDe, fixe, PISTES, type Piste } from './pistes'
import { filmDe, type FicheDeScene, type Jouee, pistesDuToit, SCENES, SceneDuToit } from './scenes'
import { Timeline } from './timeline'
import { Vol } from './vol'
import { poser } from './prises'
import { Vue3D } from './vue3d'

const $ = <T extends HTMLElement = HTMLElement>(id: string) => trouver<T>(`#${id}`)
const IMAGE = 1 / 30
const allumer = (bouton: Element, oui: boolean) => bouton.setAttribute('aria-pressed', String(oui))
const allume = (bouton: Element) => bouton.getAttribute('aria-pressed') === 'true'

/** Un perso tel qu'une scène le reçoit. */
function role({ moule, fiche }: Pret): Role {
  return { moule, figurant: (prepare) => (fiche as FicheDePerso).figurant?.(prepare) ?? { corps: new Perso(prepare) } }
}

ouvrir().catch((erreur: unknown) => {
  console.error(erreur)
  $('attente').textContent = 'L’éditeur n’a pas pu se charger.'
})

async function ouvrir(): Promise<void> {
  // Dans le hub : d'abord ce qui attend sur la branche d'essai, puis les corrections d'animation pas encore enregistrées.
  await brancherLaBarre($<HTMLButtonElement>('envoyer'))
  const essais = DANS_LE_HUB ? poserLesBrouillonsDAnimation() : []
  let carnet = new Carnet()
  await carnet.ouvrir()
  let fiche: FicheDeScene = SCENES[0]!
  let pistes: readonly Piste[] = PISTES

  const troupe = new Troupe()
  const mannequin = mouvementsDeBase().then((communs) => Moule.lire(MANNEQUIN, communs))
  const ennemi = mannequin.then((communs) => Moule.lire(ENNEMI, communs))
  const pnj = ennemi.then((communs) => Moule.lire(PNJ, communs))
  const [elle, lui, communs, bande, passant, chat, gestes] = await Promise.all([
    troupe.appeler(RENDEZ_VOUS.rejoint),
    troupe.appeler(RENDEZ_VOUS.attend),
    mannequin,
    ennemi,
    pnj,
    Moule.lire(CHAT),
    lireLesMouvements(() => import('../../src/cinematique/gestes.glb?inline'), CORRECTIONS_DES_SCENES),
    document.fonts.load('40px "Dela Gothic One"').catch(() => {}),
  ])
  const distribution = { lui: role(lui), elle: role(elle) }

  const toile = $<HTMLCanvasElement>('toile')
  const reglages = reglagesDeDepart()
  // Le jeu écrit son HUD et sa carte dans une page : ici, une qu'on ne montre pas.
  const page = creer('div')
  creer('div', {}, page)
  const partie = new Partie({ toile, page }, salleEssai(), reglages, { perso: elle, mannequin: communs, ennemi: bande, pnj: passant, chat }, { legere: false, calme: false })
  const enBalade: Record<Qui, Moule> = { lui: lui.moule.avecMouvements(avecEmprunts(gestes, elle.moule, 'elle')), elle: elle.moule.avecMouvements(avecEmprunts(gestes, lui.moule, 'lui')) }
  const base = await mouvementsDeBase()
  /** À lui ou à elle en propre : ni un mouvement partagé, ni un geste de scène. */
  const aSoi = (qui: Qui, nom: string): boolean => {
    const sien = distribution[qui].moule.animations.get(nom)
    return !!sien && sien !== base.animations.get(nom)
  }
  const autre = (qui: Qui): Qui => (qui === 'lui' ? 'elle' : 'lui')
  // Au choix : les siennes, celles des scènes, et les siennes à l'autre, qu'on peut lui emprunter.
  const empruntables = (qui: Qui) => [...distribution[autre(qui)].moule.animations.keys()].filter((nom) => aSoi(autre(qui), nom)).map((nom) => `${autre(qui)}:${nom}`)
  const moules: Record<Qui, readonly string[]> = {
    lui: [...new Set([...distribution.lui.moule.animations.keys(), ...gestes.animations.keys(), ...empruntables('lui')])],
    elle: [...new Set([...distribution.elle.moule.animations.keys(), ...gestes.animations.keys(), ...empruntables('elle')])],
  }
  let surLeToit: Record<Qui, Moule> | null = null
  const balade = (film: Film) => new Cinematique(partie.rendu.ouvrir(), distribution, gestes, new Bruits(partie.son), { film, dans: $('cadre'), animations: (qui) => moules[qui] })
  let cine: Cinematique | null = balade(carnet.film)
  let scene: Jouee = cine
  /** Ce que jouent les scènes du toit, et son décor : chargés à la première qu'on ouvre. */
  let toit: { gestes: Awaited<ReturnType<typeof lireLesGestesDuDuel>>; decor: DecorDuDuel } | null = null
  // Les rues ne vivent qu'autour du perso : on le pose au rendez-vous et on laisse passer cinq secondes,
  // comme quand le jeu lance la scène. Sans ça, ni passants ni voitures à l'image.
  const demande = { x: 0, y: 0, lacet: 0, tangage: 0, gardees: new Set<string>(), enMain: 'clavier' } as unknown as Demande
  partie.jeu.corps.placer(RENDEZ.x + 1.5, RENDEZ.y, RENDEZ.z, -90)
  for (let i = 0; i < 150; i++) partie.avancer(1 / 30, demande)
  partie.projeter(scene)

  let t = 0
  let choix: Choix | null = null
  let rang = 0
  let joue = false
  let aCaler = true
  let mot = 0

  const contexte: Contexte = {
    get carnet() {
      return carnet
    },
    get pistes() {
      return deplier(pistes, carnet.film)
    },
    get modifiable() {
      return !fiche.partition
    },
    get film(): Film {
      return carnet.film
    },
    get t() {
      return t
    },
    get choix() {
      return choix
    },
    get allure() {
      return scene.allure
    },
    os: null,
    choisir(neuf) {
      if (neuf?.element !== choix?.element) vue.lacher()
      choix = neuf
      rang = neuf ? neuf.piste.liste(carnet.film).indexOf(neuf.element) : 0
      // Une pose ne se voit que pendant son bloc.
      if (neuf?.piste.type === 'retouche') {
        const de = debutDe(neuf.element)
        const a = finDe(neuf.piste, carnet.film, neuf.element)
        if (t < de + 0.05 || t > a - 0.05) contexte.aller((de + a) / 2)
      }
      // Une caméra choisie se montre à son instant ; la dernière d'un plan, juste avant la coupe.
      if (neuf?.piste.type === 'prise') {
        const liste = neuf.piste.liste(carnet.film) as Prise[]
        const prise = neuf.element as Prise
        const suivante = liste[liste.indexOf(prise) + 1]
        contexte.aller(suivante?.coupe && suivante.t - prise.t < 0.05 ? prise.t - 0.02 : prise.t + 0.002)
      }
      voiler()
      vue.autour()
      panneau.dessiner()
      timeline.dessiner()
    },
    aller(instant) {
      t = Math.min(carnet.film.duree - 1e-3, Math.max(0, instant))
      aCaler = true
      // Les curseurs d'une pose à plusieurs moments montrent celle de l'instant.
      if (choix?.piste.type === 'retouche' && (choix.element as Retouche).poses) panneau.dessiner()
    },
    pause: () => lire(false),
    ou: (instant) => (scene instanceof SceneDuToit ? scene.ou(instant) : placer(montre(), instant, scene.allure)),
    // Les scènes du toit ont leurs mouvements à elles, en plus de ceux du perso.
    animations: (qui) => (fiche.partition && toit ? [...new Set([...distribution[qui].moule.animations.keys(), ...toit.gestes.animations.keys(), ...empruntables(qui)])] : moules[qui]),
    corps(qui) {
      let moules = enBalade
      if (fiche.partition && toit) moules = surLeToit ??= { lui: distribution.lui.moule.avecMouvements(avecEmprunts(toit.gestes, distribution.elle.moule, 'elle')), elle: distribution.elle.moule.avecMouvements(avecEmprunts(toit.gestes, distribution.lui.moule, 'lui')) }
      return distribution[qui].figurant(moules[qui]).corps as Perso
    },
    propre: (qui, nom) => preteurDe(nom) ?? (aSoi(qui, nom) ? qui : null),
    // Celui d'un perso n'est qu'à lui ; les autres, selon le fichier d'où ils viennent.
    partage: (qui, nom) => (preteurDe(nom) || aSoi(qui, nom) ? undefined : commun(quiSenSert(nom, base.animations.has(nom) ? 'base' : communs.animations.has(nom) ? 'mannequin' : 'scene'))),
    vueLibre: () => vue.cadrage(),
    ancre: (nom, instant) => (scene instanceof SceneDuToit ? scene.ancre(nom, instant) : new THREE.Vector3()),
    poserCamera,
    regarderParLaCamera: () => libre(false),
    dire(texte) {
      $('mot').textContent = texte
      clearTimeout(mot)
      mot = window.setTimeout(() => ($('mot').textContent = ''), 6000)
    },
  }

  function poserCamera(): void {
    const piste = contexte.pistes.find((p) => p.type === 'prise')
    const vu = vue.cadrage() ?? scene.vue
    if (!piste || !vu) return contexte.dire('Ici, les caméras se règlent par plan, sur la ligne « Caméra ».')
    lire(false)
    let neuve!: Prise
    carnet.modifier('carnet', (f) => void (neuve = poser((f.prises ??= []), t, vu, contexte.ancre)))
    contexte.choisir({ piste, element: neuve })
  }

  const timeline = new Timeline($('timeline'), contexte)
  const panneau = new Panneau($('panneau'), contexte)
  const vue = new Vue3D($<HTMLCanvasElement>('reperes'), contexte, () => scene)

  /** Le film à l'image : celui qu'on retouche, ou celui du jeu pour comparer. */
  function montre(): Film {
    return allume($('original')) ? carnet.original : carnet.film
  }

  function etat(): void {
    const noms = { 'du jeu': 'Comme dans le jeu', 'dans ce navigateur': 'Gardé dans ce navigateur', 'en cours': 'Enregistrement…', gardé: 'Enregistré' }
    $('garde').textContent = noms[carnet.garde]
    $<HTMLButtonElement>('annuler').disabled = !carnet.peutAnnuler
    $<HTMLButtonElement>('refaire').disabled = !carnet.peutRefaire
  }

  function change(source: string): void {
    etat()
    if (source === 'garde') return
    scene.film = montre()
    aCaler = true
    // « Annuler » remplace le film : on retrouve ce qui était choisi à sa place.
    if (choix) {
      const liste = choix.piste.liste(carnet.film)
      // Une pose retouchée qui a changé de ligne reste choisie.
      const { piste, element: choisi } = choix
      const ailleurs = liste.includes(choisi) ? undefined : contexte.pistes.find((p) => p.type === piste.type && p.qui === piste.qui && p.liste(carnet.film).includes(choisi))
      if (ailleurs) {
        choix = { piste: ailleurs, element: choisi }
        rang = ailleurs.liste(carnet.film).indexOf(choisi)
      } else if (!liste.includes(choisi)) {
        const element = liste[rang]
        choix = element ? { piste: choix.piste, element } : null
      } else rang = liste.indexOf(choix.element)
    }
    if (source !== 'panneau') panneau.dessiner()
    timeline.dessiner()
  }
  carnet.change = change

  /** Ouvre une autre scène, avec son brouillon à elle. */
  async function charger(id: string): Promise<void> {
    const neuve = SCENES.find((s) => s.id === id)!
    lire(false)
    contexte.choisir(null)
    carnet.finir()
    $('attente').hidden = false
    // La page dit qu'elle charge avant de se figer le temps de tout monter.
    await new Promise((suite) => setTimeout(suite, 30))
    if (neuve.partition && !toit) {
      toit = { gestes: await lireLesGestesDuDuel(), decor: new DecorDuDuel(partie.rendu.ouvrir()) }
    }
    carnet.change = () => {}
    const film = filmDe(neuve)
    carnet = neuve.partition ? new Carnet(neuve.id, film) : new Carnet()
    carnet.change = change
    await carnet.ouvrir()
    scene.fermer()
    fiche = neuve
    pistes = neuve.partition ? pistesDuToit(neuve.partition, PISTES.filter((p) => p.type === 'retouche')) : PISTES
    cine = neuve.partition ? null : balade(carnet.film)
    scene = cine ?? new SceneDuToit(neuve, carnet.film, partie, distribution, toit!.gestes, toit!.decor, $('cadre'))
    scene.cameraLibre = vue.vueLibre
    partie.projeter(scene)
    contexte.os = null
    $('regard').hidden = neuve.partition !== undefined
    $('camera').hidden = neuve.partition === undefined
    $<HTMLSelectElement>('choix').value = id
    voiler()
    t = debut()
    scene.caler(t)
    partie.chauffer()
    $('attente').hidden = true
    panneau.dessiner()
    timeline.dessiner()
    timeline.toutVoir()
    etat()
    proposer()
  }
  $<HTMLSelectElement>('choix').append(...SCENES.map((s) => creer('option', { value: s.id }, s.titre)))
  $<HTMLSelectElement>('choix').addEventListener('change', (e) => void charger((e.target as HTMLSelectElement).value))
  // Le film s'ouvre sur un noir : on montre la première image qu'on voit, pas un écran vide.
  const debut = (): number => carnet.film.fondus.find((f) => f.de === 0 && f.noirA < f.noirDe)?.a ?? (fiche.partition ? 1 : 0)
  const proposer = (): void => {
    if (carnet.perime) demander('La scène du jeu a changé depuis ton brouillon.', 'Repartir du jeu', 'Garder mon brouillon', () => carnet.repartir())
  }

  function lire(oui: boolean): void {
    if (oui && t >= carnet.film.duree - 0.05) t = 0
    joue = oui
    aCaler = true
    if (oui && allume($('son'))) partie.son.demarrer()
    $('jouer').textContent = oui ? '⏸ Pause' : '▶ Lecture'
  }

  const pas = (sens: number, combien = IMAGE) => {
    lire(false)
    contexte.aller(t + sens * combien)
  }
  // En vue libre ou sur une pose, on travaille : ni bandes, ni sous-titres, ni noirs par-dessus.
  function voiler(): void {
    scene.sansVoiles = vue.vueLibre || choix?.piste.type === 'retouche' || !allume($('voiles'))
  }
  const libre = (oui: boolean) => {
    if (oui && !vue.vueLibre) contexte.dire('ZQSD pour avancer, Espace pour monter, Ctrl pour descendre, Maj pour aller vite. Entrée joue la scène.')
    vue.liberer(oui)
    scene.cameraLibre = oui
    allumer($('libre'), oui)
    voiler()
    aCaler = true
    // « Replacer ici » ne se propose qu'en vue libre.
    if (choix?.piste.type === 'prise') panneau.dessiner()
  }
  const bascule = (id: string, faire: (oui: boolean) => void) =>
    $(id).addEventListener('click', () => {
      const oui = !allume($(id))
      allumer($(id), oui)
      faire(oui)
    })

  $('jouer').addEventListener('click', () => lire(!joue))
  $('debut').addEventListener('click', () => contexte.aller(0))
  $('recule').addEventListener('click', () => pas(-1))
  $('avance').addEventListener('click', () => pas(1))
  $('libre').addEventListener('click', () => libre(!vue.vueLibre))
  $('camera').addEventListener('click', poserCamera)
  /** De près sur celui qu'on retouche. Un second appui revient d'où l'on était ; avec Maj, on passe à l'autre. */
  let venuDuFilm = false
  function grosPlan(autre: boolean): void {
    const ici = vue.vueLibre ? vue.enGrosPlan : null
    const choisi = choix?.piste.type === 'retouche' ? (choix.element as Retouche).qui : choix?.piste.qui
    if (ici && !autre) {
      libre(false)
      if (!venuDuFilm) libre(true)
      return
    }
    if (!ici) venuDuFilm = !vue.vueLibre
    if (!vue.vueLibre) libre(true)
    const qui = ici ?? choisi ?? 'lui'
    vue.grosPlan(autre ? (qui === 'lui' ? 'elle' : 'lui') : qui)
  }
  $('gros').addEventListener('click', (e) => grosPlan((e as MouseEvent).shiftKey))
  $('regard').addEventListener('click', () => {
    lire(false)
    vue.regard()
  })
  // Une liste qu'on vient de choisir ne doit pas garder Espace et Ctrl+Z pour elle.
  addEventListener('change', (e) => e.target instanceof HTMLSelectElement && e.target.blur())
  bascule('reperer', (oui) => (vue.visibles = oui))
  bascule('voiles', voiler)
  bascule('boucle', () => {})
  bascule('son', (oui) => {
    partie.son.muet = !oui
    if (oui) partie.son.demarrer()
  })
  bascule('original', (oui) => {
    scene.film = montre()
    aCaler = true
    contexte.dire(oui ? 'Tu regardes la scène du jeu. Tes changements sont toujours là.' : '')
  })
  $('moins').addEventListener('click', () => timeline.zoomer(1 / 1.3))
  $('plus').addEventListener('click', () => timeline.zoomer(1.3))
  $('tout').addEventListener('click', () => timeline.toutVoir())
  $('annuler').addEventListener('click', () => carnet.annuler())
  $('refaire').addEventListener('click', () => carnet.refaire())

  /** Une question posée dans la page : elle n'a pas le droit aux fenêtres du navigateur. */
  function demander(question: string, oui: string, non: string, si: () => void): void {
    const bandeau = $('bandeau')
    trouver('span', bandeau).textContent = question
    $('oui').textContent = oui
    $('non').textContent = non
    bandeau.hidden = false
    $('oui').onclick = () => {
      bandeau.hidden = true
      si()
    }
    $('non').onclick = () => (bandeau.hidden = true)
  }
  $('repartir').addEventListener('click', () => demander('Remettre toute la scène comme dans le jeu ? (« Annuler » la fait revenir.)', 'Repartir du jeu', 'Garder mes changements', () => carnet.repartir()))
  $('envoyer').addEventListener('click', () => {
    if (!carnet.resume()) return contexte.dire('Rien n’a changé par rapport au jeu.')
    if (DANS_LE_HUB) {
      if (!depot.connecte) return contexte.dire('Pour enregistrer, connecte-toi d’abord depuis l’accueil (← Éditeurs).')
      contexte.dire('Enregistrement…')
      const bouton = $<HTMLButtonElement>('envoyer')
      bouton.disabled = true
      void enregistrerLaScene(depot, carnet, fiche)
        .then(async (dit) => {
          contexte.dire(dit)
          await relireLEssai()
        })
        .catch((erreur: unknown) => contexte.dire(erreur instanceof Error ? erreur.message : 'Pas enregistré.'))
        .finally(() => (bouton.disabled = false))
      return
    }
    contexte.dire('Envoi…')
    void carnet
      .envoyer('', $('envoyer'))
      .catch(() => false)
      .then((parti) => contexte.dire(parti ? 'Envoyé à Claude.' : carnet.garde === 'gardé' ? 'Enregistré. Dis à Claude « lis l’éditeur » dans le fil.' : 'Impossible d’enregistrer ici : ouvre la page publiée, connecté à ton compte.'))
  })

  const vol = new Vol()
  addEventListener('keyup', (e) => vol.relacher(e.code, e.shiftKey))
  // Une touche relâchée ailleurs ne doit pas rester tenue.
  addEventListener('blur', () => vol.lacher())
  addEventListener('keydown', (e) => {
    const champ = e.target instanceof HTMLElement && e.target.matches('input, textarea, select')
    // Se promener : un curseur ou une case qu'on vient de toucher ne l'empêchent pas.
    const ecrit = e.target instanceof HTMLElement && e.target.matches('input:not([type=range], [type=checkbox]), textarea, select')
    const annule = (e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'z' || e.key.toLowerCase() === 'y')
    // Z tenu avant Ctrl, c'est avancer en descendant ; Ctrl puis Z, c'est annuler.
    if (!ecrit && Vol.touche(e.code) && (!annule || vol.tient(e.code)) && !e.metaKey && (vue.vueLibre || (e.code.startsWith('Key') && !e.ctrlKey))) {
      // Ctrl+S, Ctrl+D, Ctrl+Q ne doivent rien déclencher dans le navigateur.
      e.preventDefault()
      if (!vue.vueLibre) libre(true)
      vol.appuyer(e.code, e.shiftKey)
      return
    }
    if (annule) {
      if (champ) return
      e.preventDefault()
      vol.raccourci()
      if (e.key.toLowerCase() === 'y' || e.shiftKey) carnet.refaire()
      else carnet.annuler()
      return
    }
    if (champ) return
    if (e.code === 'Escape' && vue.viseUnRegard) vue.regard(false)
    else if (e.key.toLowerCase() === 'g' && !e.ctrlKey) grosPlan(e.shiftKey)
    else if (e.code === 'Space' || e.code === 'Enter') lire(!joue)
    else if (e.code === 'ArrowLeft') pas(-1, e.shiftKey ? 1 : IMAGE)
    else if (e.code === 'ArrowRight') pas(1, e.shiftKey ? 1 : IMAGE)
    else if (e.code === 'Home') contexte.aller(0)
    else if (e.key.toLowerCase() === 'c' && !e.ctrlKey) libre(!vue.vueLibre)
    else if (e.key.toLowerCase() === 'p' && !e.ctrlKey && fiche.partition) poserCamera()
    else if (e.code === 'Delete' && choix && !fixe(choix.piste, carnet.film, choix.element)) {
      const { piste, element } = choix
      carnet.modifier('carnet', (film) => effacer(piste, film, element))
      contexte.choisir(null)
    } else return
    e.preventDefault()
  })
  // Un bouton qu'on vient de cliquer ne doit pas garder Espace pour lui.
  addEventListener('click', (e) => (e.target as HTMLElement).closest('button')?.blur())

  function redimensionner(): void {
    const { clientWidth: large, clientHeight: haut } = $('place')
    // Toujours en 16/9, comme le jeu sur son écran : ce qu'on cadre ici est ce qu'on verra.
    const l = Math.max(160, Math.min(large, (haut * 16) / 9))
    const h = (l * 9) / 16
    Object.assign($('cadre').style, { width: `${l}px`, height: `${h}px` })
    partie.redimensionner(l, h, Math.min(devicePixelRatio, 1.5))
    vue.redimensionner(l, h)
  }
  new ResizeObserver(redimensionner).observe($('place'))
  redimensionner()

  t = debut()
  scene.caler(t)
  partie.chauffer()
  $('attente').hidden = true
  panneau.dessiner()
  timeline.dessiner()
  etat()
  proposer()
  if (essais.length) contexte.dire(`Corrections d’animation montrées ici, pas encore enregistrées : ${essais.join(', ')}.`)
  // Une correction faite à côté, dans l'autre éditeur : la page la prend en se rechargeant.
  if (DANS_LE_HUB) addEventListener('storage', (e) => e.key === 'inkbox-animations' && contexte.dire('Des animations viennent d’être corrigées : recharge la page pour les voir.'))

  // Revenir en arrière dans une scène du toit la rejoue depuis son début : on attend que la tête de lecture soit lâchée.
  let tient = false
  $('timeline').addEventListener('pointerdown', () => (tient = true))
  addEventListener('pointerup', () => (tient = false))

  let avant = performance.now()
  function image(maintenant: number): void {
    requestAnimationFrame(image)
    const dt = Math.min(Math.max((maintenant - avant) / 1000, 0), 0.1)
    avant = maintenant
    vue.voler(vol, dt)
    const fin = scene.film.duree
    if (aCaler && !(tient && scene instanceof SceneDuToit && t < scene.instant - 1e-6)) {
      aCaler = false
      t = Math.min(t, fin - 1e-3)
      scene.caler(t)
    }
    scene.arretee = !joue
    const vitesse = Number($<HTMLSelectElement>('vitesse').value)
    let de = 0
    let a = fin
    if (joue && allume($('boucle')) && choix) {
      de = debutDe(choix.element)
      a = finDe(choix.piste, carnet.film, choix.element)
      if (t < de - 0.05 || t >= a) {
        t = de
        scene.caler(t)
      }
    }
    // La scène ne doit jamais finir : la partie la rangerait.
    const reste = a - 1e-3 - scene.instant
    let avance = dt * (joue ? vitesse : 1)
    if (joue && avance >= reste) {
      avance = Math.max(0, reste)
      if (allume($('boucle'))) {
        t = de
        aCaler = true
      } else lire(false)
    }
    partie.avancer(avance, demande)
    if (joue) {
      t = scene.instant
      timeline.suivre(true)
    } else timeline.suivre()
    vue.placer(partie.camera.oeil)
    partie.dessiner()
    vue.dessiner(partie.camera.oeil)
    $('montre').textContent = `${secondes(t)} / ${secondes(fin)}`
  }
  requestAnimationFrame(image)

  // De quoi la conduire depuis la console, pour la vérifier.
  Object.assign(window, {
    editeur: {
      contexte,
      get scene() {
        return scene
      },
      partie,
      vue,
      lire,
      libre,
      charger,
    },
  })

  // Une mise à jour recharge la page : on y revient à la même scène, au même instant.
  const ICI = 'inkbox-editeur-ici'
  type Ici = { scene: string; t: number; quand: number } | null
  let ici = null as Ici
  try {
    ici = JSON.parse(localStorage.getItem(ICI) ?? 'null') as Ici
  } catch {
    // Ce navigateur ne garde rien.
  }
  if (ici && Date.now() - ici.quand < 30 * 60_000 && SCENES.some((s) => s.id === ici.scene)) {
    if (ici.scene !== fiche.id) await charger(ici.scene)
    contexte.aller(ici.t)
  }
  addEventListener('pagehide', garderLaPlace)
  setInterval(garderLaPlace, 2000)
  function garderLaPlace(): void {
    try {
      localStorage.setItem(ICI, JSON.stringify({ scene: fiche.id, t, quand: Date.now() }))
    } catch {
      // Tant pis.
    }
  }
}
