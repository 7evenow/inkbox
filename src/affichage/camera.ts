import * as THREE from 'three'
import { angleCourt, borner, lisser, melanger, palier, Ressort } from '../commun/maths'
import type { NomDeCoup } from '../persos/premier/simulation/combat/coups'
import type { Reglages } from '../reglages'
import type { Impact, Solide, Terrain } from '../simulation/terrain'
import type { Vue } from './vue'

/** Hauteur du regard au repos, en radians : un peu au-dessus de lui. */
const TANGAGE_REPOS = 0.2
const TANGAGE_MIN = -0.6
const TANGAGE_MAX = 1.35
/** La caméra ne tourne seule qu'après ce délai sans toucher au regard, puis monte doucement en force. */
const DELAI_RETOUR = 0.9
const RAMPE_RETOUR = 1.1
/** Distance gardée devant un mur. */
const MARGE_MUR = 0.28
/** Regard levé, elle est tout près du sol. Quand il y retombe d'un coup, elle garde au moins cette distance. */
const MARGE_SOL = 0.1
/** Pour garder tout l'écran dégagé, elle regarde en arrière par cinq rayons : écarts sur le côté, et en hauteur. */
const LARGEUR = 0.2
const ECARTS = [
  [0, 0],
  [LARGEUR, 0.12],
  [-LARGEUR, 0.12],
  [LARGEUR, -0.12],
  [-LARGEUR, -0.12],
] as const
/** Le long d'un mur, elle s'en tient à cette distance, et se décale au plus de cet angle autour de lui. */
const ECART_DU_MUR = 0.5
const DETOUR = 0.6
/** Vraiment coincée contre lui, elle passe par-dessus son épaule : de combien elle monte, en mètres et en radians. */
const [EPAULE, PLONGEE] = [1.6, 0.45]
const [A_L_AISE, COINCEE] = [2.6, 1.1]
/** Vitesse à laquelle le point visé sort d'un mur. */
const RETENUE = 18
/** Au plus près, quand un mur est juste derrière lui. */
const DISTANCE_MIN = 0.7

/** Comment montrer le perso. Les commandes n'en tiennent pas compte : seule l'image change. */
export interface Cadrage {
  /** Angle ajouté autour de lui, en radians : π le montre de face. */
  tour: number
  /** Angle ajouté en hauteur : négatif, on le regarde d'en bas. */
  hausse: number
  /** 1 : distance normale. 0,5 : deux fois plus près. */
  zoom: number
  /** Où il se place dans l'écran, à droite et au-dessus du centre, en parts d'écran. */
  x: number
  y: number
}
export const CADRAGE_DE_JEU: Readonly<Cadrage> = { tour: 0, hausse: 0, zoom: 1, x: 0, y: 0 }
/** Vitesse à laquelle un nouveau cadrage se met en place. */
const REACTION_CADRAGE = 7

/** Pendu à une barre depuis ce temps-là, il se balance sur place : elle regarde la barre, et ne se balance plus avec lui. */
const [SUR_PLACE, FIXE] = [0.4, 1.3]
/** Hauteur moyenne de ses pieds, sous la barre. */
const SOUS_LA_BARRE = 1.6

/** Un dash ouvre le champ d'un coup, de cet angle, puis il se referme en douceur. */
const COUP_DU_DASH = 10

/**
 * Propulsé par un bord, il part comme une fusée : pendant ce temps-là, le champ s'ouvre de cette part de plus qu'au dash.
 * Elle reste d'abord sur place, puis le rattrape : son élan suit celui du perso à la première vivacité, puis à la seconde, entre ces deux moments.
 */
