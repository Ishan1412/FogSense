# FogSense guide

Open [index.html](../index.html) for the full planner or [FogSense-sample.html](../demo/FogSense-sample.html) for the demo. Both work offline. The demo uses 15 fictional suburban trains, so train numbers and some arrival times differ. All times are IST.

## Plan a trip

Enter two places, an arrival deadline and a buffer. Try `SNP` for Sonipat or `IIITD` for IIIT Delhi. Choose a network if several stations share a name. Under **Options**, set your walking pace and the longest outdoor walk you want to make between stops.

The planner works backwards from your deadline minus the buffer, then looks for the earliest arrival from that start. If no route fits, it shows the earliest arrival available that day.

- **Delay slider** reruns the search. It shifts suburban arrivals and leaves scheduled departures and Metro timings alone. The delay limit shows how much the current route can absorb without changing your start.
- **Avoid** excludes a train. **See next option** searches again after the first ride has left.
- **Save trip** keeps up to six sets of preferences in this browser. **Save image** includes the backup route. Calendar reminders and images stay fixed when the plan changes.

Walks use 1.3 times the straight-line distance. Verify station entrances, crossings and accessibility. The combined planner handles same-day trips. Use **Fog Mode → Find trains** for overnight rail connections.

## Fog Mode

Choose **Find trains** to compare direct services and routes with one change. Select **Check connection** to load both trains into **My journey**. Enter the expected delay at the interchange, the age of the report and the range of walking times, then select **Apply update**.

In the Old Delhi replay, the first train is due at 08:35 and the connection leaves at 09:20.

| Delay | What happens |
| --- | --- |
| 30 min | Arrival at 09:05 leaves 15 minutes. A 15-minute walk and five minutes for an older report put you at the platform at 09:25. Try the 09:30 train. |
| 45 min | Arrival at 09:20 rules out the booked connection. The next feasible train leaves at 09:50 and reaches Ghaziabad at 10:35. |

The [transfer check](../transit/connections.js) adds five minutes per ten minutes of report age, capped at twenty. It allows five more minutes to board a backup and ranks eligible trains by arrival time. Confirm service and ticket validity with the operator or [NTES](https://enquiry.indianrail.gov.in/mntes/).

**What if the delay grows?** lets you try another delay without editing the report. Switching trains affects the current tab and turns off desktop alerts. Update saved trips, calendar events and email watches separately.

## Road, weather and photos

In **Road & Metro**, choose **Winter demo** and compare Vaishali → IIIT Delhi at 07:00 and 07:45. The lowest simulated visibility along the route rises from 440 m to 1,000 m. Try adding 15 minutes of traffic to see how the arrival buffer changes.

Forecasts use [Open-Meteo](https://open-meteo.com/) and share selected coordinates. Changing routes in forecast mode requests new data. The planner estimates visibility at each checkpoint at the expected passing time. It skips departures with missing readings. Weather never sets a train delay.

**Get road route** shares the endpoints with [OSRM](https://project-osrm.org/). Travel times exclude live traffic. **Photos** runs the [single-image classifier](../model/README.md) locally. With a server, the two-photo tool sends only contrast measurements. Neither tool establishes driving safety.

## Local checks

Run commands from the project root with Python 3, PyYAML and Node.js 22 or later. Edit the [transit components](../transit/) and run `python3 transit/embed.py` to refresh the standalone page. Follow the [sample build instructions](../release/README.md) to regenerate and test the demo.

```sh
python3 -m unittest discover -s tests -v
node tests/test_browser.js
node tests/test_planner.js
node tests/test_transit.js
node tests/test_commute.js
python3 package_demo.py
node tests/test_alerts.js
```

- **Browser tests** · `python3 tests/test_ui.py` checks both editions in Firefox at 320, 360, 768 and 1280 pixels. Set `FIREFOX_BIN` if needed.
- **Full validation** · `bash run-local.sh --validate` runs the Python and Node.js tests, builds both SAM handlers and lints the templates. It also needs Python 3.12, SAM CLI and cfn-lint. It simulates alerts, including a station outage, without deploying or sending email.
- **Local server** · `python3 app.py` serves the full planner at [127.0.0.1:8080](http://127.0.0.1:8080/). To test the SAM build, run `bash run-local.sh` with Python 3.12 and venv. It installs SAM CLI if missing and uses Docker on port 3000 when available. Use `--python` to serve the build on port 8080 without Docker.

## Station lookup

For **My journey → Check station now**, start the local server with a [RailRadar key](https://railradar.in/docs/quickstart). Keep the key out of Git and browser code.

```bash
read -rsp 'RailRadar API key (hidden) ' RAILRADAR_API_KEY
echo
export RAILRADAR_API_KEY
python3 app.py
unset RAILRADAR_API_KEY
```

Open [127.0.0.1:8080](http://127.0.0.1:8080/). During the final hour before a connection, the server checks the [station board](https://railradar.in/docs/station-live-board) against both trains, their service dates and scheduled times. An incomplete or stale board cannot confirm an on-time connection. Manual updates remain available.

## Email watch

The optional private stack supports one journey and one confirmed inbox. The offline release has no email service. The generated template embeds the private timetable, so check redistribution terms before hosting.

1. Confirm Sydney (`ap-southeast-2`) in [AWS Settings](https://settings.aws.com/) → View all projects → Overview → Additional Info → Region. Check the plan and spend status under Billing.
2. Run `python3 package_demo.py` and `node tests/test_alerts.js`. Use the generated `FogSense.json` in CloudFormation. The base template alone omits the monitor.
3. Set `AlertEmail`, `RailRadarKey` and a separate random `WatchCode` of 24–100 letters, digits, hyphens or underscores. Anyone with the code can manage the watch. Administrators with Lambda configuration access can read the secrets.
4. Confirm the SNS subscription, open the stack’s `DemoURL` and choose **My journey → Start email watch** for a connection in the next 48 hours.

EventBridge triggers a check every five minutes. Lambda reads the watch from DynamoDB, polls RailRadar during the last hour and sends changes through SNS. **Stop email watch** clears the journey. The schedule and endpoint can still incur charges. Delete the stack when finished and check for retained logs and uploads.

## Timetables

The full planner uses two [India GTFS snapshots](https://github.com/reclaimchennai/India_GTFS/tree/main/delhi). Their common date range is 7 December 2026 through 4 December 2027. Neither includes live running status or holiday exceptions.

- **Suburban rail** · The [snapshot](../transit/suburban.json) covers 140 stations. The importer reads 400 records. The planner joins matching segments into 195 services using train number, operating days, station order and a dwell of up to ten minutes. The catalog does not specify redistribution terms. Keep the full feed private.
- **Metro and Namo Bharat** · The [288-station graph](../transit/network.json) is available under [ODbL](https://opendatacommons.org/licenses/odbl/1-0/), © OpenStreetMap contributors and India Metro.

Only run the importers to rebuild the snapshots. Each verifies the archive’s SHA-256 digest.

```sh
python3 transit/import_gtfs.py /path/to/metro-india-metro.zip
python3 transit/import_suburban.py /path/to/suburban-rail.zip
python3 transit/embed.py
```
