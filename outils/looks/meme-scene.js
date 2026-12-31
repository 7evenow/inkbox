// La scène de la page des looks, dessinée par le jeu : le même toit, le deuxième dans la même pose, la même heure, la même caméra.
// L'écart entre les deux images dit si le jeu rend bien ce que la page montre. Voir LISEZMOI.md.
// Le corps est celui du jeu, sur le corps commun : celui que la page charge aussi. Tout doit être pareil.
import * as THREE from 'three'
import { EFFETS, HEURES, LIEUX, CURSEURS } from '../../src/affichage/heros/effets'
import { materiau } from '../../src/affichage/materiau'
import { Moule, mouvementsDeBase } from '../../src/affichage/moule'
import ENCRE from '../../src/affichage/nuanceurs/encre.glsl?raw'
import OMBRE from '../../src/affichage/nuanceurs/ombre.glsl?raw'
import { CorpsCommun } from '../../src/affichage/corps-commun'
import { Rendu, sansEclair } from '../../src/affichage/rendu'
import { Souplesse } from '../../src/persos/deuxieme/affichage/souplesse'
import { PERSOS } from '../../src/persos/tous'
import { reglagesDeDepart } from '../../src/reglages'
import { HEROS } from '../../src/affichage/heros/partage.js'
import { decor } from './decor.js'

/** Une fonction du look de la page, prise telle quelle. */
const prendre = (debut) => {
  const de = HEROS.indexOf(debut)
  return HEROS.slice(de, HEROS.indexOf('\n}\n', de) + 3)
}
// Sur la page, c'est le look qui colore les fenêtres et leur lueur sur la façade. Dans le jeu, chaque immeuble le fait lui-même, avec la même
// règle (decor.frag.glsl) : ici on donne aux immeubles de la page leurs fenêtres à eux.
const FENETRES = `struct Mur { vec3 p, n, clair; float num; };
float hacher(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float lum(vec3 c) { return dot(c, vec3(.299, .587, .114)); }
const float uFenPortee = 2.2;
uniform float uNuit, uFenetres;
${prendre('vec3 fenetreEn(')}
${prendre('vec3 lueurFenetres(').replace('Px x', 'Mur x')}
void allumer(vec3 p, vec3 n, float num, inout vec3 clair, inout vec3 ombre, inout float famille, inout vec3 lueur) {
  if (famille != 9. && famille != 11. && famille != 7.) return;
  vec2 case_ = floor(vec2(p.x + p.z, p.y) / vec2(2.1, 3.));
  float k = hacher(case_);
  if (famille == 11. || (famille == 9. && hacher(case_ + 13.) > .66)) {
    clair = ombre = mix(clair, k < .62 ? vec3(1., .8, .42) : k < .82 ? vec3(.5, .88, 1.) : vec3(1., .5, .76), uNuit);
    if (uNuit > 0.) famille = 11.;
  } else if (uNuit > 0.) lueur += (clair * .9 + .06) * lueurFenetres(Mur(p, n, clair, num)) * .24 * uFenetres * uNuit;
}`
const SOMMETS = 'out vec3 vN, vP; out vec2 vUv; void main() { vec4 la = modelMatrix * vec4(position, 1.); vP = la.xyz; vN = mat3(modelMatrix) * normal; vUv = uv; gl_Position = projectionMatrix * viewMatrix * la; }'
/** Les couleurs brutes d'un objet de la page : les lignes de son nuanceur qui choisissent sa couleur, telles quelles. */
function couleursDe(peint) {
  const corps = peint.fragmentShader
  const tirage = corps.match(/float tirer\(vec2 p\) \{.*\}/)[0]
  const debut = corps.indexOf('vec3 n = normalize(vN);'), fin = corps.indexOf('ecrire(clair, ombre, famille')
  const lignes = corps.slice(debut, fin)
  return `uniform vec3 uClair, uOmbreT; uniform float uFamille, uNumero; uniform sampler2D uCarte;
in vec3 vN, vP; in vec2 vUv;
out vec4 couleur;
${tirage}
${FENETRES}
void main() { ${lignes} allumer(vP, n, uNumero, clair, ombre, famille, lueur); couleur = vec4(clair, 1.); aLOmbre = ombre; nature = vec4(famille, famille == 10. ? 1. : .5, 0., 0.); }`
}