const [CLAQUE, COUP_DE_LA_FUSEE] = [0.2, 1.4]
const [DISTANCEE, LE_SUIT, RATTRAPE] = [5, 15, [0.1, 0.5]] as const
/** Tout le temps qu'il file, le champ garde cette part, et elle vient plus près de lui, de tant de mètres : c'est la ville qui défile, pas lui qui rapetisse. */
const [FILE, PLUS_PRES, Y_VA] = [0.7, 2.2, 5]
/** Juste avant, dès qu'il a retenu son départ, l'image se resserre de cette part : elle n'en claque que plus. */
const SE_RESSERRE = 0.7
/** Quand son fouet se décroche et l'emporte, le champ s'ouvre aussi, un peu moins. */
const [EMPORTE, COUP_DU_FOUET] = [0.18, 0.7]

/** Quand il court en encre droit vers le haut, elle passe sous lui et un peu de côté, de ces angles : on voit où il va, et ses jambes. Son élan ouvre un peu le champ. */
const [PASSE_DESSOUS, DE_COTE, COUP_DE_L_ENCRE] = [0.72, 0.5, 0.55]

/** Sur son rail, le champ s'ouvre un peu aussi. Un coup lourd qu'il lâche l'ouvre d'un coup, jusqu'à ce qu'il touche. */
const [COUP_DU_RAIL, COUP_LOURD] = [0.4, 0.9]

/** Quand il se bat, elle recule d'autant, en mètres, jusqu'à ce temps après le dernier coup : on voit autour de lui. */
const [RECULE, SE_BAT] = [1.3, 1.5]
const EN_COMBAT = ['coup', 'lasso', 'écrasement', 'finisher', 'esquive', 'contre', 'garde', 'encaisser']
/** Ces coups-là montent bien plus haut que lui : elle recule encore d'autant, et lève les yeux. En mètres. */
const GRANDS_COUPS: readonly NomDeCoup[] = ['Paume', 'Cyclone', 'Attrape']
const [VOIT_GRAND, LEVE_LES_YEUX] = [1, 0.65]

/**
 * En l'air, il frappe droit devant lui : vu de dos, il cacherait l'autre. Elle passe de côté, au moins à cet angle de leur ligne, en radians,
 * et se rapproche au lieu de reculer, de tant de mètres. Elle y va à cette vivacité, et revient plus doucement.
 */
const [DE_PROFIL, SE_RAPPROCHE] = [0.85, 1.2]
const [VA_DE_COTE, EN_REVIENT] = [6, 2.6]
/** Elle y reste encore ce temps après le dernier coup, en secondes. */
const A_SUIVRE = 0.35
/** Quand il esquive ou contre, elle se décale un peu, au moins à cet angle de leur ligne : il ne cache pas le coup qu'il évite. Pour la parfaite et le contre, un peu plus. */
const ESQUIVE_DE_BIAIS = { ordinaire: 0.6, parfaite: 0.9 }
/** Dans la parfaite, il file à partir de cette part de son geste. */
const IL_FILE = 0.44

/** Pour un coup de grâce, elle se rapproche de cette part, resserre le champ de cet angle, et se tourne vers le choc de cette part. */
const [SE_COLLE, RESSERRE, VERS_LE_CHOC] = [0.3, 7, 0.35]

/** Elle s'écarte aussi de leur ligne, à au moins cet angle, en radians : sinon il cacherait celui qu'il achève. */
const DE_BIAIS = 0.8

/** Un coup fait trembler l'image : de combien, en mètres, et à quelle vitesse ça se calme. */
const [TREMBLE, SE_CALME] = [0.075, 9]

/** Un poteau mince ou un mur invisible ne gênent pas la caméra. */
const gene = ({ element: { fin, role } }: Solide): boolean => !fin && role !== 'invisible' && role !== 'limite'

