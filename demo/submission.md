# FogSense

**Ishan Agrawal · IIIT Delhi · AWS Winter Hacks**

I wanted to know how late a train could be before I’d have to leave earlier for class. In my Sonipat to IIIT Delhi example, a 17-minute delay still lets me start at 07:00 and arrive ten minutes before class. At 18 minutes, I need to be at the station by 06:42.

FogSense works backwards from the arrival time and includes the walks and Metro changes. Once I’m on board, Fog Mode checks how much time I have to change platforms, accounts for the age of the latest report and compares the next train with the Metro. I can save the route and a backup as one image.

I deployed the sample on AWS Lambda behind Amazon API Gateway in Sydney. One request checked seven possible delays. I verified the results against the browser and removed the deployment after recording. The offline version runs the same search.

The demo uses fictional suburban trains and simulated delays. Metro data comes from India GTFS, © OpenStreetMap contributors and India Metro under ODbL.

I used ChatGPT and OpenAI Codex for coding, tests, documentation and demo preparation.
