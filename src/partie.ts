import * as THREE from 'three'
import type { ImagesDeBoss } from './affichage/boss/images'
import { Alertes } from './affichage/alertes'
import { Indicateurs } from './affichage/boss/indicateurs'
import { Camera } from './affichage/camera'
import { Mannequins } from './affichage/mannequins'
import type { Moule, Mouvements } from './affichage/moule'
import { Rendu, sansEclair, type Sujet } from './affichage/rendu'
import { ObjetsLibres } from './affichage/objets-libres'
import { Rames } from './affichage/rames'
import { RueAnimee } from './affichage/rue/rue'
import type { Temoin } from './affichage/temoins'
import type { Vue } from './affichage/vue'
import { Cinematique, type Distribution } from './cinematique/cinematique'
import { Arrivee, defier } from './cinematique/duel/defi'
import { DecorDuDuel } from './cinematique/duel/decor'
import { Duel } from './cinematique/duel/duel'
import * as MUE from './cinematique/mue/partition'
import * as FINAL from './cinematique/final/partition'
import { PriseDeLaFuite } from './cinematique/fuite/camera'
import * as FUITE from './cinematique/fuite/partition'
import { VoituresDuFinal } from './cinematique/final/voitures'
import { RendezVous } from './cinematique/rendez-vous'
import type { Scene } from './cinematique/scene'
import { MUR_DE_LA_CAGE } from './ville/grand-quartier/toit-du-parking'
import type { Demande } from './commandes/commandes'
import { angleCourt, lisser } from './commun/maths'
import { Incarnation } from './incarnation'
import { Annonce } from './interface/annonce'
import { BarreDeBoss } from './interface/barre-de-boss'
import { Carte } from './interface/carte'
import { Repere } from './interface/repere'
import { MarqueDeCible } from './interface/marque-de-cible'
import { ToucheAFaire } from './interface/touche'
import { BarreDeVie } from './interface/barre-de-vie'
import { RENDEZ_VOUS } from './persos/tous'
import type { FicheDePerso } from './persos/contrat'
import type { Pret } from './persos/troupe'
import { averse, type Reglages } from './reglages'
import { deLaBase, type Evenement } from './simulation/evenements'
import { Horloge, PAS } from './simulation/horloge'
import { Jeu } from './simulation/jeu'
import { Mesures } from './simulation/mesures'
import { type AFaire, Pouvoirs } from './simulation/pouvoirs'
import { Bruits } from './son/bruits'
import { BruitsDeRue } from './son/rue'
import { Son } from './son/son'
import type { Ville } from './ville/elements'

/** Le joueur préfère une image calme : elle ne claque jamais. */
const JAMAIS = sansEclair()
/** Plus bas, il est dans le métro : le sol est sec. En mètres. */
const SOUS_TERRE = -1
/** Un plafond plus haut que ça au-dessus de l'œil n'arrête plus la pluie qu'il voit. En mètres. */
const TOIT = 7

/**
 * Relie le jeu à ce qui le commande et à ce qui le montre.
 * Tout va dans un seul sens : la demande du joueur, puis le jeu, puis l'image.
 * La ville, les mannequins et la caméra restent. Ce qui n'est qu'à un perso est dans `perso`, et change avec lui.
 */
/** Hors d'un combat, toutes les voitures du toit sont à leur place. */
const AUCUNE: ReadonlySet<number> = new Set()
const OS = new THREE.Vector3()
/** Ce avec quoi un perso frappe : là où ça touche, le corps de l'autre part. */
const FRAPPENT = ['mainG', 'mainD', 'piedG', 'piedD'] as const