/** Suit le perso sans à-coup : des ressorts sans rebond, et jamais dans un mur. */
export class Camera {
  readonly oeil = new THREE.PerspectiveCamera(62, 1, 0.12, 700)
  /** Le cadrage voulu : la caméra s'y rend en douceur. */
  cadrage: Readonly<Cadrage> = CADRAGE_DE_JEU
  /** Direction du regard autour de lui, en radians. 0 regarde vers +z. */
  lacet = 0
  tangage = TANGAGE_REPOS
  private readonly x = new Ressort()
  private readonly y = new Ressort()
  private readonly z = new Ressort()
  private vitesseX = 0
  private vitesseZ = 0
  /** La barre où il se balance, et à quel point elle la regarde. */
  private readonly barre = new THREE.Vector3()
  private fixe = 0
  /** Recul voulu, qui suit la vitesse, et recul permis par les murs : séparés pour ne pas trembler. */
  private recul = 0
  private permis = Infinity
  /** Au-delà de ce recul, elle passerait sous le sol. */
  private avantLeSol = Infinity
  /** De combien elle se décale autour de lui pour longer un mur. */
  private detour = 0
  /** Hauteur du point visé au-dessus de ses pieds : elle baisse quand il glisse. */
  private hauteur = 1.4
  private champ = 62
  private coup = 0
  /** De 0 à 1 : à quel point elle le suit vers le haut d'une façade. */
  private versLeHaut = 0
  /** Le côté d'où elle regarde le mur : 1 ou -1. Elle garde celui où elle était. */
  private cote = 1
  private depuisRegard = Infinity
  private depuisCoup = Infinity
  /** De combien elle doit tourner autour de lui pour voir un duel en l'air de côté, et de combien elle l'a fait. */
  private deCote = 0
  private readonly profil = new Ressort()
  private duel = 0
  /** Il se bat en l'air, plutôt qu'il n'esquive. */
  private enLAir = false
  /** De 0 à 1 : à quel point elle fait de la place à un grand coup. */
  private grand = 0
  /** De 0 à 1 : à quel point elle est venue voir un coup de grâce, et où il a touché. */
  private pres = 0
  private readonly choc = new THREE.Vector3()
  /** De combien elle tourne autour de lui pour le voir. */
  private biais = 0
  /** De 0 à 1 : ce qui la fait encore trembler. */
  private secousse = 0
  private temps = 0
  private cadre: Cadrage = { ...CADRAGE_DE_JEU }
  private readonly cible = new THREE.Vector3()
  /** Ce qui sépare le point visé de là où les ressorts l'auraient mis, dans un mur. */
  private readonly retenue = new THREE.Vector3()

  constructor(private readonly terrain: Terrain) {}

  /** Tourne le regard, en radians. */
  regarder(lacet: number, tangage: number): void {
    if (lacet === 0 && tangage === 0) return
    this.lacet += lacet
    this.tangage = borner(this.tangage + tangage, TANGAGE_MIN, TANGAGE_MAX)
    this.depuisRegard = 0
  }

  /** De combien le joueur lève les yeux, en radians : 0 au repos, négatif quand il regarde ses pieds. */
  get hausse(): number {
    return TANGAGE_REPOS - this.tangage
  }

  /** Un choc : `force`, de 0 à 1. */
  secouer(force: number): void {
    this.secousse = Math.max(this.secousse, force)
  }

  /** Elle vient voir ce choc de plus près : `part`, de 0 à 1. */
  approcher({ x, y, z }: { x: number; y: number; z: number }, part: number): void {
    if (this.choc.x !== x || this.choc.z !== z) {
      this.choc.set(x, y, z)
      this.biais = this.sEcarter(x - this.x.valeur, z - this.z.valeur, DE_BIAIS)
    }
    this.pres = part
  }

  /** Force des secousses, en %. */
  tremblement = 100

  /** Se place d'un coup derrière lui, après un retour au départ. */
  poser(vue: Vue, reglages: Reglages): void {
    this.lacet = vue.cap
    this.tangage = TANGAGE_REPOS
    this.x.poser(vue.x)
    this.hauteur = reglages.camera.hauteur
    this.y.poser(vue.y + this.hauteur)
    this.z.poser(vue.z)
    this.depuisCoup = Infinity
    this.vitesseX = this.vitesseZ = this.fixe = this.detour = this.coup = this.secousse = this.grand = this.duel = 0
    this.profil.poser(0)
    this.retenue.set(0, 0, 0)
    this.cadre = { ...this.cadrage }
    this.recul = this.reculVoulu(reglages, 0)
    this.permis = Infinity
    this.depuisRegard = Infinity
  }

