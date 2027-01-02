// Passe un modèle de l'ancien squelette (48 os) sur celui du corps commun (88 os) : chaque morceau de ses habits suit son os, tourne et s'allonge comme lui.
// Ses gestes restent ceux de l'ancien squelette, à part : le jeu les transpose au chargement (`affichage/transposition.ts`).
//
//   node outils/rhabiller.mjs ancien-modele.glb src/ennemis/ennemi.glb src/ennemis/gestes.glb
//
// L'ancien modèle de chacun est dans l'historique : `git show d17a1d8:src/ennemis/ennemi.glb`.
import { statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { NodeIO } from '@gltf-transform/core'
import { ecrire, extraire, lire, ouvrir } from './modele.mjs'

const COMMUN = 'src/persos/deuxieme/deuxieme.glb'
const [source, sortie, gestes] = process.argv.slice(2)

// Des maths de matrices 3 × 3, rangées par lignes.
const moins = (a, b) => a.map((v, i) => v - b[i])
const plus = (a, b) => a.map((v, i) => v + b[i])
const fois = (m, v) => [0, 3, 6].map((l) => m[l] * v[0] + m[l + 1] * v[1] + m[l + 2] * v[2])
const produit = (a, b) => [0, 3, 6].flatMap((l) => [0, 1, 2].map((c) => a[l] * b[c] + a[l + 1] * b[c + 3] + a[l + 2] * b[c + 6]))
const scalaire = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const longueur = (v) => Math.hypot(...v)
const UN = [1, 0, 0, 0, 1, 0, 0, 0, 1]
/** Le plus petit tour de `a` vers `b`. */
function tourVers(a, b) {
  const [x, y, z] = croix(a, b), k = 1 / (1 + scalaire(a, b)), c = scalaire(a, b)
  return [x * x * k + c, x * y * k - z, x * z * k + y, x * y * k + z, y * y * k + c, y * z * k - x, x * z * k - y, y * z * k + x, z * z * k + c]
}
/** Pour les normales : la transposée de l'inverse, à une taille près. */
const cofacteurs = ([a, b, c, d, e, f, g, h, i]) => [e * i - f * h, f * g - d * i, d * h - e * g, c * h - b * i, a * i - c * g, b * g - a * h, b * f - c * e, c * d - a * f, a * e - b * d]

/** Vers quel os va chaque membre : sa direction et sa longueur changent avec lui. */
const SUITE = { cuisse: 'mollet', mollet: 'pied', pied: 'pointe', epaule: 'bras', bras: 'avantbras', avantbras: 'main', main: 'doigts', bassin: 'dos', dos: 'torse', torse: 'cou', cou: 'tete' }
/** Les os que le corps commun n'a pas, ou qui n'y font pas la même chose. */
const VERS = { capuchon: 'torse', cordon: 'torse', epi: 'tete', sac: 'torse', pan: 'bassin', pouce: 'pouce1', manche: 'avantbras', meche1: 'arriere', meche2: 'arriere', meche3: 'arriere', meche4: 'arriere' }
/** Là où deux os se partagent un sommet, l'os d'aide prend ce qu'ils ont en commun : il fait la moitié du chemin, et le membre garde son épaisseur. Pas à la hanche ni à l'épaule : ces habits y ressortiraient. */
const AIDES = [['cuisse', 'mollet', 'genou'], ['bras', 'avantbras', 'coude']]
const DOIGTS = ['index', 'majeur', 'annulaire', 'petit']
/** Ce qu'on tient ne s'allonge pas avec la main. */
const OBJET = /\b(batte|tuyau|couteau|poing)/

const ancien = await ouvrir(source)
const neuf = await ouvrir(COMMUN)
const osDe = (doc) => new Map(doc.getRoot().listSkins()[0].listJoints().map((os) => [os.getName(), os]))
const [avant, apres] = [osDe(ancien), osDe(neuf)]
const ou = (os) => os.getWorldMatrix().slice(12, 15)
const couper = (nom) => { const [base, cote] = nom.split('.'); return [base, cote && base !== 'ourlet' ? `.${cote}` : ''] }
const nouveauNom = (nom) => { const [base, cote] = couper(nom); return VERS[base] ? VERS[base] + (apres.has(VERS[base]) ? '' : cote) : nom }

// Ce qui arrive à ce que porte chaque os : d'où, vers où, et de combien ça tourne et s'allonge.
const passages = new Map()
for (const [nom, os] of avant) {
  const [base, cote] = couper(nom)
  const porteur = passages.get(os.getParentNode()?.getName())
  const de = ou(os)
  const pareil = apres.get(nom)
  // Un os que l'autre n'a pas garde sa place dans ce qui le porte.
  const vers = pareil && !VERS[base] ? ou(pareil) : porteur ? plus(porteur.vers, fois(porteur.passe, moins(de, porteur.de))) : de
  let tour = porteur?.tour ?? UN, passe = tour
  if (SUITE[base]) {
    const [a, b] = [moins(ou(avant.get(SUITE[base] + cote)), de), moins(ou(apres.get(SUITE[base] + cote)), vers)]
    const u = a.map((v) => v / longueur(a)), k = longueur(b) / longueur(a) - 1
    tour = tourVers(u, b.map((v) => v / longueur(b)))
    passe = produit(tour, UN.map((v, i) => v + k * u[Math.floor(i / 3)] * u[i % 3]))
  }
  passages.set(nom, { de, vers, tour, passe })
}

const lisse = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }

