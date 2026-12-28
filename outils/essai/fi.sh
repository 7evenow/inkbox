# fi.sh arme|- n nom pas tuiles [autres] [reste d'options js]
cd /tmp/essai; A=$1; [ "$A" = - ] && A=; bash s/pl.sh $3 s/fini.js "{arme:'$A',n:$2,pas:$4,autres:${6:-0}${7:+,$7}}" $5
