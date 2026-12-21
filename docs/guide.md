# FogSense guide

Open [FogSense-sample.html](../demo/FogSense-sample.html) for the demo. The developer page ([index.html](../index.html)) uses the same 15 fictional suburban trains. Both work offline. All times are IST.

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
- **Local server** · `python3 app.py` serves the root page at [127.0.0.1:8080](http://127.0.0.1:8080/). To test the SAM build, run `bash run-local.sh` with Python 3.12 and venv. It installs SAM CLI if missing and uses Docker on port 3000 when available. Use `--python` to serve the build on port 8080 without Docker.

## Station lookup and email watch

The public example uses fictional train numbers, so live station checks and email watches are hidden. Try **Fog Mode** to replay a delay or enter your own update. The replay sends no email.

The [monitor](../alerts.js) checks the train number, service date, stop and scheduled time before using a station report. The [alert tests](../tests/test_alerts.js) simulate station boards, scheduled checks, storage and email delivery. They cover a tight connection, a missed train, a station outage and recovery. No credentials are needed.

## Timetables

The combined planner covers 7 December 2026 through 4 December 2027. It uses scheduled times and simulated delays.

- **Suburban rail** · The [sample](../transit/suburban.json) contains 15 fictional trains serving six stations.
- **Metro and Namo Bharat** · The [288-station graph](../transit/network.json) comes from [India GTFS](https://github.com/reclaimchennai/India_GTFS/tree/main/delhi), © OpenStreetMap contributors and India Metro under [ODbL](https://opendatacommons.org/licenses/odbl/1-0/).

The timetable importers are optional. Running the suburban importer replaces the fictional data used by the demo tests. Keep any privately sourced timetable out of public builds.
