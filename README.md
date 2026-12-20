# FogSense · When should I leave?

A winter commute planner for Delhi NCR. Find the latest start that preserves an arrival buffer. If a train slips, check the walk between platforms and compare the next train with the Metro.

**[Try the offline sample](demo/FogSense-sample.html) · [Watch the 2:50 demo](demo/FogSense-demo.mp4) · [Read the writeup](demo/submission.md)**

Download the HTML and open it in a browser. Set the example delay to **17 minutes**, then **18**. For a 10:00 class at IIIT Delhi with ten minutes to spare, the latest start at Sonipat changes from **07:00 to 06:42**. Choose **Compare starts** to test all seven delays. In **Fog Mode** try the 30- and 45-minute reports. With the latter, the next train gets to Ghaziabad at 10:35, half an hour before the Metro option.

| Edition | What it contains | Intended use |
| --- | --- | --- |
| [Standalone example](demo/FogSense-sample.html) | 15 fictional F-series services at six stations, the Metro graph and the campus | Recording and offline evaluation |
| [Full local app](index.html) | The community suburban timetable, Metro graph and campus | Private development only |
| [AWS release](release/README.md) | The sample data, a Node.js Lambda handler and a Regional REST API | Deployed, verified and removed after recording |

**Recording files** · [Narration](demo/narration.md) · [Teleprompter](demo/prompter.html) · [Captions](demo/FogSense-demo.srt) · [Recorded AWS results](demo/aws-check.json)

The video has on-screen captions and no audio track. Save the MP4 and prompter side by side, then open the prompter locally. It follows the video and jumps between 18 takes.

## Full local planner

The rest of the journey examples in this README use the private timetable, so service numbers, place counts and some travel times differ from the video. Keep this repository private. The sample edition uses a separate fictional timetable.

**Plan trip** combines Delhi NCR suburban trains, Metro, Namo Bharat and the walk to IIIT Delhi. Choose a deadline, set how early you want to arrive and try a winter delay. The planner shows when to leave the station entrance or campus, where to change, and the first fallback if you miss a ride. It uses bundled timetables and works offline.

Open [index.html](index.html) and try **Sonipat → IIIT Delhi**, Friday 18 December 2026, by 10:00 IST. Keep the 10-minute buffer and standard walking pace. For dates that have already passed, use the next weekday. The exact times below come from the 18 December snapshot.

| Simulated delay per suburban ride | Leave by | Train | Estimated arrival |
| --- | --- | --- | --- |
| On time | 07:00 | 64002 at 07:10 | 09:34 |
| 15 minutes | 07:00 | 64002 at 07:10 | 09:48 |
| 17 minutes | 07:00 | 64002 at 07:10 | 09:50 |
| 18 minutes | 06:42 | 64472 at 06:52 | 09:34 |
| 30 minutes | 06:42 | 64472 at 06:52 | 09:47 |

Select a line to zoom the schematic map. Open a stop list to follow a ride. The delay slider reruns the entire search. The limit under the presets holds your current route and start fixed, then tests delays up to 180 minutes. Crossing the limit can change the interchange, departure, or both. **Avoid** excludes a train number and searches the whole day again. **See next option** searches from the entrance after the first ride has left.

- **Options** controls walking pace, maximum outdoor distance per link and arrival buffer. Walks use 1.3 times straight-line distance. A Google Maps link opens walking directions only on request. Check station entrances, crossings and accessibility.
- **Check forecast** sends coordinates for outdoor checkpoints to Open-Meteo on request. The app interpolates hourly visibility at each point and leaves missing readings unavailable. This does not predict train delays.
- **Save trip** stores up to six sets of preferences on this device, without weather, dates or simulated delays. **Save image** saves a dated phone snapshot with a backup. **Calendar reminder** creates an ICS file with an alarm 15 minutes before leaving. Import the file and check notifications. Saved images and calendar events stay fixed even if the schedule changes.
- The combined planner accepts same-day journeys across 429 places, including 140 rail stations, 288 Metro and regional rapid transit stations and the campus. Try a station code such as SNP, or shorthand like IIITD and Noida 62. Choose the network explicitly for names shared by multiple stations. A rail endpoint means boarding or arriving by suburban train. For overnight suburban journeys use **Fog Mode → Find trains**.

