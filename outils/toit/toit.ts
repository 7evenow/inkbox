// La scène d'avant le premier combat, rejouée en boucle, avec une timeline et les looks de outils/looks.
// Le jeu tourne tel quel. On lui prend seulement deux choses : le temps qui passe (pour la timeline)
// et ses images de travail (pour redessiner chaque image dans un autre style).
import * as THREE from 'three'
import { FIN } from '../../src/cinematique/duel/partition'
import { APRES, COMMUN, FLOU, LOOKS, PAPIER, lHeure } from '../looks/looks.js'
import './toit.css'

/** La boucle repart juste avant que le jeu ne reprenne la main. */
const BOUT = FIN - 0.05

const $ = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T
const retenir = (cle: string, valeur: string): void => { try { localStorage.setItem('toit.' + cle, valeur) } catch {} }
const retenu = (cle: string): string | null => { try { return localStorage.getItem('toit.' + cle) } catch { return null } }

// Le jeu ne doit ni prendre la souris ni réagir au clavier.
HTMLElement.prototype.requestPointerLock = () => Promise.resolve()

document.documentElement.classList.add('toit')
document.body.insertAdjacentHTML('beforeend', `
<div id="attente">La scène se prépare…</div>
<aside id="choix">
  <h1>La scène du toit</h1>
  <p>Avant le premier combat, en boucle.</p>
  <div id="looks"></div>
  <p id="dit"></p>
  <button type="button" id="comparer" aria-pressed="false">Moitié jeu actuel (C)</button>
  <div id="textures" role="group" aria-label="Textures de la ville"><button type="button" id="avec">Textures neuves</button><button type="button" id="sans">Décor d'avant</button></div>
  <label id="choisir-heure">Heure de la journée : <output id="quelle"></output><input type="range" id="horloge" min="0" max="24" step="0.25"></label>
  <div id="heures"><button type="button" id="nuit">Nuit et pluie, comme en jeu</button><button type="button" id="jour">Plein jour</button></div>
  <label>Contour <input type="range" id="trait" min="0" max="200" value="100"></label>
</aside>
<div id="coupe"></div>
<div id="temps">
  <button type="button" id="lecture" aria-label="Lecture ou pause">❚❚</button>
  <input type="range" id="barre" min="0" max="${BOUT}" step="0.01" value="0" aria-label="Avancer ou reculer dans la scène">
  <output id="heure">0:00,0</output>
  <button type="button" id="vitesse">Vitesse 1×</button>
  <button type="button" id="son" aria-pressed="false">Son</button>
</div>`)

const etat = { look: 0, comparer: false, coupe: 0.5, lecture: true, vitesse: 1, son: false, trait: 1, heure: 22, textures: true }
/** La place que la scène prend dans la page : tout sauf la colonne des looks et la barre du temps. */
const place = () => ({ l: Math.max(320, innerWidth - 330), h: Math.max(240, innerHeight - 76) })

async function attendre<T>(quoi: () => T | null | undefined | false): Promise<T> {
  for (;;) {
    const trouve = quoi()
    if (trouve) return trouve
    await new Promise((suite) => setTimeout(suite, 100))
  }
}

