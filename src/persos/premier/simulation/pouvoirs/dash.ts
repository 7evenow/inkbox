import { borner, enRadians, melanger, palier } from '../../../../commun/maths'
import { BAISSE, MARCHE, MARCHE_EN_LAIR, RAYON, RAYON_PIEDS } from '../../../../simulation/corps'
import { barre } from '../../../../simulation/mouvements/barre'
import { distanceVers, viser } from '../../../../simulation/mouvements/lancer'
import { poteau } from '../../../../simulation/mouvements/poteau'
import type { Solide } from '../../../../simulation/terrain'
import type { Jeu, Mouvement } from '../jeu'

/** Écart entre deux points de son chemin. */
const SONDE = 0.1
/** Il passe un peu plus près des murs qu'en courant : longer un mur ne l'arrête pas. */
const LARGEUR = RAYON - 0.08
/** Le sol peut descendre de cette hauteur entre deux points sans qu'il le quitte. */
const RECOLLEMENT = 0.25
/** Avec moins de place que ça devant lui, il ne part pas. */
const TROP_COURT = 0.9
/** À plat, un mur trop épais l'arrête un peu avant : de quoi y grimper sur sa lancée. */
const AVANT_LE_MUR = 0.6
/** Il s'ajuste à une barre au moins à cette distance de lui, et au plus à celle-là après la fin du dash. */
const [ASSEZ_LOIN, AU_DELA] = [1.2, 3.5]
/** Pour attraper une barre, ses pieds doivent en être à cette hauteur-là. Il descend ou monte un peu pour y arriver. */
const [SOUS_BARRE_MIN, SOUS_BARRE_MAX] = [1.3, 1.75]
const [DESCEND, MONTE] = [1.6, 0.9]

/**
 * Regard à peu près droit, il file à plat. Au-delà de `seuil`, en radians, il part d'un coup avec la pente `depart`,
 * puis de plus en plus raide. `elan` : sa vitesse verticale en ressortant, s'il filait à la verticale.
 */
const VERS_LE_HAUT = { seuil: 0.22, depart: 0.25, force: 1.9, elan: 11 }
const VERS_LE_BAS = { seuil: 0.5, depart: 0.2, force: 1.6, elan: 16 }

/** Le chemin d'un dash : une ligne droite, à plat, montante ou plongeante. Il suit le sol, et longe ce qui est trop épais. */
export interface Trait {
  readonly x: number
  readonly z: number
  readonly dx: number
  readonly dz: number
  /** Son inclinaison, en radians : positive, il monte. */
  readonly pente: number
  /** Sa longueur, en suivant le chemin. */
  readonly longueur: number
  /** Tous les `SONDE` mètres : de combien il a avancé à plat, et la hauteur de ses pieds. */
  readonly avances: readonly number[]
  readonly hauteurs: readonly number[]
  /** Sa vitesse en ressortant, à plat et vers le haut. */
  readonly sortie: number
  readonly vy: number
  /** Il est parti du sol, à plat. */
  readonly duSol: boolean
  /** Ce qu'il a déjà parcouru. */
  fait: number
}

/** De combien il a avancé à plat, et la hauteur de ses pieds, après cette longueur de chemin. */
export const avanceA = ({ avances }: Trait, longueur: number): number => lire(avances, longueur)
export const hauteurA = ({ hauteurs }: Trait, longueur: number): number => lire(hauteurs, longueur)

function lire(valeurs: readonly number[], longueur: number): number {
  const place = borner(longueur / SONDE, 0, valeurs.length - 1)
  const rang = Math.floor(place)
  return melanger(valeurs[rang]!, valeurs[Math.min(valeurs.length - 1, rang + 1)]!, place - rang)
}

export const sansTrait = (): Trait => ({
  x: 0,
  z: 0,
  dx: 0,
  dz: 1,
  pente: 0,
  longueur: 0,
  avances: [0],
  hauteurs: [0],
  sortie: 0,
  vy: 0,
  duSol: true,
  fait: 0,
})

/** Ce qu'il attrape au passage. */
const PRISES = [barre, poteau]

