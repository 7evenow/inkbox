import { angleCourt, approcher, borner, enRadians, melanger, palier } from '../../../commun/maths'
import { tempsDeChute } from '../../../simulation/mouvements/en-lair'
import type { Jeu } from './jeu'

/**
 * Lancée puis lâchée, c'est le joueur qui règle sa chute, avec son regard et sa direction.
 * Un seul décide à la fois : tant qu'un R1 la porte (`elan.ts`, `propulsion.ts`), rien ici n'agit. Lancée vers le bas sans point à atteindre, R1 passe la main par `plonger`.
 */
const EN_CHUTE = ['envol', 'chute']
/** Une longue chute sans explosion se règle aussi, dès cette vitesse vers le bas, en m/s : un simple saut n'y arrive jamais. */
const LONGUE = 9
/** Il baisse le regard entre ces deux angles, en poussant devant lui : elle pique. Il le lève d'autant : sa vitesse part mieux vers l'avant. En radians. */
const [BAISSE, LEVE] = [[0.2, 0.55], [0.05, 0.4]] as const
/** Il pousse à l'opposé de son élan, à partir de là : elle freine. Presque sans élan, c'est par rapport à son regard. En m/s. */
const [A_L_OPPOSE, SANS_ELAN] = [-0.5, 2]
/** Elle bascule en piqué, et se retient, à ces vitesses, par seconde. */
const [BASCULE, SE_RETIENT] = [3.2, 7]
/** Trop rapide pour ce qu'il demande, elle se redresse : sa chute perd tant, en m/s². Une part de ce qu'elle perd l'emporte vers l'avant, plus s'il lève le regard, et jamais au-delà de cette vitesse. */
const [SE_REDRESSE, REDONNE, FILE_AU_PLUS] = [42, [0.5, 0.85], 30] as const
/** Ses paumes freinent aussi son élan, en m/s² et jusqu'à cette vitesse, et crépitent à peu près à ce rythme, en secondes. */
const [RETIENT, PRESQUE_RIEN, CADENCE] = [26, 1.5, 0.27]
/** L'air la porte de plus en plus à partir de cette part de sa vitesse de chute. */
const PORTEE_DES = 0.45
/** Un petit coup de ses paumes la remet debout près du sol : il lui laisse cette part de sa vitesse de chute, et la tient vers le bas au plus à celle-ci, en m/s. En piqué, elle s'y prend tant de fois plus tôt. */
const [HOP, HOP_AU_PLUS, EN_PIQUANT] = [0.62, 16, 1.5]
/** Redressée au-dessus d'un bord qu'elle dépasse, elle se recouche s'il lui reste encore tant de temps, en secondes. */
const SE_RECOUCHE = 0.8
/** Tombée d'un toit, elle ne se penche que s'il lui reste au moins ce temps-là à plat, en secondes. */
const VAUT_LE_COUP = 0.6
/** Plus lente que ça vers le bas, elle n'a pas besoin de ses paumes pour se redresser, en m/s. */
const DOUCEMENT = 6
/** Elle rejoint la direction demandée à cette vivacité. Plus en arrière que ça, elle ne vire pas. */
const [VIF, PAS_DERRIERE] = [7, 2.2]

export class ChuteLibre {
  /** Le joueur règle sa chute en ce moment. */
  active = false
  /** À quel point elle pique, et se retient de ses paumes, de 0 à 1. */
  pique = 0
  freine = 0
  /** Ce qu'il lui reste pour freiner, en secondes : le sol et chaque prise le rendent. */
  souffle = Infinity
  /** Ses paumes l'ont remise debout : elle va se poser. */
  redressee = false
  /** R1 l'a jetée vers le bas : elle pique déjà, et continue tant qu'il regarde en bas, sans pousser. */
  private plongee = false
  /** Depuis quand elle tombe, en secondes. */
  private tombeDepuis = 0
  private tire = false
  private avantUnCoup = 0

  oublier(): void {
    this.active = this.tire = this.redressee = this.plongee = false
    this.pique = this.freine = this.avantUnCoup = this.tombeDepuis = 0
  }

  /** R1 la jette vers le bas : l'air ne la porte pas, elle garde sa vitesse. */
  plonger(): void {
    this.plongee = true
    this.pique = 1
  }

  rendre(): void {
    this.souffle = Infinity
  }

