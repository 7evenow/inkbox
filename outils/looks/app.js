// La scène, les gestes et le dessin. Le perso vient de la page « Le deuxième sur le corps commun » :
// son modèle (deuxieme-commun.glb) et ses teintes et étoffes (habits.js), sans retouche.
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import * as HABITS from './habits.js'
import { decor } from './decor.js'
import { duPerso, FAMILLES as F, partages, pourLOmbre } from './matieres.js'
import { particules } from './particules.js'
import { APRES, CIELS_A_ETEINDRE, COMMUN, FLOU, LOOKS, NET_FLOU, NET_PRE, PAPIER, lHeure } from './looks.js'

THREE.ColorManagement.enabled = false
const $ = (id) => document.getElementById(id)
const vue = $('vue')

const rendu = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' })
rendu.outputColorSpace = THREE.LinearSRGBColorSpace
rendu.autoClear = false
rendu.setClearColor(0, 0)
vue.prepend(rendu.domElement)
const scene = new THREE.Scene()
const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 220)
const orbite = new OrbitControls(camera, rendu.domElement)
orbite.enableDamping = true
orbite.enablePan = false
orbite.minDistance = 0.6
orbite.maxDistance = 18
orbite.maxPolarAngle = Math.PI * 0.56

// Les images de travail.
const profondeur = new THREE.DepthTexture(1, 1, THREE.UnsignedIntType)
const formes = new THREE.WebGLRenderTarget(1, 1, { count: 4, type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthTexture: profondeur })
const image = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false })
const halos = [0, 1, 2, 3, 4, 5].map(() => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false }))
const ombreProf = new THREE.DepthTexture(2048, 2048, THREE.UnsignedIntType)
ombreProf.compareFunction = THREE.LessEqualCompare
ombreProf.minFilter = ombreProf.magFilter = THREE.LinearFilter
const ombre = new THREE.WebGLRenderTarget(2048, 2048, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthTexture: ombreProf })
// Et ce que voit la lampe, pour les ombres qui partent d'elle.
const lampeProf = new THREE.DepthTexture(1024, 1024, THREE.UnsignedIntType)
lampeProf.compareFunction = THREE.LessEqualCompare
lampeProf.minFilter = lampeProf.magFilter = THREE.LinearFilter
const lampeOmbre = new THREE.WebGLRenderTarget(1024, 1024, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthTexture: lampeProf })
const lampeVoit = new THREE.PerspectiveCamera(140, 1, 0.3, 14)
lampeVoit.up.set(0, 0, -1)
// Prête avant le premier dessin : une profondeur jamais dessinée ne se lit pas, et l'image entière sauterait.
rendu.initRenderTarget(lampeOmbre)
const soleilVoit = new THREE.OrthographicCamera(-9, 9, 9, -9, 0.1, 40)
// Une deuxième vue du soleil, serrée sur le perso : un point de l'image y vaut un millimètre, assez pour qu'une
// mèche pose son ombre sur sa voisine (look My Hero).
const persoProf = new THREE.DepthTexture(2048, 2048, THREE.UnsignedIntType)
persoProf.compareFunction = THREE.LessEqualCompare
persoProf.minFilter = persoProf.magFilter = THREE.LinearFilter
const persoOmbre = new THREE.WebGLRenderTarget(2048, 2048, { depthTexture: persoProf })
const soleilPerso = new THREE.OrthographicCamera(-1.1, 1.1, 1.1, -1.1, 0.1, 6)
const auMilieu = new THREE.Vector3()
let hanches = null, tete = null
// Le réverbère du toit d'essai, et ce qui bouge avec lui quand on le déplace.
const reverbere = []

// Les nuanceurs plein écran.
const triangle = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))
const feuille = new THREE.Mesh(triangle)
feuille.frustumCulled = false
const plein = new THREE.Scene().add(feuille)
const sansCamera = new THREE.Camera()
const SOMMETS = 'out vec2 vUv; void main() { vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }'
const passe = (fragment, uniforms) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: SOMMETS, fragmentShader: fragment, uniforms, depthTest: false, depthWrite: false })

const U = {
  uT0: { value: formes.textures[0] }, uT1: { value: formes.textures[1] }, uT2: { value: formes.textures[2] }, uT3: { value: formes.textures[3] }, uProf: { value: profondeur },
  uVP: { value: new THREE.Matrix4() }, uInvVP: { value: new THREE.Matrix4() }, uOeil: { value: new THREE.Vector3() },
  uSoleil: partages.uSoleil, uDroite: { value: new THREE.Vector3() }, uAvant: { value: new THREE.Vector3() },
  uRes: { value: new THREE.Vector2() }, uPlans: { value: new THREE.Vector2(camera.near, camera.far) },
  uTemps: { value: 0 }, uTrait: { value: 1 }, uEch: { value: 1 }, uMaille: { value: 0.001 },
  uCentre: { value: new THREE.Vector3() }, uScene: { value: 0 }, uNuit: { value: 0 }, uAO: { value: 0 }, uPBR: { value: 0 }, uBruit: { value: 0 }, uGI: { value: 0 },
  uLeger: { value: 0 }, uAOForce: { value: 1 }, uAOLarge: { value: 1 }, uPBRForce: { value: 1 }, uBruitForce: { value: 1 }, uBruitTaille: { value: 1 }, uGIForce: { value: 1 },
  uLampe: { value: new THREE.Vector3(3, 3.2, 0.6) }, uTete: { value: new THREE.Vector3(0, 1.4, 0) },
  uOmbreP: { value: persoProf }, uVersOmbreP: { value: new THREE.Matrix4() }, uOmbreFlou: { value: 0.005 / 2.2 },
  uFenetres: { value: 0 }, uFenForce: { value: 1 }, uFenPortee: { value: 2.2 }, uOmbresLampe: { value: 0 }, uDouces: { value: 0 }, uDouceur: { value: 1 }, uFlaque: { value: 1 },
  uOmbreS: { value: ombreProf }, uDistS: { value: ombre.texture }, uVersSoleil: partages.uVersOmbre,
  uOmbreL: { value: lampeProf }, uDistL: { value: lampeOmbre.texture }, uVersLampeM: { value: new THREE.Matrix4() },
}
const nuanceurs = LOOKS.map(({ code }) => passe((code === LOOKS.find((l) => l.nom === 'My Hero').code ? '#define OMBRES_PAGE\n' : '') + COMMUN + code + '\nvoid main() { sortie = look(vUv); }', U))
// Le débordement des sources : ses images à lui, serrées puis larges.
const debords = [0, 1, 2, 3].map(() => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false }))
const EFFETS_APRES = { uToneForce: { value: 0 }, uToneSeuil: { value: 0 }, uToneExpo: { value: 0 }, uEtChaud: { value: 0 }, uEtSatu: { value: 0 }, uEtContr: { value: 0 }, uDebordForce: { value: 0 }, uBrumeDens: { value: 0 }, uBrumeHaut: { value: 0 }, uBrumeDe: { value: 0 }, uBrumeLampe: { value: 0 }, uNet1: { value: null }, uNet2: { value: null }, uNetZone: { value: 0 }, uTone: { value: 0 }, uEtalonne: { value: 0 }, uDebord: { value: 0 }, uDebord1: { value: debords[1].texture }, uDebord2: { value: debords[3].texture }, uBrume: { value: 0 }, uNet: { value: 0 }, uFoyer: { value: 4 }, uPlans: U.uPlans, uLampe: U.uLampe, uTemps: U.uTemps, uLeger: U.uLeger }
const apres = passe(APRES, { ...EFFETS_APRES, uImage: { value: image.texture }, uHalo1: { value: halos[1].texture }, uHalo2: { value: halos[3].texture }, uHalo3: { value: halos[5].texture }, uRayonne: { value: 0 }, uNuitApres: U.uNuit, uRes: U.uRes, uEch: U.uEch, uMode: { value: 0 },
  uT0: U.uT0, uProf: U.uProf, uInvVP: U.uInvVP, uOeil: U.uOeil, uDore: { value: 0 }, uSombre: { value: 0 }, uCielSombre: { value: 0 } })
