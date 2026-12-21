# FogSense

**A winter commute planner for Delhi NCR**  
Ishan Agrawal · IIIT Delhi · AWS Winter Hacks 2026

How late can my train run before I need to leave earlier for class? FogSense works backwards from when I need to arrive, including the walks between stations and the wait for the Metro.

## Try the example

Open [FogSense-sample.html](demo/FogSense-sample.html) on GitHub, select **Download raw file** and open the saved file in a browser. It runs offline. Suburban trains and delays are fictional. All times are IST.

Leave the **Sonipat → IIIT Delhi** example set to a 10:00 class with a ten-minute buffer. Move the delay slider from **17 to 18 minutes**.

| Delay | Reach Sonipat station by | Train | Arrive at IIIT Delhi |
| --- | --- | --- | --- |
| 17 min | 07:00 | F102 | 09:50 |
| 18 min | 06:42 | F101 | 09:34 |

At 18 minutes, F102 would leave less than ten minutes before class. FogSense switches to F101, so you need to reach the station **18 minutes earlier**.

Already on board? **Fog Mode** checks whether you can make a connection and compares the next train with the Metro. **Road & Metro** lets you compare visibility along a route at different departure times.

## How I tested it

**Compare starts** checks seven delays on your device. In the recorded demo, Amazon API Gateway sent the same trip to AWS Lambda in Sydney. I removed the deployment after testing. The [release test](tests/test_release.js) compares all seven results with the [recorded response](demo/aws-check.json).

To reproduce the comparison locally, use Python 3 with PyYAML and Node.js 22 or later.

```sh
python3 release/build.py
node tests/test_release.js
```

[Setup and tests](docs/guide.md) · [Sample build](release/README.md) · [Photo classifier](model/README.md) · [Hackathon writeup](demo/submission.md)

## Credits

Metro data comes from [India GTFS](https://github.com/reclaimchennai/India_GTFS/tree/main/delhi), © OpenStreetMap contributors and India Metro under [ODbL](https://opendatacommons.org/licenses/odbl/1-0/). Use **Metro data** in the sample to download the graph. Forecasts come from [Open-Meteo](https://open-meteo.com/) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Road routes use [OSRM](https://project-osrm.org/) and [OpenStreetMap](https://www.openstreetmap.org/copyright). The photo classifier uses Foggy Cityscapes.

I used ChatGPT and OpenAI Codex for development, tests, documentation and demo preparation. I also used Dot for repository cleanup.
