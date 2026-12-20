#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
export SAM_CLI_TELEMETRY=0 AWS_EC2_METADATA_DISABLED=true AWS_DEFAULT_REGION=ap-southeast-2 AWS_REGION=ap-southeast-2
export PIP_DISABLE_PIP_VERSION_CHECK=1
work="$PWD/.aws-sam/fogsense-local"
if [[ ${1:-} == --validate ]]; then
    # Validation uses existing tools only. Keep SDK discovery and telemetry off.
    unset AWS_PROFILE AWS_DEFAULT_PROFILE AWS_ACCESS_KEY_ID AWS_SECRET_ACCESS_KEY AWS_SESSION_TOKEN
    unset RAILRADAR_API_KEY WATCH_CODE ALERT_EMAIL
    export AWS_CONFIG_FILE=/dev/null AWS_SHARED_CREDENTIALS_FILE=/dev/null
    export PATH="$PATH:$work/venv/bin"
    for tool in python3 python3.12 node sam cfn-lint; do
        command -v "$tool" >/dev/null || { echo "Missing local tool: $tool" >&2; exit 1; }
    done
    # Use a fresh staging area so old builds cannot affect the test or a running demo.
    work=$(mktemp -d)
    trap 'rm -rf -- "$work"' EXIT
    export HOME="$work"
fi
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
if [[ ${1:-} == --validate ]]; then
    python3 package_demo.py
    # Build the exact Node source from the cloud bundle in isolation. No triggers,
    # credentials or service permissions are needed to run the local fixtures.
    python3 - "$work" <<'PY_LOCAL'
import json
from pathlib import Path
import sys
import yaml

root = Path(sys.argv[1])
template = root / 'template.yaml'
local = yaml.safe_load(template.read_text())
worker = json.loads(Path('FogSense.json').read_text())['Resources']['Monitor']['Properties']
source = root / 'monitor'
source.mkdir()
(source / 'index.js').write_text(worker['InlineCode'])
local['Description'] = 'Disposable local SAM build for FogSense handler tests.'
local['Resources']['Monitor'] = {
    'Type': 'AWS::Serverless::Function',
    'Metadata': {'com.aws.cloudformation.Context': {'why': 'Test the bundled alert handler',
                                                    'must': 'Keep this build isolated from real events'}},
    'Properties': {'Runtime': worker['Runtime'], 'Handler': worker['Handler'], 'CodeUri': 'monitor/'}
}
template.write_text(yaml.safe_dump(local,sort_keys=False))
PY_LOCAL
fi
sam --version
sam build --template-file "$work/template.yaml" --build-dir "$work/build"
if [[ ${1:-} == --validate ]]; then
    python3 -m unittest discover -s tests -v
    node tests/test_browser.js
    node tests/test_planner.js
    node tests/test_transit.js
    node tests/test_commute.js
    node tests/test_alerts.js --sam-build "$work/build/Monitor/index.js"
    python3 release/build.py
    node tests/test_release.js
    cfn-lint -r "$AWS_REGION" -t "$work/template.yaml" FogSense.json dist/stack.json
    # Invoke the built handler with API Gateway events, without Docker or a network.
    python3.12 -I - "$work/build/FogSense" <<'PY'
import json
from pathlib import Path
import sys

build = Path(sys.argv[1])
assert {p.name for p in build.iterdir()} == {'app.py', 'index.html'}
sys.path.insert(0, str(build))
from app import handler

page = handler({'httpMethod': 'GET'}, None)
assert page['statusCode'] == 200 and page['body'] == Path('index.html').read_text()
data = {'reference': [40] * 144, 'current': [10] * 144}
answer = handler({'httpMethod': 'POST', 'body': json.dumps(data)}, None)
assert answer['statusCode'] == 200
assert json.loads(answer['body']) == {'tiles': 144, 'loss': 75}
assert handler({'httpMethod': 'POST', 'body': 'bad'}, None)['statusCode'] == 400
print('Local SAM build, API events, templates and simulated alerts passed. No deployment.')
PY
    exit 0
fi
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
