# tour.sh motifs... : construit ces animations, les greffe, allège
set -e; cd /tmp/essai/vite; mkdir -p p1; /tmp/essai/venv/bin/python petit.py /tmp/essai/vite/p1 "$@" > p1.log 2>&1 || { tail -5 p1.log; exit 1; }
B=/tmp/essai/vite/base.glb; [ -f $B ] || cp /tmp/essai/perso3/perso.glb $B
node greffe.mjs $B p1/perso.glb /tmp/essai/vite/plein.glb | sort | uniq -c | head -5; mv plein.glb base.glb
cd /home/user/inkbox && npm run alleger-perso -- /tmp/essai/vite/base.glb 2>&1 | tail -1
