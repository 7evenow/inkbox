import { angleCourt, borner } from '../../../commun/maths'
import { barre } from '../../../simulation/mouvements/barre'
import { seRecevoir } from '../../../simulation/mouvements/en-lair'
import { poteau } from '../../../simulation/mouvements/poteau'
import { secondSaut } from '../../../simulation/mouvements/second-saut'
import { type Bord, chercherUnBord, glisser } from './bord'
import { aPlat, Jet, type Point } from './jet'
import type { Jeu, Mouvement } from './jeu'
import { veutVoler } from './vol'

/** Elle passe un peu au-dessus du bord. */
const MARGE = 0.25
/** Une courbe plus serrée que ça, en m/s², serait trop cassée : elle prend un peu plus de temps, sans dépasser cette durée. Son vol le plus court, en secondes. */
const [PESE_MAX, VOL_MIN, VOL_MAX] = [40, 0.27, 1.4]
/** Quelque chose l'arrêterait en chemin : elle passe par-dessus, en cloche. Sous un plafond, elle file presque droit. */
const DETOURS = [26, 3]
/** À partir de cette distance, elle y va en deux fois : en chemin, une autre explosion la relance tout droit, plus vite encore. */
const EN_DEUX_FOIS = 25
/** Cette première étape : à quelle part du chemin, et de combien au-dessus de la ligne droite, en mètres. Elle n'y passe pas à moins de ça d'un mur. */
const [EN_CHEMIN, AU_DESSUS, LARGE] = [[0.32, 0.38], [0.9, 1.7], 0.8] as const
/** Ce qui l'y fait retomber, en m/s². Et l'air l'y freine à peine : la deuxième explosion s'ajoute à son élan. */
const [PESE_EN_CHEMIN, RALENTIT] = [14, 0.25]
/** La deuxième explosion ne part jamais juste avant d'arriver : il lui reste toujours au moins ce temps de vol. */
const ENCORE_LOIN = 0.42
/** Un crochet pour éviter quelque chose dure au moins ce temps-là, en secondes. */
const CROCHET = 0.16
/** Une explosion n'est pas réglée au millimètre : elle part un peu à côté, de cette part de la distance. Sa main la ramène. */
const A_COTE = [0.05, 0.075] as const
/** Elle filait déjà de côté, à au moins cette vitesse en m/s : son élan l'emporte d'autant de mètres par m/s, et au plus de tant. */
const [DEJA_DE_COTE, EMPORTEE, AU_PLUS] = [1.5, 0.2, 2.4]
/** Sa main la ramène quand il lui reste cette part de son vol. Un vol plus court que ça, en secondes, n'en a pas besoin. */
const [SE_CORRIGE, ASSEZ_LONG] = [0.62, 0.4]
/** Et elle la pousse aussi en avant : la fin de son vol dure cette part du temps prévu. */
const ACCELERE = 0.84
/** Il pousse de côté en plein vol : une main la dévie de tant de mètres le long du bord, au plus une fois tous les tant, et pas juste avant d'arriver. En secondes. */
const [DEVIE, TOUS_LES, TROP_TARD] = [2.4, 0.2, 0.16]
/** Elle passe le bord en montant encore un peu, entre ces deux vitesses, et garde son élan, entre ces deux-là. Sans rien demander, il s'arrête à la dernière. En m/s. */
const [PASSE, SORTIE_MIN, SORTIE_MAX, SANS_RIEN] = [[0.5, 5], 12, 20, 13] as const
/** Pousser ailleurs, sauter ou voler en route lui rend la main. Elle garde son élan, jusqu'à ces vitesses à plat et en montée. */
const [LIBRE_MAX, MONTE_MAX, PROTEGE] = [30, 15, 0.2]
/** Il pousse vers l'arrière, à partir de là : il ne la dévie pas, il l'arrête. */
const VERS_L_ARRIERE = -0.35
/** Quelque chose l'arrête : elle avance de moins que cette part de son allure. Au bout de ce temps-là, une explosion la fait passer à côté, en secondes. */
const [PATIENCE, BLOQUE] = [0.025, 0.4]
/** Elle ne fait pas plus de crochets que ça pour un même bord. */
const CROCHETS = 2
/** Rien ne passe tout droit : elle passe d'abord par là, au-dessus ou à côté. De côté, vers le haut et en avant, en mètres. */
const PAR_AILLEURS = [[0, 3, 0.5], [2.6, 0.8, 1], [-2.6, 0.8, 1], [0, 6, 0], [4.5, 1.5, 0], [-4.5, 1.5, 0]] as const
/** Tout près du bord, un choc veut dire qu'elle y est. En secondes. */
const Y_EST = 0.1
const PRISES = { barre, poteau }
/** Arrivée sur un toit de voiture, il lui reste au plus cet élan, en m/s. */
const SUR_PLACE = 1.5
/** Tout près du bord, c'est lui qu'elle trouverait sur sa route. */
const JUSQU_AU_BORD = 0.8