async function demarrer(): Promise<void> {
  // Des champs privés du jeu, pris tels qu'ils sont.
  const { partie, reglages, nettete } = await attendre(() => (window as any).inkbox)
  const redimensionner = partie.redimensionner.bind(partie)
  partie.redimensionner = (_l: number, _h: number, _n: number) => {
    const { l, h } = place()
    redimensionner(l, h, nettete.pour(l, h))
  }
  dispatchEvent(new Event('resize'))

  await attendre(() => partie.prochain?.prete)
  const jouer = await attendre(() => document.getElementById('jouer'))
  jouer.click()
  partie.son.muet = true
  partie.lancerLeDuel()

  // ——— Le temps ———
  let voulu: number | null = null
  let glisse = false
  let cachee = false
  const avancer = partie.avancer.bind(partie)
  /** Met la scène à cet instant. En arrière, elle repart de zéro et rejoue sans rien dessiner. */
  function aller(t: number): void {
    partie.son.muet = true
    if (!partie.enCours || t < partie.enCours.instant - 0.02) {
      partie.enCours?.fermer()
      partie.enCours = null
      partie.prevoirLeDuel()
      partie.lancerLeDuel()
    }
    partie.enCours.sauter(Math.min(Math.max(t, 0), BOUT))
    partie.son.muet = !etat.son
  }
  partie.avancer = (dt: number, demande: unknown) => {
    if (voulu !== null) {
      aller(voulu)
      voulu = null
    }
    let pas = etat.lecture && !glisse && !cachee ? dt * etat.vitesse : 0
    if (partie.enCours.instant + pas >= BOUT) {
      aller(0)
      pas = 0
    }
    avancer(pas, demande)
    const t = Math.max(0, partie.enCours?.instant ?? 0)
    if (!glisse) $<HTMLInputElement>('barre').value = String(t)
    if (!glisse) heure(t)
  }
  const heure = (t: number) => ($('heure').textContent = `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0').replace('.', ',')}`)

  // ——— Le dessin ———
  const rendu = partie.rendu
  const webgl: THREE.WebGLRenderer = rendu.webgl
  const flottant = { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false }
  const formes = new THREE.WebGLRenderTarget(1, 1, { ...flottant, count: 3 })
  const source = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false })
  const image = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false })
  const halos = [0, 1, 2, 3, 4, 5].map(() => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false }))

  const triangle = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))
  const feuille = new THREE.Mesh<THREE.BufferGeometry, THREE.Material>(triangle)
  feuille.frustumCulled = false
  const plein = new THREE.Scene().add(feuille)
  const sansCamera = new THREE.Camera()
  const SOMMETS = 'out vec2 vUv; void main() { vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }'
  const passe = (fragment: string, uniforms: Record<string, THREE.IUniform>) =>
    new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: SOMMETS, fragmentShader: fragment, uniforms, depthTest: false, depthWrite: false })
  const passer = (matiere: THREE.Material, cible: THREE.WebGLRenderTarget | null) => {
    feuille.material = matiere
    webgl.setRenderTarget(cible)
    webgl.render(plein, sansCamera)
  }

  // Des images du jeu aux trois images que les looks savent lire (voir outils/looks/matieres.js).
  const convertir = passe(
    /* glsl */ `
in vec2 vUv;
layout(location = 0) out highp vec4 sClair;
layout(location = 1) out highp vec4 sOmbre;
layout(location = 2) out highp vec4 sForme;
uniform sampler2D uImage, uCouleur, uEncre, uProf;
uniform vec3 uSoleil;
uniform vec2 uPlans;

vec3 deplier(vec2 e) {
  vec2 p = e * 2. - 1.;
  vec3 n = vec3(p, 1. - abs(p.x) - abs(p.y));
  float t = max(-n.z, 0.);
  n.xy -= t * vec2(n.x >= 0. ? 1. : -1., n.y >= 0. ? 1. : -1.);
  return normalize(n);
}
/** Une peau : un brun chaud, ni trop vif ni trop sombre. */
bool peau(vec3 c) {
  float v = c.g / max(c.r, .01), w = c.b / max(c.r, .01);
  return c.r > .22 && v > .5 && v < .86 && w > .3 && w < .75 && c.r - c.b > .1;
}

void main() {
  vec3 teinte = textureLod(uImage, vUv, 0.).rgb;
  vec4 aplat = textureLod(uCouleur, vUv, 0.);
  vec4 e = textureLod(uEncre, vUv, 0.);
  float d = textureLod(uProf, vUv, 0.).r;
  float famille = floor(e.w * 255. + .5), numero = floor(e.z * 255. + .5);
  vec3 n = deplier(e.xy);
  float dist = uPlans.x * uPlans.y / (uPlans.y - d * (uPlans.y - uPlans.x));
  float fam;
  // Les numéros suivent ceux de outils/looks/matieres.js.
  if (d >= 1.) fam = 0.;
  else if (famille > 199.5) {
    if (abs(famille - 201.) < .5 || famille > 210.5) fam = 2.;       // cheveux
    else if (abs(famille - 203.) < .5) fam = 4.;                    // lumière : sa couleur, sans trait
    else fam = peau(aplat.rgb) ? 1. : 3.;                           // peau ou tissu
  } else if (aplat.a < .9) fam = max(teinte.r, max(teinte.g, teinte.b)) - min(teinte.r, min(teinte.g, teinte.b)) > .35 ? 10. : 11.;
  else fam = n.y > .7 ? 5. : dist > 45. ? 7. : 6.;
  // Les deux éclats des coups (éclair d'encre 198, choc 211 numéro 60) sont de la lumière : ni mèche ni mur à texturer.
  if (d < 1. && (abs(famille - 198.) < .5 || (abs(numero - 60.) < .5 && (abs(famille - 203.) < .5 || abs(famille - 211.) < .5)))) { fam = 4.; teinte = aplat.rgb; }
  sClair = vec4(teinte, fam);
  // Deux fois le numéro : un look ne cerne que deux pièces qui diffèrent d'au moins 2.
  sOmbre = vec4(teinte * vec3(.84, .8, .9), d >= 1. ? 0. : 2. * numero + 512. * famille);
  sForme = vec4(e.xy, dot(n, uSoleil) - .04, 1.);
}`,
    { uImage: { value: source.texture }, uCouleur: { value: rendu.couleur.texture }, uEncre: { value: rendu.encre.texture }, uProf: { value: rendu.encre.depthTexture }, uSoleil: { value: rendu.soleil }, uPlans: { value: new THREE.Vector2() } },
  )

  const U = {
    uT0: { value: formes.textures[0] }, uT1: { value: formes.textures[1] }, uT2: { value: formes.textures[2] }, uProf: { value: rendu.encre.depthTexture },
    uVP: { value: new THREE.Matrix4() }, uInvVP: { value: new THREE.Matrix4() }, uOeil: { value: new THREE.Vector3() },
    uSoleil: { value: rendu.soleil }, uDroite: { value: new THREE.Vector3() }, uAvant: { value: new THREE.Vector3() },
    uRes: { value: new THREE.Vector2() }, uPlans: convertir.uniforms.uPlans!,
    uTemps: { value: 0 }, uTrait: { value: 1 }, uEch: { value: 1 }, uMaille: { value: 0.001 },
    uCentre: { value: new THREE.Vector3() }, uScene: { value: 1 }, uNuit: { value: 1 },
    uOmbreP: { value: null as THREE.Texture | null }, uVersOmbreP: { value: new THREE.Matrix4() }, uOmbreFlou: { value: 0.005 / 14 },
    uTextures: { value: 1 }, uPenombre: { value: 0 },
  }
  // Les lampes de la scène, pour que le look éclaire les persos d'où elles sont : les mêmes tableaux que le jeu tient à jour.
  const nuit = rendu.nuit
  const lampes: number = nuit?.partages.uLampes.value.length ?? 0
  if (lampes) Object.assign(U, { uLampesJeu: { value: nuit.partages.uLampes.value }, uCouleursJeu: { value: nuit.partages.uCouleurs.value }, uVersJeu: { value: nuit.partages.uVers.value } })
  // Les ombres portées des persos : la carte d'ombre du jeu, en plus fine et cadrée sur la scène.
  const persos = new (rendu.ombrePerso.constructor)(4096, 7, 3)
  const nuanceurs = new Map<number, THREE.ShaderMaterial>()
  // La nuit, les looks en couleur gardent leur ciel à eux, mais éteint. Le papier des autres reste du papier.
  const CIELS_A_ETEINDRE = ['Comics', 'Anime', 'Gouache', 'Figurine', 'Pixels']
  const fin = (i: number) =>
    CIELS_A_ETEINDRE.includes(LOOKS[i]!.nom)
      ? '\nvoid main() { sortie = look(vUv); if (lire(vUv).fam == 0) sortie.rgb = mix(sortie.rgb, sortie.rgb * vec3(.27, .22, .46), uNuit); }'
      : '\nvoid main() { sortie = look(vUv); }'
  const nuanceur = (i: number) => nuanceurs.get(i) ?? nuanceurs.set(i, passe((lampes ? `#define LAMPES_JEU ${lampes}\n#define LAMPES_FIXES ${nuit.fixes}\n` : '') + COMMUN + LOOKS[i]!.code + fin(i), U)).get(i)!
  const apres = passe(APRES, { uImage: { value: image.texture }, uHalo1: { value: halos[1]!.texture }, uHalo2: { value: halos[3]!.texture }, uHalo3: { value: halos[5]!.texture }, uRayonne: { value: 0 }, uNuitApres: U.uNuit, uRes: U.uRes, uEch: U.uEch, uMode: { value: 0 },
    uT0: U.uT0, uProf: U.uProf, uInvVP: U.uInvVP, uOeil: U.uOeil, uDore: { value: 0 }, uSombre: { value: 0 }, uCielSombre: { value: 0 } })
  const flou = passe(FLOU, { uImage: { value: null }, uPas: { value: new THREE.Vector2() }, uTri: { value: 0 } })

  const taille = new THREE.Vector2()
  function ajuster(): void {
    const { x, y } = webgl.getDrawingBufferSize(taille)
    if (formes.width === x && formes.height === y) return
    for (const cible of [formes, source, image]) cible.setSize(x, y)
    halos.forEach((c, i) => c.setSize(Math.ceil(x / [4, 4, 12, 12, 32, 32][i]!), Math.ceil(y / [4, 4, 12, 12, 32, 32][i]!)))
    U.uRes.value.set(x, y)
    U.uEch.value = Math.max(1, y / 1000)
  }

  const dessiner = partie.dessiner.bind(partie)
  partie.dessiner = () => {
    if (cachee) return
    // L'heure choisie : le jeu lui-même en tire sa nuit, sa pluie, son soleil et ses ombres.
    const moment = lHeure(etat.heure)
    rendu.ambiance.avance = moment.nuit
    reglages.dessin.soleil = 108 + moment.azimut - (moment.nuit < 1 ? 28 * (1 - moment.nuit) : 0)
    reglages.dessin.hauteurSoleil = (moment.hauteur * 180) / Math.PI
    reglages.dessin.textures = U.uTextures.value = etat.textures ? 1 : 0
    // Cet outil pose ses propres looks sur l'image d'avant My Hero.
    reglages.ambiance.rendu = 1
    dessiner()
    // Matin et soir, le jeu actuel aussi passe par la dernière passe, qui pose la lumière dorée.
    if (etat.look === 0 && moment.dore < 0.01) return
    ajuster()
    const oeil: THREE.PerspectiveCamera = partie.camera.oeil
    // La même composition que le jeu (nuit, pluie, brume, éclairs), mais sans son contour : chaque look pose le sien.
    const { uTrait, uTraitPerso } = rendu.trait.uniforms
    const avant = [uTrait.value, uTraitPerso.value]
    const { l, h } = place()
    const montrerLeJeu = (jusqua: number) => {
      webgl.setRenderTarget(source)
      webgl.render(rendu.sceneTrait, rendu.sansCamera)
      apres.uniforms.uImage!.value = source.texture
      apres.uniforms.uMode!.value = 0
      apres.uniforms.uDore!.value = moment.dore
      webgl.setRenderTarget(null)
      webgl.setScissorTest(true)
      webgl.setScissor(0, 0, Math.ceil(jusqua * l), h)
      passer(apres, null)
      webgl.setScissorTest(false)
      apres.uniforms.uImage!.value = image.texture
    }
    uTrait.value = uTraitPerso.value = 0
    webgl.setRenderTarget(source)
    webgl.render(rendu.sceneTrait, rendu.sansCamera)
    ;[uTrait.value, uTraitPerso.value] = avant

    convertir.uniforms.uPlans!.value.set(oeil.near, oeil.far)
    passer(convertir, formes)

    const scene = partie.enCours
    U.uVP.value.multiplyMatrices(oeil.projectionMatrix, oeil.matrixWorldInverse)
    U.uInvVP.value.copy(U.uVP.value).invert()
    U.uOeil.value.setFromMatrixPosition(oeil.matrixWorld)
    U.uDroite.value.setFromMatrixColumn(oeil.matrixWorld, 0)
    oeil.getWorldDirection(U.uAvant.value)
    U.uTemps.value = Math.max(0, scene?.instant ?? 0)
    U.uTrait.value = etat.trait * reglages.dessin.traitPerso / 1.15
    U.uMaille.value = (2 * Math.tan((oeil.fov * Math.PI) / 360)) / U.uRes.value.y
    // Ce que la caméra regarde, ramené au sol : la netteté et les lumières de couleur le suivent.
    if (scene) U.uCentre.value.set(scene.vise.x, scene.milieu.y, scene.vise.z)

    U.uNuit.value = rendu.nuitTombee
    U.uPenombre.value = rendu.trait.uniforms.uOmbre!.value
    if (LOOKS[etat.look]?.nom === 'My Hero') {
      persos.rendre(webgl, rendu.scenePerso, U.uCentre.value.clone().setY(U.uCentre.value.y + 0.85), rendu.soleil)
      U.uOmbreP.value = persos.texture
      U.uVersOmbreP.value.multiplyMatrices(persos.camera.projectionMatrix, persos.camera.matrixWorldInverse)
    }
    if (etat.look === 0) return montrerLeJeu(1)
    // La moitié « Jeu actuel » reçoit la même lumière que le look à côté.
    if (etat.comparer && moment.dore >= 0.01) {
      montrerLeJeu(etat.coupe)
      uTrait.value = uTraitPerso.value = 0
      webgl.setRenderTarget(source)
      webgl.render(rendu.sceneTrait, rendu.sansCamera)
      ;[uTrait.value, uTraitPerso.value] = avant
    }
    passer(nuanceur(etat.look), image)
    const mode = LOOKS[etat.look]!.apres
    if (mode === 1) {
      let de = image
      halos.forEach((cible, k) => {
        flou.uniforms.uImage!.value = de.texture
        flou.uniforms.uTri!.value = k === 0 ? 1 : 0
        flou.uniforms.uPas!.value.set(k % 2 ? 0 : 1.3 / cible.width, k % 2 ? 1.3 / cible.height : 0)
        passer(flou, cible)
        de = cible
      })
    }
    apres.uniforms.uMode!.value = mode
    apres.uniforms.uRayonne!.value = LOOKS[etat.look]!.nom === 'My Hero' ? 1 : 0
    apres.uniforms.uDore!.value = PAPIER.includes(LOOKS[etat.look]!.nom) ? 0 : moment.dore
    const de = etat.comparer ? etat.coupe : 0
    webgl.setRenderTarget(null)
    webgl.setScissorTest(true)
    webgl.setScissor(Math.round(de * l), 0, Math.ceil((1 - de) * l), h)
    passer(apres, null)
    webgl.setScissorTest(false)
  }

  // ——— Les choix ———
  const montrer = () => {
    $('dit').textContent = LOOKS[etat.look]!.dit
    boutons.forEach((b, i) => b.setAttribute('aria-pressed', String(i === etat.look)))
    $('comparer').setAttribute('aria-pressed', String(etat.comparer))
    $('coupe').style.display = etat.comparer && etat.look !== 0 ? 'block' : 'none'
    $('coupe').style.left = etat.coupe * place().l + 'px'
    $('lecture').textContent = etat.lecture ? '❚❚' : '▶'
    $('vitesse').textContent = `Vitesse ${etat.vitesse === 0.5 ? '½' : etat.vitesse}×`
    $('son').setAttribute('aria-pressed', String(etat.son))
    $<HTMLInputElement>('horloge').value = String(etat.heure)
    $('quelle').textContent = lHeure(etat.heure).texte
    $('avec').setAttribute('aria-pressed', String(etat.textures))
    $('sans').setAttribute('aria-pressed', String(!etat.textures))
    $('nuit').setAttribute('aria-pressed', String(etat.heure === 22))
    $('jour').setAttribute('aria-pressed', String(etat.heure === 12))
  }
  const choisir = (i: number) => {
    etat.look = i
    retenir('look', String(i))
    montrer()
  }
  const boutons = LOOKS.map((l: { nom: string }, i: number) => {
    const b = document.createElement('button')
    b.type = 'button'
    b.append(Object.assign(document.createElement('kbd'), { textContent: i < 10 ? String((i + 1) % 10) : 'H' }), l.nom)
    b.onclick = () => choisir(i)
    $('looks').append(b)
    return b
  })
  const comparer = () => {
    etat.comparer = !etat.comparer
    if (etat.comparer && etat.look === 0) choisir(1)
    montrer()
  }
  const lecture = () => {
    etat.lecture = !etat.lecture
    montrer()
  }
  const sauter = (t: number) => (voulu = Math.min(Math.max(t, 0), BOUT))
  $('comparer').onclick = comparer
  const mettreLHeure = (h: number) => {
    etat.heure = h
    retenir('heure', String(h))
    montrer()
  }
  const poserLesTextures = (avec: boolean) => {
    etat.textures = avec
    retenir('textures', avec ? '1' : '0')
    montrer()
  }
  $('avec').onclick = () => poserLesTextures(true)
  $('sans').onclick = () => poserLesTextures(false)
  $('nuit').onclick = () => mettreLHeure(22)
  $('jour').onclick = () => mettreLHeure(12)
  $<HTMLInputElement>('horloge').oninput = (e) => mettreLHeure(Number((e.target as HTMLInputElement).value))
  $('lecture').onclick = lecture
  $('toile').addEventListener('click', lecture)
  $('vitesse').onclick = () => {
    etat.vitesse = etat.vitesse === 1 ? 2 : etat.vitesse === 2 ? 0.5 : 1
    montrer()
  }
  $('son').onclick = () => {
    etat.son = !etat.son
    partie.son.demarrer()
    partie.son.mettreEnPause(false)
    partie.son.muet = !etat.son
    montrer()
  }
  $<HTMLInputElement>('trait').oninput = (e) => (etat.trait = Number((e.target as HTMLInputElement).value) / 100)

  // Tirer la barre : en avant, l'image suit le doigt ; en arrière, la scène est rejouée quand on s'arrête.
  const barre = $<HTMLInputElement>('barre')
  let repos = 0
  barre.addEventListener('pointerdown', () => (glisse = true))
  barre.addEventListener('input', () => {
    const t = Number(barre.value)
    heure(t)
    clearTimeout(repos)
    if (t >= partie.enCours.instant) sauter(t)
    else repos = window.setTimeout(() => sauter(t), 180)
  })
  const lacher = () => {
    if (!glisse) return
    clearTimeout(repos)
    sauter(Number(barre.value))
    glisse = false
  }
  addEventListener('pointerup', lacher)
  addEventListener('pointercancel', lacher)

  const coupe = $('coupe')
  coupe.addEventListener('pointerdown', (e) => coupe.setPointerCapture(e.pointerId))
  coupe.addEventListener('pointermove', (e) => {
    if (!coupe.hasPointerCapture(e.pointerId)) return
    etat.coupe = Math.min(0.97, Math.max(0.03, e.clientX / place().l))
    montrer()
  })
  addEventListener('resize', montrer)

  const clavier = (e: KeyboardEvent) => {
    e.stopImmediatePropagation()
    if (e.type !== 'keydown' || e.ctrlKey || e.metaKey || e.altKey) return
    // Le code de la touche, pas sa lettre : les chiffres marchent aussi en AZERTY sans Maj.
    const n = /^(Digit|Numpad)(\d)$/.exec(e.code)
    if (n) choisir((Number(n[2]) + 9) % 10)
    else if (e.code === 'KeyH') choisir(10)
    else if (e.key.toLowerCase() === 'c') comparer()
    else if (e.code === 'Space') lecture()
    else if (e.code === 'ArrowLeft') sauter(partie.enCours.instant - 2)
    else if (e.code === 'ArrowRight') sauter(partie.enCours.instant + 2)
    else return
    e.preventDefault()
  }
  addEventListener('keydown', clavier, true)
  addEventListener('keyup', clavier, true)

  // La page qui contient celle-ci dit quand elle la cache : la scène se tait, s'arrête et ne se dessine plus.
  addEventListener('message', ({ data }) => {
    if (data !== 'cache' && data !== 'montre') return
    cachee = data === 'cache'
    partie.son.mettreEnPause(cachee)
  })

  etat.heure = Number(retenu('heure') ?? 22)
  etat.textures = retenu('textures') !== '0'
  choisir(Number(retenu('look')) || 0)
  $('attente').remove()
  ;(window as any).toit = { etat, choisir, aller, montrer }
}
demarrer().catch((erreur) => {
  console.error(erreur)
  $('attente').textContent = `La scène n'a pas pu se charger : ${erreur.message}`
})