  /** Passe derrière lui. Les commandes répondent tout de suite ; l'image, elle, tourne en douceur. */
  passerDerriere(cap: number): void {
    this.cadre.tour = angleCourt(this.cadre.tour + this.lacet - cap)
    this.cadre.hausse += this.tangage - TANGAGE_REPOS
    this.lacet = cap
    this.tangage = TANGAGE_REPOS
  }

  /** Se rend au cadrage voulu, même quand le jeu est au ralenti. */
  cadrer(dt: number): void {
    for (const nom of ['tour', 'hausse', 'zoom', 'x', 'y'] as const) {
      this.cadre[nom] = lisser(this.cadre[nom], this.cadrage[nom], REACTION_CADRAGE, dt)
    }
  }

  avancer(vue: Vue, reglages: Reglages, dt: number): void {
    const regles = reglages.camera
    this.revenirDerriere(vue, reglages, dt)

    // Le point visé suit le perso, avec sa vitesse : à vitesse régulière, aucun retard.
    const surBarre = vue.mouvement === 'barre'
    if (surBarre) this.barre.set(vue.appui.x, vue.appui.y - SOUS_LA_BARRE, vue.appui.z)
    this.fixe = lisser(this.fixe, surBarre ? palier(SUR_PLACE, FIXE, vue.depuisDebut) : 0, 8, dt)
    const file = vue.mouvement === 'fusée'
    const vif = file ? melanger(DISTANCEE, LE_SUIT, palier(...RATTRAPE, vue.depuisDebut)) : LE_SUIT
    this.vitesseX = lisser(this.vitesseX, vue.vx * (1 - this.fixe), vif, dt)
    this.vitesseZ = lisser(this.vitesseZ, vue.vz * (1 - this.fixe), vif, dt)
    this.x.avancer(melanger(vue.x, this.barre.x, this.fixe), regles.suivi, dt, this.vitesseX)
    this.z.avancer(melanger(vue.z, this.barre.z, this.fixe), regles.suivi, dt, this.vitesseZ)
    // Dans les grandes chutes, ou quand son fouet vient de le catapulter, elle anticipe pour ne pas se laisser distancer.
    const surLeMur = vue.mouvement === 'mur d’encre'
    const emporte = ['catapulte', 'propulsion', 'fusée', 'rail', 'coup', 'finisher'].includes(vue.mouvement) || surLeMur || (vue.liquide && vue.vy > 4)
    const chute = vue.auSol ? 0 : file ? palier(...RATTRAPE, vue.depuisDebut) : emporte ? 1 : palier(9, 16, -vue.vy)
    const grand = (vue.mouvement === 'coup' || vue.mouvement === 'écrasement') && GRANDS_COUPS.includes(vue.frappe.nom)
    this.grand = lisser(this.grand, grand ? 1 : 0, 4, dt)
    this.hauteur = lisser(this.hauteur, melanger(regles.hauteur, regles.hauteurBasse, vue.bas), 9, dt)
    this.y.avancer(melanger(vue.y, this.barre.y, this.fixe) + this.hauteur, regles.suiviHauteur * (1 + 0.45 * chute), dt, vue.vy * chute)
    this.retenirLaCible(vue, this.hauteur, dt)
    this.cible.y += LEVE_LES_YEUX * this.grand
    // Un très grand coup a besoin de toute la place : elle ne s'en approche pas.
    const pres = this.pres * (1 - this.grand)
    this.cible.lerp(this.choc, VERS_LE_CHOC * pres)

    const vitesse = Math.hypot(this.vitesseX, this.vitesseZ, vue.liquide || vue.mouvement === 'rail' ? vue.vy : 0)
    this.versLeHaut = lisser(this.versLeHaut, surLeMur ? borner(vue.vy / 20, -0.5, 1) : 0, surLeMur ? 6 : 3.5, dt)
    const retient = vue.mouvement === 'coup' && vue.frappe.retenu !== null && !grand
    this.depuisCoup = vue.menace || EN_COMBAT.includes(vue.mouvement) ? 0 : this.depuisCoup + dt
    const enDuel = this.passerDeCote(vue, dt)
    const place = enDuel ? -SE_RAPPROCHE : file ? -PLUS_PRES : this.depuisCoup < SE_BAT && !retient ? RECULE : 0
    this.recul = lisser(this.recul, this.reculVoulu(reglages, vitesse) + (place + (grand ? VOIT_GRAND : 0)) * this.cadre.zoom, file ? Y_VA : 3.4, dt)

    const coince = palier(A_L_AISE, COINCEE, this.permis)
    this.cible.y = melanger(this.cible.y, Math.max(this.cible.y, vue.y + EPAULE), coince)
    if (surLeMur && this.versLeHaut < 0.1) this.cote = Math.sin(this.lacet - Math.atan2(-vue.appui.nx, -vue.appui.nz)) < 0 ? -1 : 1
    const lacet = this.lacet + this.cadre.tour + this.profil.valeur + this.biais * pres + DE_COTE * this.cote * Math.max(0, this.versLeHaut)
    const tangage = borner(this.tangage + this.cadre.hausse + PLONGEE * coince - PASSE_DESSOUS * this.versLeHaut, -1.2, 1.5)
    const cp = Math.cos(tangage)
    const dy = Math.sin(tangage)
    this.detour = lisser(this.detour, this.longerLeMur(lacet, cp, dy), 20, dt)
    const autour = lacet + this.detour
    const dx = -Math.sin(autour) * cp
    const dz = -Math.cos(autour) * cp
    const libre = this.mesurerLeRecul(autour, dx, dy, dz)
    this.permis = Math.min(this.avantLeSol, lisser(Math.min(this.permis, this.recul), libre, libre < this.permis ? 26 : 7, dt))
    const distance = Math.max(DISTANCE_MIN, Math.min(this.recul * (1 - SE_COLLE * pres), this.permis))

    const elan = Math.min(18, regles.champVitesse * Math.max(0, vitesse - 7))
    this.champ = lisser(this.champ, regles.champ + (this.portrait ? 8 : 0) + elan, 5, dt)
    const dashe = vue.mouvement === 'dash'
    // Tant qu'il tend son fouet, ou retient un coup lourd, l'image se resserre. Elle s'ouvre quand il part.
    const vaPartir = vue.mouvement === 'propulsion' || (vue.mouvement === 'catapulte' && vue.fouet.pret)
    const tendu = vaPartir ? SE_RESSERRE : vue.mouvement === 'fouet' || vue.mouvement === 'attraper' ? vue.fouet.charge : retient ? Math.min(1, vue.frappe.charge) : 0
    const lache = vue.mouvement === 'coup' && !retient && vue.frappe.charge >= 1 && !vue.frappe.touche
    const part = file && vue.depuisDebut < CLAQUE ? COUP_DE_LA_FUSEE : vue.mouvement === 'catapulte' && vue.depuisDebut < EMPORTE ? COUP_DU_FOUET : 0
    this.coup = lisser(this.coup, dashe ? 1 : lache ? COUP_LOURD : part || (file ? FILE : vue.liquide ? COUP_DE_L_ENCRE : vue.mouvement === 'rail' ? COUP_DU_RAIL : -tendu), dashe || lache || part ? 24 : vaPartir ? 14 : 6, dt)
    this.oeil.fov = this.champ + COUP_DU_DASH * this.coup - RESSERRE * pres
    const { aspect } = this.oeil
    this.oeil.setViewOffset(aspect, 1, -this.cadre.x * aspect, this.cadre.y, aspect, 1)
    const { position } = this.oeil
    position.set(this.cible.x + dx * distance, this.cible.y + dy * distance, this.cible.z + dz * distance)
    this.temps += dt
    this.secousse *= Math.exp(-SE_CALME * dt)
    const tremble = (this.secousse * TREMBLE * this.tremblement) / 100
    position.x += Math.cos(lacet) * Math.sin(this.temps * 91) * tremble
    position.y += Math.sin(this.temps * 113) * tremble
    position.z -= Math.sin(lacet) * Math.sin(this.temps * 91) * tremble
    // Décalée, elle regarde toujours là où le joueur la tourne : c'est lui qui bouge dans l'image.
    this.oeil.lookAt(position.x + Math.sin(lacet) * cp, position.y - dy, position.z + Math.cos(lacet) * cp)
    this.oeil.updateMatrixWorld()
  }