/** Son vol vers le bord qu'elle a visé. */
export interface Elan {
  bord: Bord
  jet: Jet
  /** Combien dure ce vol, en secondes. */
  duree: number
  /** Elle est partie un peu à côté, d'autant : une main va la ramener, quand il lui restera ce temps. Null : elle est dans l'axe. */
  ecart: (Point & { readonly a: number }) | null
  /** Le temps avant que le joueur puisse encore la dévier. */
  repos: number
  /** Une autre explosion l'attend au bout de ce vol-ci : de combien elle la fera tourner, en radians, positif vers sa gauche. Null : c'est le bord. */
  readonly relance: number | null
  /** Le temps qu'il lui reste avant d'y être. */
  reste: number
  bloque: number
  /** Combien de fois elle a déjà dû contourner quelque chose. */
  readonly crochets: number
  /** Là où il poussait en partant. */
  readonly pousseX: number
  readonly pousseZ: number
  /** Espace est tombé au bon moment : elle repartira du bord. */
  pret: boolean
}

/** E, en regardant un bord : une explosion l'y porte d'un trait. */
export const versUnBord: Mouvement = {
  nom: 'vers un bord',
  coupe: true,
  tient: true,

  peutCommencer: (jeu) => jeu.pouvoirs.peutExploser(jeu) && chercherUnBord(jeu) !== null,

  commencer(jeu) {
    lancer(jeu, chercherUnBord(jeu)!, null)
    jeu.rendreLesSauts()
    jeu.tempsDepuisLeBord = Infinity
  },

  avancer(jeu, dt) {
    const { corps, terrain, pouvoirs } = jeu
    const elan = pouvoirs.elan!
    const { bord, duree, relance } = elan
    pouvoirs.depuisPropulsion = 0
    if (pouvoirs.subir(jeu, dt)) return null
    if (jeu.lache) return reprendreLaMain(jeu)
    if (relance !== null && elan.reste <= 0) {
      lancer(jeu, bord, elan)
      return null
    }
    // En approchant du bord, Espace est retenu : elle en repartira en le touchant. Avant, c'est un saut comme un autre.
    if (jeu.appuiNeuf && relance === null && elan.reste < pouvoirs.reglages.propulsion.enAvance) {
      elan.pret = true
      jeu.appuiNeuf = false
      jeu.sautDemande = 0
    } else if (!elan.pret && pousseAilleurs(jeu, elan)) {
      if (!deviee(jeu, elan)) return reprendreLaMain(jeu)
    } else if (secondSaut.peutCommencer(jeu)) {
      reprendreLaMain(jeu)
      return 'second saut'
    } else if (pouvoirs.volNeuf && veutVoler(jeu)) {
      reprendreLaMain(jeu)
      return 'vol'
    }

    elan.repos -= dt
    if (elan.ecart && elan.reste <= elan.ecart.a) ramener(jeu, elan, bord)

    // Sa vitesse au milieu du pas : elle arrive exactement là où il faut.
    const depuis = elan.jet.duree - elan.reste
    elan.jet.porter(corps, Math.max(0, depuis - dt / 2), depuis + dt / 2)
    const { x, y, z } = corps
    if (corps.vitesse > 0.5) jeu.tournerVers(corps.vx, corps.vz, dt)
    const choc = corps.voler(terrain, 0, Infinity, dt)
    elan.reste -= dt

    if (relance === null) {
      const { bord } = elan
      if ((bord.genre === 'barre' || bord.genre === 'poteau') && PRISES[bord.genre].peutCommencer(jeu)) return arrivee(jeu, bord, elan.pret ? 'rebond' : bord.genre)
      if (elan.reste <= 0 || (choc !== null && elan.reste < Y_EST)) return seposer(jeu, elan, choc)
      if (choc !== null && elan.reste < duree * 0.35) return seRecevoir(jeu, choc)
    }
    if (choc !== null) {
      // Elle frôle le sol en partant, sans s'y poser.
      corps.quitterLeSol()
      corps.vy = Math.max(corps.vy, 0)
    }
    const avance = Math.hypot(corps.x - x, corps.y - y, corps.z - z)
    elan.bloque = avance < elan.jet.allure * BLOQUE * dt ? elan.bloque + dt : 0
    if (elan.bloque <= PATIENCE) return null
    // Elle ne reste jamais collée à ce qui l'arrête : une explosion la fait passer à côté, ou elle abandonne avec son élan.
    if (elan.reste < Y_EST) return seposer(jeu, elan, null)
    if (elan.crochets >= CROCHETS || !lancer(jeu, bord, elan, true)) return reprendreLaMain(jeu)
    return null
  },

  finir({ pouvoirs }) {
    pouvoirs.elan = pouvoirs.frappe = null
  },
}