export class Partie {
  readonly jeu: Jeu
  readonly mesures = new Mesures()
  readonly camera: Camera
  readonly rendu: Rendu
  readonly mannequins: Mannequins
  readonly rue: RueAnimee | null
  readonly rames: Rames | null
  readonly objets: ObjetsLibres | null
  readonly son = new Son()
  private readonly bruitsDeRue = new BruitsDeRue(this.son)
  private readonly barreDeVie: BarreDeVie
  private readonly annonce: Annonce
  private readonly barreDeBoss: BarreDeBoss
  private readonly indicateurs: Indicateurs
  /** L'indicateur d'esquive au-dessus du perso joué. */
  private readonly sonAlerte: Alertes
  /** Le boss qui attend après la scène du toit, et comment se mettre dans la peau de celui qui l'affronte. Null tant qu'on ne les a pas reçus. */
  private adversaire: { boss: NonNullable<FicheDePerso['boss']>; moule: Moule; incarnerLeHeros: () => Promise<void> } | null = null
  /** Le boss à l'image, pendant son combat. */
  private images: ImagesDeBoss | null = null
  private readonly repere: Repere
  private readonly aPresser: ToucheAFaire
  private readonly marque: MarqueDeCible
  /** Le plan du quartier, à ouvrir. Null dans une ville qui n'a pas de rues. */
  readonly carte: Carte | null
  private enJeu: Incarnation
  readonly page: HTMLElement
  private readonly calme: boolean
  private readonly horloge = new Horloge()
  private temps = 0
  /** Celui qui attend le perso joué à l'entrée de la ville, et de quoi jouer leur scène. Null tant que leurs modèles se chargent. */
  private invite: { rendezVous: RendezVous; distribution: Distribution; gestes: Mouvements } | null = null
  private enCours: Scene | null = null
  /** La scène du toit, une fois ses mouvements chargés, et la touche à montrer quand on peut la lancer. */
  private duel: { distribution: Distribution; gestes: Mouvements; decor: DecorDuDuel } | null = null
  private defi: AFaire | null = null
  private readonly arrivee = new Arrivee()
  /** La scène du toit, montée d'avance : un morceau par image tant qu'elle n'est pas prête. */
  private prochain: { scene: Duel; prete: boolean } | null = null
  /** La mue, qui se joue à la fin de la seconde phase du boss : montée pendant qu'on le combat. */
  private mue: { scene: Duel; prete: boolean } | null = null
  /** Ce qu'on annoncera quand elle sera finie. */
  private apresLaMue: Evenement | null = null
  /** La scène du final, montée d'avance comme la mue. */
  private final: { scene: Duel; voitures: VoituresDuFinal; prete: boolean } | null = null
  /** Sa fuite, qui enchaîne sur le final : montée après lui. */
  private fuite: { scene: Duel; prete: boolean } | null = null
  /** Elle vient d'être montée : la carte graphique doit tout recevoir avant qu'on la lance. */
  private aChauffer = false
  /** La scène a pris l'image : le perso joué est caché. */
  private cachee = false

  /** `page` : là où chaque perso écrit son HUD. */
  constructor(
    { toile, page }: { toile: HTMLCanvasElement; page: HTMLElement },
    ville: Ville,
    readonly reglages: Reglages,
    { perso, mannequin, ennemi, pnj, chat }: { perso: Pret; mannequin: Moule; ennemi: Moule; pnj: Moule; chat: Moule },
    options: { legere: boolean; calme: boolean },
  ) {
    this.page = page
    this.calme = options.calme
    this.jeu = new Jeu(ville, reglages, new Pouvoirs())
    this.camera = new Camera(this.jeu.terrain)
    this.rendu = new Rendu(toile, ville, options.legere ? 'legere' : 'haute')
    this.mannequins = new Mannequins(this.rendu.ouvrir(), { encre: mannequin, ennemi }, this.jeu.adversaires.mannequins.map(({ depart }) => depart), this.jeu.terrain)
    this.rue = this.jeu.rue && new RueAnimee(this.rendu.ouvrir(), { pnj, chat }, this.jeu.rue)
    this.rames = this.jeu.metro && new Rames(this.rendu.ouvrir(), this.jeu.metro)
    this.objets = this.jeu.physique && new ObjetsLibres(this.rendu.ouvrir(), this.jeu.physique)
    this.barreDeVie = new BarreDeVie(page)
    this.annonce = new Annonce(page)
    this.barreDeBoss = new BarreDeBoss(page)
    this.indicateurs = new Indicateurs(this.rendu.ouvrir())
    this.sonAlerte = new Alertes(this.rendu.ouvrir())
    this.repere = new Repere(page)
    this.aPresser = new ToucheAFaire(page)
    this.marque = new MarqueDeCible(page)
    this.carte = this.jeu.rue && new Carte(page, this.jeu.rue)
    this.enJeu = new Incarnation(perso, this)
  }

