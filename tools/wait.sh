# tools/wait.sh <recording>: waits for a newly saved recording in Downloads, then cuts it and packs the game's voices
p=$(ls -t si/rec/*.wav | head -1); for i in $(seq 1 115); do f=$(find ~/Downloads -maxdepth 1 -name "Generated Audio*.wav" -newer "$p" | head -1); [ -n "$f" ] && break; sleep 5; done
[ -z "$f" ] && { echo "no file yet"; exit 0; }; sleep 2; node tools/cut.mjs $1 "$f" > si/rec/$1.txt; awk '{print $1,$2,$3,$5,$6}' si/rec/$1.txt | paste -sd'|' - ; tail -1 si/rec/$1.txt; node tools/pack.mjs
