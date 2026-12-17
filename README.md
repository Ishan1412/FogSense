# FogSense · Will I catch my next train?

**Fog Mode** checks a two-train transfer on the Delhi NCR suburban network. The page works locally, including the timetable and backup search. The offline planner needs no account. Optional RailRadar station checks and an AWS email watch are described below. FogSense does not book tickets.

## Try the example

The example freezes the clock at 08:15 IST on 18 December 2026. The delays are simulated. Train 64002 from Sonipat is scheduled to arrive at Old Delhi at 08:35. Train 64406 to Ghaziabad departs at 09:20. The transfer walk ranges from 5 to 15 minutes.

| Update | What changes |
| --- | --- |
| On time | The longer walk leaves 30 minutes. |
| Old update | A report aged 20 minutes prompts a fresh status check. |
| 30 min late | A 12-minute-old report adds 5 minutes of uncertainty. Conservative readiness moves to 09:25. The first backup is 64903 at 09:30. |
| 45 min late | Even the short walk finishes after 09:20. The first backup becomes 64404 at 09:50. |

## Check a journey

Use **My journey**, choose the boarding date in IST, origin, interchange, first train, destination and second train. Departures use the boarding date, including services that started the previous day. A +1d suffix indicates the next day. Only scheduled direct legs in the loaded network are available. The same train number is excluded from the second leg.

