// Les sauts faits dans Blender chez Théo, mis en gestes pour le jeu : `node outils/sauts-en-glb.mjs`.
// Les relevés (`sources-perso/deuxieme/natifs/sauts/`) donnent chaque os sous son parent, image par image : c'est déjà ce qu'un glb écrit.
// Le squelette est celui de `natifs.glb`. Le sprint y reprend ses jambes et ses bras, avec les doigts du relevé « sprint-mains ».
import { readFileSync } from 'node:fs'
import { ecrire, ouvrir } from './modele.mjs'

const RELEVES = 'sources-perso/deuxieme/natifs/sauts'
const SORTIE = 'src/persos/deuxieme/sauts.glb'
const DOIGTS = /^(pouce|index|majeur|annulaire|petit)/
// Le jeu les tourne lui-même (`articulations.ts`), ou ils ne bougent pas.
const A_PART = /^(racine$|hanche|genou|coude|boule|manche|doigts)/

const COTES = [['', ''], ['-miroir', ' bis']]
/** Nom du geste dans le jeu -> [relevé, images par seconde, boucle ?]. « bis » : le même saut, de l'autre pied. */
const GESTES = {
  'Saut place depart': ['place-depart', 60],
  'Saut place sommet': ['place-sommet', 60],
  'Saut place chute': ['place-chute', 60],
  'Saut place reception': ['place-reception', 60],
  'Charge place': ['charge-1-charge', 60],
  'Charge place tenue': ['charge-2-tenue-boucle', 60, true],
  'Charge place explosion': ['charge-3-explosion-montee', 60],
  'Charge place sommet': ['charge-4-sommet', 60],
  'Charge place chute': ['charge-5-chute', 60],
  'Charge place boucle': ['charge-5b-chute-boucle', 60, true],
  'Charge place reception': ['charge-6-reception', 60],
}
for (const [fichier, bis] of COTES) {
  const court = { depart: 'C1-depart', sommet: 'C2-sommet', chute: 'C3-chute', boucle: 'C3b-chute-boucle', reception: 'C4-reception' }
  const charge = { entree: 'K1-charge-entree', tenue: 'K2-charge-boucle', explosion: 'K3-explosion', montee: 'K4-montee', sommet: 'K5-sommet', chute: 'K6-chute', boucle: 'K6b-chute-boucle', reception: 'K7-reception' }
  for (const [nom, releve] of Object.entries(court)) GESTES[`Saut elan ${nom}${bis}`] = [`course-${releve}${fichier}`, 60, nom === 'boucle']
  for (const [nom, releve] of Object.entries(charge)) GESTES[`Charge elan ${nom}${bis}`] = [`course-${releve}${fichier}`, 60, nom === 'boucle' || nom === 'tenue']
}

const releve = (nom) => JSON.parse(readFileSync(`${RELEVES}/${nom}.json`, 'utf8'))
const doc = await ouvrir('src/persos/deuxieme/natifs.glb')
const racine = doc.getRoot()
const tampon = racine.listBuffers()[0]
const noeuds = new Map(racine.listNodes().map((noeud) => [noeud.getName(), noeud]))
const porteur = racine.listNodes().find((noeud) => noeud.getExtras().animations)
const infos = {}

const sprint = racine.listAnimations().find((animation) => animation.getName() === 'Sprint')
const infosSprint = JSON.parse(porteur.getExtras().animations).Sprint
for (const animation of racine.listAnimations()) if (animation !== sprint) {
  for (const canal of animation.listChannels()) { canal.getSampler().dispose(); canal.dispose() }
  animation.dispose()
}

function ajouter(animation, os, chemin, temps, valeurs) {
  const acces = (type, tableau) => doc.createAccessor().setType(type).setArray(new Float32Array(tableau)).setBuffer(tampon)
  const sampler = doc.createAnimationSampler().setInput(acces('SCALAR', temps)).setOutput(acces(chemin === 'rotation' ? 'VEC4' : 'VEC3', valeurs))
  animation.addSampler(sampler).addChannel(doc.createAnimationChannel().setSampler(sampler).setTargetNode(noeuds.get(os)).setTargetPath(chemin))
}

/** Les pistes d'un relevé, sur les os choisis. `duree` : le temps sur lequel étaler ses images. */
function poser(animation, { fin, os }, duree, choisir) {
  for (const [nom, suite] of Object.entries(os)) {
    if (A_PART.test(nom) || !choisir(nom)) continue
    const noeud = noeuds.get(nom)
    if (!noeud) throw new Error(`Os inconnu du jeu : ${nom}`)
    const temps = suite.length === 1 ? [0] : suite.map((_, i) => (i / fin) * duree)
    ajouter(animation, nom, 'rotation', temps, suite.flatMap(([, , , w, x, y, z]) => [x, y, z, w]))
    // La place n'est notée que pour les os qui quittent leur repos.
    const repos = noeud.getTranslation()
    if (suite.some((pose) => repos.some((v, k) => Math.abs(pose[k] - v) > 1e-4))) ajouter(animation, nom, 'translation', temps, suite.flatMap((pose) => pose.slice(0, 3)))
  }
}

for (const [nom, [source, ips, boucle = false]] of Object.entries(GESTES)) {
  const lu = releve(source)
  const duree = lu.fin / ips
  poser(doc.createAnimation(nom), lu, duree, () => true)
  infos[nom] = { duree, boucle, vitesse: 0 }
}
poser(sprint, releve('sprint-mains'), infosSprint.duree, (os) => DOIGTS.test(os))
infos.Sprint = infosSprint
porteur.setExtras({ ...porteur.getExtras(), animations: JSON.stringify(infos) })
console.log(SORTIE, await ecrire(doc, SORTIE))
