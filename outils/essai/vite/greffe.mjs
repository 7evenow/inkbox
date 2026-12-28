// greffe.mjs base.glb petit.glb sortie.glb : remplace dans base les animations de petit
import { createRequire } from 'node:module'
const req=createRequire('/home/user/inkbox/package.json')
const { NodeIO } = await import(req.resolve('@gltf-transform/core'))
const { ALL_EXTENSIONS } = await import(req.resolve('@gltf-transform/extensions'))
const [,,b,p,s]=process.argv
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS)
const base=await io.read(b), petit=await io.read(p)
const os=new Map(base.getRoot().listNodes().map(n=>[n.getName(),n])), buf=base.getRoot().listBuffers()[0]
const acc=(a)=>base.createAccessor().setType(a.getType()).setArray(a.getArray().slice()).setBuffer(buf)
for(const an of petit.getRoot().listAnimations()){
  if(an.getName()==='Repos')continue
  for(const v of base.getRoot().listAnimations())if(v.getName()===an.getName()){for(const c of v.listChannels())c.dispose();for(const q of v.listSamplers())q.dispose();v.dispose()}
  const n=base.createAnimation(an.getName()).setExtras(an.getExtras())
  for(const c of an.listChannels()){const q=c.getSampler();const nq=base.createAnimationSampler().setInput(acc(q.getInput())).setOutput(acc(q.getOutput())).setInterpolation(q.getInterpolation());n.addSampler(nq)
    const cible=os.get(c.getTargetNode().getName());if(!cible)throw Error(c.getTargetNode().getName());n.addChannel(base.createAnimationChannel().setTargetNode(cible).setTargetPath(c.getTargetPath()).setSampler(nq))}
}
const r=base.getRoot(),pr=petit.getRoot();
// les infos des gestes sont dans les extras de la scène ou d'un noeud
for(const [x,y] of [...r.listScenes().map((x,i)=>[x,pr.listScenes()[i]]),...r.listNodes().map(x=>[x,pr.listNodes().find(y=>y.getName()===x.getName())])]){if(!y)continue;const [e,f]=[x.getExtras(),y.getExtras()];for(const k in f){let a=e[k],c=f[k];const str=typeof c==='string';try{if(str){a=JSON.parse(a);c=JSON.parse(c)}}catch{continue}if(c&&typeof c==='object'&&!Array.isArray(c)){const m={...a,...c};e[k]=str?JSON.stringify(m):m;console.log('extras',x.getName(),k)}}x.setExtras(e)}
await io.write(s,base)