  /** Le perso en jeu, avec tout ce qui est à lui. */
  get perso(): Incarnation {
    return this.enJeu
  }

  get vue(): Vue {
    return this.enJeu.presence.parties.vue
  }

  /** Ce que ses effets calculés font, pour l'aide à l'écran. Null : elle est éteinte. */
  temoins(): Map<string, Temoin> | null {
    const { temoins } = this.enJeu.presence.parties.gestes
    temoins.actif = this.reglages.perso.aide === 1
    if (!temoins.actif) return null
    const { tombent } = this.mannequins
    temoins.dire('Ragdoll', tombent, `${tombent}`)
    return temoins.tous
  }

  /** Un autre perso prend sa place, là où il est. Tout ce qu'avait le précédent disparaît avec lui. */
  incarner(perso: Pret): void {
    this.enJeu.fermer()
    this.mesures.oublier()
    this.enJeu = new Incarnation(perso, this)
  }

  donnerRendezVous(distribution: Distribution, gestes: Mouvements): void {
    this.invite = { rendezVous: new RendezVous(this.rendu.ouvrir(), distribution.lui, gestes), distribution, gestes }
  }

  donnerBoss(boss: NonNullable<FicheDePerso['boss']>, moule: Moule, incarnerLeHeros: () => Promise<void>): void {
    this.adversaire = { boss, moule, incarnerLeHeros }
  }

  /** La scène finie, on l'affronte : dans la peau de celui qui lui tient tête, sur le toit fermé. */
  async affronter(): Promise<void> {
    const { adversaire, jeu } = this
    if (!adversaire) return
    await adversaire.incarnerLeHeros()
    this.quitterLeBoss()
    jeu.defier(adversaire.boss.combat)
    this.montrerSesImages()
    this.prevoirLaMue()
    this.prevoirLeFinal()
    this.prevoirLaFuite()
  }

  private montrerSesImages(): void {
    const { adversaire, jeu } = this
    if (!adversaire) return
    this.images = adversaire.boss.images(
      { loge: this.rendu.ouvrir(), terrain: jeu.terrain, son: this.son, secouer: (force) => this.camera.secouer(force) },
      adversaire.moule,
    )
    this.indicateurs.border(adversaire.boss.combat.arene)
  }

  private prevoirLaMue(): void {
    if (!this.duel) return
    this.mue?.scene.fermer()
    const { distribution, gestes } = this.duel
    this.mue = { scene: new Duel(this.rendu.ouvrir(), distribution, gestes, this.jeu.terrain, this.son, new Bruits(this.son), null, MUE), prete: false }
  }

  private prevoirLeFinal(): void {
    if (!this.duel) return
    this.final?.scene.fermer()
    const { distribution, gestes, decor } = this.duel
    const voitures = new VoituresDuFinal(decor)
    this.final = { scene: new Duel(this.rendu.ouvrir(), distribution, gestes, this.jeu.terrain, this.son, new Bruits(this.son), null, FINAL, voitures), voitures, prete: false }
  }