// Profondeur de champ : deux images en plus petit, floutées un peu puis beaucoup.
const nets = [0, 1, 2, 3].map(() => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false }))
const netPre = passe(NET_PRE, { uImage: { value: image.texture }, uProf: U.uProf, uPlans: U.uPlans, uPas: { value: new THREE.Vector2() }, uFoyer: EFFETS_APRES.uFoyer, uNetZone: EFFETS_APRES.uNetZone })
const netFlou = passe(NET_FLOU, { uImage: { value: null }, uPas: { value: new THREE.Vector2() } })
EFFETS_APRES.uNet1.value = nets[0].texture
EFFETS_APRES.uNet2.value = nets[2].texture
/** La force du flou règle l'écart entre ses points, à pas serrés. */
function flouter(force) {
  netPre.uniforms.uPas.value.set(0.5 / image.width, 0.5 / image.height)
  passer(netPre, nets[0])
  const ecart = Math.min(2.2, 0.6 * U.uEch.value * force)
  // Un peu : en travers puis en hauteur, au demi. Beaucoup : la même chose sur ce résultat, au quart.
  for (const [de, vers, x, y, mesure] of [[0, 1, 1, 0, 0], [1, 0, 0, 1, 0], [0, 2, 0, 0, 2], [2, 3, 1, 0, 2], [3, 2, 0, 1, 2]]) {
    netFlou.uniforms.uImage.value = nets[de].texture
    netFlou.uniforms.uPas.value.set((x * ecart) / nets[mesure].width, (y * ecart) / nets[mesure].height)
    passer(netFlou, nets[vers])
  }
}
const grains = particules({ uTemps: U.uTemps, uNuit: U.uNuit, uEch: U.uEch, uRes: U.uRes, uLampe: U.uLampe, uProf: U.uProf, uTaille: { value: 1 }, uPetales: { value: 0.1 } })
const flou = passe(FLOU, { uImage: { value: null }, uPas: { value: new THREE.Vector2() }, uTri: { value: 0 } })

function taille() {
  const l = vue.clientWidth, h = vue.clientHeight
  // Un peu plus de pixels que l'écran, réduits par le navigateur : les bords restent nets.
  // Pas plus de 4,5 millions de pixels : au-delà, la carte graphique peine pour rien.
  const r = Math.min(2, Math.max(1.5, devicePixelRatio), Math.max(1, Math.sqrt(4.5e6 / (l * h))))
  rendu.setPixelRatio(r)
  rendu.setSize(l, h, false)
  const x = Math.round(l * r), y = Math.round(h * r)
  formes.setSize(x, y)
  image.setSize(x, y)
  halos.forEach((c, i) => c.setSize(Math.ceil(x / [4, 4, 12, 12, 32, 32][i]), Math.ceil(y / [4, 4, 12, 12, 32, 32][i])))
  nets.forEach((c, i) => c.setSize(Math.ceil(x / [2, 2, 4, 4][i]), Math.ceil(y / [2, 2, 4, 4][i])))
  debords.forEach((c, i) => c.setSize(Math.ceil(x / [4, 4, 9, 9][i]), Math.ceil(y / [4, 4, 9, 9][i])))
  U.uRes.value.set(x, y)
  U.uEch.value = Math.max(1, y / 1000)
  camera.aspect = l / h
  camera.updateProjectionMatrix()
  U.uMaille.value = (2 * Math.tan((camera.fov * Math.PI) / 360)) / y
}
new ResizeObserver(taille).observe(vue)
taille()

// ——— Les choix ———
const etat = { look: 0, comparer: false, coupe: 0.5, tourner: false }
const bouton = (ou, texte, quand, groupe) => {
  const b = document.createElement('button')
  b.type = 'button'
  b.append(texte)
  b.setAttribute('aria-pressed', 'false')
  b.onclick = () => {
    if (groupe) for (const x of document.querySelectorAll(`[data-g=${groupe}]`)) x.setAttribute('aria-pressed', 'false')
    const mis = groupe ? true : b.getAttribute('aria-pressed') !== 'true'
    b.setAttribute('aria-pressed', String(mis))
    quand(mis)
  }
  if (groupe) b.dataset.g = groupe
  ou.append(b)
  return b
}
const retenir = (cle, valeur) => { try { localStorage.setItem('looks.' + cle, valeur) } catch {} }
const retenu = (cle) => { try { return localStorage.getItem('looks.' + cle) } catch { return null } }

