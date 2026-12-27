import { angleCourt, approcher, borner, enRadians } from '../../../commun/maths'
import { secondSaut } from '../../../simulation/mouvements/second-saut'
import { chargeMurale } from './charge'
import type { Jeu, Mouvement } from './jeu'

/** Quand elle se pousse, ses paumes crépitent sans arrêt, et claquent plus fort tous les tant à peu près, en secondes. */
const CADENCE = 0.4
/** Sous son allure, ou dès que sa route monte d'autant, ses mains la poussent sans arrêt. Plus vite, elle se relance par à-coups de ce temps-là, et plane entre deux de celui-ci, ou un peu plus en plongeant. En radians, et en secondes. */
const [MONTE, A_COUP, PLANE, PLANE_EN_PLONGEANT] = [0.08, [0.4, 0.6], [0.25, 0.4], [0.4, 0.6]] as const
/** Ce qu'il lève ou baisse le regard, elle le monte ou le plonge un peu plus : la caméra ne va pas jusqu'à la verticale. Presque droit compte pour droit. */
const [PLUS_RAIDE, PRESQUE_DROIT] = [1.5, 0.05]
const [PLONGE_AU_PLUS, MONTE_AU_PLUS] = [enRadians(75), enRadians(70)]
/** Elle rejoint la route demandée à cette vivacité, sans tourner plus vite que son réglage. */
const VIF = 7
/** Ce que son poids lui prend en montant et lui rend en plongeant, en m/s². Ce que l'air lui prend au-delà de son allure, par seconde, tant qu'elle plane, et quand ses mains la poussent. */
const [POIDS, FREIN, FREIN_POUSSEE] = [20, 0.35, 0.12]
/** Rien ne la fait aller plus vite, en m/s. */
const AU_PLUS_VITE = 42
/** Monter lui coûte plus cher : jusqu'à tant de fois en plus. Plonger, bien moins. Tant que son élan l'aide, seulement cette part. Et quand elle plane, tant par seconde. */
const [EN_MONTANT, EN_PLONGEANT, SON_ELAN_AIDE, EN_PLANANT] = [1.9, 0.3, 0.7, 0.3]
/** Pour partir, il lui faut cette réserve, en secondes. Trop lente, une explosion la lance à cette part de son allure, et lui coûte tant. */
const [IL_FAUT, LANCEE, COUTE] = [0.4, 0.92, 0.3]
/** Touche déjà gardée, elle attend la fin de sa montée, en m/s. Un nouvel appui l'emporte tout de suite. */
const FINIT_DE_MONTER = 3
/** Près du sol, elle se redresse pour y arriver à plat : elle descend d'autant moins vite qu'il est près. En secondes. */
const SE_REDRESSE = 0.2
/** Du sol, lancée au moins à cette vitesse en m/s, il suffit de lever le regard de cet angle pour qu'elle redécolle. */
const [REPART, LEVE] = [23, 0.2]
/** Touche lâchée, elle monte encore sur son élan, au plus à cette vitesse, en m/s. */
const LACHEE = 20

/** Maj gardé en l'air : elle vole, tant que ses mains ont de quoi. */
export function veutVoler(jeu: Jeu): boolean {
  const { corps, pouvoirs } = jeu
  if (!pouvoirs.fonce || jeu.lache || corps.auSol || pouvoirs.resteDeVol < IL_FAUT) return false
  return pouvoirs.volNeuf || corps.vy < FINIT_DE_MONTER
}

/** Au ras du sol, encore portée par un plongeon, et il lève les yeux : elle remonte. */
export const veutRemonter = ({ corps, ordres, pouvoirs }: Jeu): boolean => corps.vitesse > REPART && ordres.hausse > LEVE && pouvoirs.resteDeVol >= IL_FAUT

/**
 * Elle vole là où il regarde, et ce sont ses explosions qui la portent : plus rien dans les mains, plus de vol. Son poids fait le reste :
 * plonger lui donne de la vitesse, qu'elle dépense pour remonter ou pour raser la rue. Le sol et les murs lui rendent tout.
 */
