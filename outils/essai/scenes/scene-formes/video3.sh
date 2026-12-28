cd /tmp/essai/formes; export NODE_PATH=$(npm root -g); rm -rf vb; ls va | awk -F. '$1+0<302||$1+0>=540{print "va/"$0}' | xargs rm -f
for r in 0 1 2; do (node film3.cjs va 0 302 60 960 600 3 $r; node film3.cjs va 540 1500 60 960 600 3 $r; VUE=1 LENT=.4 node film3.cjs vb 0 2500 24 960 600 3 $r) & done; wait
ffmpeg -y -loglevel error -framerate 60 -i va/%05d.jpg -framerate 24 -i vb/%05d.jpg -filter_complex "[0]fps=60[a];[1]fps=60[b];[a][b]concat=n=2:v=1,format=yuv420p" -c:v libx264 -crf 20 -preset medium -movflags +faststart formes.mp4; ls -la formes.mp4