  private prevoirLaFuite(): void {
    if (!this.duel) return
    this.fuite?.scene.fermer()
    const { distribution, gestes } = this.duel
    this.fuite = { scene: new Duel(this.rendu.ouvrir(), distribution, gestes, this.jeu.terrain, this.son, new Bruits(this.son), null, FUITE, new PriseDeLaFuite()), prete: false }
  }

  /** Il s'enfuit : faux s'il n'y a rien à jouer. `suite` : le final réussi, qu'elle continue sans noir. */
  private fuir(suite?: Duel): boolean {
    if (!this.jeu.boss || !this.fuite) return false
    this.fuite.scene.commencer(suite)
    this.enCours = this.fuite.scene
    return true
  }

  /** Le final réussi, la fuite prend sa suite dans la même prise. */
  private enchainerLaFuite(dt: number): void {
    const final = this.final!.scene
    this.final = null
    this.fuir(final)
    final.fermer()
    this.fuite!.scene.avancer(dt, this.camera.oeil)
  }

  /** Il n'est plus là : le combat est gagné, et elle reprend devant la cage, là où la scène la laisse. */
  private finirLaFuite(scene: Duel): void {
    const { jeu, camera, vue, reglages } = this
    this.fuite = null
    const elle = scene.fin('elle')
    jeu.corps.placer(elle.x, elle.y, elle.z, 90)
    vue.retenir(jeu)
    vue.placer(jeu, 1)
    jeu.boss?.sEstEnfui(jeu)
    // Battu : revenir sur le toit ne relance plus la scène. Le combat se ferme avant qu'on ait pu le voir vaincu.
    this.arrivee.vaincu()
    camera.poser(vue, reglages)
  }

  /** La fin du combat de boss se joue : faux s'il n'y a rien à jouer. */
  private conclure(): boolean {
    const combat = this.jeu.boss
    if (this.enCours || !combat?.final || !this.final) return false
    this.final.voitures.choisir(combat.final.rangs, combat.jetees)
    this.final.scene.commencer()
    this.enCours = this.final.scene
    return true
  }

  /** La scène du final finie, le combat reprend : chacun là où elle l'a laissé. */
  private finirLeFinal(scene: Duel): void {
    const { jeu, camera, vue, reglages } = this
    this.final = null
    const combat = jeu.boss
    if (!combat) return
    this.montrerSesImages()
    this.reprendreApresLeFinal(scene)
    const lui = scene.fin('lui')
    combat.boss.poserLa(lui.x, lui.y, lui.z, 90)
    combat.conclureLeFinal(jeu, !scene.rate)
    camera.poser(vue, reglages)
    this.prevoirLeFinal()
  }

  /** Elle reprend là où le final la laisse, face à lui : la vue s'y met avant que le noir se lève. */
  private reprendreApresLeFinal(scene: Duel): void {
    const { jeu, vue } = this
    const elle = scene.fin('elle')
    jeu.corps.placer(elle.x, elle.y, elle.z, -90)
    vue.retenir(jeu)
    vue.placer(jeu, 1)
  }

  /** Une touche pendant la scène qui se joue. Vrai si elle comptait. */
  presserDansLaScene(): boolean {
    return this.enCours instanceof Duel && this.enCours.presser()
  }

  /** Il se replie : la mue commence. Faux s'il n'y a rien à jouer. */
  muer(): boolean {
    if (this.enCours || !this.mue) return false
    this.mue.scene.commencer()
    this.enCours = this.mue.scene
    return true
  }

  private quitterLeBoss(): void {
    this.images?.fermer()
    this.images = null
    this.indicateurs.effacer()
  }

  donnerDuel(distribution: Distribution, gestes: Mouvements): void {
    this.duel = { distribution, gestes, decor: new DecorDuDuel(this.rendu.ouvrir(), (ruinee) => this.jeu.terrain.oter(MUR_DE_LA_CAGE, ruinee)) }
    this.prevoirLeDuel()
  }

