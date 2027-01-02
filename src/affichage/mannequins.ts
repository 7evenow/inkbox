import * as THREE from 'three'
import { borner, hasard, melanger, palier } from '../commun/maths'
import { habiller, recruter } from '../ennemis/garde-robe'
import * as VOYOU from '../ennemis/gestes'
import type { Reaction, Vol } from '../simulation/adversaires/effets'
import { FAUCHE, FENDU, OUVERT, PLAQUE, RELEVE, REVIENT, UN_TOUR } from '../simulation/adversaires/mannequin'
import { Animations, cote } from './animations'
import type { Terrain } from '../simulation/terrain'
import type { Arme, Mannequin as SaPlace } from '../ville/elements'
import { CorpsDeMannequin, CorpsDEnnemi } from './mannequin'
import { autourDuMilieu, Moities } from './moities'
import type { Moule } from './moule'
import type { Loge } from './loge'
import { Ragdoll } from './ragdoll'
import { devant, type Point, Regard, YEUX } from './regard'
import { Secousse } from './secousse'
import { Sillage } from './sillage'
import type { Vue, VueDeMannequin } from './vue'

/** Au-delà de cette distance, on ne les dessine plus, en mètres. */
const LOIN = 70
/** Au-delà de celle-ci, leur corps est plus simple. */
const SIMPLE = 16
/** Autour du milieu de son corps, rien de lui ne dépasse cette distance, en mètres. */
const AMPLE = 2.4
/** Ils se défont en encre en ce temps, en secondes. Achevé au milieu d'une scène, il éclate : c'est presque aussitôt. */
const [SE_DEFAIT, ECLATE] = [0.4, 0.09]
/** Il est entier à cette part de son retour : la suite, c'est lui qui se relève. */
const SE_REFORME = 0.6
/** Il remarque le perso à cette distance, en mètres. */
const REMARQUE = 12
/** Leur encre coule plus vite que sur ses manches. */
const COULE = 1.5
/** Ce que lui fait un coup, selon où il le prend. */
const REACTIONS: Readonly<Record<Reaction, string>> = {
  côté: 'Encaisse',
  visage: 'Encaisse visage',
  ventre: 'Encaisse ventre',
  tour: 'Encaisse tour',
  dessus: 'Encaisse dessus',
  secousse: 'Encaisse secousse',
  fort: 'Encaisse fort',
}
/** Ses réactions et ses relevés dessinés : pris de face, dans le dos, de côté. Leur première image est déjà le choc. */
const [DE_FACE, DE_DOS, DE_COTE] = ['Touche devant', 'Touche derriere', 'Touche cote'] as const
const [DU_DOS, DU_VENTRE] = ['Se releve du dos', 'Se releve du ventre'] as const
/** Ces gestes-là montrent déjà une partie du choc : la secousse calculée n'y ajoute que ça. */
const EN_PLUS = 0.65
const VOLS: Readonly<Record<Vol, string>> = { vrille: 'Vole vrille', culbute: 'Vole culbute' }
const ATTAQUES = ['Attaque', 'Attaque pied', 'Attaque double'] as const
/** Le temps de se fondre dans un choc, en secondes : il se voit tout de suite. */
const CHOC = 0.045
/** Le fondu vers chaque geste, en secondes. */
const GESTES: Readonly<Record<string, number>> = {
  Garde: 0.2,
  Sonne: 0.16,
  'Air cambre': CHOC,
  'Air plie': CHOC,
  Souleve: 0.08,
  Emporte: 0.06,
  Ramene: 0.07,
  Ecrase: 0.06,
  Roule: 0.08,
  'Sonne au sol': 0.25,
  'Se releve': 0.14,
  [DU_DOS]: 0.14,
  [DU_VENTRE]: 0.14,
  [DE_FACE]: CHOC,
  [DE_DOS]: CHOC,
  [DE_COTE]: CHOC,
  [cote(DE_COTE, true)]: CHOC,
  Bloque: 0.09,
  'Bloque touche': CHOC,
  'Garde cassee': CHOC,
  Fauche: 0.06,
  Plaque: CHOC,
  'Encaisse coupe': CHOC,
  Martele: 0.03,
  Traine: 0.05,
  Pendu: 0.05,
  Ecartele: CHOC,
  Serre: CHOC,
  Revient: 0,
  ...Object.fromEntries(ATTAQUES.map((nom) => [nom, 0.12])),
  ...Object.fromEntries(Object.values(VOLS).map((nom) => [nom, 0.06])),
  ...Object.fromEntries(Object.values(REACTIONS).flatMap((nom) => [[nom, CHOC], [cote(nom, true), CHOC]])),
}
/** Pendant que tout s'arrête, on voit déjà le plus fort du choc : chaque réaction commence là, de 0 à 1. */
const AU_PLUS_FORT = 0.08
/** Ces gestes-là ne se répètent pas : au bout, il reste dans sa pose. */
const UNE_FOIS: readonly string[] = ['Air cambre', 'Air plie', 'Ecrase', 'Roule', 'Encaisse coupe', ...Object.values(VOLS)]

