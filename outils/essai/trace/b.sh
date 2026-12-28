# b.sh [graines…] : rejoue le vrai jeu sur le dépôt (4200) et compare aux références du premier perso
export NODE_PATH=$(npm root -g)
cd /tmp/essai/trace
G=${@:-1 2 3 4}
for g in $G; do n=1800; [ $g -gt 4 ] && n=2400; node page.cjs http://localhost:4200/ $g $n /tmp/essai/trace/p-neuf-$g.json | grep -E "ERR|^C " & done; wait
for g in $G; do node compage.cjs p-ref-$g.json p-neuf-$g.json; done
