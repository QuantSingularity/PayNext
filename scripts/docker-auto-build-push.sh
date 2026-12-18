#!/usr/bin/env bash
# Build the PayNext images and push them to a registry.
#
#   DOCKER_USERNAME / DOCKER_PASSWORD   registry login (required)
#   IMAGE_NAMESPACE                     registry namespace; defaults to DOCKER_USERNAME
#   DOCKER_REGISTRY                     registry host, empty for Docker Hub
#   PUSH_LATEST=1                       also tag and push :latest
#
# Image names match the Helm chart (backend-*, ml-*, frontend-fintech-payment).
set -euo pipefail
# shellcheck source=lib/common.sh
source "$(dirname "${BASH_SOURCE[0]}")/lib/common.sh"

usage() {
    cat <<EOF2
Usage: $(basename "$0") <version-tag> [service...]

With no services, every backend, ML and web image is built and pushed.
Services: ${BACKEND_SERVICES[*]} ${ML_SERVICES[*]} web-frontend
EOF2
}

case "${1:-}" in
    -h | --help)
        usage
        exit 0
        ;;
    "")
        usage >&2
        exit 1
        ;;
esac
tag="$1"
shift
[[ "$tag" =~ ^[A-Za-z0-9_][A-Za-z0-9_.-]{0,127}$ ]] || die "'$tag' is not a valid image tag."

need_cmd docker
[[ -n "${DOCKER_USERNAME:-}" && -n "${DOCKER_PASSWORD:-}" ]] ||
    die "Set DOCKER_USERNAME and DOCKER_PASSWORD."

IMAGE_NAMESPACE="${IMAGE_NAMESPACE:-$DOCKER_USERNAME}"
registry="${DOCKER_REGISTRY:-}"
prefix="${registry:+$registry/}"

if (($# > 0)); then
    services=("$@")
else
    mapfile -t services < <(all_image_services)
fi
for svc in "${services[@]}"; do
    image_repo "$svc" >/dev/null || die "Unknown service: $svc"
done

log INFO "Logging in as $DOCKER_USERNAME"
printf '%s' "$DOCKER_PASSWORD" | docker login ${registry:+"$registry"} -u "$DOCKER_USERNAME" --password-stdin >/dev/null ||
    die "Docker login failed."
trap 'docker logout ${registry:+"$registry"} >/dev/null 2>&1 || true' EXIT

failed=()
for svc in "${services[@]}"; do
    section "$svc"
    repo="$(image_repo "$svc")"
    if (
        build_image "$svc" "$tag"
        if [[ -n "$prefix" ]]; then
            run docker tag "$repo:$tag" "$prefix$repo:$tag"
        fi
        run docker push "$prefix$repo:$tag"
        if [[ "${PUSH_LATEST:-0}" == "1" && "$tag" != "latest" ]]; then
            run docker tag "$repo:$tag" "$prefix$repo:latest"
            run docker push "$prefix$repo:latest"
        fi
    ); then
        log SUCCESS "$svc pushed as $prefix$repo:$tag"
    else
        failed+=("$svc")
        log ERROR "$svc failed; continuing with the next image."
    fi
done

if ((${#failed[@]} > 0)); then
    die "Failed: ${failed[*]}"
fi
log SUCCESS "All images pushed with tag $tag."
