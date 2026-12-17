#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
export SAM_CLI_TELEMETRY=0 AWS_EC2_METADATA_DISABLED=true AWS_DEFAULT_REGION=ap-south-1
export PIP_DISABLE_PIP_VERSION_CHECK=1
work="$PWD/.aws-sam/fogsense-local"
mkdir -p "$work/src"
# Stage only the two application files. Never bundle photos, credentials or tools.
cp app.py index.html "$work/src/"
sed -e 's/CodeUri: \.$/CodeUri: src\//' -e 's/Runtime: python3.13/Runtime: python3.12/' template.yaml > "$work/template.yaml"
if [[ "${1:-}" == --stage-only ]]; then exit 0; fi
if ! command -v sam >/dev/null; then
    if [[ ! -x "$work/venv/bin/sam" ]]; then
        echo "Installing AWS SAM CLI in an isolated Python 3.12 environment..."
        python3.12 -m venv "$work/venv"
        "$work/venv/bin/python" -m pip install aws-sam-cli
    fi
    export PATH="$work/venv/bin:$PATH"
fi
sam --version
sam build --template-file "$work/template.yaml" --build-dir "$work/build"
if command -v docker >/dev/null && docker info >/dev/null 2>&1 && [[ "${1:-}" != --python ]]; then
    echo "Starting the SAM local API at http://127.0.0.1:3000/ (first run downloads a runtime image)"
    if sam local start-api --template "$work/build/template.yaml" --host 127.0.0.1 --port 3000; then exit 0; fi
    echo "SAM local API failed to start."
fi
# Only the local Python fallback needs the Node station lookup bridge.
mkdir -p "$work/build/FogSense/transit"
cp alerts.js "$work/build/FogSense/"
cp transit/{connections.js,suburban.json} "$work/build/FogSense/transit/"
echo "Using the SAM build with the Python server at http://127.0.0.1:8080/ (no Lambda emulation)"
exec python3.12 "$work/build/FogSense/app.py"
