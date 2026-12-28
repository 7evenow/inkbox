# pl.sh nom scenario OPT tuiles -> p_nom.jpg
cd /tmp/essai; export NODE_PATH=$(npm root -g); OPT="Object.assign(O,$3)" node s/film.cjs p_$1 $2 640 360; ffmpeg -y -loglevel error -i p_$1/%04d.jpg -vf "scale=420:-1,tile=$4" -frames:v 1 p_$1.jpg