  /** La prochaine fois qu'on la lancera, tout sera déjà là. */
  private prevoirLeDuel(): void {
    if (!this.duel) return
    const { distribution, gestes, decor } = this.duel
    this.prochain = { scene: new Duel(this.rendu.ouvrir(), distribution, gestes, this.jeu.terrain, this.son, new Bruits(this.son), decor), prete: false }
  }

  /** Un morceau de plus. Au dernier, la carte graphique compile ses nuanceurs sans arrêter l'image, puis reçoit le reste. */
  private monterLeDuel(): void {
    // Le duel d'abord ; pendant le combat du boss, c'est la mue.
    const boss = this.mue && !this.mue.prete ? this.mue : this.final && !this.final.prete ? this.final : this.fuite
    const prochain = this.jeu.boss ? boss : this.prochain
    if (!prochain || prochain.prete || !prochain.scene.monter()) return
    prochain.prete = true
    void this.rendu.preparer(this.camera.oeil).then(() => (this.aChauffer = true))
  }

  /** Joue cette scène, sans personne à qui parler ni endroit où aller : pour l'éditeur de films. */
  projeter(scene: Scene): void {
    this.enCours = scene
  }

  /** La cinématique qui se joue, s'il y en a une. */
  get scene(): Scene | null {
    return this.enCours
  }

  private lancerLeDuel(): void {
    if (!this.prochain) return
    this.prochain.scene.commencer()
    this.enCours = this.prochain.scene
    this.prochain = null
    this.aPresser.montrer(null, this.camera.oeil, 'clavier')
    this.marque.montrer(null, this.camera.oeil)
  }

  /** Il est devant celui qui l'attend et lui parle, ou sur le toit du parking : la scène commence. Faux s'il n'y a rien à lancer. */
  parler(): boolean {
    const { invite, defi, prochain } = this
    if (this.enCours) return false
    if (invite?.rendezVous.proche) this.enCours = new Cinematique(this.rendu.ouvrir(), invite.distribution, invite.gestes, new Bruits(this.son))
    else if (prochain && defi) this.lancerLeDuel()
    else return false
    this.aPresser.montrer(null, this.camera.oeil, 'clavier')
    this.marque.montrer(null, this.camera.oeil)
    return true
  }

  /** `nettete` : pixels calculés par pixel de la page. */
  redimensionner(largeur: number, hauteur: number, nettete: number): void {
    this.rendu.redimensionner(largeur, hauteur, nettete)
    this.camera.oeil.aspect = largeur / hauteur
  }