/** Tombé sur le dos, il a fini de rebondir après ce temps, en secondes. */
const RETOMBE = 0.55
/** Un coup paré le secoue pendant ce temps, en secondes. Le perso lui tient la tête : il est plié, comme à cet endroit de « Garde cassee ». */
const [PARE, PLIE] = [0.34, 0.62]

/** Il laisse un trait derrière son poing entre ces deux moments de son attaque, de cette largeur. */
const [TRACE, LARGE] = [[0.52, 0.76], 0.9]

/** Quelqu'un de la bande, battu, reste au sol ce temps-là, et disparaît à la fin en celui-ci. En secondes. */
const [AU_SOL, S_EFFACE] = [9, 0.9]
/** Tombé, sa main lâche prise en ce temps, en secondes. */
const LACHE = 0.22
/** Il part en vrille, ou cul par-dessus tête, en radians par seconde. Balayé, ses jambes partent à cette vitesse, en m/s. */
const [TOURNOIE, BASCULE, BALAIE] = [9, 8, 5.5]
/** Plié en deux, il retombe moins vite : comme `PLANE` dans simulation/adversaires/mannequin.ts. */
const PLANE = 0.6
/** Par terre, il se rassemble avant de se relever, en ce temps-là. Repris en plein vol par un autre coup, en celui-ci. En secondes. */
const [SE_RASSEMBLE, REPRIS] = [0.34, 0.1]
/** Les états où il tombe. */
const CHUTES = /^(projeté|fauché|suspendu)$/
/** Soulevé, tout son corps part un peu vers le haut, à cette vitesse, en m/s. */
const S_ELEVE = 1.6
/** Le fondu entre ce qu'il fait debout, en secondes. */
const DEBOUT = 0.24
/** Il tient quelqu'un : la durée du geste, comme `SECOUE` dans agression.ts. */
const SECOUE = 2.4
/** Il se déplace vraiment à partir de cette vitesse, en m/s. */
const MARCHE = 0.55
/** Le creux de sa main droite quand son bras pend, et vers où va ce qu'il tient : `PAUME` et `LONG` d'armes.py, passés sur le corps commun par `outils/rhabiller.mjs`. En mètres. */
const [PAUME, MANCHE] = [new THREE.Vector3(-0.4524, 0.7973, 0.0272), new THREE.Vector3(0.2646, 0.0153, 0.9642)]

/** Plus loin que ça, ses doigts ne bougent plus : ils ne se voient pas. En mètres. */
const DOIGTS = 22

/** Un mannequin à l'image : son corps, ses gestes, et le temps qu'il a passé dans l'encre. */
interface Corps {
  readonly perso: CorpsDeMannequin
  readonly animations: Animations
  readonly montrer: ReturnType<Loge['habiter']>
  /** Quelqu'un de la bande : son arme, ce qu'il fait quand il traîne, et sa carrure. Un mannequin d'encre n'en a pas. */
  readonly voyou: { readonly perso: CorpsDEnnemi; readonly arme: Arme; readonly traine: string } | null
  /** Il suit le perso des yeux. */
  readonly regard: Regard
  /** Projeté ou battu, plus rien ne le tient. Et là où le coup l'a touché, tant qu'il n'est pas parti. */
  readonly ragdoll: Ragdoll
  /** Chaque coup le secoue là où il le prend. Et le dernier déjà compté. */
  readonly secousse: Secousse
  secoue: number
  /** Comment il se relève cette fois. */
  releve: string
  touche: THREE.Vector3 | null
  attend: boolean
  readonly large: number
  readonly haut: number
  /** Son geste, et depuis combien de temps il est dans cet état. */
  geste: string
  depuis: number
  etat: string
  temps: number
}

