// comparer.cjs : ref-*.json contre neuf-*.json, première différence de chaque robot
const fs=require('fs');const lis=q=>Object.assign({},...fs.readdirSync(__dirname).filter(f=>f.startsWith(q+'-')&&f.endsWith('.json')).map(f=>JSON.parse(fs.readFileSync(__dirname+'/'+f)).resultats));
const a=lis('ref'),b=lis('neuf');let mal=0,bien=0;for(const k of Object.keys(b)){const x=a[k],y=b[k];const i=y.findIndex((v,i)=>v!==x[i]);if(i>=0){mal++;if(mal<=12)console.log(`robot ${k} diverge à la demi-seconde ${i} (pas ${i*60}-${i*60+59}) : bash lancer.sh ref ${k} ${+k+1} 30 ${k},${i*60},${i*60+59}`)}else bien++}
console.log(`${bien} identiques, ${mal} différents`)