  /** Fait vivre une image. `dt` : temps écoulé depuis la précédente, en secondes. */
  avancer(dt: number, demande: Demande): void {
    if (this.enCours && this.jouerLaScene(dt, demande.enMain ?? 'clavier')) return
    const { jeu, camera, mannequins, reglages, mesures, vue, enJeu: { presence, touches, hud } } = this
    const dtJeu = (dt * presence.rythme(dt) * reglages.temps.vitesse) / 100

    camera.regarder(demande.lacet, demande.tangage)
    this.suivreLaVoiture(dt)
    const devantX = Math.sin(camera.lacet)
    const devantZ = Math.cos(camera.lacet)
    jeu.diriger(devantX * demande.y - devantZ * demande.x, devantZ * demande.y + devantX * demande.x)
    jeu.regarder(camera.lacet, camera.hausse)
    for (const { action } of touches) if (action !== undefined) jeu.garder(action, demande.gardees.has(action))

    const part = this.horloge.avancer(dtJeu, () => {
      vue.retenir(jeu)
      jeu.pas()
      mesures.suivre(jeu)
    })
    vue.placer(jeu, part)

    for (const evenement of jeu.relever()) {
      if (evenement.nom === 'retour') {
        vue.retenir(jeu)
        vue.placer(jeu, 1)
        camera.poser(vue, reglages)
        mesures.oublier()
        mannequins.effacer()
        this.sonAlerte.effacer()
      }
      presence.reagir(evenement)
      // La seconde phase finie, il mue : l'annonce attendra la fin de la scène.
      const mue = deLaBase(evenement) && evenement.nom === 'boss phase' && evenement.phase === 2 && this.muer()
      if (mue) this.apresLaMue = evenement
      if (deLaBase(evenement) && evenement.nom === 'boss final' && evenement.quoi === 'commence') this.conclure()
      // Fini à la main, après un final manqué : il s'enfuit quand même à l'image.
      const fuit = deLaBase(evenement) && evenement.nom === 'boss phase' && evenement.derniere && this.fuir()
      if (deLaBase(evenement)) {
        this.bruitsDeRue.reagir(evenement, camera.oeil)
        if (!mue && !fuit) this.annonce.reagir(evenement)
        this.barreDeBoss.reagir(evenement)
      }
      hud?.reagir(evenement)
    }

    this.rendu.eclats.eteindre()
    presence.bouger(dtJeu)
    mannequins.ragdolls = reglages.adversaires.chute === 0
    mannequins.frappeurs = FRAPPENT.map((nom) => presence.parties.corps.os(nom))
    mannequins.avancer(vue, (n) => presence.cache(n), dtJeu)
    this.montrerLeBoss(dt, dtJeu)
    this.sonAlerte.avancer([vue.alerte], () => presence.parties.corps.os('tete'), dtJeu)
    this.rue?.avancer(vue, presence.parties.corps, mannequins, camera.oeil.position, part, dtJeu)
    this.rames?.placer(camera.oeil.position, part)
    this.objets?.placer(camera.oeil.position, part)
    const { poussiere, bruits } = presence.parties
    poussiere.mouille = bruits.mouille = this.rendu.nuitTombee > 0.5 && averse(reglages.ambiance) > 0 && vue.y > SOUS_TERRE
    presence.suivre(dtJeu, dt)
    camera.cadrer(dt)
    camera.auLarge = jeu.boss !== null
    camera.enVue = jeu.pouvoirs.garderEnVue(jeu)
    camera.avancer(vue, reglages, presence.parties.consignes, dtJeu)
    this.couvrirLeCiel(dt)
    presence.filmer(jeu.ordres.force > 0 || demande.lacet !== 0 || demande.tangage !== 0, dt)
    hud?.montrer(dt)
    this.barreDeVie.montrer(jeu.vie, dt)
    this.repere.montrer(jeu.rue?.eveillee ? (jeu.rue.hasards.enCours?.repere ?? null) : null, camera.oeil, vue)
    const rendezVous = this.invite?.rendezVous
    if (rendezVous) {
      rendezVous.present = this.enJeu.pret.qui === RENDEZ_VOUS.rejoint
      rendezVous.avancer(vue, camera.oeil.position, dtJeu)
    }
    this.marque.montrer(jeu.pouvoirs.vise(jeu), camera.oeil)
    this.monterLeDuel()
    this.defi = jeu.boss ? null : this.prochain && defier(vue)
    this.aPresser.montrer(jeu.pouvoirs.aPresser(jeu) ?? rendezVous?.aPresser ?? this.defi, camera.oeil, demande.enMain ?? 'clavier')
    // Entré dans la boîte du toit, en vol ou à pied : la scène part toute seule.
    const arene = this.adversaire?.boss.combat.arene
    if (jeu.boss && jeu.boss.depuisLaFin !== null) this.arrivee.vaincu()
    if (this.prochain && arene && this.arrivee.franchie(jeu.corps, arene) && !jeu.boss) this.lancerLeDuel()
    if (this.rue) this.bruitsDeRue.suivre(this.jeu.rue!, camera.oeil, this.rendu.nuitTombee, averse(reglages.ambiance))
    if (this.jeu.metro) this.bruitsDeRue.gronder(this.jeu.metro, camera.oeil)
    const { x, y, z } = camera.oeil.position
    this.rendu.abri = lisser(this.rendu.abri, this.jeu.terrain.plafond(x, z, 0, y) < y + TOIT ? 1 : 0, 6, dt)
    this.temps += dtJeu
  }


