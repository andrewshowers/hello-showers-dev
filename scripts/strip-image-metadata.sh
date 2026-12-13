#!/usr/bin/env bash
# Pre-commit hook: remove metadata from staged images. Photos and screenshots
# can carry GPS coordinates, camera and software details, user names, and
# file paths.
#
# Raster images: exiftool deletes all metadata in place, keeping only the ICC
# colour profile. A file that changes fails the hook (pre-commit reports it as
# modified); review it and stage it again. Running again on a clean file
# changes nothing. Stripping EXIF also drops the Orientation tag, so rotate
# photos for real before adding them.
#
# SVG: exiftool can't write SVG, so the hook fails on editor metadata
# (<metadata>, RDF, Inkscape/Sodipodi attributes, which can hold absolute
# paths) and leaves the fix to you.
#
# Fails closed: a missing exiftool, or an image it can't process, fails the
# hook.
set -euo pipefail

if ! command -v exiftool >/dev/null; then
  echo "strip-image-metadata: exiftool not found (Debian/Ubuntu: apt install libimage-exiftool-perl; macOS: brew install exiftool)." >&2
  exit 1
fi

# Match extensions in any case. (Not "${f,,}": macOS ships bash 3.2.)
shopt -s nocasematch

status=0
for f in "$@"; do
  case "$f" in
    *.svg)
      if grep -nE '<metadata|rdf:RDF|sodipodi:|inkscape:' -- "$f" | cut -d: -f1 | sed "s|^|$f:|"; then
        echo "strip-image-metadata: $f has editor metadata; remove it (or export as plain SVG)." >&2
        status=1
      fi
      ;;
    *)
      if ! out=$(exiftool -q -q -all= --icc_profile:all -overwrite_original -- "$f" 2>&1); then
        echo "strip-image-metadata: exiftool could not process $f: $out" >&2
        status=1
      fi
      ;;
  esac
done
exit $status
