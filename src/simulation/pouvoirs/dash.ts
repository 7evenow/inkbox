import { borner, melanger, palier } from '../../commun/maths'
import { BAISSE, MARCHE, MARCHE_EN_LAIR, RAYON, RAYON_PIEDS } from '../corps'
import type { Jeu } from '../jeu'
import { barre } from '../mouvements/barre'
import type { Mouvement } from '../mouvements/contrat'
import { distanceVers, viser } from '../mouvements/lancer'
import { poteau } from '../mouvements/poteau'
import type { Solide } from '../terrain'

/** Écart entre deux points de son chemin. */
const SONDE = 0.1
/** Il passe un peu plus près des murs qu'en courant : longer un mur ne l'arrête pas. */
const LARGEUR = RAYON - 0.08
/** Le sol peut descendre de cette hauteur entre deux points sans qu'il le quitte. */
const RECOLLEMENT = 0.25
/** Avec moins de place que ça devant lui, il ne part pas. */
const TROP_COURT = 0.9
/** Un mur trop épais l'arrête un peu avant : de quoi y grimper sur sa lancée. */
const AVANT_LE_MUR = 0.6
/** Il s'ajuste à une barre au moins à cette distance de lui, et au plus à celle-là après la fin du dash. */
const [ASSEZ_LOIN, AU_DELA] = [1.2, 3.5]
/** Pour attraper une barre, ses pieds doivent en être à cette hauteur-là. Il descend ou monte un peu pour y arriver. */
const [SOUS_BARRE_MIN, SOUS_BARRE_MAX] = [1.3, 1.75]
const [DESCEND, MONTE] = [1.6, 0.9]

/** Le chemin d'un dash : une ligne droite, à la même hauteur ou au ras du sol. */
export interface Trait {
  readonly x: number
  readonly z: number
  readonly dx: number
  readonly dz: number
  readonly longueur: number
  /** La hauteur de ses pieds, tous les `SONDE` mètres. */
  readonly hauteurs: readonly number[]
  /** Sa vitesse en ressortant, et ce qui lui restait d'élan vers le haut. */
  readonly sortie: number
  readonly vy: number
  /** Il est parti du sol. */
  readonly duSol: boolean
  /** Ce qu'il a déjà parcouru. */
  fait: number
}

/** La hauteur de ses pieds, à cette distance du départ. */
export function hauteurA({ hauteurs }: Trait, distance: number): number {
  const place = borner(distance / SONDE, 0, hauteurs.length - 1)
  const rang = Math.floor(place)
  return melanger(hauteurs[rang]!, hauteurs[Math.min(hauteurs.length - 1, rang + 1)]!, place - rang)
}

export const sansTrait = (): Trait => ({ x: 0, z: 0, dx: 0, dz: 1, longueur: 0, hauteurs: [0], sortie: 0, vy: 0, duSol: true, fait: 0 })

/** Ce qu'il attrape au passage. */
const PRISES = [barre, poteau]

/** Une goutte d'encre : il disparaît, et réapparaît quelques mètres plus loin. Il ne monte jamais, et ne tombe pas en route. */
export const dash: Mouvement = {
  nom: 'dash',
  tient: true,
  bas: true,
  coupe: true,

  peutCommencer: (jeu) => jeu.dashDemande > 0 && jeu.encre.gouttes >= 1 && jeu.depuisDash >= jeu.reglages.pouvoirs.attente && tracer(jeu, jeu.mouvement) !== null,

  commencer(jeu) {
    const { corps } = jeu
    jeu.trait = tracer(jeu, jeu.precedent)!
    jeu.encre.depenser(1)
    jeu.dashDemande = 0
    jeu.depuisDash = 0
    jeu.verrou = 0
    // Il peut se servir encore une fois des murs qu'il vient de quitter, mais pas de la barre ou du poteau qu'il lâche.
    jeu.murCouru = jeu.murGrimpe = null
    if (PRISES.some(({ nom }) => nom === jeu.precedent)) jeu.depuisLacher = 0
    corps.quitterLeSol()
    corps.cap = Math.atan2(jeu.trait.dx, jeu.trait.dz)
    jeu.signaler({ nom: 'dash' })
  },

  avancer(jeu, dt) {
    const { corps, trait, reglages } = jeu
    const { x, z, dx, dz, longueur, sortie } = trait
    jeu.garderLeSaut()
    trait.fait = Math.min(longueur, trait.fait + (reglages.pouvoirs.distance / reglages.pouvoirs.duree) * dt)
    corps.porter(x + dx * trait.fait, hauteurA(trait, trait.fait), z + dz * trait.fait, dt)
    // Pour tout le reste, il va à la vitesse qu'il aura en ressortant.
    corps.filer(corps.cap, sortie)
    corps.vy = 0
    const prise = PRISES.find((mouvement) => mouvement.peutCommencer(jeu))
    if (prise) return prise.nom
    return trait.fait < longueur ? null : ressortir(jeu)
  },
}

