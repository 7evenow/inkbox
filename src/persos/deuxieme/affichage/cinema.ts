import * as THREE from 'three'
import type { Perso } from '../../../affichage/perso'
import type { EffetsDeScene, Instant, OutilsDeScene, Signe } from '../../../affichage/scene-effets'
import { hasard, lisser } from '../../../commun/maths'
import type { Evenement } from '../simulation/evenements'
import { BruitsDuDeuxieme } from '../son/bruits'
import { Chocs } from './chocs'
import { A_BOUT_PORTANT, AU_RAS, D_UNE_MAIN, DU_CHAPELET, DU_CIEL, DU_CRATERE, DUREE_DE_L_ONDE, type Gerbe, Gerbes, GRANDE, PETITE } from './gerbes'
import { type Ruban, Trainee } from './trainee'

/** La lumière de ses explosions, comme dans `explosions.ts`. */
const COULEUR = [1, 0.62, 0.24] as const
const GERBES: Readonly<Record<string, Gerbe>> = { grande: GRANDE, main: D_UNE_MAIN, petite: PETITE, ras: AU_RAS, portant: A_BOUT_PORTANT, cratere: DU_CRATERE, ciel: DU_CIEL, chapelet: DU_CHAPELET }
/** Le bruit de chacune, et la force de sa lumière : sa portée en mètres, son éclat, sa durée. */
const BRUITS: Readonly<Record<string, string>> = { grande: 'propulsion', main: 'main', petite: 'poing', ras: 'bond', portant: 'détone', cratere: 'cratère', ciel: 'bouquet', chapelet: 'main' }
const LUEURS: Readonly<Record<string, readonly [number, number, number]>> = { grande: [11, 1.3, 0.45], main: [5, 0.8, 0.2], petite: [6, 0.9, 0.25], ras: [6, 0.7, 0.25], portant: [15, 2, 0.6], cratere: [15, 1.8, 0.7], ciel: [18, 2, 0.9], chapelet: [4, 0.6, 0.15] }
/** Les rubans derrière ses mains quand elle file. */
const RUBAN: Ruban = { large: 0.11, reste: 0.3 }

/**
 * Ses explosions dans une cinématique, commandées par le scénario.
 * Les signaux : `explosion` (genre : voir `GERBES` ; `ou`, sinon sa main droite ; `vers` : où part le souffle), `marque` (le sol ou un mur, soufflé),
 * `annonce` (un trait file de sa main droite vers `ou`, avant que ça éclate là), `choc` (un de ses coups porte), `trainee` (genre : oui, non), `crepite` (ses paumes, à la force donnée ; 0 les calme), `bruit`.
 */
export class EffetsDeSceneDuDeuxieme implements EffetsDeScene {
  private readonly gerbes: Gerbes
  private readonly chocs: Chocs
  private readonly trainees: readonly { main: 'G' | 'D'; trainee: Trainee }[]
  private readonly bruits: BruitsDuDeuxieme
  private readonly lueurs: { ou: THREE.Vector3; portee: number; force: number; age: number; duree: number }[] = []
  private readonly tirage = hasard(67)
  private file = false
  private crepite = 0
  private attente = 0
  private noir = 0
  private temps = 0

  constructor(
    private readonly outils: OutilsDeScene,
    private readonly corps: Perso,
  ) {
    const { loge, terrain, son } = outils
    this.gerbes = new Gerbes(loge, terrain)
    this.chocs = new Chocs(loge, terrain)
    this.trainees = (['G', 'D'] as const).map((main) => ({ main, trainee: new Trainee(loge, 60) }))
    this.bruits = new BruitsDuDeuxieme(son)
    this.bruits.mouille = true
  }

