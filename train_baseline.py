"""Fit two ordered cutoffs to the darkest 1% of sampled road image pixels."""
from io import BytesIO
from pathlib import Path
from statistics import correlation
from zipfile import ZipFile
import json
import time

from PIL import Image

ROOT = Path(__file__).resolve().parent
LABELS = ('low', 'moderate', 'high')


def cool():
    sensors = list(Path('/sys/class/thermal').glob('thermal_zone*/temp'))
    if sensors and max(int(p.read_text()) for p in sensors) >= 75000:
        while max(int(p.read_text()) for p in sensors) >= 65000:
            time.sleep(5)


def feature(im):
    pixels = im.load()
    xs = [(2*i+1)*im.width//256 for i in range(128)]
    ys = [(2*i+1)*im.height//256 for i in range(128)]
    return sorted(min(pixels[x,y]) for y in ys for x in xs)[163]


def fit(rows):
    counts = [[0]*256 for _ in LABELS]
    for score, label in rows:
        counts[label][score] += 1
    for hist in counts:
        for i in range(1,256):
            hist[i] += hist[i-1]
    a,b,c = counts
    def correct(pair):
        x,y = pair
        return a[x]+b[y]-b[x]+c[-1]-c[y]
    values = sorted(set(score for score,_ in rows))
    candidates = [(int((u+v)/2),int((w+z)/2)) for u,v in zip(values,values[1:])
                  for w,z in zip(values,values[1:]) if u<w]
    return max(candidates,key=correct)


def train():
    rows, thumbs = {}, {}
    with ZipFile(ROOT/'archive.zip') as archive:
        for i in range(1,101):
            cool()
            rows[i] = []
            for label,name in enumerate(LABELS):
                with Image.open(BytesIO(archive.read(f'{name}_fog/FOG ({i}).jpg'))) as im:
                    im = im.convert('RGB')
                    rows[i].append((feature(im), label))
                    if label == 0:
                        thumbs[i] = list(im.convert('L').resize((16,16)).tobytes())
    # Keep adjacent sequences together. Merge highly correlated candidates
    # into the later partition before fitting to avoid near-duplicate leakage.
    split = {i: int(i>71)+int(i>85) for i in rows}
    links = [(i,j) for i in rows for j in rows if i<j and correlation(thumbs[i],thumbs[j])>.80]
    while any(split[i]!=split[j] for i,j in links):
        for i,j in links:
            split[i]=split[j]=max(split[i],split[j])
    sets = [[i for i in rows if split[i]==k] for k in range(3)]
    assert all(sets)
    cutoffs = fit([r for i in sets[0] for r in rows[i]])
    report = {'cutoffs':cutoffs, 'labels':LABELS}
    for name,ids in zip(['train','validation','test'],sets):
        matrix = [[0]*3 for _ in LABELS]
        for i in ids:
            for score, label in rows[i]:
                matrix[label][sum(score>t for t in cutoffs)] += 1
        correct = sum(matrix[i][i] for i in range(3))
        report[name] = dict(ids=ids,confusion=matrix,correct=correct,total=3*len(ids))
        print(name,correct,3*len(ids),matrix)
    print(cutoffs)
    (ROOT/'baseline.json').write_text(json.dumps(report,indent=2)+'\n')


if __name__ == '__main__':
    train()
