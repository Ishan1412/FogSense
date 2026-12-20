# Single-photo classifier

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

Each image is sampled at the centres of 128 × 64 cells. The 273 features include the previous 113 dark-channel, saturation and horizontal-edge measurements. The remaining 160 capture texture, brightness and local contrast in 8 × 4 patches across five horizontal bands. The training script checks sampled grids for duplicates and groups similar no-fog thumbnails (correlation above 0.97) across splits. Camera or city independence is not guaranteed. The validation set selects covariance regularization (0.01 here). The test split is reserved for evaluation. See model/city_metrics.json for the exact partitions and metrics.

The app marks a close call when the two largest discriminant scores differ by no more than the 15th percentile of the validation gaps. On the test split, 26 photos triggered the warning. Of those, 15 had the right top label. This is an uncertainty cue, not a calibrated probability. All 225 test images count in the accuracy above. The app also rejects very dark, overexposed or nearly uniform frames. These checks cannot establish that a photo shows a road.

## Reproduce on Linux

With Python, Pillow and Node.js installed, place the original archive (1).zip in the project folder. Run the commands below from the project root. The preparation step decodes the original PNGs using two workers into a roughly 35 MiB local cache. Training replaces the embedded weights in index.html and writes model/city_metrics.json. The embedded model also works without the ZIP or cache.

```sh
python3 model/city_data.py
nice -n 15 taskset -c 0,1 node --max-old-space-size=384 --v8-pool-size=1 model/train_city.js
node tests/test_browser.js
node tests/test_planner.js
node tests/test_transit.js
node tests/test_commute.js
python3 package_demo.py
node tests/test_alerts.js
```

Use the local build instructions above after retraining. When present, the six local test-photos files cover two held-out scenes. Scene 426 illustrates underestimation and scene 428 shows all three correct labels. These examples were selected for manual testing. The aggregate metrics include every test scene. The local archives, test photos and cache are excluded from Git and the staged SAM build.
