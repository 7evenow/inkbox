import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
const ici = createRequire('/home/user/inkbox/package.json')
const venir = (nom) => import(pathToFileURL(ici.resolve(nom)).href)
const [{ NodeIO }, { ALL_EXTENSIONS }, { MeshoptDecoder }] = await Promise.all(['@gltf-transform/core', '@gltf-transform/extensions', 'meshoptimizer'].map(venir))
await MeshoptDecoder.ready
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder })
const pistes = async (f) => { const r = (await io.read(f)).getRoot(); return { a: new Map(r.listAnimations().map((a) => [a.getName(), new Map(a.listChannels().map((c) => [c.getTargetNode().getName() + '.' + c.getTargetPath(), [c.getSampler().getInput().getArray(), c.getSampler().getOutput().getArray(), c.getSampler().getInterpolation()]]))])), os: r.listNodes().filter((n) => !n.getMesh()).map((n) => n.getName()), infos: JSON.parse(r.listNodes().map((n) => n.getExtras().animations).find(Boolean) ?? '{}') } }
const [vm, vp, nm, np] = await Promise.all(['/tmp/essai/avant-meches/mouvements.glb', '/tmp/essai/avant-meches/premier.glb', '/home/user/inkbox/src/affichage/mouvements.glb', '/home/user/inkbox/src/persos/premier/premier.glb'].map(pistes))
const memes = (x, y) => x && y && x[2] === y[2] && [0, 1].every((i) => x[i].length === y[i].length && x[i].every((v, k) => Object.is(v, y[i][k])))
let [bon, faux, passees] = [0, [], 0]
const fin = (m) => Math.max(...[...m.values()].map(([t]) => t.at(-1)))
for (const [nom, anciennes] of vm.a) {
  const [base, sien] = [nm.a.get(nom), np.a.get(nom)]
  for (const [piste, v] of anciennes) { const ou = base.get(piste) ?? sien?.get(piste); if (base.has(piste) && sien?.has(piste)) faux.push('double ' + nom + piste); if (sien?.has(piste)) passees++; memes(v, ou) ? bon++ : faux.push(nom + ' ' + piste) }
  if (fin(anciennes) !== fin(base)) faux.push('durée ' + nom + ' ' + fin(anciennes) + ' ' + fin(base))
  if ((base.size + (sien?.size ?? 0)) !== anciennes.size) faux.push('nombre ' + nom)
}
for (const [nom, anciennes] of vp.a) { const n = np.a.get(nom); if (n?.size !== anciennes.size) faux.push('nombre premier ' + nom); for (const [piste, v] of anciennes) memes(v, n?.get(piste)) ? bon++ : faux.push('premier ' + nom + ' ' + piste) }
console.log({ bon, passees, faux: faux.slice(0, 8), infosBase: JSON.stringify(vm.infos) === JSON.stringify(nm.infos), infosPremier: Object.keys(np.infos).length, avant: Object.keys(vp.infos).length })
console.log('os de la base :', nm.os.length, nm.os.join(' '))