function montrer() {
  const l = LOOKS[etat.look]
  dire()
  $('nom').hidden = false
  $('nom').replaceChildren(l.nom, Object.assign(document.createElement('small'), { textContent: l.dit }))
  const coupe = etat.comparer && etat.look !== 0
  $('coupe').style.display = $('gauche').style.display = $('droite').style.display = coupe ? 'block' : 'none'
  $('coupe').style.left = etat.coupe * 100 + '%'
  $('droite').textContent = l.nom
}
const boutonsLooks = LOOKS.map((l, i) => {
  const b = bouton($('looks'), l.nom, () => { etat.look = i; retenir('look', i); montrer() }, 'look')
  b.prepend(Object.assign(document.createElement('kbd'), { textContent: i < 10 ? (i + 1) % 10 : 'H' }))
  return b
})
// Les effets à essayer, tous sur le look My Hero : un interrupteur chacun, et ses curseurs quand il est allumé.
// Un curseur : [clé, nom, mini, maxi, pas, réglage d'origine, unité].
const REGLAGES = [
  ['lampe', 'Ombres de la lampe', [['flaque', 'Largeur de la flaque', 50, 160, 5, 90, ' %']]],
  ['fenetres', 'Lumière des fenêtres', [['force', 'Force', 0, 250, 5, 100, ' %'], ['portee', 'Portée', 80, 300, 10, 220, ' cm']]],
  ['douces', 'Ombres douces', [['douceur', 'Douceur', 0, 300, 10, 100, ' %']]],
  ['ao', 'Occlusion ambiante', [['force', 'Force', 0, 180, 5, 100, ' %'], ['largeur', 'Largeur', 50, 200, 5, 80, ' %']]],
  ['tone', 'Tone mapping', [['force', 'Force', 0, 100, 5, 100, ' %'], ['seuil', "N'agit qu'au-dessus de", 60, 96, 1, 72, ' % de clarté'], ['expo', 'Exposition', 90, 120, 1, 100, ' %']]],
  ['etalonnage', 'Étalonnage', [['chaud', 'Chaud et froid', 0, 200, 5, 100, ' %'], ['satu', 'Couleur', 80, 140, 1, 112, ' %'], ['contraste', 'Contraste', 0, 80, 2, 30, ' %']]],
  ['bloom', 'Bloom des sources', [['force', 'Force', 0, 250, 5, 95, ' %'], ['etendue', 'Étendue', 40, 220, 5, 190, ' %']]],
  ['brume', 'Brouillard en volume', [['densite', 'Densité', 0, 300, 5, 100, ' %'], ['hauteur', 'Hauteur de la nappe', 30, 300, 5, 120, ' %'], ['depuis', 'Commence à', 0, 20, 0.5, 0, ' m'], ['lampe', 'Sous le réverbère (la nuit)', 0, 250, 5, 110, ' %']]],
  ['champ', 'Profondeur de champ', [['flou', 'Flou', 0, 250, 5, 20, ' %'], ['zone', 'Zone nette', 0, 80, 2, 50, ' %']]],
  ['vent', 'Vent', [['force', 'Force', 0, 300, 5, 100, ' %']]],
  ['grains', 'Particules', [['nombre', 'Nombre', 100, 3000, 50, 300, ''], ['taille', 'Taille', 40, 250, 5, 80, ' %'], ['petales', 'Part de pétales', 0, 100, 2, 10, ' %']]],
  ['pbr', 'Matières PBR', [['force', 'Force des reflets', 0, 200, 5, 20, ' %']]],
  ['bruit', 'Bruit procédural', [['force', 'Force', 0, 200, 5, 40, ' %'], ['taille', 'Taille des motifs', 50, 300, 5, 100, ' %']]],
  ['gi', 'Illumination globale', [['force', 'Force', 0, 300, 5, 100, ' %']]],
]
// Le départ est celui que Théo a réglé le 30 décembre : tout allumé sauf le vent. Les particules y sont un réglage de
// cette scène, pas du jeu. ANCIENS garde les valeurs d'avant, pour y revenir d'un bouton.
const ANCIENS = { 'lampe.flaque': 100, 'ao.largeur': 100, 'tone.expo': 108, 'bloom.force': 100, 'bloom.etendue': 100, 'brume.hauteur': 100, 'brume.lampe': 100, 'champ.flou': 100, 'champ.zone': 20, 'grains.nombre': 900, 'grains.taille': 100, 'pbr.force': 100, 'bruit.force': 100 }
const ETEINTS = ['vent']
const tousLes = []   // de quoi tout reposer d'un coup : (anciens) => …
const effets = {}, reglages = {}
const MIEN = LOOKS.findIndex((l) => l.nom === 'My Hero')
for (const [cle, nom, curseurs] of REGLAGES) {
  const bloc = document.createElement('div')
  bloc.className = 'fx'
  const b = document.createElement('button')
  b.type = 'button'
  b.id = 'fx-' + cle
  b.textContent = nom
  const sous = document.createElement('div')
  sous.className = 'curseurs'
  const poser = (v) => {
    effets[cle] = v
    b.setAttribute('aria-pressed', String(v === 1))
    bloc.classList.toggle('allume', v === 1)
  }
  const depart = ETEINTS.includes(cle) ? 0 : 1
  poser(Number(retenu('fx2.' + cle) ?? depart))
  tousLes.push((anciens) => {
    poser(anciens ? 0 : depart)
    retenir('fx2.' + cle, String(effets[cle]))
  })
  b.onclick = () => {
    poser(effets[cle] ? 0 : 1)
    retenir('fx2.' + cle, String(effets[cle]))
    if (effets[cle] && etat.look !== MIEN) $('looks').children[MIEN].click()
  }
  reglages[cle] = {}
  const remises = []
  for (const [k, titre, mini, maxi, pas, origine, unite] of curseurs) {
    const label = document.createElement('label')
    label.htmlFor = `r-${cle}-${k}`
    const dit = document.createElement('output')
    label.append(titre + ' : ', dit)
    const c = document.createElement('input')
    Object.assign(c, { type: 'range', id: label.htmlFor, min: mini, max: maxi, step: pas })
    c.value = retenu(`r2.${cle}.${k}`) ?? origine
    const lire = () => {
      reglages[cle][k] = Number(c.value)
      dit.textContent = String(Number(c.value)).replace('.', ',') + unite
    }
    lire()
    c.oninput = () => {
      lire()
      retenir(`r2.${cle}.${k}`, c.value)
    }
    remises.push(() => {
      c.value = origine
      c.oninput()
    })
    tousLes.push((anciens) => {
      c.value = anciens ? (ANCIENS[`${cle}.${k}`] ?? origine) : origine
      c.oninput()
    })
    sous.append(label, c)
  }
  const origine = document.createElement('button')
  origine.type = 'button'
  origine.className = 'origine'
  origine.textContent = 'Réglages de départ'
  origine.onclick = () => remises.forEach((r) => r())
  sous.append(origine)
  bloc.append(b, sous)
  $('effets').append(bloc)
}
$('mes-reglages').onclick = () => tousLes.forEach((poser) => poser(false))
$('anciens-reglages').onclick = () => tousLes.forEach((poser) => poser(true))
// Ce qui est allumé et comment, à coller dans la discussion.
$('copier').onclick = async () => {
  const lignes = REGLAGES.filter(([cle]) => effets[cle]).map(([cle, nom, curseurs]) => `${nom} : ${curseurs.map(([k, titre, , , , , unite]) => `${titre} ${reglages[cle][k]}${unite}`).join(', ')}`)
  const texte = lignes.length ? `Effets My Hero (${moment.texte})\n${lignes.join('\n')}` : 'Aucun effet allumé.'
  const zone = $('copie')
  try {
    await navigator.clipboard.writeText(texte)
    $('copier').textContent = 'Copié'
    zone.hidden = true
  } catch {
    // Pas le droit d'écrire dans le presse-papiers : le texte reste à l'écran, déjà choisi.
    zone.hidden = false
    zone.value = texte
    zone.select()
    $('copier').textContent = 'Texte à copier ci-dessous'
  }
  setTimeout(() => ($('copier').textContent = 'Copier mes réglages'), 2500)
}
/** Les curseurs, traduits pour les nuanceurs. */
function regler() {
  const r = reglages
  U.uAOForce.value = r.ao.force / 100
  U.uAOLarge.value = r.ao.largeur / 100
  U.uDouceur.value = r.douces.douceur / 100
  U.uFenForce.value = r.fenetres.force / 100
  U.uFenPortee.value = r.fenetres.portee / 100
  U.uFlaque.value = r.lampe.flaque / 100
  U.uPBRForce.value = r.pbr.force / 100
  U.uBruitForce.value = r.bruit.force / 100
  U.uBruitTaille.value = r.bruit.taille / 100
  U.uGIForce.value = r.gi.force / 100
  const a = EFFETS_APRES
  a.uToneForce.value = r.tone.force / 100
  a.uToneSeuil.value = r.tone.seuil / 100
  a.uToneExpo.value = r.tone.expo / 100
  a.uEtChaud.value = r.etalonnage.chaud / 100
  a.uEtSatu.value = r.etalonnage.satu / 100
  a.uEtContr.value = r.etalonnage.contraste / 100
  a.uDebordForce.value = r.bloom.force / 100
  a.uBrumeDens.value = r.brume.densite / 100
  a.uBrumeHaut.value = r.brume.hauteur / 100
  a.uBrumeDe.value = r.brume.depuis
  a.uBrumeLampe.value = r.brume.lampe / 100
  a.uNetZone.value = r.champ.zone / 100
  grains.geometry.setDrawRange(0, r.grains.nombre)
  grains.material.uniforms.uTaille.value = r.grains.taille / 100
  grains.material.uniforms.uPetales.value = r.grains.petales / 100
}
$('comparer').onclick = () => {
  etat.comparer = !etat.comparer
  $('comparer').setAttribute('aria-pressed', String(etat.comparer))
  if (etat.comparer && etat.look === 0) boutonsLooks[1].click()
  montrer()
}
$('coupe').addEventListener('pointerdown', (e) => $('coupe').setPointerCapture(e.pointerId))
$('coupe').addEventListener('pointermove', (e) => {
  if (!$('coupe').hasPointerCapture(e.pointerId)) return
  const r = vue.getBoundingClientRect()
  etat.coupe = THREE.MathUtils.clamp((e.clientX - r.left) / r.width, 0.03, 0.97)
  montrer()
})
addEventListener('keydown', (e) => {
  if (window.ailleurs) return
  if (e.ctrlKey || e.metaKey || e.altKey) return
  // Le code de la touche, pas sa lettre : les chiffres marchent aussi en AZERTY sans Maj.
  const n = /^(Digit|Numpad)(\d)$/.exec(e.code)
  if (n) boutonsLooks[(Number(n[2]) + 9) % 10].click()
  if (e.code === 'KeyH') boutonsLooks[10].click()
  if (e.key.toLowerCase() === 'c') $('comparer').click()
})
let moment = lHeure(10)
const VERS_LAMPE = new THREE.Vector3()
const LUNE = new THREE.Vector3(), MELEE = new THREE.Vector3()
let faitLOmbre = 0
const dire = () => {
  moment = lHeure(Number($('horloge').value))
  $('quelle').textContent = moment.texte
  U.uNuit.value = moment.nuit
  const a = ((Number($('soleil').value) + moment.azimut) * Math.PI) / 180, h = moment.hauteur
  partages.uSoleil.value.set(Math.sin(a) * Math.cos(h), Math.sin(h), Math.cos(a) * Math.cos(h))
  // La nuit, ce qui éclaire et fait les ombres, c'est le réverbère : sa direction vue du perso.
  const dx = Number($('lampe').value) / 10
  U.uLampe.value.x = dx
  // Ses ombres à lui viennent de ce réverbère : les autres looks gardent leur lune.
  const t = LOOKS[etat.look].nom === 'My Hero' ? Math.min(1, Math.max(0, (moment.nuit - 0.3) / 0.5)) : 0
  for (const { objet, x } of reverbere) objet.position.x = x + dx - 3
  faitLOmbre = t
  LUNE.copy(partages.uSoleil.value)
  MELEE.copy(LUNE).lerp(VERS_LAMPE.set(dx, U.uLampe.value.y - 0.25 - 1, U.uLampe.value.z).normalize(), t * t * (3 - 2 * t)).normalize()
  U.uTrait.value = Number($('trait').value) / 100
}
$('soleil').addEventListener('input', dire)
$('lampe').addEventListener('input', dire)
$('trait').addEventListener('input', dire)
$('horloge').addEventListener('input', dire)
dire()
boutonsLooks[Number(retenu('look')) || 0].click()