  avancer(jeu: Jeu, dt: number): void {
    const { corps, ordres, pouvoirs } = jeu
    const { plane, pique, frein, tient, virage, seule, sol } = pouvoirs.reglages.chute
    if (corps.auSol || !EN_CHUTE.includes(jeu.mouvement)) return this.oublier()
    const [px, pz] = [ordres.x * ordres.force, ordres.z * ordres.force]
    const regard = ordres.regard ?? corps.cap
    const devant = px * Math.sin(regard) + pz * Math.cos(regard)
    const regardeEnBas = palier(...BAISSE, -ordres.hausse)
    if (regardeEnBas === 0) this.plongee = false
    const veutPiquer = devant > 0.3 || this.plongee ? regardeEnBas : 0
    const contre = corps.vitesse > SANS_ELAN ? (px * corps.vx + pz * corps.vz) / corps.vitesse : devant
    // Une fois qu'elle se retient, elle continue tant qu'il pousse : son élan arrêté, elle ne fait pas demi-tour.
    this.tire = ordres.force > 0.3 && (this.tire || contre < A_L_OPPOSE)
    if (!pouvoirs.emportee) {
      const depuis = corps.vy < 0 ? this.tombeDepuis + dt : 0
      const demande = corps.vy < -LONGUE && (veutPiquer > 0 || this.tire)
      // Tombée d'un toit : assez longtemps, et avec encore de l'air sous elle, elle se penche toute seule.
      if (!demande && (depuis < seule || this.hauteur(jeu) < plane * (sol + VAUT_LE_COUP))) {
        this.oublier()
        this.tombeDepuis = depuis
        return
      }
      pouvoirs.emportee = true
    }
    this.active = true
    this.souffle = Math.min(this.souffle, tient)
    // Assez lente, elle n'a rien à retenir : ses mains attendent, sauf pour finir ce qu'elles ont commencé.
    const retenue = this.tire && frein > 0 && this.souffle > 0 && -corps.vy > frein * (this.freine > 0 ? 0.3 : 0.9)
    this.seRemettreDebout(jeu, sol * melanger(1, EN_PIQUANT, this.pique))
    this.pique = approcher(this.pique, retenue || this.redressee ? 0 : veutPiquer, BASCULE * dt)
    this.freine = approcher(this.freine, retenue ? 1 : 0, SE_RETIENT * dt)
    const auPlus = this.auPlus(plane, pique, frein)

    const trop = -corps.vy - auPlus
    if (trop > 0) {
      const perd = Math.min(trop, SE_REDRESSE * dt)
      corps.vy += perd
      const gagne = perd * melanger(...REDONNE, palier(...LEVE, ordres.hausse)) * (1 - this.freine)
      if (!this.tire && corps.vitesse < FILE_AU_PLUS) {
        const cap = corps.vitesse > 1 ? corps.direction : ordres.force > 0 ? Math.atan2(ordres.x, ordres.z) : corps.cap
        corps.filer(cap, Math.min(FILE_AU_PLUS, corps.vitesse + gagne))
      }
    }
    if (this.tire && frein > 0 && this.souffle > 0) {
      // Il casse son élan, même avant que ses paumes la retiennent : rien d'autre ne la dirige, et elle ne se retourne pas.
      jeu.verrouiller(0, 2 * dt)
      if (corps.vitesse > PRESQUE_RIEN) corps.filer(corps.direction, Math.max(PRESQUE_RIEN, corps.vitesse - RETIENT * dt))
      if (retenue) this.souffle -= dt
      this.avantUnCoup -= dt
      if (retenue && this.avantUnCoup <= 0) {
        this.avantUnCoup = CADENCE * pouvoirs.varier(0.7, 1.3)
        jeu.signaler({ nom: 'explosion', genre: 'retient', dx: 0, dy: 1, dz: 0, force: pouvoirs.varier(0.22, 0.38), tour: 0, mains: [1, -1] })
      }
    } else if (!this.tire && ordres.force > 0.1 && corps.vitesse > SANS_ELAN) {
      const ecart = angleCourt(Math.atan2(ordres.x, ordres.z) - corps.direction)
      const vire = enRadians(virage) * ordres.force
      // Tant qu'une main peut la dévier, c'est son explosion qui la tourne.
      const main = pouvoirs.devieraDUneMain(corps.vitesse, ecart)
      if (!main && Math.abs(ecart) < PAS_DERRIERE) corps.filer(corps.direction + borner(ecart * VIF, -vire, vire) * dt, corps.vitesse)
    }
  }

  /** Près du sol, ses deux paumes claquent une fois sous elle : hop, ses jambes repassent dessous. */
  private seRemettreDebout(jeu: Jeu, avant: number): void {
    const { corps, pouvoirs } = jeu
    if (corps.vy >= 0) return
    const reste = this.avantLeSol(jeu)
    if (this.redressee) {
      if (reste > avant + SE_RECOUCHE) this.redressee = false
      return
    }
    if (reste > avant) return
    this.redressee = true
    // Ses paumes la retiennent déjà, ou elle tombe à peine : elle est presque debout.
    if (this.freine > 0.3 || corps.vy > -DOUCEMENT) return
    corps.vy = Math.max(corps.vy * HOP, -HOP_AU_PLUS)
    jeu.signaler({ nom: 'explosion', genre: 'retient', dx: 0, dy: 1, dz: 0, force: pouvoirs.varier(0.3, 0.36), tour: 0, mains: [1, -1] })
  }

  private avantLeSol(jeu: Jeu): number {
    const haut = this.hauteur(jeu)
    return haut < Infinity ? tempsDeChute(jeu, jeu.corps.vy, haut) : Infinity
  }

  /** L'air qu'il y a sous elle, en mètres. */
  private hauteur({ corps: { x, y, z }, terrain }: Jeu): number {
    const sol = terrain.sol(x, z, 0.2, y + 0.3)
    return sol ? y - sol.hauteur : Infinity
  }

  /** Ce que l'air porte de son poids quand elle tombe à cette vitesse, de 0 à 1. */
  porte(jeu: Jeu, vy: number): number {
    if (!this.active || vy >= 0) return 0
    return palier(PORTEE_DES, 1, -vy / this.chute(jeu))
  }

  /** Sa vitesse de chute au plus, telle qu'elle tombe en ce moment, en m/s. */
  chute({ pouvoirs }: Jeu): number {
    const { plane, pique, frein } = pouvoirs.reglages.chute
    return this.auPlus(plane, pique, frein)
  }

  private auPlus(plane: number, pique: number, frein: number): number {
    return melanger(melanger(plane, pique, this.pique), Math.min(frein, plane), this.freine)
  }
}