/** Une explosion la jette vers ce bord, d'où qu'elle soit. `avant` : elle y volait déjà, et ceci la relance. `coincee` : quelque chose l'arrêtait. Faux : elle ne passerait pas. */
function lancer(jeu: Jeu, bord: Bord, avant: Elan | null, coincee = false): boolean {
  const { corps, ordres, pouvoirs } = jeu
  const vers = versLui(jeu, bord, avant ? 0 : pouvoirs.retenue)
  const direct = versLeBord(jeu, corps, vers, avant && !coincee && avant.crochets === 0 ? ENCORE_LOIN : VOL_MIN)
  const passe = !coincee && direct.passe(jeu.terrain, corps, JUSQU_AU_BORD)
  const etape = (avant ? null : enDeuxFois(jeu, vers)) ?? (passe ? null : parAilleurs(jeu, vers))
  if (coincee && !etape) return false
  const juste = etape?.jet ?? direct
  const ecart = etape || juste.duree < ASSEZ_LONG ? null : unPeuACote(jeu, vers)
  const faux = ecart && juste.vise({ x: vers.x + ecart.x, y: vers.y + ecart.y, z: vers.z + ecart.z })
  const jet = faux?.passe(jeu.terrain, corps, JUSQU_AU_BORD) ? faux : juste
  const { x, y, z } = jet.elan
  pouvoirs.exploser(jeu, Math.atan2(x, z), Math.hypot(x, z), y, avant ? 'relance' : 'propulsion')
  const { pousseX, pousseZ, pret } = avant ?? { pousseX: ordres.x * ordres.force, pousseZ: ordres.z * ordres.force, pret: false }
  const { duree } = jet
  pouvoirs.elan = { bord, jet, duree, ecart: ecart && jet === faux ? { ...ecart, a: duree * SE_CORRIGE } : null, repos: 0, relance: etape?.relance ?? null, reste: duree, bloque: 0, crochets: (avant?.crochets ?? 0) + (coincee ? 1 : 0), pousseX, pousseZ, pret }
  return true
}

/** Le chemin jusqu'au bord. `dans` : elle part dans ce temps-là, et avance encore d'ici là. */
const versLui = ({ corps }: Jeu, bord: Bord, dans = 0): Point => ({ x: bord.piedsX - corps.x - corps.vx * dans, y: bord.piedsY + MARGE - corps.y, z: bord.piedsZ - corps.z - corps.vz * dans })