/** Les adversaires à l'image : les mannequins d'encre, et ceux de la bande. */
export class Mannequins {
  private readonly corps: Corps[]
  /** Un seul se fait couper en deux à la fois. Tous les mannequins d'encre se ressemblent, un double leur suffit ; les autres ont chacun le leur, fait la première fois. */
  private readonly moities = new Map<CorpsDeMannequin | null, Moities>()
  /** Un seul attaque à la fois : un seul trait suffit. */
  private readonly sillage: Sillage

  constructor(private readonly loge: Loge, { encre, ennemi }: { encre: Moule; ennemi: Moule }, places: readonly SaPlace[], terrain: Terrain) {
    this.sillage = new Sillage(loge)
    this.moities.set(null, new Moities(loge, new CorpsDeMannequin(encre)))
    this.corps = places.map(({ arme, surgit }, n) => {
      const sort = hasard(4001 + n * 37)
      const dur = arme && habiller(surgit === 'braquage' ? 'cagoule' : recruter(arme, sort), arme, sort)
      const perso = dur ? new CorpsDEnnemi(ennemi.composer(dur.pieces, dur.teintes)) : new CorpsDeMannequin(encre)
      const voyou = arme ? { perso: perso as CorpsDEnnemi, arme, traine: VOYOU.TRAINE[arme][n % VOYOU.TRAINE[arme].length]! } : null
      // Il se couche en arrière dans le sens où il est tourné.
      perso.place.rotation.order = 'YXZ'
      perso.etendue.radius = AMPLE
      const animations = new Animations(perso, [...Object.keys(GESTES), ...(arme ? VOYOU.gestesDe(arme).filter((nom) => !(nom in GESTES)) : [])], {})
      // Ils ne respirent pas tous ensemble.
      for (const nom of ['Garde', ...(voyou ? [voyou.traine, `Garde ${VOYOU.GARDES[voyou.arme]}`] : [])]) animations.piste(nom).place = (n * 0.37) % 1
      return { perso, animations, montrer: loge.habiter(perso), voyou, regard: new Regard(perso), ragdoll: new Ragdoll(perso, terrain), secousse: new Secousse(perso), secoue: 0, releve: DU_DOS, touche: null, attend: false, large: dur?.large ?? 1, haut: dur?.haut ?? 1, geste: 'Garde', depuis: 0, etat: 'garde', temps: n }
    })
  }

  /** Le corps de l'un d'eux, pour viser ses os. Et celui de ses jambes : le même, tant qu'il est entier. */
  corpsDe(n: number): CorpsDeMannequin {
    return this.corps[n]!.perso
  }

  jambesDe(n: number): CorpsDeMannequin {
    return this.moities.get(this.cle(n))?.jambes ?? this.corpsDe(n)
  }

  /** À qui est le double qui s'ouvre avec lui. */
  private cle(n: number): CorpsDeMannequin | null {
    return this.corps[n]!.voyou?.perso ?? null
  }

  private moitiesDe({ voyou, perso }: Corps): Moities {
    const cle = voyou ? perso : null
    let moities = this.moities.get(cle)
    if (!moities) this.moities.set(cle, (moities = new Moities(this.loge, new CorpsDEnnemi(perso.moule))))
    return moities
  }

  /** Tous sont comme neufs : rien ne reste de ce qu'on leur a fait. */
  effacer(): void {
    this.sillage.effacer()
    for (const moities of this.moities.values()) moities.effacer()
    for (const corps of this.corps) {
      corps.geste = 'Garde'
      corps.ragdoll.oublier()
      corps.secousse.oublier()
      corps.attend = false
    }
  }

  /** Combien tombent pour de vrai en ce moment. */
  get tombent(): number {
    return this.corps.filter(({ ragdoll }) => ragdoll.tombe).length
  }

