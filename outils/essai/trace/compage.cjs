// compage.cjs a.json b.json : première image différente, et par quoi
const fs=require('fs');const [a,b]=process.argv.slice(2).map(f=>JSON.parse(fs.readFileSync(f)).lignes);const noms=['jeu','camera','image','son','page'];const premiers={};let n=0
for(let i=0;i<Math.min(a.length,b.length);i++){const x=a[i].split(' '),y=b[i].split(' ');let d=false;noms.forEach((m,k)=>{if(x[k]!==y[k]){d=true;premiers[m]??=i}});if(d)n++}
console.log(process.argv[2].split('/').pop(),`${a.length} images,`,n?`${n} différentes, premières : ${JSON.stringify(premiers)}`:'IDENTIQUES')