  signal(nom: string, { ou, vers = HAUT, force = 1, genre = '', son }: Signe): void {
    if (son) this.bruits.reagir(son as unknown as Evenement)
    if (nom === 'trainee') this.file = genre === 'oui'
    else if (nom === 'crepite') this.crepite = force
    else if (nom === 'explosion') this.exploser(genre, ou ?? this.main('D'), vers, force)
    else if (nom === 'annonce' && ou) this.gerbes.annoncer(this.main('D'), ou)
    else if (nom === 'marque' && ou) this.gerbes.frapper(ou, VERS.copy(vers).normalize(), force, 9)
    else if (nom === 'choc' && ou) {
      const camera = { secouer: (s: number) => this.outils.secouer(s) }
      this.chocs.reagir({ nom: 'touché', x: ou.x, y: ou.y, z: ou.z, dx: vers.x, dz: vers.z, pare: false, leger: false, coup: { poids: force } } as unknown as Evenement, camera as never, 1)
      this.bruits.reagir({ nom: 'touché', pare: false, leger: false, coup: { poids: force } } as unknown as Evenement)
    }
  }

  avancer({ sol, dt }: Instant): void {
    this.temps += dt
    // Quand elle charge à fond, la ville s'éteint autour d'elle.
    this.noir = lisser(this.noir, this.crepite > 0.5 ? 0.65 * this.crepite : 0, 7, dt)
    if (this.noir > 0.004) this.outils.loge.assombrir(this.noir)
    this.gerbes.avancer(dt)
    this.chocs.avancer(dt)
    for (const { main, trainee } of this.trainees) trainee.avancer(this.main(main), this.file ? 1 : 0, dt, RUBAN)
    // Ses paumes crépitent : de petites explosions qui claquent d'une main à l'autre.
    if (this.crepite > 0 && (this.attente -= dt) <= 0) {
      this.attente = 0.05 + 0.09 * this.tirage()
      const main = this.tirage() < 0.5 ? 'G' : 'D'
      const ou = this.main(main)
      // Devant elle, à peine vers le haut : la fumée ne lui monte pas au visage.
      const cap = this.corps.place.rotation.y
      // Une main portée à son visage ne claque pas.
      const visage = this.corps.os('tete').getWorldPosition(TETE).y - 0.2
      if (ou.y > sol && ou.y < visage) this.exploser('main', ou, VERS.set(Math.sin(cap) + this.tirage() - 0.5, 0.1, Math.cos(cap) + this.tirage() - 0.5).normalize(), 0.08 + 0.1 * this.crepite, false)
    }
    this.eclairer(dt)
  }

  fermer(): void {
    this.bruits.fermer()
  }

  private main(cote: 'G' | 'D'): THREE.Vector3 {
    return new THREE.Vector3().setFromMatrixPosition(this.corps.os(`main${cote}`).matrixWorld)
  }

  private exploser(genre: string, ou: THREE.Vector3, vers: THREE.Vector3, force: number, sonore = true): void {
    const gerbe = GERBES[genre] ?? PETITE
    this.gerbes.jaillir(gerbe, ou, VERS.copy(vers).normalize(), force)
    const [portee, eclat, duree] = LUEURS[genre] ?? LUEURS['petite']!
    this.lueurs.push({ ou: ou.clone(), portee: portee * Math.min(1.2, 0.6 + 0.4 * force), force: eclat * Math.min(1, 0.4 + force), age: 0, duree })
    if (sonore) this.bruits.reagir({ nom: 'explosion', genre: BRUITS[genre] ?? 'poing', force: Math.min(1, force) } as unknown as Evenement)
  }

  private eclairer(dt: number): void {
    const { loge } = this.outils
    for (const { ou, rayon, age } of this.gerbes.ondes) {
      const part = age / DUREE_DE_L_ONDE
      if (part >= 0) loge.onder({ x: ou.x, y: ou.y, z: ou.z, rayon: rayon * (1 - (1 - part) ** 2.5), force: 1 - part })
    }
    const vacille = 0.86 + 0.14 * Math.sin(Math.floor(this.temps * 12) * 2.4)
    for (let i = this.lueurs.length - 1; i >= 0; i--) {
      const lueur = this.lueurs[i]!
      const reste = 1 - lueur.age / lueur.duree
      if (reste <= 0) {
        this.lueurs.splice(i, 1)
        continue
      }
      const { x, y, z } = lueur.ou
      loge.luire({ x, y, z, portee: lueur.portee * (0.6 + 0.4 * reste), couleur: COULEUR, force: lueur.force * reste ** 1.4 * vacille })
      lueur.age += dt
    }
  }
}

const HAUT = new THREE.Vector3(0, 1, 0)
const [VERS, TETE] = [new THREE.Vector3(), new THREE.Vector3()]