  /** Ses chutes sont calculées. Sinon, ce sont ses anciens gestes. */
  ragdolls = true
  /** Ce qui frappe : les mains et les pieds du perso, dans la ville. */
  frappeurs: readonly THREE.Object3D[] = []

  /** `cache` : une scène peut effacer ceux qui boucheraient son image. */
  avancer({ x, y, z, mannequins: tous }: Vue, cache: (n: number) => boolean, dt: number): void {
    // Un boss s'ajoute à la fin de la liste : il a son image à lui.
    const mannequins = tous.length > this.corps.length ? tous.slice(0, this.corps.length) : tous
    if (!mannequins.some(({ coupe, jambes }) => coupe || jambes)) for (const moities of this.moities.values()) moities.effacer()
    this.corps.forEach((corps, n) => {
      const mannequin = mannequins[n]!
      const parti = mannequin.etat === 'défait' && mannequin.depuis > dureeDuCorps(corps, mannequin)
      const loin = Math.hypot(mannequin.x - x, mannequin.z - z)
      const visible = !parti && loin < LOIN && !cache(n)
      corps.montrer(visible, loin > SIMPLE ? corps.perso.legers : undefined)
      if (!visible) corps.ragdoll.oublier()
      if (visible) this.animer(corps, mannequin, loin < REMARQUE && loin > 0.8 ? { x, y: y + YEUX, z } : null, loin, dt)
      if (mannequin.coupe || mannequin.jambes) this.moitiesDe(corps).montrer(visible)
    })
    this.tracer(mannequins.findIndex(({ etat, place }) => etat === 'attaque' && place > TRACE[0] && place < TRACE[1]), dt)
  }

  /** Le poing ou le pied qui part laisse un coup de pinceau, comme ceux du perso. */
  private tracer(n: number, dt: number): void {
    const corps = this.corps[n]
    if (corps) {
      const [bout, racine] = corps.geste === 'Attaque pied' ? ['piedD', 'molletD'] : ['mainD', 'avantbrasD']
      BOUT.setFromMatrixPosition(corps.perso.os(bout!).matrixWorld)
      LONG.setFromMatrixPosition(corps.perso.os(racine!).matrixWorld).subVectors(BOUT, LONG).normalize()
      // Armé, c'est le bout de son arme qui le laisse.
      const { voyou } = corps
      if (voyou && VOYOU.LONGUEUR[voyou.arme] > 0 && corps.geste !== 'Attaque pied') {
        LONG.copy(BOUT)
        voyou.perso.tenuEn(ICI.copy(PAUME).addScaledVector(MANCHE, VOYOU.LONGUEUR[voyou.arme]), BOUT)
        LONG.subVectors(BOUT, LONG).normalize()
      }
    }
    this.sillage.avancer(corps ? BOUT : null, LONG, LARGE, dt)
  }

