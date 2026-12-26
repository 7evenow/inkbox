import { angleCourt, approcher, borner, enRadians } from '../../../commun/maths'
import { secondSaut } from '../../../simulation/mouvements/second-saut'
import { chargeMurale } from './charge'
import type { Jeu, Mouvement } from './jeu'

/** Ses paumes crépitent sans arrêt, et claquent plus fort tous les tant à peu près, en secondes. */
const CADENCE = 0.6
/** Ce qu'il lève ou baisse le regard, elle le monte ou le plonge un peu plus : la caméra ne va pas jusqu'à la verticale. Presque droit compte pour droit. */
const [PLUS_RAIDE, PRESQUE_DROIT] = [1.5, 0.05]
const [PLONGE_AU_PLUS, MONTE_AU_PLUS] = [enRadians(75), enRadians(70)]
/** Elle rejoint la route demandée à cette vivacité, sans tourner plus vite que son réglage. */
const VIF = 7
/** Ce que son poids lui prend en montant et lui rend en plongeant, en m/s². Ce que l'air lui prend au-delà de son allure, par seconde, et sans plus rien pour la pousser. */
const [POIDS, FREIN, FREIN_SEULE] = [20, 0.22, 0.3]
/** Rien ne la fait aller plus vite, en m/s. */
const AU_PLUS_VITE = 42
/** Monter lui coûte plus cher : jusqu'à tant de fois en plus. Plonger, bien moins. */
const [EN_MONTANT, EN_PLONGEANT] = [1.9, 0.3]
/** Plus rien dans les mains, et trop lente : elle tombe. En m/s. */
const DECROCHE = 14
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
  if (!pouvoirs.gardes.charge || jeu.lache || corps.auSol || pouvoirs.resteDeVol < IL_FAUT) return false
  return pouvoirs.volNeuf || corps.vy < FINIT_DE_MONTER
}

/** Au ras du sol, encore portée par un plongeon, et il lève les yeux : elle remonte. */
export const veutRemonter = ({ corps, ordres, pouvoirs }: Jeu): boolean => corps.vitesse > REPART && ordres.hausse > LEVE && pouvoirs.resteDeVol >= IL_FAUT

/**
 * Elle vole là où il regarde. Ses mains tiennent son allure et la font monter, mais se vident. Son poids fait le reste :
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
    pouvoirs.avantUnCoup = CADENCE
    corps.quitterLeSol()
    jeu.murCouru = jeu.murGrimpe = null
    if (Math.hypot(corps.vitesse, corps.vy) > allure * LANCEE) return
    const { cap, pente } = route(jeu)
    const tour = corps.vitesse > 2 ? angleCourt(cap - corps.direction) : 0
    pouvoirs.resteDeVol -= COUTE
    corps.filer(cap, Math.cos(pente) * allure * LANCEE)
    corps.vy = Math.sin(pente) * allure * LANCEE
    jeu.signaler({ nom: 'explosion', genre: 'départ', dx: Math.sin(cap) * Math.cos(pente), dy: Math.sin(pente), dz: Math.cos(cap) * Math.cos(pente), force: 0.8, tour })
  },

  avancer(jeu, dt) {
    const { corps, pouvoirs, terrain } = jeu
    const { allure, force, virage } = pouvoirs.reglages.vol
    if (!pouvoirs.gardes.charge || jeu.lache) return lacher(jeu)
    if (secondSaut.peutCommencer(jeu)) return 'second saut'
    if (chargeMurale.peutCommencer(jeu)) return chargeMurale.nom

    let vite = Math.hypot(corps.vitesse, corps.vy)
    const seule = pouvoirs.resteDeVol <= 0
    if (seule && vite < DECROCHE) return lacher(jeu)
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
    pouvoirs.portee = !seule && vite < allure + 0.01
    if (pouvoirs.portee) {
      pouvoirs.resteDeVol -= dt * (raide > 0 ? 1 + EN_MONTANT * raide : Math.max(EN_PLONGEANT, 1 + 3 * raide))
      vite = approcher(vite, allure, (force + POIDS * Math.max(0, raide)) * dt)
      const coup = pouvoirs.claquer(CADENCE, dt)
      if (coup !== null) jeu.signaler({ nom: 'explosion', genre: 'vol', dx: Math.sin(nouveauCap) * Math.cos(monte), dy: raide, dz: Math.cos(nouveauCap) * Math.cos(monte), force: coup, tour: 0 })
    } else vite -= (seule ? FREIN_SEULE * vite : FREIN * (vite - allure)) * dt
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
