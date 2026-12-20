# Rebuilding the FogSense demo

The recording uses the sample edition. The full suburban feed stays private. Build from the repository root with Node.js 22 or newer, Python 3 and PyYAML.

```sh
python3 transit/embed.py
python3 release/build.py
node tests/test_release.js
cfn-lint -r ap-southeast-2 -t dist/stack.json
FIREFOX_BIN=/path/to/firefox python3 tests/test_ui.py
```

Open [FogSense-sample.html](../demo/FogSense-sample.html) directly from disk. The Metro graph downloads from the page without a server. The app defaults to the example Monday even after that date. The browser-only button says **Compare starts**. It computes the seven alternatives locally.

## Data boundary

The builder replaces the entire suburban data block with [15 fictional services](sample.json), maps the replay to F-series numbers, separates saved preferences and adds a visible warning. The handler rejects any non-sample rail feed. The release tests compare the full embedded rail JSON with the fixture. The Metro graph remains available under ODbL, © OpenStreetMap contributors and India Metro. The full root page, private alert template, training images and source archives do not belong in the public package.

## AWS recording

The deployment ran in Sydney on 20 December 2026. It was removed after recording. The video combines captures of the example with a replay of the [recorded AWS response](../demo/aws-check.json). The public browser button returned seven scenarios from Lambda. The captured times are minutes after midnight in India.

| Request | Result of the API Gateway test |
| --- | --- |
| GET / | HTTP 200, sample HTML, 299,349 bytes |
| POST /plan | HTTP 200, seven trips matching the local engine |
| GET /metro | HTTP 200, 288 station records |
| POST / | HTTP 200, 50% contrast loss for 144 test patches with values 40 and 20 |

The application uses a Regional REST API at stage `demo` with Lambda proxy events. The page fetches relative to its stage. The public `Check on AWS` button is enabled on HTTPS API Gateway hosts in Sydney. It sends trip settings only when pressed. On error the page labels its local fallback. The paired-photo route receives regional contrast measurements. It never needs photo bytes.

## Deployment notes

CloudFormation validated the original template but deployment reported an invalid security token. A native change set preview succeeded and execution rolled back on log group creation. The working deployment used direct service calls. The checked-in template describes that architecture for a future deployment. Treat it as a locally linted alternative. No CloudFormation deployment succeeded during the recording. No cfn-guard policy pack was run.

The successful service configuration used the following sequence.

1. Create a seven-day CloudWatch Logs group for the function. Give the Lambda service a role with CreateLogStream and PutLogEvents only in that group. Validate the trust and permissions documents with IAM Access Analyzer.
2. Zip the generated `dist/function/index.js` at the ZIP root. Configure Lambda with Node.js 22, handler `index.handler`, 512 MB and a 12-second timeout. No layers or third-party packages are needed.
3. Import the REST definition in [template.yaml](template.yaml) with the actual function ARN in the integration URI. Allow invocation only from the new API and this AWS project. Deploy stage `demo` with throttling of four requests per second and burst ten. The stage path must end in a slash when opening the app. Throttling does not cap total spend.
4. Run all four requests and compare the public browser result with the fixture. Delete the API first when retiring the demo, then the function, role policy, role and log group. Remove empty stack records from failed previews separately.

For a future CloudFormation attempt, use the generated `dist/stack.json` and `dist/parameters.json` together. The source YAML contains an empty Code block until the builder inserts the engine and the compressed sample page. Increment the deployment logical ID if changing REST routes. Check the selected Region in [AWS Settings](https://settings.aws.com/) → View all projects → Overview → Additional Info → Region and review Billing before provisioning resources. Only use ap-southeast-2 for this project.

The AWS SAM CLI validation in the main README covers the separate private web and alert handlers. The recorded public deployment contains no database, subscription, mail watch or scheduler.
