export NODE_PATH=$(npm root -g)
cd /tmp/essai/trace
date +%s
for g in 1 2 3 4; do node page.cjs http://localhost:4210/ $g 1800 /tmp/essai/trace/p-ref-$g.json & done; wait
date +%s
for g in 5 6 7 8; do node page.cjs http://localhost:4210/ $g 2400 /tmp/essai/trace/p-ref-$g.json & done; wait
date +%s
for g in 1 2 3 4 5 6 7 8; do node compage.cjs avant/p-ref-$g.json p-ref-$g.json; done
