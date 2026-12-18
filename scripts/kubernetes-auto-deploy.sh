#!/usr/bin/env bash
# Build images inside Minikube and install or upgrade the Helm chart.
#
#   MINIKUBE_PROFILE   Minikube profile (default: paynext)
#   NAMESPACE          Kubernetes namespace (default: paynext; the chart expects this name)
#   RELEASE_NAME       Helm release name (default: paynext)
set -euo pipefail
# shellcheck source=lib/common.sh
source "$(dirname "${BASH_SOURCE[0]}")/lib/common.sh"

MINIKUBE_PROFILE="${MINIKUBE_PROFILE:-paynext}"
NAMESPACE="${NAMESPACE:-paynext}"
RELEASE_NAME="${RELEASE_NAME:-paynext}"
SECRET_NAME="paynext-secrets"

usage() {
    cat <<EOF2
Usage: $(basename "$0") <service-name|all>

Builds the image(s) in Minikube's Docker daemon, installs the Helm chart from
infrastructure/kubernetes, and restarts the deployment(s) of the built service(s).
Creates the '$SECRET_NAME' Secret with random values if it does not exist.

Services: ${BACKEND_SERVICES[*]} ${ML_SERVICES[*]} web-frontend
EOF2
}

# Name of the Deployment the chart creates for a service.
deployment_name() {
    if [[ "$1" == "web-frontend" ]]; then echo "fintech-payment-frontend"; else echo "$1"; fi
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
[[ $# -eq 1 ]] || {
    usage >&2
    exit 1
}
target="$1"
if [[ "$target" == "all" ]]; then
    mapfile -t services < <(all_image_services)
else
    image_repo "$target" >/dev/null || die "Unknown service: $target"
    services=("$target")
fi

need_cmd minikube kubectl helm docker openssl

mk_status="$(minikube status --profile="$MINIKUBE_PROFILE" 2>/dev/null || true)"
if ! grep -q "host: Running" <<<"$mk_status"; then
    run minikube start --profile="$MINIKUBE_PROFILE"
fi

# Build into Minikube's own Docker daemon so no registry is needed.
eval "$(minikube -p "$MINIKUBE_PROFILE" docker-env)"
for svc in "${services[@]}"; do
    section "Building $svc"
    build_image "$svc" latest
done

kubectl get namespace "$NAMESPACE" >/dev/null 2>&1 || run kubectl create namespace "$NAMESPACE"
if ! kubectl -n "$NAMESPACE" get secret "$SECRET_NAME" >/dev/null 2>&1; then
    log WARNING "Creating $SECRET_NAME with random values (local use only)."
    run kubectl -n "$NAMESPACE" create secret generic "$SECRET_NAME" \
        --from-literal=jwt_secret="$(openssl rand -hex 32)" \
        --from-literal=db_username=paynext \
        --from-literal=db_password="$(openssl rand -hex 24)"
fi

section "Installing the Helm chart"
run helm upgrade --install "$RELEASE_NAME" "$CHART_DIR" --namespace "$NAMESPACE"

for svc in "${services[@]}"; do
    dep="$(deployment_name "$svc")"
    if kubectl -n "$NAMESPACE" get deployment "$dep" >/dev/null 2>&1; then
        run kubectl -n "$NAMESPACE" rollout restart "deployment/$dep"
    else
        log WARNING "Deployment '$dep' not found; is it disabled in values.yaml?"
    fi
done

kubectl -n "$NAMESPACE" get pods
log SUCCESS "Done. Reach the gateway with: kubectl -n $NAMESPACE port-forward svc/api-gateway 8002:8002"