  /** La place d'un point de la ville dans l'image, de 0 à 1 depuis le coin en haut à gauche. Null s'il est derrière elle. */
  situer(x: number, y: number, z: number): { x: number; y: number } | null {
    POINT.set(x, y, z).project(this.oeil)
    return POINT.z < 1 ? { x: (POINT.x + 1) / 2, y: (1 - POINT.y) / 2 } : null
  }

  private get portrait(): boolean {
    return this.oeil.aspect < 0.8
  }

  private reculVoulu({ camera }: Reglages, vitesse: number): number {
    return (camera.distance * (this.portrait ? 1.33 : 1) + Math.min(3, camera.recul * vitesse)) * this.cadre.zoom
  }

  /** Sans regard du joueur, la caméra se replace doucement derrière la course. */
  private revenirDerriere(vue: Vue, reglages: Reglages, dt: number): void {
    this.depuisRegard += dt
    if (vue.vitesse < 1.5 || reglages.camera.retour === 0) return
    const rampe = borner((this.depuisRegard - DELAI_RETOUR) / RAMPE_RETOUR, 0, 1)
    if (rampe === 0) return
    const ecart = angleCourt(Math.atan2(vue.vx, vue.vz) - this.lacet)
    const allure = Math.min(1, vue.vitesse / Math.max(1, reglages.course.croisiere))
    // Le sinus la laisse tranquille quand il court droit vers elle.
    this.lacet += reglages.camera.retour * Math.sin(ecart) * allure * rampe * dt
    this.tangage = lisser(this.tangage, TANGAGE_REPOS, 0.8 * rampe * allure, dt)
  }

