import { angleCourt, borner } from '../../../commun/maths'
import { barre } from '../../../simulation/mouvements/barre'
import { seRecevoir } from '../../../simulation/mouvements/en-lair'
import { poteau } from '../../../simulation/mouvements/poteau'
import { secondSaut } from '../../../simulation/mouvements/second-saut'
import { type Bord, chercherUnBord } from './bord'
import { aPlat, Jet, type Point } from './jet'
import type { Jeu, Mouvement } from './jeu'
import { appuiPourVoler } from './vol'

/** Elle passe un peu au-dessus du bord. */
const MARGE = 0.25
/** Une courbe plus serrée que ça, en m/s², serait trop cassée : elle prend un peu plus de temps, sans dépasser cette durée. Son vol le plus court, en secondes. */
const [PESE_MAX, VOL_MIN, VOL_MAX] = [40, 0.3, 1.4]
/** Quelque chose l'arrêterait en chemin : elle passe par-dessus, en cloche. Sous un plafond, elle file presque droit. */
const DETOURS = [26, 3]
/** Sa route n'est jamais une ligne tracée à la règle : elle s'en écarte au plus entre ces deux parts de la distance. */
const S_INCURVE = [0.045, 0.085] as const
/** À partir de cette distance, elle y va en deux fois : une explosion l'envoie de côté et vers le haut, une autre la rabat sur le bord. */
const EN_DEUX_FOIS = 21
/** Cette première étape : à quelle part du chemin, écartée de quelle part de la distance, et de combien au-dessus de la ligne droite, en mètres. */
const [EN_CHEMIN, ECARTEE, AU_DESSUS] = [[0.35, 0.43], [0.13, 0.18], [1.2, 2.6]] as const
/** Ce qui l'y fait retomber, en m/s². Et l'air l'y freine moins : elle n'a pas le temps de s'arrêter avant l'autre explosion. Elle n'y passe pas à moins de ça d'un mur. */
const [PESE_EN_CHEMIN, RALENTIT, LARGE] = [8, 0.9, 0.8]
/** La deuxième explosion ne part jamais juste avant d'arriver : il lui reste toujours au moins ce temps de vol. */
const ENCORE_LOIN = 0.5
/** Elle file déjà de côté à cette vitesse : sa route continue de ce côté-là. */
const DEJA_DE_COTE = 1.5
/** Elle pose le pied sur le bord sans tomber plus vite que ça, et en repart à une allure entre ces deux-là. */
const [POSE, SORTIE_MIN, SORTIE_MAX] = [-3, 11, 15]
/** Pousser ailleurs, sauter ou voler en route lui rend la main. Elle garde son élan, jusqu'à ces vitesses à plat et en montée. */
const [LIBRE_MAX, MONTE_MAX, PROTEGE] = [22, 15, 0.2]
/** Arrêtée par quelque chose pendant ce temps-là, elle abandonne. Elle avance alors de moins que cette part. */
const [PATIENCE, BLOQUE] = [0.1, 0.35]
const PRISES = { barre, poteau }
/** Tout près du bord, c'est lui qu'elle trouverait sur sa route. */
const JUSQU_AU_BORD = 0.8

/** Son vol vers le bord qu'elle a visé. */
export interface Elan {
  readonly bord: Bord
  readonly jet: Jet
  /** Une autre explosion l'attend au bout de ce vol-ci : de combien elle la fera tourner, en radians, positif vers sa gauche. Null : c'est le bord. */
  readonly relance: number | null
  /** Le temps qu'il lui reste avant d'y être. */
  reste: number
  bloque: number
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
    const { bord, jet, relance } = elan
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
      return reprendreLaMain(jeu)
    } else if (secondSaut.peutCommencer(jeu)) {
      reprendreLaMain(jeu)
      return 'second saut'
    } else if (jeu.sautDemande <= 0 && appuiPourVoler(jeu)) {
      reprendreLaMain(jeu)
      return 'vol'
    }

    // Sa vitesse au milieu du pas : elle arrive exactement là où il faut.
    const depuis = jet.duree - elan.reste
    jet.porter(corps, Math.max(0, depuis - dt / 2), depuis + dt / 2)
    const { x, y, z } = corps
    const prevu = Math.hypot(corps.vitesse, corps.vy) * dt
    if (corps.vitesse > 0.5) jeu.tournerVers(corps.vx, corps.vz, dt)
    const choc = corps.voler(terrain, 0, Infinity, dt)
    elan.reste -= dt

    if (relance === null) {
      if (bord.genre !== 'bord' && PRISES[bord.genre].peutCommencer(jeu)) return arrivee(jeu, bord, elan.pret ? 'rebond' : bord.genre)
      if (elan.reste <= 0 || (choc !== null && elan.reste < PATIENCE)) return seposer(jeu, elan, choc)
      if (choc !== null && elan.reste < jet.duree * 0.35) return seRecevoir(jeu, choc)
    }
    if (choc !== null) {
      // Elle frôle le sol en partant, sans s'y poser.
      corps.quitterLeSol()
      corps.vy = Math.max(corps.vy, 0)
    }
    const avance = Math.hypot(corps.x - x, corps.y - y, corps.z - z)
    elan.bloque = avance < prevu * BLOQUE ? elan.bloque + dt : 0
    if (elan.bloque <= PATIENCE) return null
    // Arrêtée avant sa deuxième explosion : elle s'en sert tout de suite.
    if (relance === null) return 'chute'
    lancer(jeu, bord, elan)
    return null
  },

  finir({ pouvoirs }) {
    pouvoirs.elan = pouvoirs.frappe = null
  },
}