  private animer(corps: Corps, mannequin: VueDeMannequin, lui: Point | null, loin: number, dt: number): void {
    const { perso, animations } = corps
    const { x, y, z, cap, etat, depuis, depuisTour, arret, penche, roulis, etire, enPlace, jambes, coupe } = mannequin
    corps.temps += dt
    const fige = arret > 0
    this.tomber(corps, mannequin, fige)
    this.jouer(corps, mannequin, fige ? 0 : dt)
    corps.ragdoll.replacer()
    animations.poser(GESTES[corps.geste] ?? DEBOUT, dt)

    // Un coup de pied lui fait faire un tour complet, vif au départ.
    const tour = depuisTour < UN_TOUR ? 2 * Math.PI * (1 - depuisTour / UN_TOUR) ** 2.2 : 0
    perso.place.position.set(x, y, z)
    perso.place.rotation.set(penche, cap + tour + corps.ragdoll.tourne, -roulis)
    // Étiré, il s'amincit d'autant.
    perso.place.scale.set(corps.large / Math.sqrt(etire), corps.haut * etire, corps.large / Math.sqrt(etire))
    if (etat === 'scène' || enPlace) autourDuMilieu(perso.place)
    if (jambes || coupe) perso.articulations.suivre()
    if (jambes) this.moitiesDe(corps).dechirer(perso, jambes)
    if (coupe) this.moitiesDe(corps).ouvrir(perso, coupe, etat === 'fendu' ? depuis : FENDU + depuis)
    perso.place.updateMatrixWorld(true)
    this.secouer(corps, mannequin, fige, dt)
    corps.ragdoll.avancer(x, z, etat === 'projeté' || etat === 'suspendu' || (etat === 'fauché' && depuis < FAUCHE * 0.6), mannequin.plie ? PLANE : 1, fige ? 0 : dt, etat === 'suspendu')
    // Debout et libre, sa tête suit le perso. Dans un coup, une chute ou une scène, elle est à son geste.
    const libre = etat === 'garde' && !fige && ['traine', 'marche', 'combat'].includes(mannequin.humeur)
    corps.regard.avancer(mannequin, libre && lui && devant(mannequin, lui) ? lui : null, 0.75, dt)
    const { voyou } = corps
    if (voyou && VOYOU.LONGUEUR[voyou.arme] > 0 && (etat === 'écrasé' || (etat === 'défait' && !enPlace && !coupe))) voyou.perso.coucherLaMain(MANCHE, etat === 'écrasé' ? palier(0, LACHE, depuis) : 1)
    if (loin > DOIGTS) perso.articulations.aider()
    else perso.articulations.suivre()
    perso.etendue.center.setFromMatrixPosition(perso.os('torse').matrixWorld)

    const { uVide, uCoule } = perso.uniformes
    uCoule.value += dt * COULE
    uVide.value = etat === 'défait' ? seDefait(dureeDuCorps(corps, mannequin), depuis) : etat === 'revient' ? palier(REVIENT * SE_REFORME, 0, depuis) : 0
  }

  /** Le coup part de l'endroit touché, et se propage. Une fois qu'il tombe, c'est sa chute qui le prend. */
  private secouer(corps: Corps, { secoue, reaction, miroir, etat }: VueDeMannequin, fige: boolean, dt: number): void {
    const { secousse, ragdoll, geste } = corps
    const neuf = secoue.n !== corps.secoue
    corps.secoue = secoue.n
    if (ragdoll.tombe || etat === 'scène' || etat === 'défait') return secousse.oublier()
    if (neuf) secousse.frapper(secoue, etat === 'encaisse' ? reaction : 'fort', miroir, this.ouCaFrappe(), geste.startsWith('Touche') ? EN_PLUS : 1)
    secousse.avancer(fige, dt)
  }

  private ouCaFrappe(): THREE.Vector3[] {
    return this.frappeurs.map((os) => os.getWorldPosition(new THREE.Vector3()))
  }

  /** Un coup le jette : son corps part pour de vrai de là où il est, avec l'élan du coup, à l'endroit touché. Le jeu, lui, dit toujours où il va. */
  private tomber(corps: Corps, { etat, depuis, vx, vy, vz, vol, cap, coupe, jambes, enPlace, auSol, secoue }: VueDeMannequin, fige: boolean): void {
    const { ragdoll } = corps
    const jete = CHUTES.test(etat)
    const libre = this.ragdolls && !coupe && !jambes && !enPlace && (jete || ((ragdoll.tombe || corps.attend) && (etat === 'écrasé' || (etat === 'défait' && auSol))))
    if (!libre) {
      corps.attend = false
      // Assis contre un mur, il se relève à l'ancienne. Sinon, du dos ou du ventre, comme il est tombé.
      if (etat === 'relève' && corps.etat !== 'relève') corps.releve = corps.etat === 'plaqué' ? 'Se releve' : ragdoll.tombe && ragdoll.surLeVentre ? DU_VENTRE : DU_DOS
      ragdoll.rendre(etat === 'relève' ? SE_RASSEMBLE : REPRIS, cap, etat === 'relève')
      if (etat === 'revient' || etat === 'défait') ragdoll.oublier()
      return
    }
    // Un nouveau coup, même en plein vol.
    const neuf = secoue.n !== corps.secoue
    if (jete && (!CHUTES.test(corps.etat) || depuis < corps.depuis)) {
      // Plus rien ne le retient, mais personne ne l'a touché : il continue sa chute.
      if (ragdoll.tombe && !neuf) return
      corps.attend = true
      corps.touche = neuf ? ragdoll.toucher(this.ouCaFrappe()) : null
    }
    // Tant que tout est arrêté sur le choc, on voit la pose du choc.
    if (!corps.attend || fige) return
    corps.attend = false
    const retenu = etat === 'suspendu'
    ragdoll.lacher({ vx, vy: retenu ? S_ELEVE : vy, vz, retenu, ou: corps.touche, vrille: vol === 'vrille' ? TOURNOIE : 0, culbute: vol === 'culbute' ? BASCULE : 0, fauche: etat === 'fauché' ? BALAIE : 0 })
  }

