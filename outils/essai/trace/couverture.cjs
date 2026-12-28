const fs=require('fs');const q=process.argv[2];const v={};for(const f of fs.readdirSync('/tmp/essai/trace').filter(f=>f.startsWith(q+'-')&&f.endsWith('.json')))for(const [k,n] of Object.entries(JSON.parse(fs.readFileSync('/tmp/essai/trace/'+f)).vus))v[k]=(v[k]??0)+n
console.log(Object.entries(v).sort().map(([k,n])=>k+' '+n).join('\n'))
