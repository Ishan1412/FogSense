# FogSense

**Ishan Agrawal · IIIT Delhi · AWS Winter Hacks 2026**

How can one extra minute of train delay cost me 18 minutes of sleep? For a 10 am class at IIIT Delhi, I want to arrive by 9:50. In my Sonipat example, a 17-minute delay means I can reach the station at 7:00. At 18 minutes, I need an earlier train and have to be there by 6:42.

I built FogSense to work backwards from when I need to arrive, including walks and Metro changes. Once I’m on board, Fog Mode checks whether I can still make a connection. In the Old Delhi example, waiting for the next train gets me to Ghaziabad 30 minutes sooner than taking the Metro.

I sent one trip through Amazon API Gateway to AWS Lambda in Sydney. It checked seven delays. All seven results matched the offline planner. I removed the deployment after recording.

The demo uses fictional suburban trains and simulated delays. Metro data via [India GTFS](https://github.com/reclaimchennai/India_GTFS/tree/main/delhi), © OpenStreetMap contributors and India Metro ([ODbL](https://opendatacommons.org/licenses/odbl/1-0/)).

I used ChatGPT and OpenAI Codex for code, testing and the demo, and Dot for repo cleanup.