  private jouer(corps: Corps, mannequin: VueDeMannequin, dt: number): void {
    const { animations, voyou } = corps
    const { etat, depuis } = mannequin
    const nom = etat === 'relève' ? corps.releve : voyou ? gesteDeVoyou(mannequin, voyou) : gesteDe(mannequin)
    const piste = animations.piste(nom)
    // Un nouveau geste, ou le même coup qui retombe : il y va d'un coup, et chaque os garde son élan.
    // Battu, quelqu'un de la bande reste comme il est tombé.
    const parTerre = voyou !== null && etat === 'défait' && nom === corps.geste
    if (!parTerre && (nom !== corps.geste || depuis < corps.depuis)) {
      if (!BOUCLES.test(nom)) piste.place = 0
      animations.couper(GESTES[nom] ?? DEBOUT)
    }
    corps.geste = nom
    corps.depuis = depuis
    corps.etat = etat
    animations.vider()
    piste.but = 1
    if (voyou && etat === 'garde') return this.vivre(corps, mannequin, voyou.arme, dt)
    if (etat === 'encaisse') piste.place = melanger(nom.startsWith('Touche') ? 0 : AU_PLUS_FORT, 1, Math.min(1, depuis / mannequin.chancelle))
    else if (etat === 'attaque') piste.place = mannequin.place
    else if (nom.startsWith('Bloque touche')) piste.place = Math.min(1, mannequin.depuisPare / PARE)
    else if (etat === 'ouvert') piste.place = Math.min(1, depuis / OUVERT)
    else if (etat === 'saisi') piste.place = PLIE
    else if (nom === 'Ramene') piste.place = mannequin.placeDuGeste
    else if (nom === 'Fauche') piste.place = Math.min(1, depuis / FAUCHE)
    else if (nom === 'Plaque') piste.place = etat === 'défait' ? 1 : Math.min(1, depuis / PLAQUE)
    else if ((etat === 'scène' && nom !== 'Garde') || mannequin.coupe || mannequin.enPlace) piste.place = mannequin.placeDuGeste
    else if (etat === 'relève') piste.place = Math.min(1, depuis / RELEVE)
    else if (etat === 'revient') piste.place = Math.min(1, depuis / REVIENT)
    else if (UNE_FOIS.includes(nom)) piste.place = Math.min(1, piste.place + dt / piste.duree)
    else piste.boucler(dt)
  }

  /** Debout, quelqu'un de la bande : il traîne, marche, court, ou tourne autour du perso à petits pas. */
  private vivre({ animations, geste, perso: { moule: { infos } } }: Corps, { humeur, depuisHumeur, avance, cote: lateral }: VueDeMannequin, arme: Arme, dt: number): void {
    const piste = animations.piste(geste)
    if (humeur === 'empoigne') piste.place = (depuisHumeur / SECOUE) % 1
    else if (humeur === 'nargue') piste.place = Math.min(1, depuisHumeur / piste.duree)
    else if (humeur === 'traine' || humeur === 'vide') piste.boucler(dt)
    else if (humeur !== 'combat') piste.boucler((dt * Math.hypot(avance, lateral)) / infos[geste]!.vitesse)
    else {
      piste.boucler(dt)
      const total = Math.abs(avance) + Math.abs(lateral)
      const part = borner(total / MARCHE - 0.15, 0, 1)
      piste.but = 1 - part
      for (const [pas, vitesse] of [['Avance', avance], ['Contourne', lateral]] as const) {
        const nom = `${pas} ${VOYOU.GARDES[arme]}`
        const passe = animations.piste(nom)
        passe.but = total > 0 ? (part * Math.abs(vitesse)) / total : 0
        // À l'envers, il recule, ou va à droite.
        passe.boucler((dt * vitesse) / infos[nom]!.vitesse)
      }
    }
  }
}