  /** Il se bat en l'air, esquive ou contre : elle choisit son côté au début, et le garde jusqu'au bout. Le joueur peut toujours tourner autour. Vrai tant que dure un duel en l'air. */
  private passerDeCote({ mouvement, frappe, auSol, mannequins, esquive, placeDEsquive, contre, x, z }: Vue, dt: number): boolean {
    const cible = mannequins[frappe.cible]
    const enLAir = mouvement === 'coup' && !auSol && cible?.etat === 'suspendu'
    const lui = enLAir ? cible : mouvement === 'esquive' ? esquive.lui : mouvement === 'contre' ? contre.lui : null
    if (lui && (this.duel === 0 || enLAir !== this.enLAir)) {
      this.deCote = this.sEcarter(lui.x - x, lui.z - z, enLAir ? DE_PROFIL : ESQUIVE_DE_BIAIS[mouvement === 'contre' || esquive.parfaite ? 'parfaite' : 'ordinaire'])
      this.enLAir = enLAir
    }
    // Sur le côté, son pas suffit à montrer l'autre : plus de biais, et l'autre sortirait de l'image.
    if (mouvement === 'esquive' && esquive.genre === 'cote' && (!esquive.parfaite || placeDEsquive > IL_FILE)) this.deCote = 0
    this.duel = lui ? A_SUIVRE : Math.max(0, this.duel - dt)
    this.profil.avancer(this.duel > 0 ? this.deCote : 0, this.duel > 0 ? VA_DE_COTE : EN_REVIENT, dt)
    return this.duel > 0 && this.enLAir
  }