  /** Il lance une voiture : le regard se tourne vers elle, pour qu'on la voie venir. */
  private suivreLaVoiture(dt: number): void {
    const voiture = this.jeu.boss?.voiture
    if (!voiture || voiture.etat === 'renvoyee') return
    const { corps } = this.jeu
    const ecart = angleCourt(Math.atan2(voiture.ou.x - corps.x, voiture.ou.z - corps.z) - this.camera.lacet)
    this.camera.regarder(ecart * Math.min(1, dt * 7), 0)
  }

  /** La pluie d'encre et les éclairs de son dernier combat. */
  private couvrirLeCiel(dt: number): void {
    const combat = this.jeu.boss
    const { rendu } = this
    const orage = lisser(rendu.orage || 0, combat?.orage ? 1 : 0, 1.5, dt)
    rendu.orage = orage < 0.01 ? 0 : orage
    const t = combat?.orage ? combat.foudre : Infinity
    // Deux battements, puis il s'éteint.
    rendu.eclair = t < 0.08 ? 1 : t < 0.14 ? 0.15 : t < 0.4 ? 0.8 * (1 - (t - 0.14) / 0.26) : 0
  }

  /** Le boss, ses grandes attaques au sol et sa vie. Le combat quitté, tout s'en va avec. */
  private montrerLeBoss(dt: number, dtJeu: number): void {
    const { boss: combat, adversaires } = this.jeu
    this.barreDeBoss.montrer(combat, dt)
    this.duel?.decor.suivre(combat?.jetees ?? AUCUNE, combat?.enLAir ?? [])
    if (!combat) {
      if (this.images) this.quitterLeBoss()
      return
    }
    const lui = this.vue.mannequins[adversaires.mannequins.indexOf(combat.boss)]
    if (lui) this.images?.avancer(combat, lui, this.camera.oeil, dtJeu, (os) => OS.setFromMatrixPosition(this.enJeu.presence.parties.corps.os(os).matrixWorld).clone())
    const { boss } = combat
    this.indicateurs.avancer(combat.dangers, boss.ouvert && boss.debout ? boss : null, dtJeu)
  }

  /** Fait vivre une image de la scène. Faux quand le jeu reprend. */
  private jouerLaScene(dt: number, enMain: Demande['enMain'] & string): boolean {
    const scene = this.enCours!
    const { jeu, camera, mannequins, reglages, vue, enJeu: { presence } } = this
    this.rendu.eclats.eteindre()
    scene.avancer(dt, camera.oeil)
    if (scene === this.final?.scene && !this.final.scene.rate && this.final.scene.instant >= FINAL.FIN && this.fuite) {
      this.enchainerLaFuite(dt)
      return true
    }
    // Une scène où l'on appuie : la même petite touche qu'en jeu.
    const attend = scene instanceof Duel ? scene.attend : null
    this.aPresser.montrer(attend && { ...attend.ou, manette: 3, clavier: 'F', reste: attend.reste }, camera.oeil, enMain)
    if (scene.tourne) {
      if (!this.cachee) {
        this.cachee = true
        presence.reagir({ nom: 'retour' })
        presence.montrer(false)
        this.invite?.rendezVous.cacher()
        this.sonAlerte.effacer()
        this.repere.montrer(null, camera.oeil, vue)
        // La scène a ses propres acteurs : le boss du combat et ses marques s'en vont.
        this.quitterLeBoss()
        this.rendu.orage = this.rendu.eclair = 0
      }
      // Le jeu attend, la ville non.
      const part = this.horloge.avancer(dt, () => jeu.rue?.animer(jeu, PAS))
      this.rue?.avancer(vue, presence.parties.corps, mannequins, camera.oeil.position, part, dt)
      this.rames?.placer(camera.oeil.position, 1)
      if (this.rue) this.bruitsDeRue.suivre(jeu.rue!, camera.oeil, this.rendu.nuitTombee, averse(reglages.ambiance))
      this.rendu.abri = lisser(this.rendu.abri, 0, 6, dt)
      this.temps += dt
      if (scene === this.mue?.scene) this.remplirSaBarre(this.mue.scene.instant)
      return true
    }
    if (this.cachee) {
      this.cachee = false
      presence.montrer(true)
      if (scene === this.final?.scene) this.reprendreApresLeFinal(this.final.scene)
      camera.poser(vue, reglages)
    }
    if (!scene.finie) return !scene.commencee
    scene.fermer()
    this.enCours = null
    if (scene === this.mue?.scene) this.finirLaMue()
    else if (scene === this.final?.scene) this.finirLeFinal(this.final.scene)
    else if (scene === this.fuite?.scene) this.finirLaFuite(this.fuite.scene)
    else if (scene instanceof Duel) {
      this.prevoirLeDuel()
      void this.affronter()
    }
    return false
  }