/** Une goutte d'encre : il disparaît, et réapparaît quelques mètres plus loin, là où regarde le joueur. */
export const dash: Mouvement = {
  nom: 'dash',
  tient: true,
  bas: true,
  coupe: true,
  intouchable: true,

  peutCommencer: (jeu) => jeu.pouvoirs.dashDemande > 0 && jeu.pouvoirs.encre.gouttes >= 1 && jeu.pouvoirs.depuisDash >= jeu.pouvoirs.reglages.pouvoirs.attente && tracer(jeu, jeu.mouvement) !== null,

  commencer(jeu) {
    const { corps } = jeu
    jeu.pouvoirs.trait = tracer(jeu, jeu.precedent)!
    jeu.pouvoirs.encre.depenser(1)
    jeu.pouvoirs.dashDemande = 0
    jeu.pouvoirs.depuisDash = 0
    jeu.verrou = 0
    // Il peut se servir encore une fois des murs qu'il vient de quitter, sauf pour monter toujours plus haut.
    // Mais pas de la barre ou du poteau qu'il lâche.
    jeu.murCouru = null
    if (jeu.pouvoirs.trait.pente <= 0) jeu.murGrimpe = null
    if (PRISES.some(({ nom }) => nom === jeu.precedent)) jeu.depuisLacher = 0
    corps.quitterLeSol()
    corps.cap = Math.atan2(jeu.pouvoirs.trait.dx, jeu.pouvoirs.trait.dz)
    jeu.signaler({ nom: 'dash' })
  },

  avancer(jeu, dt) {
    const { corps } = jeu
    const { trait, reglages } = jeu.pouvoirs
    const { x, z, dx, dz, longueur, sortie } = trait
    jeu.garderLeSaut()
    trait.fait = Math.min(longueur, trait.fait + (reglages.pouvoirs.distance / reglages.pouvoirs.duree) * dt)
    const avance = avanceA(trait, trait.fait)
    corps.porter(x + dx * avance, hauteurA(trait, trait.fait), z + dz * avance, dt)
    // Pour tout le reste, il va à la vitesse qu'il aura en ressortant.
    corps.filer(corps.cap, sortie)
    corps.vy = 0
    const prise = PRISES.find((mouvement) => mouvement.peutCommencer(jeu))
    if (prise) return prise.nom
    return trait.fait < longueur ? null : ressortir(jeu)
  },
}

function ressortir(jeu: Jeu): string {
  const { corps, terrain } = jeu
  const { trait } = jeu.pouvoirs
  corps.sortirDesMurs(terrain)
  const sol = terrain.sol(corps.x, corps.z, RAYON_PIEDS, corps.y + 0.05)
  if (sol && sol.hauteur >= corps.y - 0.05) {
    corps.prendrePied(sol)
    jeu.choc = jeu.depuisReception = 0
    return corps.peutSeRelever(terrain) ? 'course' : 'glissade'
  }
  // S'il passerait au-dessus d'une barre, il garde juste assez d'élan vers le haut pour l'attraper.
  const visee = jeu.lache ? null : viser(jeu, trait.dx, trait.dz, trait.sortie, Math.max(0, trait.vy))
  corps.vy = visee?.vy ?? trait.vy
  // Parti du sol, il peut encore sauter, comme en quittant un bord.
  if (trait.duSol) jeu.tempsDepuisLeBord = 0
  return corps.vy > 0 ? 'envol' : 'chute'
}

/** Là où il pousse, sinon là où regarde le joueur. Parti d'une course murale, il suit la face du mur. */
function direction({ corps, ordres, appui }: Jeu, depuis: string): [number, number] {
  const regard = ordres.regard ?? corps.cap
  let [x, z] = ordres.force > 0 ? [ordres.x, ordres.z] : [Math.sin(regard), Math.cos(regard)]
  const versLeMur = -(x * appui.nx + z * appui.nz)
  if (depuis === 'course murale' && versLeMur > 0) {
    x += appui.nx * versLeMur
    z += appui.nz * versLeMur
    const longueur = Math.hypot(x, z)
    if (longueur < 0.1) return [Math.sin(corps.cap), Math.cos(corps.cap)]
    return [x / longueur, z / longueur]
  }
  return [x, z]
}

/** Il monte ou plonge avec le regard du joueur. Au sol, il ne peut que monter. */
function penteVoulue({ corps, ordres, pouvoirs: { reglages } }: Jeu): number {
  const versLeHaut = ordres.hausse > 0
  if (!versLeHaut && corps.auSol) return 0
  const { seuil, depart, force } = versLeHaut ? VERS_LE_HAUT : VERS_LE_BAS
  const trop = Math.abs(ordres.hausse) - seuil
  if (trop <= 0) return 0
  return Math.min(enRadians(reglages.pouvoirs.pente), depart + trop * force) * Math.sign(ordres.hausse)
}

/** Le chemin devant lui, ou null s'il n'a pas la place. `depuis` : le mouvement qu'il interrompt. */
function tracer(jeu: Jeu, depuis: string): Trait | null {
  const pente = penteVoulue(jeu)
  return tracerAvec(jeu, depuis, pente) ?? (pente === 0 ? null : tracerAvec(jeu, depuis, 0))
}