/** La part de chaque doigt pour un sommet des doigts : les deux plus proches, de l'index au petit. */
function auxDoigts(place, cote) {
  const z = DOIGTS.map((doigt) => ou(apres.get(`${doigt}1${cote}`))[2])
  if (place[2] >= z[0]) return [['index', 1]]
  for (let i = 0; i < 3; i++) if (place[2] >= z[i + 1]) { const t = (z[i] - place[2]) / (z[i] - z[i + 1]); return [[DOIGTS[i], 1 - t], [DOIGTS[i + 1], t]] }
  return [['petit', 1]]
}

// 1. Ses sommets, à leur nouvelle place au repos, et leurs nouveaux os.
const racineDe = ancien.getRoot()
const peau = racineDe.listSkins()[0]
const anciens = peau.listJoints()
const inverses = peau.getInverseBindMatrices()
// Au repos, tous les os s'accordent sur la place d'un sommet : le premier suffit.
const [m, os0] = [inverses.getElement(0, []), anciens[0].getWorldMatrix()]
if (os0.some((v, i) => Math.abs(v - (i % 5 ? 0 : 1)) > 1e-5)) throw new Error('La racine n’est pas au repos')
const rangs = [...apres.keys()]
const tampon = racineDe.listBuffers()[0]
// Deux pièces pareilles partagent leurs sommets : ils ne se déplacent qu'une fois.
const faits = new Set()
for (const noeud of racineDe.listNodes().filter((n) => n.getMesh())) {
  const objet = OBJET.test(String(noeud.getExtras().formes ?? ''))
  for (const morceau of noeud.getMesh().listPrimitives()) {
    if (faits.has(morceau)) continue
    faits.add(morceau)
    const [P, N, J, W] = ['POSITION', 'NORMAL', 'JOINTS_0', 'WEIGHTS_0'].map((nom) => morceau.getAttribute(nom))
    const nombre = P.getCount()
    const cuisses = ['cuisse.G', 'cuisse.D'].map((nom) => anciens.findIndex((os) => os.getName() === nom))
    const surLesCuisses = J.getArray().some((rang, k) => cuisses.includes(rang) && W.getArray()[k] > 0)
    const [p2, n2, j2, w2] = [new Float32Array(nombre * 3), new Float32Array(nombre * 3), new Uint8Array(nombre * 4), new Float32Array(nombre * 4)]
    for (let i = 0; i < nombre; i++) {
      const v = P.getElement(i, []), n = N.getElement(i, []), j = J.getElement(i, []), w = W.getElement(i, [])
      const place = [0, 1, 2].map((l) => m[l] * v[0] + m[l + 4] * v[1] + m[l + 8] * v[2] + m[l + 12])
      const total = w.reduce((a, b) => a + b, 0) || 1
      let ici = [0, 0, 0], melange = UN.map(() => 0)
      const siens = j.map((rang, k) => [anciens[rang].getName(), w[k] / total]).filter(([, part]) => part > 0)
      for (const [nom, part] of siens) {
        const { de, vers, tour, passe } = passages.get(nom)
        const M = objet && nom.startsWith('main') ? tour : passe
        ici = plus(ici, plus(vers, fois(M, moins(place, de))).map((x) => x * part))
        melange = melange.map((x, k) => x + M[k] * part)
      }
      const parts = new Map()
      const donner = (nom, part) => part > 0 && parts.set(nom, (parts.get(nom) ?? 0) + part)
      for (const [nom, part] of siens) {
        const [base, cote] = couper(nom)
        if (base === 'doigts' || base === 'bouts') for (const [doigt, d] of auxDoigts(ici, cote)) donner(`${doigt}${base === 'doigts' ? 1 : 2}${cote}`, part * d)
        else donner(nouveauNom(nom), part)
      }
      // Ses hanches sont plus hautes : sous elles, un pantalon suit davantage la cuisse, sinon son fond ressort quand il se penche.
      const fesse = parts.get('bassin') ?? 0
      if (fesse > 0 && surLesCuisses) {
        const cote = ici[0] > 0 ? '.G' : '.D'
        const cede = fesse * 0.75 * lisse(0, 0.09, ou(apres.get('cuisse.G'))[1] + 0.01 - ici[1]) * lisse(0.005, 0.05, Math.abs(ici[0]))
        parts.set('bassin', fesse - cede)
        donner(`cuisse${cote}`, cede)
      }
      for (const cote of ['.G', '.D']) for (const [haut, bas, aide] of AIDES) {
        const [a, b] = [haut === 'bassin' ? haut : haut + cote, bas + cote]
        const commun = Math.min(parts.get(a) ?? 0, parts.get(b) ?? 0)
        if (commun === 0) continue
        parts.set(a, parts.get(a) - commun)
        parts.set(b, parts.get(b) - commun)
        donner(aide + cote, commun * 2)
      }
      const gardes = [...parts].filter(([, part]) => part > 1e-4).sort((a, b) => b[1] - a[1]).slice(0, 4)
      const somme = gardes.reduce((s, [, part]) => s + part, 0)
      gardes.forEach(([nom, part], k) => {
        const rang = rangs.indexOf(nom)
        if (rang < 0) throw new Error(`Os introuvable : ${nom}`)
        j2[i * 4 + k] = rang
        w2[i * 4 + k] = part / somme
      })
      const normale = fois(cofacteurs(melange), n), long = longueur(normale) || 1
      p2.set(ici, i * 3)
      n2.set(normale.map((x) => x / long), i * 3)
    }
    for (const [nom, valeurs, genre] of [['POSITION', p2, 'VEC3'], ['NORMAL', n2, 'VEC3'], ['JOINTS_0', j2, 'VEC4'], ['WEIGHTS_0', w2, 'VEC4']]) morceau.setAttribute(nom, ancien.createAccessor().setType(genre).setArray(valeurs).setBuffer(tampon))
  }
}

