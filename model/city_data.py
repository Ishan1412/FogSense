"""Stream Foggy Cityscapes into a local, disposable, fixed-grid sample cache."""
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
from io import BytesIO
from pathlib import Path
from zipfile import ZipFile
import os
import resource
import time

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
LABELS = ('No_Fog', 'Medium_Fog', 'Dense_Fog')
CACHE = ROOT / '.fog-cache'
GRID = (128, 64)
SIZE = 128*64*3


def limit():
    _, hard = resource.getrlimit(resource.RLIMIT_AS)
    resource.setrlimit(resource.RLIMIT_AS, (min(1900*1024**2, hard) if hard>0 else 1900*1024**2, hard))
    os.nice(12)


def cool():
    sensors = list(Path('/sys/class/thermal').glob('thermal_zone*/temp'))
    def temperature():
        readings = []
        for sensor in sensors:
            try:
                readings.append(int(sensor.read_text()))
            except (OSError, ValueError):
                pass
        return max(readings,default=0)/1000
    current = temperature()
    if current >= 75:
        print('Cooling down',current,flush=True)
        while temperature() >= 65:
            time.sleep(5)
    return current


def sample(archive, name):
    with Image.open(BytesIO(archive.read(name))) as im:
        if im.size != (2048,1024) or im.mode != 'RGB':
            raise ValueError(f'Unexpected image: {name}')
        return im.resize(GRID, Image.Resampling.NEAREST).tobytes()


def prepare():
    path = next((ROOT/n for n in ('archive (1).zip','archive(1).zip') if (ROOT/n).exists()),None)
    if path is None:
        raise FileNotFoundError('Place archive (1).zip in the project root')
    CACHE.mkdir(exist_ok=True)
    with ZipFile(path) as archive, ThreadPoolExecutor(max_workers=2) as pool:
        names = [f'Foggy_Cityscapes/{label}/{i:03}.png' for label in LABELS for i in range(1,501)]
        if sorted(archive.namelist())!=sorted(names):
            raise ValueError('Expected 500 matching IDs in each of three folders')
        key = sha256(str([(n,archive.getinfo(n).CRC) for n in names]).encode()).hexdigest()
        target = CACHE/(key+'.rgb')
        if target.exists() and target.stat().st_size==len(names)*SIZE:
            return target
        temp = target.with_suffix('.part')
        start = temp.stat().st_size//SIZE if temp.exists() else 0
        with temp.open('ab') as out:
            out.truncate(start*SIZE)
            for i in range(start,len(names),2):
                t = cool()
                for data in pool.map(lambda n: sample(archive,n),names[i:i+2]):
                    out.write(data)
                if (i+2)%100==0:
                    print(i+2,'images,',t,'C',flush=True)
        temp.replace(target)
        return target


if __name__=='__main__':
    limit()
    print(prepare())
