# FogSense · When should I leave?

**Ishan Agrawal · IIIT Delhi · Solo project · AWS Winter Hacks**

FogSense helps Delhi NCR commuters choose when to leave on a foggy morning and what to do if they miss a connection. It puts train times, Metro transfers, walks and a personal arrival buffer into one plan.

## How one minute changes my morning

Suppose I have a 10 a.m. class at IIIT Delhi. I’m starting at Sonipat station and want ten minutes to spare. A delay of seventeen minutes means I can still start at 07:00 and reach campus at 09:50. At eighteen minutes, the same plan loses my buffer. Now I need to be at the station by **06:42**.

That’s the problem I wanted to solve. A delay is a number. As a commuter I need to know whether I can still catch my usual train.

## Before leaving and on board

**Plan trip** works backwards from the arrival deadline, then checks the route forwards. I can change my walking pace, exclude a train or move the delay slider by a single minute. I can save the full journey and a backup as a phone image before reception drops.

**Fog Mode** helps once I’m travelling. In the Old Delhi example my train is due at 09:05 and the next one leaves at 09:20. The report is twelve minutes old. With a fifteen-minute walk and five minutes of extra allowance for the old report, I might reach the platform at 09:25. When the delay grows, even the 09:30 backup drops out. The next train reaches Ghaziabad at 10:35. The Metro plus two walks would get me there at 11:05. In this scenario, waiting saves **30 minutes**.

## Where AWS fits

I deployed a Node.js function on AWS Lambda behind a Regional Amazon API Gateway endpoint in Sydney. It served the sample app and accepted the trip settings at `POST /plan`. One request ran the same JavaScript route search seven times, from zero to thirty minutes of delay. I checked the answers against the browser and verified the AWS button on the deployed page. The video replays that recorded response. The deployment was removed after recording to conserve credits.

The downloadable example runs the search locally. AWS SAM CLI also builds and tests the separate private web and alert handlers. Email alerts in the example are simulated.

## Try the decision

Open [the standalone example](FogSense-sample.html) in a browser. Set the delay to **17**, then **18**. Choose **Compare starts** to explore all seven results. In **Fog Mode**, switch from **30 min late** to **45 min late** and compare the alternatives.

The F-series trains and delays are fictional. Metro times use a timetable snapshot. Walks and report-age allowances are estimates. Real travellers should verify departures with the operator. FogSense does not predict delays or track live trains.

[Project repository](https://github.com/Ishan1412/FogSense) · [Recorded AWS results](aws-check.json) · [Metro data source](https://github.com/reclaimchennai/India_GTFS/tree/main/delhi) · © OpenStreetMap contributors and India Metro, [ODbL](https://opendatacommons.org/licenses/odbl/1-0/)