Check [NTES](https://enquiry.indianrail.gov.in/mntes/) or the station display before travel. Enter the first train's expected arrival delay at the interchange and report age. Update the walking range to account for baggage, mobility needs or a platform change. Click **Apply update**. If the second train is cancelled, mark it and apply again. Weather is optional context and never used to infer railway delays.

The risk engine adds five minutes for every ten minutes without an update, capped at twenty. It uses the scheduled second departure without relying on a possible onward delay. The warning threshold is five minutes of remaining margin. If even the shortest walk cannot beat departure, the transfer is flagged as a likely miss. Missing, cancelled and stale status are not predictions. This is a heuristic without a calibrated probability. Backup services start after the booked departure and allow a further five minutes beyond conservative readiness. These are timetable candidates only. Verify the service and ticket independently.

Local alerts are opt-in desktop notifications in supported secure or localhost contexts. They require a manually applied update and an open, running page. The check repeats every 30 seconds and when the page becomes visible. The app suppresses repeat alerts at the same level. Switching trips or reloading resets the watch. Desktop alerts are separate from the AWS email watch.

## Automatic station checks and email

In **My journey**, select both trains and set the walking range. **Check station now** asks the server to check both trains on one [RailRadar station board](https://railradar.in/docs/station-live-board) in the final hour before the scheduled connection. The API key stays on the server. Supported interchange codes are DLI, NDLS, GZB, NZM, SSB, TKJ, SNP, SBB, ANDI, PTNR and DSB. Coverage of individual trains depends on the provider.

The server checks station code, train number, train origin date, service day and scheduled station time. It uses the reported expected arrival for the first leg and retains the scheduled departure for the second, even if the second train is delayed. It checks for cancellations and a departed connection. Board age refers to the response timestamp, not the age of the underlying location signal. A missing, old (20 minutes or more), unmatched or timetable-only board cannot establish an on-time connection. The station board may omit trains shortly after arrival. Manual entry and the NTES link remain available.

### Local lookup without AWS

Use Python 3 and Node.js 22 or later. Activate a [RailRadar developer key](https://railradar.in/docs/quickstart). Start the local server from Bash with the key entered at the hidden prompt.

```bash
read -rsp 'RailRadar API key (hidden) ' RAILRADAR_API_KEY
echo
export RAILRADAR_API_KEY
python3 app.py
```

Open http://127.0.0.1:8080/ in the same browser. Local check requests are restricted to this origin or localhost on port 8080. The standalone file and the basic SAM API emulator have no live endpoint. Run `unset RAILRADAR_API_KEY` after stopping the server. Do not put keys in Git or in browser JavaScript.

### Private AWS email watch

This hackathon version supports one active journey and one confirmed inbox per stack. The public web page contains the embedded timetables. Check redistribution terms before hosting it. The private monitor operations require a random watch code. Anyone with that code can view, start or stop the watch. Never share the code or use the RailRadar key as the code.

1. Run `python3 package_demo.py` and `node test_alerts.js`. The latter simulates the packaged Lambda, station feed, DynamoDB and SNS with no network calls or AWS credentials.
2. In the [CloudFormation console](https://console.aws.amazon.com/cloudformation/home), create a stack using **Upload a template file** and select **FogSense.json**. The generator combines the base SAM template, alerts.yaml and the application code. Uploading template.yaml alone omits the monitor.
3. Set RailRadarKey, AlertEmail and a fresh WatchCode (24–100 characters from letters, digits, hyphen or underscore). A password manager can generate it. These parameters are masked in stack views. Administrators with Lambda configuration access can still read the key and code. Review permissions, AWS costs and the IAM role creation acknowledgement before deploying.
4. Confirm the Amazon SNS invitation in that inbox. Open DemoURL under stack outputs, select **My journey**, enter the private code and choose **Start email watch**. Registration is limited to the next 48 hours. The stored journey and walk times are fixed until stopped. **Watch status** reads the last saved result. **Stop email watch** clears the stored journey.
5. EventBridge invokes Lambda every five minutes. Lambda checks DynamoDB for an active trip. Only the final hour triggers provider polling (roughly 12 calls per full watch, plus manual lookups). It publishes changed risk and relevant backup updates through SNS, including lost coverage and recovery, even with the browser closed. Repeated checks of the same state are suppressed. The watch expires at scheduled departure. DynamoDB TTL cleans up later. The public endpoint and background schedule can incur charges even without active watches. Delete the stack when finished and check for retained logs and template uploads.

The service uses estimates, not an official NTES feed. Monitor your API quota. No live service or delivery is implied by the simulated tests.

## Timetable sources and rebuilding

The community [India GTFS archive](https://github.com/reclaimchennai/India_GTFS/tree/main/delhi) supplies both datasets. They are independent of any operator's current running status. No holiday exceptions or train location feed are included.

- **Fog Mode** uses suburban-rail.zip (Northern Railway EMU/MEMU, 400 service records across 140 stations, 4 December 2026 to 4 December 2027). Source provenance is recorded in the repository catalog. The catalog does not specify redistribution terms for this suburban dataset. Confirm before publishing the data.
- **Road & Metro** uses metro-india-metro.zip (India Metro, 7 December 2026 to 7 December 2027). The derived station graph in transit/network.json is available under [ODbL](https://opendatacommons.org/licenses/odbl/1-0/), © OpenStreetMap contributors and India Metro. The router accounts for directed services, platform changes, headway-based waits, individual scheduled runs and weekday/weekend calendars. It estimates the latest start meeting the deadline and buffer. The diagram connects station locations and does not display precise tracks.

Run the importers only to regenerate the checked-in snapshots from the matching ZIP files. Each checks a pinned SHA-256 digest. Edit transit components in the transit directory. Embed them before building to keep the app standalone.

```sh
python3 transit/import_gtfs.py /path/to/metro-india-metro.zip
python3 transit/import_suburban.py /path/to/suburban-rail.zip
python3 transit/embed.py
```

## Road & Metro

Compare leaving now with leaving later when winter visibility may change along the route. Choose one of four preset commutes in either direction, enter a travel duration, deadline and buffer, and select a personal visibility target. The planner tests starts every 15 minutes plus the last feasible minute. It checks five locations at the time you expect to pass each one.

## Try a winter commute

1. Open **Road & Metro** in index.html or the local SAM build. Select **Winter demo**, which uses synthetic hourly data. With the initial Vaishali to IIIT Delhi settings, compare 07:00 against 07:45. The lowest simulated visibility changes from 440 m to 1,000 m near Akshardham. A 07:45 start arrives at 08:35.
2. Add 15 minutes of traffic, then raise the arrival buffer to 60 minutes. The planner shows that no departure fits. Reset to 50 minutes of travel and a 10-minute buffer. Set the target to 2,000 m to see the best available minimum when all options miss the target.
3. Open **Road & Metro** to request hourly visibility from [Open-Meteo](https://open-meteo.com/en/docs) for today and the next two days in IST. Copy the planner result or import an .ics reminder for a matching forecast departure. An alarm is requested 15 minutes before the trip. Road reminders are local calendar files.
4. Open **Photo tools** for optional on-device classification and two-frame contrast comparison.

## What the planner knows

Weather data by [Open-Meteo](https://open-meteo.com/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Opening Road & Metro requests an Open-Meteo forecast for the initial preset. A custom station selection requests the two endpoint coordinates. Choose **Any Metro stations** to enter a station pair. **Get road route** sends those coordinates to [OSRM](https://project-osrm.org/) for a driving estimate with no live traffic. It samples the resulting road geometry at 25%, 50% and 75% of estimated travel time and requests weather for all five points. The public endpoint may be unavailable. Google Maps directions open only on request and may choose a different route. No photos are sent. It interpolates hourly visibility to each checkpoint time and rounds to 10 metres. Nearby checkpoints may resolve to the same forecast cell. Retrieval time is shown separately from the forecast date. Refresh after one hour. Forecast errors never silently switch to simulated data.

Checkpoints and relative travel times are approximate assumptions. Trip duration is entered manually. The extra 15 minutes is a stress test, not live traffic. Only same-day trips are supported. Missing estimates disqualify a departure. The earliest complete departure matching the target wins. If none qualify, the highest minimum wins, followed by fewer stops below target and earlier departure. Estimates are weather model outputs, not roadside observations, guaranteed visibility or driving advice. Image classification does not modify the forecasts.

Choose **One photo** to estimate the closest Foggy Cityscapes class from one forward-facing daylight street photo. Classification runs on your device. Two-photo mode measures contrast changes separately. Neither mode measures visibility in metres or establishes driving safety.

## Local server

Run `python3 app.py` and open http://127.0.0.1:8080/. In the two-photo tool the browser sends only two arrays of brightness standard deviations. The backend keeps regions with reference deviation of at least 12 and reports the median relative change if at least 24 qualify. Negative loss means increased contrast. Check for **Server** in the result. A failed request triggers a labelled local fallback.

## Test and package

Use Python 3 with PyYAML for packaging and testing, and Node.js for browser calculations. The offline server requires only the Python standard library. The optional local station lookup uses Node.js.

```sh
python3 -m unittest -v
node test_browser.js
node test_planner.js
node test_transit.js
python3 package_demo.py
node test_alerts.js
```

## AWS SAM local demo without a cloud account

Run `bash run-local.sh` from this directory on Ubuntu with Python 3.12 and venv. The first run needs internet to install AWS SAM CLI if missing. Only app.py and index.html are staged. A local copy of the SAM template targets Python 3.12 to match this laptop.

Show the SAM build output in the recording. With Docker available, SAM emulates API Gateway and Lambda at http://127.0.0.1:3000/ and prints invocation logs. If Docker is inaccessible, the script runs the SAM-built files using Python at http://127.0.0.1:8080/ instead. Use `bash run-local.sh --python` to skip Docker and the runtime image download. In that mode describe SAM as the build tool, with Python serving the app. Verify the Server caption. Stop with Ctrl+C.

This workflow has no deployment step. Run `python3 package_demo.py` to generate the optional `FogSense.json` cloud template locally. Git ignores the generated file.

## Single-photo classifier

The app embeds a regularized linear discriminant analysis model trained on the Foggy Cityscapes archive. The 500 scene IDs each include no fog, medium fog and dense fog. Treat the fog as simulated. The archive provides no independent visibility measurements. Do not assume accuracy on real fog, night scenes or different camera views.

| Split | Scene IDs | Images | Correct | Accuracy |
| --- | --- | ---: | ---: | ---: |
| Train | 001–350 | 1,050 | 934 | 89.0% |
| Validation | 351–425 | 225 | 198 | 88.0% |
| Test | 426–500 | 225 | 192 | 85.3% |

Test macro F1 was 0.851. A two-threshold dark-pixel baseline fitted on the same training split scored 154/225 (68.4%). The earlier archive.zip used different labels and was excluded. That separate experiment is preserved in Git history at commit `3b00bd7`.

Rows show the true label and columns show the predicted label.

| Test images | No fog | Medium fog | Dense fog |
| --- | ---: | ---: | ---: |
| No fog | 74 | 1 | 0 |
| Medium fog | 16 | 55 | 4 |
| Dense fog | 0 | 12 | 63 |

Each image is sampled at the centres of 128 × 64 cells. The model uses 113 features including dark-channel quantiles, color saturation and horizontal edge contrast across seven regions. The training script checks sampled grids for duplicates and groups similar no-fog thumbnails (correlation above 0.97) across splits. Camera or city independence is not guaranteed. The validation set selects covariance regularization (0.1 here). The test split is reserved for evaluation. See city_metrics.json for the exact partitions and metrics.

### Reproduce on Linux

With Python, Pillow and Node.js installed, place the original archive (1).zip in the project folder. Run the commands below from the project root. The preparation step decodes the original PNGs using two workers into a roughly 35 MiB local cache. Training replaces the embedded weights in index.html and writes city_metrics.json. The embedded model also works without the ZIP or cache.

```sh
python3 city_data.py
nice -n 15 taskset -c 0,1 node --max-old-space-size=384 --v8-pool-size=1 train_city.js
node test_browser.js
node test_planner.js
node test_transit.js
python3 package_demo.py
node test_alerts.js
```

Use the local build instructions above after retraining. The six local test-photos files cover two held-out scenes. Scene 426 illustrates underestimation and scene 428 shows all three correct labels. These examples were selected for manual testing. The aggregate metrics include every test scene. The local archives, test photos and cache are excluded from Git and the staged SAM build.
