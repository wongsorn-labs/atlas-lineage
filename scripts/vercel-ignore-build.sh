#!/bin/bash
# Vercel "Ignored Build Step" (wired up in vercel.json's ignoreCommand).
# Exit 0 = skip this deployment, exit 1 = build it.
#
# Production only deploys the release commit that semantic-release pushes to
# main ("chore(release): x.y.z [skip ci]"). That commit only exists once the
# Test workflow has passed and the Release workflow has cut a version, so a
# commit that fails CI, or that doesn't bump the version (docs:, chore:, ...),
# never reaches production. Preview deployments (PR branches) always build.

if [ "$VERCEL_ENV" != "production" ]; then
  echo "Preview deployment: building."
  exit 1
fi

# A deploy that doesn't come from git (CLI, redeploy from the dashboard) has no
# commit message: let it through so a manual production deploy still works.
if [ -z "$VERCEL_GIT_COMMIT_MESSAGE" ]; then
  echo "Production deployment without a git commit: building."
  exit 1
fi

case "$VERCEL_GIT_COMMIT_MESSAGE" in
  "chore(release):"*)
    echo "Release commit: building production."
    exit 1
    ;;
  *)
    echo "Not a release commit: skipping production. It deploys once CI passes and semantic-release cuts a version."
    exit 0
    ;;
esac
