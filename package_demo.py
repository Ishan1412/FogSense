"""Generate a self-contained SAM template for CloudFormation console upload."""
import base64
import zlib
import json
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parent


def build():
    template = yaml.safe_load((ROOT / 'template.yaml').read_text())
    props = template['Resources']['FogSense']['Properties']
    del props['CodeUri']
    props['Handler'] = 'index.handler'
    source = (ROOT / 'app.py').read_text()
    page = (ROOT / 'index.html').read_text()
    packed = base64.b64encode(zlib.compress(page.encode(),9)).decode('ascii')
    props['InlineCode'] = source + f'\n\ndef home():\n    import base64, zlib\n    return zlib.decompress(base64.b64decode({packed!r})).decode()\n' 
    return template


if __name__ == '__main__':
    target = ROOT / 'FogSense.json'
    target.write_text(json.dumps(build(), indent=2, ensure_ascii=False))
    print(target, target.stat().st_size, 'bytes')
