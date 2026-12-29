/**
 * Les scènes que l'éditeur sait ouvrir. La balade est un film en données : tout s'y change. Les quatre du toit sont écrites
 * en partitions : on les regarde, on tourne autour, et on retouche les poses ; le reste se lit sans se changer.
 */
import { LISSAGE, raccorder } from '../../src/cinematique/duel/enchainement'
import * as THREE from 'three'
import type { Mouvements } from '../../src/affichage/moule'
import type { Acteur } from '../../src/cinematique/acteur'
import { BALADE } from '../../src/cinematique/balade'
import { DecorDuDuel } from '../../src/cinematique/duel/decor'
import { type Distribution, Duel, placer, type Supplement } from '../../src/cinematique/duel/duel'
import * as DUEL from '../../src/cinematique/duel/partition'
import type { Partition } from '../../src/cinematique/duel/partition'
import type { AncreDePrise, Film, Prise, Qui } from '../../src/cinematique/film/format'
import type { Etat, Vue } from '../../src/cinematique/film/jouer'
import * as FINAL from '../../src/cinematique/final/partition'
import { VoituresDuFinal } from '../../src/cinematique/final/voitures'
import { PriseDeLaFuite } from '../../src/cinematique/fuite/camera'
import * as FUITE from '../../src/cinematique/fuite/partition'
import * as MUE from '../../src/cinematique/mue/partition'
import type { Scene } from '../../src/cinematique/scene'
import type { Partie } from '../../src/partie'
import { Bruits } from '../../src/son/bruits'
import { COURT, type Element, NOMS, type Piste } from './pistes'
import { prisesDuCode } from './prises'

/** Ce que l'éditeur demande à une scène, quelle que soit la façon dont elle est écrite. */
export interface Jouee extends Scene {
  film: Film
  arretee: boolean
  cameraLibre: boolean
  sansVoiles: boolean
  /** D'où le film la regarde à la dernière image, même quand la caméra est libre. */
  readonly vue: Vue | null
  readonly instant: number
  readonly allure: number
  readonly acteurs: Record<Qui, Acteur>
  /** Montre cet instant. */
  caler(t: number): void
}

export interface FicheDeScene {
  readonly id: string
  readonly titre: string
  /** La partition d'une scène du toit ; absente, c'est un film en données, où tout se change. */
  readonly partition?: Partition
  /** Ce qu'elle fait vivre en plus des deux acteurs. */
  supplement?(decor: DecorDuDuel): Supplement
}

export const SCENES: readonly FicheDeScene[] = [
  { id: 'balade', titre: 'La balade dans la rue' },
  { id: 'duel', titre: 'Le duel sur le toit', partition: DUEL },
  { id: 'mue', titre: 'La mue', partition: MUE },
  {
    id: 'final',
    titre: 'Le final aux voitures',
    partition: FINAL,
    supplement(decor) {
      const voitures = new VoituresDuFinal(decor)
      // Trois garées que le jeu prend souvent, et que le premier plan cadre bien.
      const rangs = [1, 6, 5]
      voitures.choisir(rangs, new Set())
      return voitures
    },
  },
  { id: 'fuite', titre: 'La fuite', partition: FUITE, supplement: () => new PriseDeLaFuite() },
]

/** La fiche d'une scène du toit, dans la forme que l'éditeur lit : ses répliques et ses retouches. */
export function filmDe(fiche: FicheDeScene): Film {
  const P = fiche.partition
  if (!P) return BALADE
  const vide = () => ({ marche: 'Marche', decalage: 0, places: [] })
  return {
    titre: fiche.titre,
    duree: P.FIN,
    decors: [],
    acteurs: { lui: vide(), elle: vide() },
    repliques: P.REPLIQUES.map(({ a, duree, qui, texte }) => ({ a, duree, qui, texte })),
    gestes: [],
    regards: [],
    retouches: JSON.parse(JSON.stringify(P.RETOUCHES ?? [])) as Film['retouches'],
    camera: [],
    prises: P.PRISES?.length ? (JSON.parse(JSON.stringify(P.PRISES)) as Film['prises']) : prisesDuCode(P),
    lampes: [],
    fondus: [],
    ...(P.LISSAGES?.length ? { lissages: P.LISSAGES.map((l) => ({ ...l })) } : {}),
    ...(P.RACCORDS?.length ? { raccords: P.RACCORDS.map((r) => ({ ...r })) } : {}),
    ...(P.LIGNES && Object.keys(P.LIGNES).length ? { lignes: { ...P.LIGNES } } : {}),
  }
}