  /** De combien tourner autour de lui pour que cette ligne-là soit vue au moins de cet angle, par le plus court. */
  private sEcarter(ex: number, ez: number, angle: number): number {
    const ecart = angleCourt(Math.atan2(ex, ez) - this.lacet - this.profil.valeur)
    const vu = Math.abs(ecart)
    return (ecart < 0 ? -1 : 1) * (vu - borner(vu, angle, Math.PI - angle))
  }

  /** Le point visé traîne un peu derrière lui, ou le dépasse quand il s'arrête net : on le sort des murs, sans à-coup. */
  private retenirLaCible(vue: Vue, hauteur: number, dt: number): void {
    const { cible, retenue } = this
    cible.set(this.x.valeur, this.y.valeur, this.z.valeur)
    const ox = vue.x
    const oy = vue.y + Math.min(hauteur, 1.2)
    const oz = vue.z
    const [ex, ey, ez] = [cible.x - ox, cible.y - oy, cible.z - oz]
    const ecart = Math.hypot(ex, ey, ez)
    const impact = ecart < 0.05 ? null : this.terrain.rayon(ox, oy, oz, ex / ecart, ey / ecart, ez / ecart, ecart + 0.1, gene)
    // La part du chemin qu'il faut lui retirer.
    const trop = impact ? 1 - Math.max(0, impact.distance - 0.1) / ecart : 0
    retenue.set(lisser(retenue.x, -ex * trop, RETENUE, dt), lisser(retenue.y, -ey * trop, RETENUE, dt), lisser(retenue.z, -ez * trop, RETENUE, dt))
    cible.add(retenue)
  }

  /**
   * Un mur lui coupe la vue de biais, comme quand il court dessus : elle se décale pour le longer.
   * Sans ça, elle viendrait se coller au perso. Renvoie l'angle à ajouter autour de lui.
   */
  private longerLeMur(lacet: number, cp: number, dy: number): number {
    const { x, y, z } = this.cible
    const [ax, az] = [-Math.sin(lacet), -Math.cos(lacet)]
    let mur: Impact | null = null
    let ecart = 0
    for (const cote of [0, LARGEUR, -LARGEUR]) {
      const [ox, oz] = [-az * cote, ax * cote]
      const impact = this.terrain.rayon(x + ox, y, z + oz, ax * cp, dy, az * cp, mur?.distance ?? this.recul + MARGE_MUR, gene)
      if (!impact || Math.abs(impact.ny) > 0.5) continue
      mur = impact
      ecart = -((ox + ax * cp * impact.distance) * impact.nx + (oz + az * cp * impact.distance) * impact.nz)
    }
    if (!mur) return 0
    // L'angle entre son recul et le mur : celui d'aujourd'hui, et celui qui la garderait à bonne distance.
    const vers = Math.asin(borner(-(ax * mur.nx + az * mur.nz), -1, 1))
    const voulu = Math.asin(borner((ECART_DU_MUR - ecart) / (this.recul * cp), -1, 1))
    const angle = vers + voulu
    // Trop de biais, se décaler ne suffirait pas : elle s'approche.
    return Math.sign(az * mur.nx - ax * mur.nz) * angle * palier(2 * DETOUR, DETOUR, angle)
  }

  /** Jusqu'où reculer sans entrer dans un mur. */
  private mesurerLeRecul(lacet: number, dx: number, dy: number, dz: number): number {
    const cx = Math.cos(lacet)
    const cz = -Math.sin(lacet)
    let libre = this.recul
    this.avantLeSol = Infinity
    for (const [cote, haut] of ECARTS) {
      const ox = this.cible.x + cx * cote
      const oy = this.cible.y + haut
      const oz = this.cible.z + cz * cote
      const impact = this.terrain.rayon(ox, oy, oz, dx, dy, dz, this.recul + MARGE_MUR, gene)
      if (!impact) continue
      libre = Math.min(libre, impact.distance - MARGE_MUR)
      if (impact.ny > 0.5) this.avantLeSol = Math.min(this.avantLeSol, impact.distance - MARGE_SOL)
    }
    return Math.max(DISTANCE_MIN, libre)
  }
}

const POINT = new THREE.Vector3()