/** Ces gestes-là reprennent où ils en étaient. */
const BOUCLES = /^(Garde( (poings|couteau|batte|tuyau))?|Traine .*|Marche voyou|Vide la vitrine|Course|Detale)$/

/** Défait, il se voit encore pendant ce temps, en secondes. Une scène ou une lame n'en laissent que de l'encre ; sinon, quelqu'un de la bande reste au sol. */
const dureeDuCorps = ({ voyou }: Corps, { enPlace, coupe, auSol, contreUnMur }: VueDeMannequin): number => (enPlace ? ECLATE : voyou && !coupe && (auSol || contreUnMur) ? AU_SOL : SE_DEFAIT)
const seDefait = (duree: number, depuis: number): number => palier(Math.max(0, duree - S_EFFACE), duree, depuis)

/** Quelqu'un de la bande a ses gestes à lui quand il est debout, quand il frappe et quand il se couvre. Pour le reste, il tombe et se relève comme les mannequins. */
function gesteDeVoyou(vue: VueDeMannequin, { arme, traine }: { arme: Arme; traine: string }): string {
  if (vue.coupe || vue.enPlace) return gesteDe(vue)
  if (vue.etat === 'attaque') return VOYOU.ATTAQUES[arme][vue.attaque % VOYOU.ATTAQUES[arme].length]!
  if (vue.etat === 'couvert') return VOYOU.BLOQUE[arme][vue.depuisPare < PARE ? 1 : 0]
  if (vue.etat !== 'garde') return gesteDe(vue)
  const debout: Record<VueDeMannequin['humeur'], string> = { traine, marche: VOYOU.MARCHE!, court: VOYOU.COURSE!, nargue: VOYOU.NARGUE!, combat: `Garde ${VOYOU.GARDES[arme]}`, empoigne: VOYOU.EMPOIGNE[arme], vide: VOYOU.VIDE!, fuit: VOYOU.FUITE! }
  return debout[vue.humeur]
}

const [BOUT, LONG, ICI] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]

/** De dos ou de côté, son corps entier le dit. De face, c'est le genre de coup. */
function encaisse({ reaction, miroir, pris }: VueDeMannequin): string {
  if (reaction !== 'tour' && pris === 'derrière') return DE_DOS
  if (reaction !== 'tour' && pris !== 'devant') return cote(DE_COTE, pris === 'droite')
  if (reaction === 'visage') return DE_FACE
  if (reaction === 'côté') return cote(DE_COTE, miroir)
  return cote(REACTIONS[reaction], miroir)
}

function gesteDe(vue: VueDeMannequin): string {
  const { etat, plie, vol, roule, attaque, auSol, contreUnMur, depuisPare, seReleve, depuis, geste, coupe, enPlace } = vue
  if (etat === 'scène' || coupe || enPlace) return geste
  const enVol = vol ? VOLS[vol] : plie ? 'Emporte' : 'Souleve'
  switch (etat) {
    case 'encaisse':
      return encaisse(vue)
    case 'attaque':
      return ATTAQUES[attaque % ATTAQUES.length]!
    case 'couvert':
      return depuisPare < PARE ? 'Bloque touche' : 'Bloque'
    case 'ouvert':
    case 'saisi':
      return 'Garde cassee'
    case 'fauché':
      return 'Fauche'
    case 'plaqué':
      return 'Plaque'
    case 'sonné':
      return 'Sonne'
    case 'tranché':
      return 'Encaisse coupe'
    case 'suspendu':
      return plie ? 'Air plie' : 'Air cambre'
    case 'projeté':
      return enVol
    case 'tenu':
      return geste
    case 'relève':
      return DU_DOS
    case 'écrasé':
      if (seReleve && depuis > RETOMBE) return 'Sonne au sol'
      return roule ? 'Roule' : 'Ecrase'
    // Il se défait dans la pose où il était : contre un mur, au sol, ou en plein vol.
    case 'défait':
      if (contreUnMur) return 'Plaque'
      return auSol ? (roule ? 'Roule' : 'Ecrase') : enVol
    case 'revient':
      return 'Revient'
    default:
      return 'Garde'
  }
}