/** Les lignes d'une scène du toit : ce qu'elle fait jouer, à lire, et les poses retouchées, à changer. */
export function pistesDuToit(P: Partition, retouches: readonly Piste[]): Piste[] {
  const figee = (id: string, nom: string, elements: readonly (Element & { texte?: string })[], qui?: Qui): Piste => ({
    id,
    nom,
    type: 'fige',
    qui,
    liste: () => elements as Element[],
    tiroir: () => elements as Element[],
    texte: (e) => (e as { texte: string }).texte,
  })
  return [
    figee('repliques', 'Répliques', P.REPLIQUES.map(({ a, duree, qui, texte }) => ({ de: a, a: a + duree, texte: `${NOMS[qui]} : ${texte}` }) as unknown as Element)),
    ...(['lui', 'elle'] as const).map((qui): Piste => {
      // Les blocs restent les mêmes tant que les raccords ne changent pas : on les reconnaît quand on les a choisis.
      let [cle, blocs] = ['', [] as Element[]]
      const liste = (film: Film): Element[] => {
        const raccords = (film.raccords ?? []).filter((r) => r.qui === qui)
        const neuve = JSON.stringify(raccords)
        if (neuve !== cle || !blocs.length) {
          cle = neuve
          const jeux = raccorder(P.JEUX[qui], raccords)
          blocs = jeux.map((j, i) => {
            const raccord = !P.JEUX[qui].includes(j)
            return { de: j.t, a: jeux[i + 1]?.t ?? P.FIN, texte: `${raccord ? '✂ ' : ''}${COURT(j.anim)}`, qui, t: j.t, defaut: j.fondu ?? LISSAGE, ...(raccord ? { raccord: true } : {}) } as unknown as Element
          })
        }
        return blocs
      }
      return { ...figee(`jeux-${qui}`, `Animations · ${NOMS[qui]}`, [], qui), type: 'jeu', liste, tiroir: liste }
    }),
    ...(['lui', 'elle'] as const).map((qui) =>
      figee(`geste-${qui}`, `Gestes · ${NOMS[qui]}`, P.GESTES.filter((g) => g.qui === qui).map((g) => ({ de: g.a, a: g.a + g.duree, texte: COURT(g.nom) }) as unknown as Element), qui),
    ),
    ...retouches,
    { id: 'prises', nom: 'Caméra', type: 'prise', liste: (f) => f.prises ?? [], tiroir: (f) => (f.prises ??= []), texte: (e) => `${Math.round((e as Prise).champ)}°` },
  ]
}

/** Une scène du toit, jouée par le lecteur du jeu. Il ne sait pas revenir en arrière : pour ça, on la refait. */
export class SceneDuToit implements Jouee {
  private duel: Duel | null = null
  private contenu: Film
  /** Les lissages et les raccords que le duel en cours a joués. */
  private lissages = ''
  arretee = false
  cameraLibre = false
  sansVoiles = false
  vue: Vue | null = null
  readonly allure = 1
  private readonly P: Partition
  private duCode: string | undefined

  constructor(
    private readonly fiche: FicheDeScene,
    film: Film,
    private readonly partie: Partie,
    private readonly distribution: Distribution,
    private readonly gestes: Mouvements,
    private readonly decor: DecorDuDuel,
    private readonly cadre: HTMLElement,
  ) {
    this.P = fiche.partition!
    this.contenu = film
    const montage = decor.monter()
    while (!montage.next().done);
    this.refaire()
  }

  get film(): Film {
    return this.contenu
  }

