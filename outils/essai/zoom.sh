# zoom.sh nom debut nombre tuiles [largeur]
cd /tmp/essai; ffmpeg -y -loglevel error -start_number $2 -i p_$1/%04d.jpg -vf "scale=${5:-640}:-1,tile=$4" -frames:v 1 z_$1.jpg