/** Une explosion la jette vers ce bord, d'où qu'elle soit. `avant` : elle y volait déjà, et ceci la relance. */
function lancer(jeu: Jeu, bord: Bord, avant: Elan | null): void {
  const { corps, ordres, pouvoirs } = jeu
  const vers = { x: bord.piedsX - corps.x, y: bord.piedsY + MARGE - corps.y, z: bord.piedsZ - corps.z }
  const cote = avant ? 0 : choisirUnCote(jeu, vers)
  const etape = avant ? null : enDeuxFois(jeu, vers, cote)
  const jet = etape?.jet ?? versLeBord(jeu, corps, vers, cote, avant ? ENCORE_LOIN : VOL_MIN)
  const { x, y, z } = jet.elan
  pouvoirs.exploser(jeu, Math.atan2(x, z), Math.hypot(x, z), y, avant ? 'relance' : 'propulsion')
  const { pousseX, pousseZ, pret } = avant ?? { pousseX: ordres.x * ordres.force, pousseZ: ordres.z * ordres.force, pret: false }
  pouvoirs.elan = { bord, jet, relance: etape?.relance ?? null, reste: jet.duree, bloque: 0, pousseX, pousseZ, pret }
}

/** De quel côté de la ligne droite passera sa route : 1 à sa gauche, -1 à sa droite. Celui où elle file déjà, sinon chacun son tour. */
function choisirUnCote({ corps, pouvoirs }: Jeu, { x, z }: Point): number {
  const deja = (corps.vx * z - corps.vz * x) / (Math.hypot(x, z) || 1)
  pouvoirs.cote = Math.abs(deja) > DEJA_DE_COTE ? Math.sign(deja) : -pouvoirs.cote
  return pouvoirs.cote
}

/** Le vol de `de` jusqu'au bord, d'une seule explosion. `cote` : par où sa route s'incurve, ou 0. */
function versLeBord({ terrain, pouvoirs }: Jeu, de: Point, vers: Point, cote: number, auMoins: number): Jet {
  const loin = Math.hypot(vers.x, vers.y, vers.z)
  let duree = Math.max(auMoins, loin / pouvoirs.reglages.propulsion.allure)
  // Au pied d'un mur, ou bien au-dessus du bord, son vol serait trop cassé.
  while (duree < VOL_MAX && aPlat(vers.y, duree) > PESE_MAX) duree *= 1.08
  const ecart = cote * Math.hypot(vers.x, vers.z) * pouvoirs.varier(...S_INCURVE)
  const essais = [aPlat(vers.y, duree), ...DETOURS].flatMap((pese) => (cote ? [ecart, -ecart, 0] : [0]).map((essai) => new Jet(vers, duree, pese, essai)))
  return essais.find((jet) => jet.passe(terrain, de, JUSQU_AU_BORD)) ?? essais.at(-1)!
}

/** De loin, la première de ses deux explosions l'envoie de côté et vers le haut : ce vol-là, et de combien l'autre la fera tourner. Null : trop près, ou pas la place. */
function enDeuxFois(jeu: Jeu, vers: Point, cote: number): { jet: Jet; relance: number } | null {
  const { corps, terrain, pouvoirs } = jeu
  if (Math.hypot(vers.x, vers.y, vers.z) < EN_DEUX_FOIS) return null
  const [part, ecart, haut] = [pouvoirs.varier(...EN_CHEMIN), pouvoirs.varier(...ECARTEE), pouvoirs.varier(...AU_DESSUS)]
  for (const essai of [cote, -cote]) {
    const etape = { x: vers.x * part + vers.z * ecart * essai, y: vers.y * part + haut, z: vers.z * part - vers.x * ecart * essai }
    const [de, suite] = [{ x: corps.x + etape.x, y: corps.y + etape.y, z: corps.z + etape.z }, { x: vers.x - etape.x, y: vers.y - etape.y, z: vers.z - etape.z }]
    const jet = new Jet(etape, Math.max(VOL_MIN, Math.hypot(etape.x, etape.y, etape.z) / pouvoirs.reglages.propulsion.allure), PESE_EN_CHEMIN, 0, RALENTIT)
    if (terrain.mur(de.x, de.z, LARGE, de.y + 0.3, de.y + 1.7) || !jet.passe(terrain, corps, 1)) continue
    if (!versLeBord(jeu, de, suite, 0, ENCORE_LOIN).passe(terrain, de, JUSQU_AU_BORD)) continue
    return { jet, relance: angleCourt(Math.atan2(suite.x, suite.z) - Math.atan2(etape.x, etape.z)) }
  }
  return null
}

/** Il pousse à l'opposé de son vol, ou en travers, et ce n'est plus ce qu'il faisait en partant. */
function pousseAilleurs({ corps, ordres: { x, z, force }, depuisDebut }: Jeu, { pousseX, pousseZ }: Elan): boolean {
  if (force < 0.3 || depuisDebut < PROTEGE || corps.vitesse < 0.1) return false
  return (x * corps.vx + z * corps.vz) / corps.vitesse < 0.3 && x * pousseX + z * pousseZ < 0.7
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
  const { corps } = jeu
  if (pret) return arrivee(jeu, bord, 'rebond')
  arrivee(jeu, bord, '')
  if (bord.genre !== 'bord') return 'chute'
  if (corps.vitesse < SORTIE_MIN) corps.filer(Math.atan2(-bord.nx, -bord.nz), SORTIE_MIN)
  else corps.filer(corps.direction, Math.min(corps.vitesse, SORTIE_MAX))
  if (choc !== null) return seRecevoir(jeu, choc)
  corps.quitterLeSol()
  corps.vy = borner(corps.vy, POSE, 0)
  return 'chute'
}