  /** Il reprend toutes ses forces : sa barre remonte pendant qu'il se dresse. */
  private remplirSaBarre(t: number): void {
    const [de, a] = MUE.BARRE
    const u = Math.min(1, Math.max(0, (t - de) / (a - de)))
    this.barreDeBoss.remplir(t < de || t > a + 0.5 ? null : u * u * (3 - 2 * u), this.jeu.boss?.definition.nom ?? '')
  }

  /** La mue finie, la dernière phase commence, chacun là où la scène l'a laissé. */
  private finirLaMue(): void {
    const { jeu, camera, vue, reglages } = this
    this.mue = null
    this.barreDeBoss.remplir(null, '')
    // S'il n'a pas de phase après celle-ci, il est en train de partir.
    if (jeu.boss && jeu.boss.depuisLaFin === null) {
      jeu.boss.apresLaScene(MUE.ARENE.x - 4, MUE.ARENE.z, 90)
      this.montrerSesImages()
    } else jeu.quitterLeBoss()
    jeu.corps.placer(MUE.ARENE.x + 4.6, MUE.ARENE.y, MUE.ARENE.z, -90)
    vue.retenir(jeu)
    vue.placer(jeu, 1)
    camera.poser(vue, reglages)
    if (this.apresLaMue) this.annonce.reagir(this.apresLaMue)
    this.apresLaMue = null
  }

  /** Prépare tout ce que l'image pourra montrer. À appeler une fois, avant la première. */
  chauffer(): void {
    this.rendu.chauffer(this.camera.oeil, this.sujet, this.reglages)
  }

  private get sujet(): Sujet {
    const { presence } = this.enJeu
    if (this.enCours?.tourne) return { place: this.enCours.milieu, scene: true, sol: this.solSous, eclair: this.calme ? JAMAIS : (this.enCours.eclair ?? JAMAIS) }
    return { place: presence.parties.corps.place.position, sol: this.solSous, eclair: this.calme ? JAMAIS : presence.eclair }
  }

  /** Le sol sous les pieds, pour ceux que la pluie fait se refléter. */
  private readonly solSous = (x: number, z: number, sous: number) => this.jeu.terrain.sol(x, z, 0, sous)

  dessiner(): void {
    // Ici, pour que l'image d'après efface aussitôt celle qui montre tout.
    if (this.aChauffer && !this.enCours) {
      this.aChauffer = false
      this.chauffer()
    }
    this.rendu.phares = [...(this.rue?.phares ?? []), ...(this.rames?.phares ?? [])]
    this.rendu.dessiner(this.camera.oeil, this.sujet, this.reglages, this.temps)
  }
}