// ——— Le dessin ———
const objets = []   // { objet, peint, ombre : sa matière vue du soleil, ou rien, cache }
function dessiner() {
  if (tete) tete.getWorldPosition(U.uTete.value).y += 0.1
  partages.uHeure.value = U.uTemps.value
  regler()
  // Sans ombres de lampe, la nuit, les ombres penchent comme si elles venaient du réverbère. Avec, la lune reste la
  // lune et la lampe projette les siennes depuis sa vraie place.
  const depuisLaLampe = etat.look === MIEN && effets.lampe === 1
  partages.uSoleil.value.copy(depuisLaLampe ? LUNE : MELEE)
  // La lumière part du réverbère : la nuit, il ne se fait pas d'ombre à lui-même.
  for (const { entree, ombre } of reverbere) entree.ombre = faitLOmbre > 0 && !depuisLaLampe ? null : ombre
  partages.uVent.value = etat.look === MIEN ? (effets.vent * reglages.vent.force) / 100 : 0
  for (const o of objets) { o.objet.visible = !!o.ombre && !o.cache; if (o.ombre) o.objet.material = o.ombre }
  const vers = partages.uSoleil.value
  soleilVoit.position.copy(vers).multiplyScalar(18)
  soleilVoit.lookAt(0, 0, -1)
  soleilVoit.updateMatrixWorld()
  partages.uVersOmbre.value.multiplyMatrices(soleilVoit.projectionMatrix, soleilVoit.matrixWorldInverse)
  partages.uOmbre.value = null
  partages.uOrtho.value = 1
  rendu.setRenderTarget(ombre)
  rendu.clear()
  rendu.render(scene, soleilVoit)
  if (depuisLaLampe) {
    const l = U.uLampe.value
    lampeVoit.position.set(l.x, l.y - 0.25, l.z)
    lampeVoit.lookAt(l.x, 0, l.z)
    lampeVoit.updateMatrixWorld()
    U.uVersLampeM.value.multiplyMatrices(lampeVoit.projectionMatrix, lampeVoit.matrixWorldInverse)
    // Le mât cache sa propre lampe, pas la tête ni le bras, qui sont à sa hauteur et au-dessus.
    partages.uOrtho.value = 0
    rendu.setRenderTarget(lampeOmbre)
    rendu.clear()
    rendu.render(scene, lampeVoit)
    partages.uOrtho.value = 1
  }
  partages.uOmbre.value = ombreProf

  if (hanches && LOOKS[etat.look].nom === 'My Hero') {
    for (const o of objets) if (!o.teinte) o.objet.visible = false   // le décor n'y est pas
    hanches.getWorldPosition(auMilieu)
    // Sur le perso, la grande ombre du visage et des habits suit toujours la lampe, la nuit.
    soleilPerso.position.copy(MELEE).multiplyScalar(3).add(auMilieu)
    soleilPerso.lookAt(auMilieu)
    soleilPerso.updateMatrixWorld()
    U.uVersOmbreP.value.multiplyMatrices(soleilPerso.projectionMatrix, soleilPerso.matrixWorldInverse)
    rendu.setRenderTarget(persoOmbre)
    rendu.clear()
    rendu.render(scene, soleilPerso)
  }

  for (const o of objets) { o.objet.visible = !o.cache; o.objet.material = o.peint }
  camera.updateMatrixWorld()
  rendu.setRenderTarget(formes)
  rendu.clear()
  rendu.render(scene, camera)

  U.uVP.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
  U.uInvVP.value.copy(U.uVP.value).invert()
  U.uOeil.value.copy(camera.position)
  U.uDroite.value.setFromMatrixColumn(camera.matrixWorld, 0)
  camera.getWorldDirection(U.uAvant.value)

  const coupe = etat.comparer && etat.look !== 0
  if (coupe) {
    unLook(0, 0, etat.coupe)
    unLook(etat.look, etat.coupe, 1)
  } else unLook(etat.look, 0, 1)
}
function passer(matiere, cible) {
  feuille.material = matiere
  rendu.setRenderTarget(cible)
  rendu.render(plein, sansCamera)
}
/** Dessine un look entre `de` et `a`, en parts de la largeur. */
function unLook(i, de, a) {
  U.uAO.value = i === MIEN ? effets.ao : 0
  U.uOmbresLampe.value = i === MIEN ? effets.lampe : 0
  U.uDouces.value = i === MIEN ? effets.douces : 0
  U.uFenetres.value = i === MIEN ? effets.fenetres : 0
  U.uPBR.value = i === MIEN ? effets.pbr : 0
  U.uBruit.value = i === MIEN ? effets.bruit : 0
  U.uGI.value = i === MIEN ? effets.gi : 0
  passer(nuanceurs[i], image)
  const mode = LOOKS[i].apres
  if (mode === 1) {
    let source = image
    halos.forEach((cible, k) => {
      flou.uniforms.uImage.value = source.texture
      flou.uniforms.uTri.value = k === 0 ? 1 : 0
      flou.uniforms.uPas.value.set(k % 2 ? 0 : 1.3 / cible.width, k % 2 ? 1.3 / cible.height : 0)
      passer(flou, cible)
      source = cible
    })
  }
  const mien = i === MIEN
  EFFETS_APRES.uTone.value = mien ? effets.tone : 0
  EFFETS_APRES.uEtalonne.value = mien ? effets.etalonnage : 0
  EFFETS_APRES.uDebord.value = mien ? effets.bloom : 0
  EFFETS_APRES.uBrume.value = mien ? effets.brume : 0
  EFFETS_APRES.uNet.value = mien ? effets.champ : 0
  EFFETS_APRES.uFoyer.value = camera.position.distanceTo(orbite.target)
  if (mien && effets.bloom) {
    // Au-delà, les points du flou s'écartent trop et font des traînées : le halo large est alors flouté une deuxième fois.
    const etendue = reglages.bloom.etendue / 100, ecart = 1.3 * Math.min(1.35, etendue)
    const passes = [[null, 0], [0, 1], [1, 2], [2, 3], ...(etendue > 1.35 ? [[3, 2], [2, 3]] : [])]
    passes.forEach(([de, vers], k) => {
      const cible = debords[vers]
      flou.uniforms.uImage.value = (de === null ? image : debords[de]).texture
      flou.uniforms.uTri.value = k === 0 ? 2 : 0
      flou.uniforms.uPas.value.set(k % 2 ? 0 : ecart / cible.width, k % 2 ? ecart / cible.height : 0)
      passer(flou, cible)
    })
  }
  if (mien && effets.champ) flouter(reglages.champ.flou / 100)
  apres.uniforms.uMode.value = mode
  apres.uniforms.uRayonne.value = LOOKS[i].nom === 'My Hero' ? 1 : 0
  apres.uniforms.uDore.value = PAPIER.includes(LOOKS[i].nom) ? 0 : moment.dore
  apres.uniforms.uSombre.value = LOOKS[i].saNuit ? 0 : PAPIER.includes(LOOKS[i].nom) ? 0.5 * moment.nuit : moment.nuit
  apres.uniforms.uCielSombre.value = CIELS_A_ETEINDRE.includes(LOOKS[i].nom) ? moment.nuit : 0
  const l = vue.clientWidth, h = vue.clientHeight
  rendu.setRenderTarget(null)
  rendu.setScissorTest(true)
  rendu.setScissor(Math.round(de * l), 0, Math.ceil((a - de) * l), h)
  passer(apres, null)
  if (mien && effets.grains) rendu.render(grains, camera)
  rendu.setScissorTest(false)
}

