# FogSense

**A winter commute planner for Delhi NCR**  
Ishan Agrawal · IIIT Delhi · AWS Winter Hacks 2026

I started with a question about getting to a 10 a.m. class. If my train is running 15 minutes late, can I still leave at the usual time? On the example trip from Sonipat to IIIT Delhi, I can. At 17 minutes late, I still can. At 18, I need to be at the station **18 minutes earlier**.

FogSense works backwards from the time I need to arrive. It includes the walk between stations, the wait for the next Metro and the last walk to campus.

[Try the sample](demo/FogSense-sample.html) · [Read the writeup](demo/submission.md) · [See the AWS results](demo/aws-check.json)

![FogSense planning a trip from Sonipat to campus with a 15-minute delay](docs/planner.png)

## Try it in a minute

Download [FogSense-sample.html](demo/FogSense-sample.html) and open it in a browser. No installation or sign-in is needed. The F-series trains and delays are fictional. All times are IST.

1. Keep **Sonipat → IIIT Delhi**, the 10:00 deadline and the ten-minute buffer.
2. Move the delay slider from **17** to **18**. The recommended train changes from F102 to F101.
3. Choose **Compare starts** to check seven scenarios. Choose **Save image** to keep the route and its backup on your phone.

| Train delay | Reach Sonipat station by | Train | Arrive at campus |
| --- | --- | --- | --- |
| 15 min | 07:00 | F102 | 09:48 |
| 17 min | 07:00 | F102 | 09:50 |
| 18 min | 06:42 | F101 | 09:34 |
| 30 min | 06:42 | F101 | 09:46 |

An extra minute of delay can lead to an earlier arrival because the planner switches trains. The slider changes suburban arrival times. Metro services keep their own timetable.

## Already on the train?

In **Fog Mode**, try the Old Delhi connection at **30 min late** and then **45 min late**. The estimate accounts for how long it might take to change platforms and how old the last report is.

At 45 minutes late, even the first backup is gone. The 09:50 train reaches Ghaziabad at 10:35. The Metro takes until 11:05 once both walks are included. In this example, it’s worth waiting.

## Where AWS fits

I deployed the sample in Sydney using Amazon API Gateway and AWS Lambda. The **Check on AWS** button sent trip settings to `POST /plan`. A Node.js function ran the same search as the browser for seven delays between zero and thirty minutes.

[The recorded response](demo/aws-check.json) contains the request and all seven results. The [release test](tests/test_release.js) runs the handler locally and compares its answers with that recording. I removed the cloud resources after testing. The downloadable version runs the comparison on the device.

## Work on the project

Open [index.html](index.html) for the full local planner. Its suburban timetable differs from the example and is for private use. Weather checks send selected coordinates to Open-Meteo on request. Verify services with the operator before travelling.

Rebuild and test the sample from the project root with Python 3, PyYAML and Node.js 22 or later.

```sh
python3 transit/embed.py
python3 release/build.py
node tests/test_release.js
```

Run `python3 tests/test_ui.py` with Firefox for both browser suites. Run `bash run-local.sh --validate` for the local AWS SAM builds, simulated alerts and template checks. Neither command deploys resources.

| Path | What’s there |
| --- | --- |
| [transit/](transit/) | Routing, transfer checks, timetable snapshots and the browser interface |
| [release/](release/) | Sample timetable, Lambda handler and build instructions |
| [tests/](tests/) | Routing, browser, API and alert tests |
| [model/](model/) | Optional photo classifier, training scripts and evaluation |
| [docs/guide.md](docs/guide.md) | Setup, data sources, assumptions and private alert configuration |

## Credits

Metro data comes from [India GTFS](https://github.com/reclaimchennai/India_GTFS/tree/main/delhi), © OpenStreetMap contributors and India Metro under [ODbL](https://opendatacommons.org/licenses/odbl/1-0/). The sample provides a **Metro data** download. The suburban services in the sample are fictional. Weather comes from [Open-Meteo](https://open-meteo.com/) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Road routes use [OSRM](https://project-osrm.org/) and [OpenStreetMap](https://www.openstreetmap.org/copyright). The optional photo experiment uses Foggy Cityscapes.

I used ChatGPT and OpenAI Codex for implementation, testing, documentation and demo preparation.
