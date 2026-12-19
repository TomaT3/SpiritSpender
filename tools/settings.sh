#!/bin/sh
# Saves the settings of a running SpiritSpender server to a folder and restores them on another one.
# Works with every version since v0.5.0-fluidnc.13, so it also moves the settings from MongoDB to SQLite.
#
#   tools/settings.sh save    http://spiritspender:5000 settings-backup
#   tools/settings.sh restore http://spiritspender:5000 settings-backup
set -eu

if [ $# -ne 3 ] || { [ "$1" != save ] && [ "$1" != restore ]; }; then
    echo "usage: $0 save|restore <server-url> <folder>" >&2
    exit 2
fi

action=$1
api="${2%/}/api"
folder=$3

transfer() {
    file="$folder/$1.json"
    if [ "$action" = save ]; then
        curl --fail --silent --show-error --output "$file" "$api/$2"
    else
        curl --fail --silent --show-error --output /dev/null --request PUT \
            --header 'Content-Type: application/json' --data-binary "@$file" "$api/$2"
    fi
    echo "$action $1"
}

[ "$action" = restore ] || mkdir -p "$folder"

for number in 1 2 3 4 5 6 7 8 9 10 11 12; do
    transfer "position-$number" "ShotGlassPositions/$number/position"
done
transfer dispenser SpiritDispenser/setting
transfer status-lamp StatusLamp/setting