### How the combined planner works

The planner searches backwards from the deadline less the buffer, then forwards from the latest feasible start to find an earlier arrival when several routes leave together. If the target is unreachable, it shows the first arrival available that day. For today, the search starts at the next IST minute. It accounts for platform transfers, station entry, exit, boarding margins and full intervals on frequency-based lines. Each simulated delay affects suburban arrivals only. Scheduled departures stay fixed. The optional forecast and the simulation are independent.

The combined timetable covers 7 December 2026 through 4 December 2027. Confirm actual service before travelling. The data and licensing notes below apply to **Plan trip** as well as the individual modes.

## Fog Mode · Will I catch my next train?

A commuter on the 07:10 from Sonipat has a 09:20 connection at Old Delhi. In winter fog, a delay of half an hour still leaves fifteen minutes between trains. Is that enough to change platforms with luggage? What happens if the delay grows?

**FogSense** compares a short walk, a longer walk and the age of the last report. It shows the next train you could board, checks whether the Metro would be faster, and lets you keep a plan on your phone if reception drops. It covers Delhi NCR and does not sell or validate tickets.

## Try it in under a minute

Open **index.html** in a browser. No sign-in, server, API key or internet connection is needed for the example. In **Fog Mode**, press **Replay delays** or choose an update. The example follows the 18 December 2026 timetable in IST. Delays and station reports are simulated. Train 64002 is due at Old Delhi at 08:35. Train 64406 leaves for Ghaziabad at 09:20.

| Report | First train | What the commuter sees |
| --- | --- | --- |
| 08:20 | On time | A 15-minute walk leaves 30 minutes spare. No alert. |
| 08:25 | 30 minutes late | The report is 12 minutes old. Adding five minutes to the walk puts you at the platform at 09:25. Train 64903 leaves at 09:30. |
| 08:35 | 45 minutes late | Even a five-minute walk misses the connection. The 09:30 train drops out. Train 64404 at 09:50 is the next option. |
| 08:45 | 10 minutes late | The delay eases. You have 20 minutes spare and the preview shows a recovery message. |

Select **45 min late** and expand **See the route and walks**. With the standard pace, the Metro journey via Kashmere Gate and Shaheed Sthal gets you to Ghaziabad railway station at an estimated 11:06. The 09:50 train is scheduled to arrive at 10:35. In this example waiting saves **31 minutes**. Choose **Save plan as image** to keep a dated snapshot.

## AWS implementation

For the recording I deployed the sample edition directly through the AWS service APIs in Sydney. The Lambda function handled the page, trip settings, Metro graph and paired-photo measurements behind Amazon API Gateway. At 01:24 the video shows the request path. At 01:35 it replays the seven results returned by AWS. The API, Lambda, role, log group and failed stack records were removed after filming. [Rebuild and validation notes](release/README.md) include the CloudFormation limitation.

### Separate local SAM build