  set film(film: Film) {
    this.contenu = film
    this.duel!.retouches = film.retouches
    this.duel!.lissages = film.lissages ?? []
    this.duel!.prises = this.retouchees() ?? null
  }

  /** Les caméras du film, si elles ne sont plus celles écrites dans la scène : sinon le lecteur filme comme avant. */
  private retouchees(): Film['prises'] | null {
    const { prises } = this.contenu
    this.duCode ??= JSON.stringify(prisesDuCode(this.fiche.partition!))
    return prises?.length && JSON.stringify(prises) !== this.duCode ? prises : null
  }

  /** Où est ce qu'une caméra suit, à cet instant. */
  ancre(nom: AncreDePrise, t: number): THREE.Vector3 {
    return this.duel!.ancre(nom, t)
  }

  /** Ce qui oblige à rejouer la scène depuis le début quand ça change. */
  private passages(): string {
    return JSON.stringify([this.contenu.lissages ?? [], this.contenu.raccords ?? []])
  }

  private refaire(): void {
    this.duel?.fermer()
    const { partie, distribution, gestes, decor, fiche } = this
    // Le duel casse le toit ; les scènes d'après le trouvent cassé.
    const { raccords = [] } = this.contenu
    const coupe = (qui: Qui) => raccorder(this.P.JEUX[qui], raccords.filter((r) => r.qui === qui))
    // Ceux du film remplacent ceux que la partition tient de son fichier : le lecteur ne doit pas les poser deux fois.
    const P = { ...this.P, RACCORDS: [], JEUX: raccords.length ? { lui: coupe('lui'), elle: coupe('elle') } : this.P.JEUX }
    const duel = new Duel(partie.rendu.ouvrir(), distribution, gestes, partie.jeu.terrain, partie.son, new Bruits(partie.son), fiche.partition === DUEL ? decor : null, P, fiche.supplement?.(decor) ?? null)
    if (fiche.partition === DUEL) decor.reparer()
    else decor.ruiner()
    duel.retouches = this.contenu.retouches
    duel.lissages = this.contenu.lissages ?? []
    duel.prises = this.retouchees() ?? null
    this.lissages = this.passages()
    duel.dans = this.cadre
    duel.commencer()
    this.duel = duel
  }

  get acteurs(): Record<Qui, Acteur> {
    return this.duel!.acteurs
  }
  get instant(): number {
    return this.duel!.instant
  }
  get tourne(): boolean {
    return this.duel!.tourne
  }
  get commencee(): boolean {
    return this.duel!.commencee
  }
  get finie(): boolean {
    return this.duel!.finie
  }
  get milieu(): THREE.Vector3 {
    return this.duel!.milieu
  }
  get eclair() {
    return this.duel!.eclair
  }

  passer(): void {
    this.duel!.passer()
  }

  sauter(t: number): void {
    this.caler(t)
  }

  caler(t: number): void {
    if (t < this.instant - 1e-6 || this.passages() !== this.lissages) this.refaire()
    this.duel!.sauter(t)
    this.avancer(0, this.partie.camera.oeil)
  }

  avancer(dt: number, oeil: THREE.PerspectiveCamera): void {
    const duel = this.duel!
    // Ici personne n'appuie : les appuis passent tout seuls.
    if (duel.attend) duel.presser()
    duel.avancer(this.arretee ? 0 : dt, oeil)
    this.cadre.classList.toggle('sans-voiles', this.sansVoiles)
    this.vue = { oeil: oeil.position.toArray(), vise: duel.vise.toArray(), champ: oeil.fov }
  }

  fermer(): void {
    this.duel?.fermer()
    this.duel = null
    this.cadre.classList.remove('sans-voiles')
  }

  /** Où ils sont à cet instant, d'après la partition. */
  ou(t: number): Record<Qui, Etat> {
    const ou = new THREE.Vector3()
    const un = (qui: Qui): Etat => {
      const { cap } = placer(this.P.ARENE, this.P.CHEMINS[qui], t, ou)
      return { x: ou.x, y: ou.y, z: ou.z, cap, posture: 'debout', chemin: 0 }
    }
    return { lui: un('lui'), elle: un('elle') }
  }
}
