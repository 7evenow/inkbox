# lancer.sh ref|neuf de a duree : construit et joue, en 4 parts
set -e; cd /tmp/essai/trace; Q=$1; SRC=/tmp/essai/ref/src; [ $Q = neuf ] && SRC=/home/user/inkbox/src
cat > cfg-$Q.mjs <<FIN
export default { input: '/tmp/essai/trace/sim.ts', platform: 'node', resolve: { alias: { JEU: '$SRC', ADAPTE: '/tmp/essai/trace/adapte-$Q.ts' } }, output: { file: '/tmp/essai/trace/sim-$Q.mjs', format: 'esm' }, logLevel: 'warn' }
FIN
/home/user/inkbox/node_modules/.bin/rolldown -c cfg-$Q.mjs >/dev/null
if [ -n "$5" ]; then node sim-$Q.mjs - $2 $3 $4 $5; exit; fi
N=$(( ($3 - $2 + 3) / 4 ))
for k in 0 1 2 3; do D=$(( $2 + k * N )); node sim-$Q.mjs /tmp/essai/trace/$Q-$D.json $D $(( D + N < $3 ? D + N : $3 )) $4 & done; wait