The open-source [AWS SAM CLI](https://github.com/aws/aws-sam-cli) builds the Python web handler and Node.js alert handler locally. Run `bash run-local.sh --validate` to reproduce the build, test API events and replay all four updates through the built monitor. The alert previews in the page come from that handler with simulated RailRadar, DynamoDB and SNS responses. The tests check that the replay, the browser calculation and the packaged handler agree.

## Find a train without knowing the interchange

Choose **Find trains** and enter two station names. Known board codes such as SNP and GZB also work. The search starts with a morning trip from Sonipat to Ghaziabad. Compare direct departures with journeys that change once. Choose **Latest departure** with an arrival deadline to find the last start that fits. A deadline earlier than the start is interpreted as the following day. Departures before the current IST minute are excluded for today.

For example, the Friday 18 December 2026 snapshot gives these options.

| Start | Change at Old Delhi | Scheduled arrival in Ghaziabad |
| --- | --- | --- |
| 06:52 on 64472 | Direct train | 09:10 |
| 07:10 on 64002 | 09:20 on 64406 | 10:05 |
| 07:10 on 64002 with 30 extra minutes allowed | 09:30 on 64903 | 10:15 |
| 07:10 on 64002 with 45 extra minutes allowed | 09:50 on 64404 | 10:35 |

Search reserves the specified platform walk, five minutes to board and any extra transfer time you select. Extra time is a planning preference, never a prediction. It applies only at a transfer. The search shows one earliest arrival per first departure and rejects transfers that double back through a previous stop or require more than three hours between trains. **Check connection** loads both trains, your date and walk into **My journey**. The report starts at zero delay.

Open **View train** or **Route & stops** for station positions, scheduled stops and a copyable itinerary. The map links stops schematically. **Check route weather** requests visibility from Open-Meteo at the boarding, transfer and destination coordinates. It interpolates hourly estimates at the scheduled times and rounds to ten metres. An unavailable hour stays blank or is marked unavailable. No weather check runs when opening a route.

## Check a journey

Use **My journey**, choose the boarding date in IST, origin, interchange, first train, destination and second train. Departures use the boarding date, including services that started the previous day. A +1d suffix indicates the next day. Only scheduled direct legs in the loaded network are available. The same train number is excluded from the second leg.

Check [NTES](https://enquiry.indianrail.gov.in/mntes/) or the station display before travel. Enter the first train's expected arrival delay at the interchange and report age. Update the walking range to account for baggage, mobility needs or a platform change. Click **Apply update**. If the second train is cancelled, mark it and apply again. Weather is optional context and never used to infer railway delays.

**Save trip** stores the date, trains, station choices and walking range in this browser. **Load saved trip** restores the plan with the previous delay cleared. **Forget trip** removes it. The watch code is excluded. **Copy plan** and the image export include an IST timestamp for a manual or station report.

**Check station weather** shares the interchange coordinates with Open-Meteo and requests hourly visibility. The four-hour window covers the hour before expected arrival, the arrival hour and the next two hours. An unavailable forecast leaves the train plan intact.

For a Metro alternative the planner tries up to three stations within 3 km of each end. It estimates walks using 1.3 times the straight-line distance at 70 or 50 metres per minute, plus five minutes for entry and three for exit. It allows a full interval for frequency-based waits. The earliest estimated arrival across those routes is compared to the eligible backup with the earliest scheduled arrival. Real entrances, crossings, accessibility and separate ticket requirements can change this comparison.

**What if the delay grows?** lets you test a different total delay using the current walking time, report age and a five-minute boarding margin. The slider leaves your actual report, saved plan and alerts alone. The slider keeps your booked train if it still fits. Otherwise it suggests the eligible backup with the earliest scheduled arrival, using departure time to break ties. **Use train** switches the connection in this tab while keeping the first train’s report time. **Undo switch** restores the preceding choice. Switching disables desktop notifications for this tab. Reconfirm the new train before relying on it. Saved trips, calendar files and any server-side email watch remain unchanged.

The risk engine adds five minutes for every ten minutes without an update, capped at twenty. It uses the scheduled second departure without relying on a possible onward delay. The warning threshold is five minutes of remaining margin. If even the shortest walk cannot beat departure, the transfer is flagged as a likely miss. Missing, cancelled and stale status are not predictions. This is a heuristic without a calibrated probability. Backup services start after the booked departure and allow a further five minutes beyond conservative readiness. These are timetable candidates only. Verify the service and ticket independently.

**Calendar reminder** downloads a local .ics file for your scheduled connection when more than 30 minutes remain. Import the file and check that your calendar retained the 30-minute alert. Calendar apps may ignore imported alarms. The event lists the trains, interchange and an NTES link. If you use a synced calendar, it may share those details with your calendar provider. Remove or replace the event if plans change. It does not monitor delays.

Local alerts are opt-in desktop notifications in supported secure or localhost contexts. They require a manually applied update and an open, running page. The check repeats every 30 seconds and when the page becomes visible. The app suppresses repeat alerts at the same level. Switching trips or reloading resets the watch. Desktop alerts are separate from the AWS email watch.

## Automatic station checks and email

In **My journey**, select both trains and set the walking range. **Check station now** asks the server to check both trains on one [RailRadar station board](https://railradar.in/docs/station-live-board) in the final hour before the scheduled connection. The API key stays on the server. Supported interchange codes are DLI, NDLS, GZB, NZM, SSB, TKJ, SNP, SBB, ANDI, PTNR and DSB. Coverage of individual trains depends on the provider.

The server checks station code, train number, train origin date, service day and scheduled station time. It uses the reported expected arrival for the first leg and retains the scheduled departure for the second, even if the second train is delayed. It checks for cancellations and a departed connection. Board age refers to the response timestamp, not the age of the underlying location signal. A missing, old (20 minutes or more), unmatched or timetable-only board cannot establish an on-time connection. The planner skips backups that the matched board reports as cancelled or departed. The station board may omit trains shortly after arrival. Manual entry and the NTES link remain available.

### Local lookup without AWS

Use Python 3 and Node.js 22 or later. Activate a [RailRadar developer key](https://railradar.in/docs/quickstart). Start the local server from Bash with the key entered at the hidden prompt.

```bash
read -rsp 'RailRadar API key (hidden) ' RAILRADAR_API_KEY
echo
export RAILRADAR_API_KEY
python3 app.py
```

Open http://127.0.0.1:8080/ in the same browser. Local check requests are restricted to this origin or localhost on port 8080. The standalone file and the basic SAM API emulator have no live endpoint. Run `unset RAILRADAR_API_KEY` after stopping the server. Do not put keys in Git or in browser JavaScript.

### Private AWS email watch for a later deployment

This hackathon version supports one active journey and one confirmed inbox per stack. The public web page contains the embedded timetables. Check redistribution terms before hosting it. The private monitor operations require a random watch code. Anyone with that code can view, start or stop the watch. Never share the code or use the RailRadar key as the code.

Before deployment confirm the selected Region under [AWS Settings](https://settings.aws.com/) → View all projects → Overview → Additional Info → Region. This project targets Sydney (`ap-southeast-2`). Review the current plan, credits and spend status under AWS Settings → Billing. Keep local validation separate from the following optional deployment steps.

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

The 400 suburban records include segments of through trains. The loader reconstructs 195 service sequences by joining adjacent records only when the train number and weekday mask match, the shared station is identical, the dwell is 0–10 minutes and the merge does not revisit a station. This is an inference from the snapshot. A gap or a turnback can leave a real service split. Confirm through travel with the operator.

Run the importers only to regenerate the checked-in snapshots from the matching ZIP files. Each checks a pinned SHA-256 digest. Edit transit components in the transit directory. Embed them before building to keep the app standalone.

```sh
python3 transit/import_gtfs.py /path/to/metro-india-metro.zip
python3 transit/import_suburban.py /path/to/suburban-rail.zip
python3 transit/embed.py
```

## Road & Metro

Compare leaving now with leaving later when winter visibility may change along the route. Choose one of four preset commutes in either direction, enter a travel duration, deadline and buffer, and select a personal visibility target. The planner tests starts every 15 minutes plus the last feasible minute. It checks five locations at the time you expect to pass each one.

Pick a departure in the comparison table to test the drive at its planned duration and with 15 or 30 extra minutes. The app shifts each checkpoint time proportionally, rechecks the lowest visibility and flags a late arrival or lost buffer. If the +15 min traffic toggle is on, that increase is already part of the planned duration.

## Try a winter commute

1. Open **Road & Metro** in index.html or the local SAM build. Select **Winter demo**, which uses synthetic hourly data. With the initial Vaishali to IIIT Delhi settings, compare 07:00 against 07:45. The lowest simulated visibility changes from 440 m to 1,000 m near Akshardham. A 07:45 start arrives at 08:35.
2. Add 15 minutes of traffic, then raise the arrival buffer to 60 minutes. The planner shows that no departure fits. Reset to 50 minutes of travel and a 10-minute buffer. Set the target to 2,000 m to see the best available minimum when all options miss the target.
3. Select **Get forecast** in **Road & Metro** to request hourly visibility from [Open-Meteo](https://open-meteo.com/en/docs) for today and the next two days in IST. Copy the planner result or import an .ics reminder for a matching forecast departure. An alarm is requested 15 minutes before the trip. Road reminders are local calendar files.
4. Open **Photo tools** for optional on-device classification and two-frame contrast comparison.

## What the planner knows

Weather data by [Open-Meteo](https://open-meteo.com/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Road & Metro starts with a local winter example. **Get forecast** enables forecast mode. In that mode changing the route requests weather for the new coordinates. A custom Metro selection uses the two endpoint coordinates. Choose **Any Metro stations** to enter a station pair. **Get road route** sends those coordinates to [OSRM](https://project-osrm.org/) for a driving estimate with no live traffic. It samples the resulting road geometry at 25%, 50% and 75% of estimated travel time and requests weather for all five points. The public endpoint may be unavailable. Google Maps directions open only on request and may choose a different route. No photos are sent. It interpolates hourly visibility to each checkpoint time and rounds to 10 metres. Nearby checkpoints may resolve to the same forecast cell. Retrieval time is shown separately from the forecast date. Refresh after one hour. Forecast errors never silently switch to simulated data.

Checkpoints and relative travel times are approximate assumptions. Trip duration is entered manually. The extra 15 minutes is a stress test, not live traffic. Only same-day trips are supported. Missing estimates disqualify a departure. The earliest complete departure matching the target wins. If none qualify, the highest minimum wins, followed by fewer stops below target and earlier departure. Estimates are weather model outputs, not roadside observations, guaranteed visibility or driving advice. Image classification does not modify the forecasts.

Choose **One photo** to estimate the closest Foggy Cityscapes class from one forward-facing daylight street photo. Classification runs on your device. In two-photo mode, **Show contrast map** marks where contrast changed in the 16 × 9 grid. A minus sign marks at least 50% loss. Unmarked areas had too little reference detail for comparison. Neither mode measures visibility in metres or establishes driving safety.

## Local server

Run `python3 app.py` and open http://127.0.0.1:8080/. In the two-photo tool the browser sends only two arrays of brightness standard deviations. The backend keeps regions with reference deviation of at least 12 and reports the median relative change if at least 24 qualify. Negative loss means increased contrast. Check for **Server** in the result. A failed request triggers a labelled local fallback.

## Test and package

For the **sample** release, run the following commands first. The browser suite checks both editions in disposable Firefox profiles at 320, 360, 768 and 1280 pixels. If Firefox is outside PATH, set FIREFOX_BIN to the executable.

```sh
python3 transit/embed.py
python3 release/build.py
node test_release.js
python3 test_ui.py
```

### Full local build

Run `bash run-local.sh --validate` for a local check before deployment. It uses Python 3 with PyYAML, Python 3.12 for the SAM build, Node.js 22 or newer, SAM CLI and cfn-lint. It can use the existing SAM virtual environment in `.aws-sam/fogsense-local/venv`. It installs nothing and does not deploy, start a server or send email.

The command regenerates `FogSense.json`, stages the page and both handlers in a temporary directory, runs the tests below, and lints both templates for Sydney (`ap-southeast-2`). It invokes the built Python handler with sample API Gateway events and compares the built Node.js source byte-for-byte with the bundled monitor before executing its replay. The alert tests simulate the station board, DynamoDB and SNS, including a deliberate outage. The expected “Station board unavailable” warning tests recovery. A local pass does not verify AWS permissions, the cloud Python 3.13 runtime, live station coverage or email delivery.

Use Python 3 with PyYAML for packaging and testing, and Node.js for browser calculations. The offline server requires only the Python standard library. The optional local station lookup uses Node.js.

```sh
python3 -m unittest -v
node test_browser.js
node test_planner.js
node test_transit.js
node test_commute.js
python3 package_demo.py
node test_alerts.js
```

The combined planner tests compare the latest start to a forward search one minute later, check each rail leg against its service date and test 900 schedule boundaries. They also run 858 journeys to and from reference stops, covering every place in the picker.

For optional browser checks, run `python3 test_ui.py` with Firefox installed. Set `FIREFOX_BIN` to a direct Firefox executable if the system launcher cannot use a temporary profile. The test opens a disposable copy at 320, 360, 768 and 1280 pixels with a fixed clock. It blocks live requests and uses forecast fixtures. Checks include train search, a through service, route maps, time filters, the delay slider, switching trains and undo, saved trips, PNG and calendar exports, a failed weather request, traffic, Metro, the contrast map and a dark image upload.

After editing transit components, run `python3 transit/embed.py`. If you deliberately change the alert messages or scenarios, regenerate the replay from the packaged handler, review the changes and recheck the page.

```sh
python3 package_demo.py
node test_alerts.js --record
python3 transit/embed.py
bash run-local.sh --validate
```

## AWS SAM local demo

Run `bash run-local.sh` from this directory on Ubuntu with Python 3.12 and venv. The first run needs internet to install AWS SAM CLI if missing. Only app.py and index.html are staged. A local copy of the SAM template targets Python 3.12 to match this laptop.

With Docker available, SAM emulates API Gateway and Lambda at http://127.0.0.1:3000/ and prints invocation logs. If Docker is inaccessible, the script runs the SAM-built files using Python at http://127.0.0.1:8080/ instead. Use `bash run-local.sh --python` to skip Docker and the runtime image download. In that mode describe SAM as the build tool, with Python serving the app. Verify the Server caption. Stop with Ctrl+C.

This workflow has no deployment step. Run `python3 package_demo.py` to generate the optional `FogSense.json` cloud template locally. Git ignores the generated file.

## Single-photo classifier

The app embeds a regularized linear discriminant analysis model trained on the Foggy Cityscapes archive. The 500 scene IDs each include no fog, medium fog and dense fog. Treat the fog as simulated. The archive provides no independent visibility measurements. Do not assume accuracy on real fog, night scenes or different camera views.

| Split | Scene IDs | Images | Correct | Accuracy |
| --- | --- | ---: | ---: | ---: |
| Train | 001–350 | 1,050 | 1,011 | 96.3% |
| Validation | 351–425 | 225 | 210 | 93.3% |
| Test | 426–500 | 225 | 200 | 88.9% |

Test macro F1 was 0.889. The previous 113-feature classifier scored 192/225 (85.3%) on the same test scenes. A two-threshold dark-pixel baseline fitted on the same training split scored 154/225 (68.4%). The earlier archive.zip used different labels and was excluded. That separate experiment is preserved in Git history at commit `3b00bd7`.

Rows show the true label and columns show the predicted label.

| Test images | No fog | Medium fog | Dense fog |
| --- | ---: | ---: | ---: |
| No fog | 70 | 5 | 0 |
| Medium fog | 8 | 63 | 4 |
| Dense fog | 1 | 7 | 67 |

Each image is sampled at the centres of 128 × 64 cells. The 273 features include the previous 113 dark-channel, saturation and horizontal-edge measurements. The remaining 160 capture texture, brightness and local contrast in 8 × 4 patches across five horizontal bands. The training script checks sampled grids for duplicates and groups similar no-fog thumbnails (correlation above 0.97) across splits. Camera or city independence is not guaranteed. The validation set selects covariance regularization (0.01 here). The test split is reserved for evaluation. See city_metrics.json for the exact partitions and metrics.

The app marks a close call when the two largest discriminant scores differ by no more than the 15th percentile of the validation gaps. On the test split, 26 photos triggered the warning. Of those, 15 had the right top label. This is an uncertainty cue, not a calibrated probability. All 225 test images count in the accuracy above. The app also rejects very dark, overexposed or nearly uniform frames. These checks cannot establish that a photo shows a road.

### Reproduce on Linux

With Python, Pillow and Node.js installed, place the original archive (1).zip in the project folder. Run the commands below from the project root. The preparation step decodes the original PNGs using two workers into a roughly 35 MiB local cache. Training replaces the embedded weights in index.html and writes city_metrics.json. The embedded model also works without the ZIP or cache.

```sh
python3 city_data.py
nice -n 15 taskset -c 0,1 node --max-old-space-size=384 --v8-pool-size=1 train_city.js
node test_browser.js
node test_planner.js
node test_transit.js
node test_commute.js
python3 package_demo.py
node test_alerts.js
```

Use the local build instructions above after retraining. The six local test-photos files cover two held-out scenes. Scene 426 illustrates underestimation and scene 428 shows all three correct labels. These examples were selected for manual testing. The aggregate metrics include every test scene. The local archives, test photos and cache are excluded from Git and the staged SAM build.