// 2. Ses gestes s'en vont, les os du corps commun prennent la place des siens, avec les trois formes de ses mains.
const perso = anciens[0].getParentNode()
for (const animation of racineDe.listAnimations()) {
  for (const canal of animation.listChannels()) canal.getSampler()?.dispose()
  animation.dispose()
}
for (const os of anciens) os.dispose()
const neufs = new Map()
const recopier = (os, parent) => {
  const un = ancien.createNode(os.getName()).setTranslation(os.getTranslation()).setRotation(os.getRotation()).setScale(os.getScale())
  parent.addChild(un)
  neufs.set(os.getName(), un)
  for (const enfant of os.listChildren()) recopier(enfant, un)
}
recopier(apres.get('racine'), perso)
const SIX = 16
const retours = new Float32Array(rangs.length * SIX)
rangs.forEach((nom, i) => {
  const M = neufs.get(nom).getWorldMatrix(), ici = M.slice(12, 15)
  // Ses os ne changent pas de taille : l'inverse d'un tour est sa transposée.
  const T = [M[0], M[4], M[8], 0, M[1], M[5], M[9], 0, M[2], M[6], M[10], 0, 0, 0, 0, 1]
  for (const l of [0, 1, 2]) T[12 + l] = -(M[l * 4] * ici[0] + M[l * 4 + 1] * ici[1] + M[l * 4 + 2] * ici[2])
  retours.set(T, i * SIX)
})
const peauNeuve = ancien.createSkin('Perso').setInverseBindMatrices(ancien.createAccessor().setType('MAT4').setArray(retours).setBuffer(tampon))
for (const nom of rangs) peauNeuve.addJoint(neufs.get(nom))
for (const noeud of racineDe.listNodes().filter((n) => n.getMesh())) noeud.setSkin(peauNeuve)
peau.dispose()
const copie = (accesseur) => ancien.createAccessor().setType(accesseur.getType()).setArray(Float32Array.from({ length: accesseur.getCount() * accesseur.getElementSize() }, (_, i) => accesseur.getElement(Math.floor(i / accesseur.getElementSize()), [])[i % accesseur.getElementSize()])).setBuffer(tampon)
for (const animation of neuf.getRoot().listAnimations()) {
  const sienne = ancien.createAnimation(animation.getName())
  for (const canal of animation.listChannels()) {
    const lecture = ancien.createAnimationSampler().setInput(copie(canal.getSampler().getInput())).setOutput(copie(canal.getSampler().getOutput())).setInterpolation(canal.getSampler().getInterpolation())
    sienne.addSampler(lecture).addChannel(ancien.createAnimationChannel().setTargetNode(neufs.get(canal.getTargetNode().getName())).setTargetPath(canal.getTargetPath()).setSampler(lecture))
  }
}
perso.setExtras({ ...perso.getExtras(), animations: neuf.getRoot().listNodes().map((n) => n.getExtras().animations).find(Boolean) })

const brut = join(tmpdir(), `rhabille-${process.pid}.glb`)
// Sans compression ici : il repasse par le même chemin qu'un modèle venu de Blender.
for (const extension of racineDe.listExtensionsUsed()) extension.dispose()
await new NodeIO().write(brut, ancien)
console.log(`${sortie} : ${await ecrire(await lire(brut), sortie)}, ${(statSync(sortie).size / 1e6).toFixed(2)} Mo`)
console.log(`${gestes} : ${await ecrire(await extraire(await ouvrir(source), { pieces: () => false, animations: () => true }), gestes)}, ${(statSync(gestes).size / 1e6).toFixed(2)} Mo`)
// Ce que le jeu place lui-même dans sa main droite : voir `PAUME` dans `affichage/mannequins.ts`.
const droite = passages.get('main.D')
const [paume, manche] = [[-0.38, 0.784, -0.111], [0, -Math.sin(Math.PI / 10), Math.cos(Math.PI / 10)]]
console.log('PAUME', plus(droite.vers, fois(droite.tour, moins(paume, droite.de))).map((v) => +v.toFixed(4)), 'MANCHE', fois(droite.tour, manche).map((v) => +v.toFixed(4)))
