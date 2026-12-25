#!/bin/bash
# С компьютера разработчика: залить server/ и нужные js/ на сервер и запустить install.sh.
# bash server/deploy.sh
set -euo pipefail
cd "$(dirname "$0")/.."
H=${SECH_HOST:-sech@45.90.35.203}; K=${SECH_KEY:-$HOME/.ssh/sechenia_vps}
node server/make-course.js
ssh -i "$K" "$H" 'rm -rf ~/sech && mkdir -p ~/sech/js'
scp -q -r -i "$K" server "$H":~/sech/
scp -q -i "$K" js/core.js js/parse.js js/homework.js "$H":~/sech/js/
ssh -i "$K" "$H" 'sudo bash ~/sech/server/install.sh | tail -1'
