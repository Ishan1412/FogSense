# Build the offline sample

From the repository root, use Python 3 with PyYAML and Node.js 22 or later.

```sh
python3 transit/embed.py
python3 release/build.py
node tests/test_release.js
```

Open [FogSense-sample.html](../demo/FogSense-sample.html) in a browser. **Reset example** returns to the trip on 21 December 2026. **Compare starts** runs locally.

The [builder](build.py) replaces the private suburban timetable with [15 fictional trains](sample.json), updates the delay replay and separates saved trips from the full planner. The sample includes a download of the Metro graph under [ODbL](https://opendatacommons.org/licenses/odbl/1-0/), © OpenStreetMap contributors and India Metro. Share only the sample HTML. This public repository does not include the original suburban timetable. The root page uses the same fictional timetable.

## AWS demo

On 20 December 2026, API Gateway routed requests to a Node.js 22 Lambda function in Sydney. The deployment was removed after testing.

| Request | Recorded result |
| --- | --- |
| `GET /` | Sample planner |
| `POST /plan` | Seven departure options for delays from 0 to 30 minutes |
| `GET /metro` | 288 station records |
| `POST /` | 50% contrast loss for 144 test regions |

The [release test](../tests/test_release.js) verifies the embedded timetable, reconstructs the packaged handler and compares its output with the [recorded request and response](../demo/aws-check.json). Trip times are minutes after midnight IST.

The build also writes `dist/function/index.js`, `dist/stack.json` and `dist/parameters.json`. The recorded deployment used direct service calls. The generated CloudFormation template was linted locally and did not deploy successfully. The optional [email watch](../docs/guide.md#email-watch) runs separately.
