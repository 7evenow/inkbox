import { Camera } from './affichage/camera'
import { Mannequins } from './affichage/mannequins'
import type { Moule } from './affichage/moule'
import { Rendu, sansEclair, type Sujet } from './affichage/rendu'
import { ObjetsLibres } from './affichage/objets-libres'
import { Rames } from './affichage/rames'
import { RueAnimee } from './affichage/rue/rue'
import type { Vue } from './affichage/vue'
import type { Demande } from './commandes/commandes'
import { lisser } from './commun/maths'
import { Incarnation } from './incarnation'
import { Annonce } from './interface/annonce'
import { Carte } from './interface/carte'
import { Repere } from './interface/repere'
import { ToucheAFaire } from './interface/touche'
import { BarreDeVie } from './interface/barre-de-vie'
import type { Pret } from './persos/troupe'
import type { Reglages } from './reglages'
import { deLaBase } from './simulation/evenements'
import { Horloge } from './simulation/horloge'
import { Jeu } from './simulation/jeu'
import { Mesures } from './simulation/mesures'
import { Pouvoirs } from './simulation/pouvoirs'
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
  private readonly repere: Repere
  private readonly aPresser: ToucheAFaire
  /** Le plan du quartier, à ouvrir. Null dans une ville qui n'a pas de rues. */
  readonly carte: Carte | null
  private enJeu: Incarnation
  readonly page: HTMLElement
  private readonly calme: boolean
  private readonly horloge = new Horloge()
  private temps = 0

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
    this.mannequins = new Mannequins(this.rendu.ouvrir(), { encre: mannequin, ennemi }, this.jeu.adversaires.mannequins.map(({ depart }) => depart))
    this.rue = this.jeu.rue && new RueAnimee(this.rendu.ouvrir(), { pnj, chat }, this.jeu.rue)
    this.rames = this.jeu.metro && new Rames(this.rendu.ouvrir(), this.jeu.metro)
    this.objets = this.jeu.physique && new ObjetsLibres(this.rendu.ouvrir(), this.jeu.physique)
    this.barreDeVie = new BarreDeVie(page)
    this.annonce = new Annonce(page)
    this.repere = new Repere(page)
    this.aPresser = new ToucheAFaire(page)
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

  /** Un autre perso prend sa place, là où il est. Tout ce qu'avait le précédent disparaît avec lui. */
  incarner(perso: Pret): void {
    this.enJeu.fermer()
    this.mesures.oublier()
    this.enJeu = new Incarnation(perso, this)
  }

  /** `nettete` : pixels calculés par pixel de la page. */
  redimensionner(largeur: number, hauteur: number, nettete: number): void {
    this.rendu.redimensionner(largeur, hauteur, nettete)
    this.camera.oeil.aspect = largeur / hauteur
  }

  /** Fait vivre une image. `dt` : temps écoulé depuis la précédente, en secondes. */
  avancer(dt: number, demande: Demande): void {
    const { jeu, camera, mannequins, reglages, mesures, vue, enJeu: { presence, touches, hud } } = this
    const dtJeu = (dt * presence.rythme(dt) * reglages.temps.vitesse) / 100

    camera.regarder(demande.lacet, demande.tangage)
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
      }
      presence.reagir(evenement)
      if (deLaBase(evenement)) {
        this.bruitsDeRue.reagir(evenement, camera.oeil)
        this.annonce.reagir(evenement)
      }
      hud?.reagir(evenement)
    }

    this.rendu.eclats.eteindre()
    presence.bouger(dtJeu)
    mannequins.avancer(vue, (n) => presence.cache(n), dtJeu)
    this.rue?.avancer(vue, presence.parties.corps, mannequins, camera.oeil.position, part, dtJeu)
    this.rames?.placer(camera.oeil.position, part)
    this.objets?.placer(camera.oeil.position, part)
    const { poussiere, bruits } = presence.parties
    poussiere.mouille = bruits.mouille = this.rendu.nuitTombee > 0.5 && reglages.ambiance.pluie > 0 && vue.y > SOUS_TERRE
    presence.suivre(dtJeu, dt)
    camera.cadrer(dt)
    camera.avancer(vue, reglages, presence.parties.consignes, dtJeu)
    presence.filmer(jeu.ordres.force > 0 || demande.lacet !== 0 || demande.tangage !== 0, dt)
    hud?.montrer(dt)
    this.barreDeVie.montrer(jeu.vie, dt)
    this.repere.montrer(jeu.rue?.eveillee ? (jeu.rue.hasards.enCours?.repere ?? null) : null, camera.oeil, vue)
    this.aPresser.montrer(jeu.pouvoirs.aPresser(jeu), camera.oeil, demande.enMain ?? 'clavier')
    if (this.rue) this.bruitsDeRue.suivre(this.jeu.rue!, camera.oeil, this.rendu.nuitTombee, reglages.ambiance.pluie)
    if (this.jeu.metro) this.bruitsDeRue.gronder(this.jeu.metro, camera.oeil)
    const { x, y, z } = camera.oeil.position
    this.rendu.abri = lisser(this.rendu.abri, this.jeu.terrain.plafond(x, z, 0, y) < y + TOIT ? 1 : 0, 6, dt)
    this.temps += dtJeu
  }

  /** Prépare tout ce que l'image pourra montrer. À appeler une fois, avant la première. */
  chauffer(): void {
    this.rendu.chauffer(this.camera.oeil, this.sujet, this.reglages)
  }

  private get sujet(): Sujet {
    const { presence } = this.enJeu
    return { place: presence.parties.corps.place.position, entoure: this.mannequins.entoure, eclair: this.calme ? JAMAIS : presence.eclair }
  }

  dessiner(): void {
    this.rendu.phares = [...(this.rue?.phares ?? []), ...(this.rames?.phares ?? [])]
    this.rendu.dessiner(this.camera.oeil, this.sujet, this.reglages, this.temps)
  }
}