/** Son élan de côté l'emporte. Lancée tout droit, l'explosion la pousse quand même un peu trop d'un côté, un peu trop haut ou trop bas. */
function unPeuACote({ corps, pouvoirs }: Jeu, { x, y, z }: Point): Point {
  const plat = Math.hypot(x, z) || 1
  const deja = (corps.vx * z - corps.vz * x) / plat
  const loin = Math.hypot(plat, y) * pouvoirs.varier(...A_COTE)
  pouvoirs.cote = Math.abs(deja) > DEJA_DE_COTE ? Math.sign(deja) : -pouvoirs.cote
  const cote = pouvoirs.cote * Math.max(loin, Math.min(AU_PLUS, Math.abs(deja) * EMPORTEE))
  return { x: (z / plat) * cote, y: loin * pouvoirs.varier(-0.6, 0.6), z: (-x / plat) * cote }
}

/** Une main la remet sur sa route, ou l'envoie un peu plus loin. Son explosion lui donne juste ce qu'il faut de vitesse. Faux : quelque chose l'arrêterait. */
function ramener(jeu: Jeu, elan: Elan, bord: Bord): boolean {
  const { corps, terrain, pouvoirs } = jeu
  elan.ecart = null
  const depuis = elan.duree - elan.reste
  const jet = elan.jet.devie(versLui(jeu, bord), elan.reste * ACCELERE)
  if (!jet.passe(terrain, corps, JUSQU_AU_BORD)) return false
  elan.bord = bord
  elan.jet = jet
  elan.reste = jet.duree
  elan.duree = depuis + jet.duree
  pouvoirs.pousserDUneMain(jeu, jet.elan)
  return true
}

/** Il pousse de côté : une main l'envoie plus loin le long du bord. Faux : il veut aller ailleurs. */
function deviee(jeu: Jeu, elan: Elan): boolean {
  const { corps, ordres: { x, z } } = jeu
  if ((x * corps.vx + z * corps.vz) / corps.vitesse < VERS_L_ARRIERE) return false
  if (elan.repos > 0 || elan.relance !== null || elan.reste < TROP_TARD) return true
  const bord = glisser(jeu, elan.bord, x, z, DEVIE)
  if (!bord || !ramener(jeu, elan, bord)) return false
  elan.repos = TOUS_LES
  return true
}

/** Le vol de `de` jusqu'au bord, d'une seule explosion, tout droit. */
function versLeBord({ terrain, pouvoirs }: Jeu, de: Point, vers: Point, auMoins: number): Jet {
  const loin = Math.hypot(vers.x, vers.y, vers.z)
  let duree = Math.max(auMoins, loin / pouvoirs.reglages.propulsion.allure)
  // Au pied d'un mur, ou bien au-dessus du bord, son vol serait trop cassé.
  while (duree < VOL_MAX && aPlat(vers.y, duree) > PESE_MAX) duree *= 1.08
  const essais = [aPlat(vers.y, duree), ...DETOURS].map((pese) => new Jet(vers, duree, pese))
  return essais.find((jet) => jet.passe(terrain, de, JUSQU_AU_BORD)) ?? essais.at(-1)!
}

/** De loin, la première de ses deux explosions l'envoie un peu au-dessus de sa route : ce vol-là, et de combien l'autre la fera tourner. Null : trop près, ou pas la place. */
function enDeuxFois(jeu: Jeu, vers: Point): { jet: Jet; relance: number } | null {
  const { corps, terrain, pouvoirs } = jeu
  if (Math.hypot(vers.x, vers.y, vers.z) < EN_DEUX_FOIS) return null
  const part = pouvoirs.varier(...EN_CHEMIN)
  const etape = { x: vers.x * part, y: vers.y * part + pouvoirs.varier(...AU_DESSUS), z: vers.z * part }
  const de = { x: corps.x + etape.x, y: corps.y + etape.y, z: corps.z + etape.z }
  const suite = { x: vers.x - etape.x, y: vers.y - etape.y, z: vers.z - etape.z }
  const jet = new Jet(etape, Math.max(VOL_MIN, Math.hypot(etape.x, etape.y, etape.z) / pouvoirs.reglages.propulsion.allure), PESE_EN_CHEMIN, RALENTIT)
  if (terrain.mur(de.x, de.z, LARGE, de.y + 0.3, de.y + 1.7) || !jet.passe(terrain, corps, 1)) return null
  if (!versLeBord(jeu, de, suite, ENCORE_LOIN).passe(terrain, de, JUSQU_AU_BORD)) return null
  return { jet, relance: angleCourt(Math.atan2(suite.x, suite.z) - Math.atan2(etape.x, etape.z)) }
}