export const vol: Mouvement = {
  nom: 'vol',
  tient: true,
  peutCommencer: veutVoler,

  commencer(jeu) {
    const { corps, pouvoirs } = jeu
    const { allure } = pouvoirs.reglages.vol
    pouvoirs.volNeuf = false
    pouvoirs.portee = true
    pouvoirs.avantUnCoup = pouvoirs.tientEncore = 0
    corps.quitterLeSol()
    jeu.murCouru = jeu.murGrimpe = null
    if (Math.hypot(corps.vitesse, corps.vy) > allure * LANCEE) return
    const { cap, pente } = route(jeu)
    pouvoirs.avantUnCoup = CADENCE
    const tour = corps.vitesse > 2 ? angleCourt(cap - corps.direction) : 0
    pouvoirs.resteDeVol -= COUTE
    corps.filer(cap, Math.cos(pente) * allure * LANCEE)
    corps.vy = Math.sin(pente) * allure * LANCEE
    jeu.signaler({ nom: 'explosion', genre: 'départ', dx: Math.sin(cap) * Math.cos(pente), dy: Math.sin(pente), dz: Math.cos(cap) * Math.cos(pente), force: 0.8, tour })
  },

  avancer(jeu, dt) {
    const { corps, pouvoirs, terrain } = jeu
    const { speciaux: { allure: aFond }, vol: { allure: dOrdinaire, force, virage } } = pouvoirs.reglages
    const allure = pouvoirs.speciaux.semis ? aFond : dOrdinaire
    if (!pouvoirs.fonce || jeu.lache || pouvoirs.resteDeVol <= 0) return lacher(jeu)
    if (secondSaut.peutCommencer(jeu)) return 'second saut'
    if (chargeMurale.peutCommencer(jeu)) return chargeMurale.nom

    let vite = Math.hypot(corps.vitesse, corps.vy)
    const voulue = route(jeu)
    // Le sol approche : elle se redresse, et arrive à plat, avec toute sa vitesse.
    const descend = Math.min(1, Math.max(0, jeu.hauteurDuSol()) / (vite * SE_REDRESSE) + 0.02)
    const pente = Math.max(voulue.pente, -Math.asin(descend))
    const auPlus = enRadians(virage)
    const tourner = (ecart: number, vif: number) => borner(ecart * vif, -auPlus, auPlus) * dt
    const cap = corps.vitesse > 0.5 ? corps.direction : voulue.cap
    const montre = Math.atan2(corps.vy, corps.vitesse)
    // Presque au sol, elle ne le traverse pas : elle se redresse aussi vite qu'il le faut.
    const versLaPente = pente > voulue.pente ? Math.max(0, pente - montre) || tourner(pente - montre, VIF) : tourner(pente - montre, VIF)
    const [nouveauCap, monte] = [cap + tourner(angleCourt(voulue.cap - cap), VIF), montre + versLaPente]

    const raide = Math.sin(monte)
    vite -= POIDS * raide * dt
    sePousser(jeu, raide, vite < allure + 0.01, dt)
    if (pouvoirs.portee) {
      pouvoirs.resteDeVol -= dt * (vite > allure + 0.01 ? SON_ELAN_AIDE : 1) * (raide > 0 ? 1 + EN_MONTANT * raide : Math.max(EN_PLONGEANT, 1 + 1.5 * raide))
      vite = vite < allure ? approcher(vite, allure, (force + POIDS * Math.max(0, raide)) * dt) : vite - FREIN_POUSSEE * (vite - allure) * dt
      const coup = pouvoirs.claquer(CADENCE, dt)
      if (coup !== null) jeu.signaler({ nom: 'explosion', genre: 'vol', dx: Math.sin(nouveauCap) * Math.cos(monte), dy: raide, dz: Math.cos(nouveauCap) * Math.cos(monte), force: coup, tour: 0 })
    } else {
      pouvoirs.resteDeVol -= EN_PLANANT * dt
      vite -= FREIN * (vite - allure) * dt
    }
    vite = Math.min(vite, AU_PLUS_VITE)

    corps.filer(nouveauCap, Math.cos(monte) * vite)
    corps.vy = raide * vite
    jeu.tournerVers(corps.vx, corps.vz, dt)
    if (corps.voler(terrain, 0, Infinity, dt) === null) return null
    // Elle ne se pose pas : elle file au ras du sol, sans rien perdre de son élan.
    corps.filer(corps.direction, Math.max(corps.vitesse, vite * 0.9))
    return 'charge'
  },

  finir({ pouvoirs }) {
    pouvoirs.portee = false
  },
}

/** Ses mains la poussent, ou elle plane un court instant sur son élan. Chaque fois qu'elles reprennent, elles claquent. */
function sePousser({ pouvoirs }: Jeu, raide: number, sousSonAllure: boolean, dt: number): void {
  const avant = pouvoirs.portee
  pouvoirs.tientEncore -= dt
  if (sousSonAllure || raide > MONTE) pouvoirs.portee = true
  else if (pouvoirs.tientEncore <= 0) {
    pouvoirs.portee = !avant
    const [auMoins, auPlus] = pouvoirs.portee ? A_COUP : raide < -0.2 ? PLANE_EN_PLONGEANT : PLANE
    pouvoirs.tientEncore = pouvoirs.varier(auMoins, auPlus)
  }
  if (pouvoirs.portee && !avant) pouvoirs.avantUnCoup = 0
}

/** Là où il pousse, à la hauteur où il regarde. Sans rien pousser, droit devant lui. */
function route({ corps, ordres }: Jeu): { cap: number; pente: number } {
  const { hausse } = ordres
  const pente = Math.sign(hausse) * Math.max(0, Math.abs(hausse) - PRESQUE_DROIT) * PLUS_RAIDE
  return { cap: ordres.force > 0 ? Math.atan2(ordres.x, ordres.z) : (ordres.regard ?? corps.cap), pente: borner(pente, -PLONGE_AU_PLUS, MONTE_AU_PLUS) }
}

/** Elle continue sur son élan. */
function lacher({ corps }: Jeu): string {
  corps.vy = Math.min(corps.vy, LACHEE)
  return corps.vy > 0 ? 'envol' : 'chute'
}