// ——— Le perso ———
const BOUCLENT = ['Repos', 'Marche', 'Course', 'Sprint', 'Glissade', 'Garde fermee']
const ALLURES = { Marche: 1.2, Course: 4, Sprint: 6, Glissade: 4 }
const AIDES = { hanche: 'cuisse', genou: 'mollet', coude: 'avantbras', boule: 'bras' }
const GESTES = [['Repos', 'Repos'], ['Marche', 'Marche'], ['Course', 'Course'], ['Sprint', 'Sprint'], ['Garde fermee', 'Garde'], ['Crochet lourd', 'Crochet'], ['Tibia haut', 'Coup de pied'], ['Reprise de volee', 'Volée'], ['Salto', 'Salto'], ['Grand swing', 'Swing']]

/**
 * De combien chaque point des cheveux cède au vent. Rien à la racine, tout à la pointe, et chaque morceau à sa mesure :
 * les couettes (les flammes qui sortent des macarons) et les mèches de la nuque sont souples, la frange cède peu, les
 * boucles courtes du dessus presque pas, les macarons pas du tout.
 */
function assouplir(peaux) {
  const nomDe = (o) => o.userData.meme ?? o.parent.userData.meme ?? o.name
  const points = (g) => Array.from({ length: g.attributes.position.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(g.attributes.position, i))
  const boite = (p) => new THREE.Box3().setFromPoints(p)
  const lisse = THREE.MathUtils.smoothstep
  /** Les morceaux d'un seul tenant : une mèche chacun. */
  function meches(g, p) {
    const chef = p.map((_, i) => i), de = (i) => { while (chef[i] !== i) i = chef[i] = chef[chef[i]]; return i }
    const lier = (a, b) => { chef[de(a)] = de(b) }
    const ou = new Map()
    p.forEach((v, i) => { const k = `${v.x.toFixed(4)},${v.y.toFixed(4)},${v.z.toFixed(4)}`; if (ou.has(k)) lier(i, ou.get(k)); else ou.set(k, i) })
    const n = g.index ? g.index.count : p.length, coin = (i) => (g.index ? g.index.getX(i) : i)
    for (let i = 0; i < n; i += 3) { lier(coin(i), coin(i + 1)); lier(coin(i + 1), coin(i + 2)) }
    const tas = new Map()
    p.forEach((_, i) => { const c = de(i); if (!tas.has(c)) tas.set(c, []); tas.get(c).push(i) })
    return [...tas.values()].sort((a, b) => b.length - a.length)
  }
  const macarons = {}
  for (const o of peaux) if (/^Macaron2_/.test(nomDe(o))) macarons[nomDe(o).slice(-1)] = boite(points(o.geometry)).getCenter(new THREE.Vector3())
  const crane = new THREE.Vector3(0, 1.48, 0)
  for (const o of peaux) {
    const nom = nomDe(o)
    if (!/^(Cheveux2|Boucles2|Frange2|Flammes2_)/.test(nom)) continue
    const g = o.geometry, p = points(g), vent = new Float32Array(p.length * 2)
    meches(g, p).forEach((m, rang) => {
      const b = boite(m.map((i) => p[i])), haut = b.max.y - b.min.y || 1
      const loin = m.map((i) => p[i].distanceTo(crane)), pres = Math.min(...loin), long = Math.max(...loin) - pres || 1
      const phase = (rang * 2.39996 + nom.length) % (Math.PI * 2)
      m.forEach((i, k) => {
        const v = p[i], tombe = (b.max.y - v.y) / haut, pointe = (loin[k] - pres) / long
        let cede
        if (nom.startsWith('Flammes2_')) cede = lisse(v.distanceTo(macarons[nom.slice(-1)]), 0.06, 0.2)
        // Le gros morceau est la calotte : seul ce qui pend sous les oreilles bouge. Les autres sont les mèches de la nuque.
        else if (nom === 'Cheveux2') cede = rang === 0 ? 0.6 * (1 - lisse(v.y, 1.36, 1.5)) : 0.9 * tombe ** 1.4
        else if (nom === 'Frange2') cede = 0.22 * tombe ** 1.5
        else cede = 0.1 * pointe ** 2
        vent[2 * i] = cede
        vent[2 * i + 1] = phase
      })
    })
    g.setAttribute('aVent', new THREE.BufferAttribute(vent, 2))
  }
}

async function charger() {
  const r = await fetch('./deuxieme-commun.glb')
  if (!r.ok) throw new Error('le modèle ne répond pas')
  const [gltf] = await Promise.all([new GLTFLoader().parseAsync(await r.arrayBuffer(), ''), document.fonts.load('190px "Dela Gothic One"').catch(() => {})])

  for (const objet of decor()) {
    scene.add(objet)
    const entree = { objet, peint: objet.material, ombre: objet.userData.ombre ? pourLOmbre(false) : null }
    objets.push(entree)
    if (objet.userData.lampe) reverbere.push({ objet, x: objet.position.x, entree, ombre: entree.ombre })
  }
  dire()

  const corps = gltf.scene
  scene.add(corps)
  const peaux = []
  corps.traverse((o) => { if (o.isSkinnedMesh) peaux.push(o) })
  // Pas de trait entre deux morceaux d'une même chose : son cou et sa tête, tous ses cheveux, le col et la veste.
  const masses = []
  const numeroDe = (masse) => 8 + 2 * (masses.includes(masse) ? masses.indexOf(masse) : masses.push(masse) - 1)
  const peauNumero = numeroDe('peau')
  for (const o of peaux) {
    const infos = { ...o.parent.userData, ...o.userData }
    const [matiere, envers, peint] = o.material.name.split('__')
    const cartes = peint && [o.material.map, o.material.emissiveMap]
    for (const c of cartes || []) { c.colorSpace = THREE.NoColorSpace; c.anisotropy = 8; c.needsUpdate = true }
    const teinte = HABITS.TEINTES[matiere]
    const cheveux = teinte.trait === 'cheveux'
    const famille = infos.dessin ? F.dessin : matiere.startsWith('PeauBrune') ? F.peau : cheveux ? F.cheveux : F.tissu
    const masse = famille === F.peau ? 'peau' : cheveux ? 'cheveux' : infos.meme ?? o.name
    const reglages = { dessin: infos.dessin, couche: infos.couche, envers: HABITS.TEINTES[envers], cartes, devant: infos.devant, famille, numero: infos.dessin ? peauNumero : numeroDe(masse) }
    o.frustumCulled = false
    o.renderOrder = infos.couche ?? 0
    o.material = duPerso(teinte, reglages)
    objets.push({ objet: o, nom: o.name, peint: o.material, ombre: infos.dessin ? null : pourLOmbre(false, famille === F.cheveux), teinte, reglages })
  }

  assouplir(peaux)
  const peau = peaux[0]
  const os = Object.fromEntries(peau.skeleton.bones.map((b) => [b.name, b]))
  hanches = os.dos
  tete = os.tete
  const repos = Object.fromEntries(peau.skeleton.bones.map((b) => [b.name, b.quaternion.clone()]))
  const clips = Object.fromEntries(gltf.animations.map((c) => [c.name, c]))
  corps.updateMatrixWorld(true)
  // Les fanions en vraie toile : leur maille remplace celle du modèle.
  const souple = new HABITS.Souplesse({ modele: corps, os: (n) => os[n] })
  const vieux = objets.find((o) => o.nom === 'Pans2'), neuf = souple.toiles.maille
  neuf.material = duPerso(vieux.teinte, { ...vieux.reglages, toile: true })
  neuf.renderOrder = vieux.objet.renderOrder
  objets.push({ objet: neuf, peint: neuf.material, ombre: pourLOmbre(true) })
  souple.enToile = true
  souple.oublier()
  vieux.cache = true
  souple.pansSouples = HABITS.EN_TOILE

  const mixeur = new THREE.AnimationMixer(corps)
  let action = null, reprise = 0, nom = ''
  const dugeste = peau.skeleton.bones.map((b) => [b, b.quaternion.clone()])
  function jouer(n) {
    const a = mixeur.clipAction(clips[n])
    a.reset()
    a.setLoop(BOUCLENT.includes(n) ? THREE.LoopRepeat : THREE.LoopOnce)
    a.clampWhenFinished = true
    a.setEffectiveWeight(1)
    if (action && action !== a) { a.fadeIn(0.25); action.fadeOut(0.25) }
    a.play()
    action = a
    reprise = 0
    nom = n
  }
  mixeur.addEventListener('finished', (e) => { if (e.action === action) reprise = U.uTemps.value + 0.6 })
  for (const [n, joli] of GESTES) {
    if (!clips[n]) continue
    const b = bouton($('gestes'), joli, () => jouer(n), 'geste')
    if (n === 'Repos') b.click()
  }

  const cible = new THREE.Vector3(), voulu = new THREE.Vector3()
  let viser = 'dos'
  const lieu = () => {
    os[viser].getWorldPosition(voulu)
    if (viser === 'dos') voulu.y = Math.max(0.55, voulu.y - 0.12)
    return voulu
  }
  /** `a` : de quel côté on regarde, en degrés. */
  function regarder(a, loin, sur, haut) {
    viser = sur
    mixeur.update(0)
    corps.updateMatrixWorld(true)
    cible.copy(lieu())
    a *= Math.PI / 180
    loin *= Math.max(1, 0.75 / camera.aspect)
    camera.position.set(cible.x + Math.sin(a) * loin, cible.y + loin * haut, cible.z + Math.cos(a) * loin)
    orbite.target.copy(cible)
    orbite.update()
  }
  const VUES = [['En pied', 22, 4.6, 'dos', 0.06], ['Portrait', 18, 1.5, 'tete', 0.05], ['De dos', 196, 4.4, 'dos', 0.22], ['Le décor', 16, 11, 'dos', 0.13]]
  const vues = VUES.map(([n, ...v]) => bouton($('vues'), n, () => regarder(...v), 'vue'))
  bouton($('vues'), 'Tourne tout seul', (v) => { etat.tourner = v })
  vues[0].click()

  /** Tout ce qui bouge avance de `dt`. */
  function bouger(dt) {
    U.uTemps.value += dt
    if (reprise && U.uTemps.value > reprise) jouer(nom)
    // Le geste ne réécrit pas un os qu'il laisse immobile : sans ça, ce qu'on lui ajoute s'ajouterait à chaque image.
    for (const [b, q] of dugeste) b.quaternion.copy(q)
    mixeur.update(dt)
    for (const [b, q] of dugeste) q.copy(b.quaternion)
    for (const [aide, de] of Object.entries(AIDES)) for (const c of 'GD') os[aide + c].quaternion.slerpQuaternions(repos[de + c], os[de + c].quaternion, 0.5)
    corps.updateMatrixWorld(true)
    // Il court sur place : l'air qu'il traverserait arrive sur les fanions.
    souple.toiles.vent.z += (-(ALLURES[nom] ?? 0) - souple.toiles.vent.z) * (1 - Math.exp(-dt * 4))
    // Le même vent que dans les cheveux soulève les fanions, par rafales.
    const rafale = etat.look === MIEN && effets.vent ? (reglages.vent.force / 100) * (2.2 + 1.4 * Math.sin(U.uTemps.value * 1.3) * Math.sin(U.uTemps.value * 0.57 + 1)) : 0
    souple.toiles.vent.x += (rafale - souple.toiles.vent.x) * (1 - Math.exp(-dt * 4))
    souple.avancer(dt)
    corps.updateMatrixWorld(true)
    lieu().sub(cible).multiplyScalar(1 - Math.exp(-dt * 7))
    cible.add(voulu)
    camera.position.add(voulu)
    orbite.target.add(voulu)
    orbite.autoRotate = etat.tourner
    orbite.update()
  }

  $('etat').remove()
  let avant = performance.now(), depuis = avant, images = 0, enMesure = false
  rendu.setAnimationLoop((t) => {
    if (window.essai.fige || window.ailleurs || enMesure) return
    images++
    if (t - depuis >= 500) {
      // Ce que l'écran montre : il ne dépasse jamais sa propre cadence (60 le plus souvent), même si la machine a de la marge.
      $('compteur').textContent = `${Math.round((images * 1000) / (t - depuis))} images/s`
      depuis = t
      images = 0
    }
    const dt = Math.min(0.05, Math.max(0, (t - avant) / 1000))
    avant = t
    bouger(dt)
    dessiner()
  })
  // ——— Le coût ———
  // Chaque image est chronométrée jusqu'à ce que la carte graphique l'ait finie (lire un point l'attend) : la cadence de
  // l'écran ne masque rien. Les réglages sont passés à tour de rôle, plusieurs fois, et on garde l'image du milieu.
  const point = new Uint8Array(4)
  const chrono = () => {
    const gl = rendu.getContext(), a = performance.now()
    dessiner()
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, point)
    return performance.now() - a
  }
  async function mesurer(tours = 3, parTour = 8) {
    const gardes = { ...effets }, leger = U.uLeger.value
    const allumes = REGLAGES.filter(([cle]) => gardes[cle])
    const poses = [
      { cle: 'tout', effets: gardes, leger: 0 },
      { cle: 'leger', effets: gardes, leger: 1 },
      { cle: 'rien', effets: Object.fromEntries(REGLAGES.map(([cle]) => [cle, 0])), leger: 0 },
      ...allumes.map(([cle, nom]) => ({ cle, nom, effets: { ...gardes, [cle]: 0 }, leger: 0 })),
    ]
    const temps = poses.map(() => [])
    enMesure = true
    try {
      for (let tour = 0; tour < tours; tour++) for (const [i, pose] of poses.entries()) {
        $('mesurer').textContent = `Mesure en cours : ${tour * poses.length + i + 1} sur ${tours * poses.length}`
        await new Promise((suite) => setTimeout(suite, 0))
        Object.assign(effets, pose.effets)
        U.uLeger.value = pose.leger
        chrono()
        chrono()
        for (let k = 0; k < parTour; k++) temps[i].push(chrono())
      }
    } finally {
      Object.assign(effets, gardes)
      U.uLeger.value = leger
      enMesure = false
      $('mesurer').textContent = 'Mesurer le coût sur ma machine'
    }
    const milieu = temps.map((t) => t.sort((a, b) => a - b)[t.length >> 1])
    const de = (cle) => milieu[poses.findIndex((p) => p.cle === cle)]
    const ms = (v) => v.toFixed(1).replace('.', ',') + ' ms'
    const ligne = (nom, v) => `${nom} : ${ms(v)}, soit ${Math.round(1000 / v)} images/s au mieux`
    const couts = poses.slice(3).map((p) => [p.nom, de('tout') - de(p.cle)]).sort((a, b) => b[1] - a[1])
    return [
      `Image de ${U.uRes.value.x} × ${U.uRes.value.y}, à ${moment.texte}`,
      ligne('Sans aucun effet', de('rien')),
      ligne('Avec tes réglages', de('tout')),
      ligne('Version allégée', de('leger')),
      ...(couts.length ? ['', 'Ce qu\'on gagne en éteignant un seul effet, du plus lourd au plus léger :', ...couts.map(([nom, v]) => `${nom} : ${ms(Math.max(0, v))}`)] : []),
    ].join('\n')
  }
  $('mesurer').onclick = async () => {
    if (enMesure) return
    if (etat.look !== MIEN) boutonsLooks[MIEN].click()
    const zone = $('cout')
    zone.hidden = false
    zone.textContent = 'La page se fige quelques secondes, c\'est normal.'
    zone.textContent = await mesurer()
  }
  $('leger').onclick = () => {
    U.uLeger.value = U.uLeger.value ? 0 : 1
    $('leger').setAttribute('aria-pressed', String(U.uLeger.value === 1))
  }
  window.essai = { mesurer, bouger, dessiner, regarder, jouer, etat, montrer, boutonsLooks, camera, effets, reglages, partages, U, os, fige: false }
}
charger().catch((e) => { console.error(e); $('etat').textContent = `La page n'a pas pu se charger : ${e.message}` })