/** Quelque chose est sur sa route : une première explosion la fait passer au-dessus ou à côté, une autre l'envoie de là jusqu'au bord. Null : rien ne passe. */
function parAilleurs(jeu: Jeu, vers: Point): { jet: Jet; relance: number } | null {
  const { corps, terrain, pouvoirs } = jeu
  const plat = Math.hypot(vers.x, vers.z) || 1
  const [ax, az] = [vers.x / plat, vers.z / plat]
  for (const [cote, haut, devant] of PAR_AILLEURS) {
    const etape = { x: az * cote + ax * devant, y: Math.max(haut, cote === 0 ? vers.y + 1 : haut), z: -ax * cote + az * devant }
    const de = { x: corps.x + etape.x, y: corps.y + etape.y, z: corps.z + etape.z }
    const suite = { x: vers.x - etape.x, y: vers.y - etape.y, z: vers.z - etape.z }
    const jet = new Jet(etape, Math.max(CROCHET, Math.hypot(etape.x, etape.y, etape.z) / pouvoirs.reglages.propulsion.allure), PESE_EN_CHEMIN, RALENTIT)
    if (!jet.passe(terrain, corps, 1) || !versLeBord(jeu, de, suite, VOL_MIN).passe(terrain, de, JUSQU_AU_BORD)) continue
    return { jet, relance: angleCourt(Math.atan2(suite.x, suite.z) - Math.atan2(etape.x, etape.z)) }
  }
  return null
}

/** Il pousse de côté, ou à l'opposé de son vol, et ce n'est plus ce qu'il faisait en partant. */
function pousseAilleurs({ corps, ordres: { x, z, force }, depuisDebut }: Jeu, { pousseX, pousseZ }: Elan): boolean {
  if (force < 0.3 || depuisDebut < PROTEGE || corps.vitesse < 0.1) return false
  return (x * corps.vx + z * corps.vz) / corps.vitesse < 0.75 && x * pousseX + z * pousseZ < 0.75
}

function reprendreLaMain({ corps }: Jeu): string {
  if (corps.vitesse > LIBRE_MAX) corps.filer(corps.direction, LIBRE_MAX)
  corps.vy = Math.min(corps.vy, MONTE_MAX)
  return corps.vy > 0 ? 'envol' : 'chute'
}

function arrivee({ pouvoirs }: Jeu, bord: Bord, suite: string): string {
  pouvoirs.depuisLeBord = 0
  pouvoirs.bordTouche = bord
  return suite
}

/** Elle pose le pied sur le bord, et continue sur son élan. `choc` : elle touche déjà le sol. */
function seposer(jeu: Jeu, { bord, pret }: Elan, choc: number | null): string {
  const { corps, ordres } = jeu
  // Sur le toit d'une voiture, elle s'arrête.
  if (bord.genre === 'dessus') {
    arrivee(jeu, bord, '')
    corps.filer(corps.direction, Math.min(corps.vitesse, SUR_PLACE))
    if (choc !== null) return seRecevoir(jeu, choc)
    corps.quitterLeSol()
    corps.vy = Math.min(corps.vy, 0)
    return 'chute'
  }
  if (pret) return arrivee(jeu, bord, 'rebond')
  arrivee(jeu, bord, '')
  if (bord.genre !== 'bord') return 'chute'
  if (corps.vitesse < SORTIE_MIN) corps.filer(Math.atan2(-bord.nx, -bord.nz), SORTIE_MIN)
  else corps.filer(corps.direction, Math.min(corps.vitesse, ordres.force > 0.3 ? SORTIE_MAX : SANS_RIEN))
  if (choc !== null) return seRecevoir(jeu, choc)
  corps.quitterLeSol()
  corps.vy = borner(corps.vy, ...PASSE)
  return 'envol'
}
