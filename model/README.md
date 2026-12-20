# Photo classifier

FogSense classifies a daylight street photo as **no fog**, **medium fog** or **dense fog** in the browser. Foggy Cityscapes simulates fog, so the test results say little about night scenes or real-world visibility. The model cannot measure distance in metres or tell you whether it is safe to drive.

Each of the 500 scenes has three versions, one per class. All versions of a scene stay in the same split.

| Split | Scene IDs | Correct | Accuracy |
| --- | --- | ---: | ---: |
| Training | 001–350 | 1,011 / 1,050 | 96.3% |
| Validation | 351–425 | 210 / 225 | 93.3% |
| Test | 426–500 | 200 / 225 | 88.9% |

The model uses regularized linear discriminant analysis on 273 features from a 128 × 64 grid. Validation determines the regularization and the threshold for a close call. All 225 test images count toward the reported accuracy, including 26 close calls. Test macro F1 was 0.889. See [city_metrics.json](city_metrics.json) for the confusion matrices, baselines and split details.

## Retrain on Linux

The app already includes the weights. To retrain, install Python 3 with Pillow and Node.js, place the Foggy Cityscapes archive named `archive (1).zip` in the project root and run these commands there.

```sh
python3 model/city_data.py
nice -n 15 taskset -c 0,1 node --max-old-space-size=384 --v8-pool-size=1 model/train_city.js
node tests/test_browser.js
```

Training updates [index.html](../index.html) and the metrics file. With the local cache present, the test checks the embedded model against every held-out image. [Rebuild the sample](../release/README.md) to include the new weights.