/** Ce qui est mince, il le traverse. Ce qui est épais l'arrête s'il file à plat ; sinon, il le longe. */
function tracerAvec(jeu: Jeu, depuis: string, pente: number): Trait | null {
  const { corps, terrain } = jeu
  const { reglages } = jeu.pouvoirs
  const { distance, traverse } = reglages.pouvoirs
  const [dx, dz] = direction(jeu, depuis)
  const points = Math.round(distance / SONDE)
  const [avant, haut] = [Math.cos(pente) * SONDE, Math.sin(pente) * SONDE]
  const barreDevant = corps.auSol || jeu.lache ? null : chercherUneBarre(jeu, dx, dz, pente)
  const avances = [0]
  const hauteurs = [corps.y]
  let auSol = corps.auSol && pente === 0

  const libre = (avance: number, y: number): boolean =>
    !terrain.mur(corps.x + dx * avance, corps.z + dz * avance, LARGEUR, y + (auSol ? MARCHE : MARCHE_EN_LAIR), y + BAISSE)

  /** Ajoute un point, posé sur le sol s'il y en a un à cette hauteur. */
  const ajouter = (avance: number, y: number): void => {
    const sol = terrain.sol(corps.x + dx * avance, corps.z + dz * avance, RAYON_PIEDS, y + (auSol ? MARCHE : MARCHE_EN_LAIR))
    const touche = sol !== null && sol.hauteur >= y - (auSol ? RECOLLEMENT : 0)
    if (pente <= 0) auSol = touche
    avances.push(avance)
    hauteurs.push(touche ? sol.hauteur : y)
  }

  /** Les points où il a la place d'être. */
  const libres = [0]
  let bloque = false
  for (let i = 1; libres.at(-1)! < points && !bloque; i++) {
    // Au bout de sa pente, il ne va plus que droit devant.
    const enPente = !auSol && i <= points
    const avance = avances[i - 1]! + (enPente ? avant : SONDE)
    let y = hauteurs[i - 1]! + (enPente ? haut : 0)
    if (barreDevant && !auSol) y = corps.y + avance * Math.tan(pente) + barreDevant.ecart * palier(0, barreDevant.distance - 0.6, avance)
    ajouter(avance, y)
    if (libre(avance, hauteurs[i]!)) libres.push(i)
    else bloque = (i - libres.at(-1)!) * SONDE > traverse + 2 * LARGEUR || contreUneLimite(jeu, corps.x + dx * avance, hauteurs[i]!, corps.z + dz * avance)
  }

  let dernier = libres.at(-1)!
  if (bloque && pente === 0) {
    // Il s'arrête un peu avant, mais jamais dans ce qu'il vient de traverser.
    dernier = libres.find((i) => i >= dernier - Math.round(AVANT_LE_MUR / SONDE))!
  } else if (bloque) {
    // Il repart du dernier point libre : le long du mur, sous le plafond, puis de nouveau en pente dès qu'il peut.
    avances.length = hauteurs.length = dernier + 1
    while (dernier < points) {
      const [avance, y] = [avances[dernier]!, hauteurs[dernier]!]
      const suite = ([[avant, haut], [SONDE, 0], [0, haut]] as const).find(([a, h]) => libre(avance + a, y + h))
      if (!suite) break
      ajouter(avance + suite[0], y + suite[1])
      dernier++
    }
  }

  const longueur = dernier * SONDE
  if (longueur < TROP_COURT) return null
  avances.length = hauteurs.length = dernier + 1
  const allure = Math.max(reglages.pouvoirs.sortie, corps.vitesse)
  return {
    x: corps.x,
    z: corps.z,
    dx,
    dz,
    pente,
    longueur,
    avances,
    hauteurs,
    // Un plongeon qui finit au sol devient de la vitesse.
    sortie: auSol ? allure : allure * Math.cos(pente),
    vy: pente < 0 ? Math.sin(pente) * VERS_LE_BAS.elan : Math.max(corps.vy, Math.sin(pente) * VERS_LE_HAUT.elan),
    duSol: corps.auSol && pente === 0,
    fait: 0,
  }
}

const contreUneLimite = ({ terrain, corps }: Jeu, x: number, y: number, z: number): boolean =>
  terrain.mur(x, z, LARGEUR, y + MARCHE_EN_LAIR, y + corps.debout, estUneLimite) !== null
const estUneLimite = (solide: Solide): boolean => solide.element.role === 'limite'

/** La première barre sur son chemin, et de combien il doit monter ou descendre pour l'attraper. */
function chercherUneBarre(jeu: Jeu, dx: number, dz: number, pente: number): { distance: number; ecart: number } | null {
  // En pente, il ne s'ajuste qu'aux barres qu'il croise pendant le dash.
  const portee = jeu.pouvoirs.reglages.pouvoirs.distance * Math.cos(pente) + (pente === 0 ? AU_DELA : 0)
  let choix: { distance: number; ecart: number } | null = null
  for (const candidate of jeu.prises.barres) {
    if (candidate === jeu.priseLachee) continue
    const distance = distanceVers(jeu, candidate, dx, dz)
    const y = jeu.corps.y + distance * Math.tan(pente)
    const ecart = borner(y, candidate.y - SOUS_BARRE_MAX, candidate.y - SOUS_BARRE_MIN) - y
    if (distance < ASSEZ_LOIN || distance > (choix?.distance ?? portee) || ecart < -DESCEND || ecart > MONTE) continue
    choix = { distance, ecart }
  }
  return choix
}