function ressortir(jeu: Jeu): string {
  const { corps, terrain, trait } = jeu
  const sol = terrain.sol(corps.x, corps.z, RAYON_PIEDS, corps.y + 0.05)
  if (sol && sol.hauteur >= corps.y - 0.05) {
    corps.prendrePied(sol)
    jeu.choc = jeu.depuisReception = 0
    return corps.peutSeRelever(terrain) ? 'course' : 'glissade'
  }
  // Son élan vers le haut lui revient. S'il passerait au-dessus d'une barre, il en garde juste assez pour l'attraper.
  const visee = jeu.lache ? null : viser(jeu, trait.dx, trait.dz, trait.sortie, trait.vy)
  corps.vy = visee?.vy ?? trait.vy
  // Parti du sol, il peut encore sauter, comme en quittant un bord.
  if (trait.duSol) jeu.tempsDepuisLeBord = 0
  return corps.vy > 0 ? 'envol' : 'chute'
}

/** Là où il pousse, sinon là où il regarde. Parti d'une course murale, il suit la face du mur. */
function direction({ corps, ordres, appui }: Jeu, depuis: string): [number, number] {
  let [x, z] = ordres.force > 0 ? [ordres.x, ordres.z] : [Math.sin(corps.cap), Math.cos(corps.cap)]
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

/**
 * Le chemin devant lui, ou null s'il n'a pas la place. Ce qui est mince, il le traverse ; ce qui est épais l'arrête.
 * `depuis` : le mouvement qu'il interrompt.
 */
function tracer(jeu: Jeu, depuis: string): Trait | null {
  const { corps, terrain, reglages } = jeu
  const { distance, traverse, sortie } = reglages.pouvoirs
  const [dx, dz] = direction(jeu, depuis)
  const hauteurs = [corps.y]
  const barreDevant = corps.auSol || jeu.lache ? null : chercherUneBarre(jeu, dx, dz, distance + AU_DELA)
  let y = corps.y
  let auSol = corps.auSol
  /** Les points où il a la place d'être, en nombre de sondes. */
  const libres = [0]
  let bloque = false

  for (let i = 1; libres.at(-1)! * SONDE < distance - 1e-6 && !bloque; i++) {
    const [x, z] = [corps.x + dx * i * SONDE, corps.z + dz * i * SONDE]
    if (barreDevant && !auSol) y = corps.y + barreDevant.ecart * palier(0, barreDevant.distance - 0.6, i * SONDE)
    const sol = terrain.sol(x, z, RAYON_PIEDS, y + (auSol ? MARCHE : MARCHE_EN_LAIR))
    auSol = sol !== null && sol.hauteur >= y - (auSol ? RECOLLEMENT : 0)
    if (sol && auSol) y = sol.hauteur
    hauteurs.push(y)
    const pied = y + (auSol ? MARCHE : MARCHE_EN_LAIR)
    if (!terrain.mur(x, z, LARGEUR, pied, y + BAISSE)) libres.push(i)
    else bloque = (i - libres.at(-1)!) * SONDE > traverse + 2 * LARGEUR || terrain.mur(x, z, LARGEUR, pied, y + corps.debout, estUneLimite) !== null
  }

  // Un mur mince au bout du chemin l'emmène un peu plus loin : il ressort de l'autre côté.
  // Bloqué, il s'arrête un peu avant, mais jamais dans ce qu'il vient de traverser.
  const but = libres.at(-1)! - (bloque ? Math.round(AVANT_LE_MUR / SONDE) : 0)
  const longueur = libres.find((i) => i >= but)! * SONDE
  if (longueur < TROP_COURT) return null
  return { x: corps.x, z: corps.z, dx, dz, longueur, hauteurs, sortie: Math.max(sortie, corps.vitesse), vy: Math.max(0, corps.vy), duSol: corps.auSol, fait: 0 }
}

const estUneLimite = (solide: Solide): boolean => solide.element.role === 'limite'

/** La première barre sur son chemin, et de combien il doit monter ou descendre pour l'attraper. */
function chercherUneBarre(jeu: Jeu, dx: number, dz: number, portee: number): { distance: number; ecart: number } | null {
  let choix: { distance: number; ecart: number } | null = null
  for (const candidate of jeu.prises.barres) {
    if (candidate === jeu.priseLachee) continue
    const distance = distanceVers(jeu, candidate, dx, dz)
    const { y } = jeu.corps
    const ecart = borner(y, candidate.y - SOUS_BARRE_MAX, candidate.y - SOUS_BARRE_MIN) - y
    if (distance < ASSEZ_LOIN || distance > (choix?.distance ?? portee) || ecart < -DESCEND || ecart > MONTE) continue
    choix = { distance, ecart }
  }
  return choix
}
