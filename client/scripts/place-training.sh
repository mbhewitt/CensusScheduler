#!/bin/sh
# #978: course content kept outside this repository. Run from client/ before
# `next build` (the Dockerfile does). The first of these is what gets built:
#   training-content/  a checkout of the private content repository
#   public/training    the copy still in this repository
#   training-sample/   a made-up course
set -eu
die() { echo "training: $*" >&2; exit 1; }

if [ -d training-content ]; then
  # a checkout that is there but unusable must not be quietly skipped
  from=training-content
  [ -f $from/index.json ] || die "$from/ has no index.json"
  [ -f $from/trainingAnswers.json ] || die "$from/ has no trainingAnswers.json"
elif [ -f public/training/index.json ]; then
  echo "training: building the copy in this repository"
  exit 0
else
  from=training-sample
fi
for d in courses assets guides; do
  [ -d $from/$d ] || continue
  if grep -rq "^version https://git-lfs" $from/$d; then
    die "$from/$d holds Git LFS pointers: run git -C $from lfs pull"
  fi
done

mkdir -p public/training
# only these go under public/, so nothing else in the checkout gets served
for e in index.json courses assets guides; do
  rm -rf public/training/$e
  [ ! -e $from/$e ] || cp -R $from/$e public/training/
done
# the answer keys are server-only: src/lib, never public/
for f in trainingAnswers.json trainingWhy.json; do
  [ ! -f $from/$f ] || cp $from/$f src/lib/$f
done
echo "training: building from $from/"