/** `infos` : ce que `ref.json` dit de l'image de la page. */
export async function ouvrir(toile, { l, h, fov }, nuit) {
  const ville = {
    nom: 'Toit de la page', elements: [], peintures: [], depart: { x: 0, y: 0, z: 0, cap: 0 }, fond: -100, brume: -20000,
    nuit: { x: [-1000, 1000], z: [-1000, 1000] },
    lampes: [{ x: 3, y: 2.95, z: 0.6, matiere: 'neonBlanc', force: 1.15, portee: 6.8 / 0.7, cap: 0, penche: 90 }],
  }
  const rendu = new Rendu(toile, ville, 'haute')
  rendu.redimensionner(l, h, 1)
  for (const { geometry, material, position, rotation, userData } of decor()) {
    const { uniforms, defines } = userData.peint
    const image = materiau(SOMMETS, couleursDe(userData.peint), { ...uniforms, ...rendu.lumiere })
    Object.assign(image.defines, defines)
    const numero = uniforms.uNumero.value
    const trait = materiau(SOMMETS, [ENCRE, `in vec3 vN; out vec4 couleur; void main() { vec3 n = normalize(vN); forme = vec4(n, 0.); couleur = marquer(n, ${(numero % 256).toFixed(1)}, ${(1 + Math.floor(numero / 256)).toFixed(1)}); }`])
    const ombre = materiau(SOMMETS, `${OMBRE}void main() { noter(); }`)
    for (const [scene, matiere] of [[rendu.scene, image], [rendu.sceneEncre, trait], ...(userData.ombre ? [[rendu.sceneDecor, ombre]] : [])]) {
      const objet = new THREE.Mesh(geometry, matiere)
      objet.position.copy(position)
      objet.rotation.copy(rotation)
      scene.add(objet)
    }
  }
  const moule = await Moule.entier(PERSOS.deuxieme.apparence, await mouvementsDeBase())
  const corps = new CorpsCommun(moule), souple = new Souplesse(corps)
  rendu.ouvrir().habiter(corps)
  const mixeur = new THREE.AnimationMixer(corps.modele)
  mixeur.clipAction(moule.animations.get('Repos')).play()
  corps.place.updateMatrixWorld(true)
  souple.oublier()
  for (let i = 0; i < 60; i++) {
    mixeur.update(1 / 30)
    corps.place.updateMatrixWorld(true)
    souple.avancer(1 / 30)
    corps.place.updateMatrixWorld(true)
  }
  const oeil = new THREE.PerspectiveCamera(fov, l / h, 0.1, 220)
  const reglages = reglagesDeDepart()
  return {
    rendu, corps, reglages, EFFETS, LIEUX,
    /** `coupes` : les effets éteints, par leur nom dans effets.ts. */
    dessiner({ cam, quat, soleil: [x, y, z], temps: fin }, coupes = []) {
      const heure = nuit ? 4 : 1
      Object.assign(HEURES[heure], { soleil: (Math.atan2(x, z) * 180) / Math.PI, hauteur: (Math.asin(y) * 180) / Math.PI })
      Object.assign(reglages.ambiance, { heure, meteo: 1 })
      // Le jeu pose dans EFFETS ce que disent les réglages : c'est là qu'on coupe un effet (0, allumé).
      for (const [effet] of CURSEURS) reglages.ambiance[effet] = coupes.includes(effet) ? 1 : 0
      Object.assign(LIEUX.rue, { brume: 1, grains: 1, petales: 1 })
      oeil.position.fromArray(cam)
      oeil.quaternion.fromArray(quat)
      oeil.updateMatrixWorld(true)
      oeil.updateProjectionMatrix()
      // Assez pour que la nuit tombe et que les lampes s'allument.
      // `scene` : le flou de la page, et pas celui du jeu, qui ne commence qu'au loin.
      for (const avant of [15, 10, 5, 0]) rendu.dessiner(oeil, { place: corps.place.position, eclair: sansEclair(), scene: true }, reglages, fin - avant)
      return toile.toDataURL('image/png')
    },
  }
}
