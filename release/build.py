"""Generate a self-contained sample release, independent of the full rail feed."""
import base64
import gzip
import json
from pathlib import Path
import yaml

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
DEST = ROOT / 'dist'
SRC = ROOT / 'transit'


def build():
    (DEST / 'function').mkdir(parents=True, exist_ok=True)
    page = (ROOT / 'index.html').read_text()
    feed = json.loads((HERE / 'sample.json').read_text())
    assert feed['sample'] and all(t[0].startswith('F') for t in feed['trips'])
    # Replace complete JSON islands. Only the synthetic timetable reaches this build.
    def replace_data(s, key, data):
        left, rest = s.split('id="' + key + '">')
        right = rest.split('</script>', 1)[1]
        return left + 'id="' + key + '">' + json.dumps(data, separators=(',', ':'), ensure_ascii=False).replace('<', r'\u003c') + '</script>' + right
    page = replace_data(page, 'nr-data', feed)
    replay = (SRC / 'replay.json').read_text()
    for real, sample in [('64002','F102'),('64406','F201'),('64903','F202'),('64404','F203')]:
        replay = replay.replace(real, sample)
    page = replace_data(page, 'replay-data', json.loads(replay))
    page = page.replace('</header>', '''</header>
<div class="sampleNotice"><b>Winter demo</b> · F-series trains and delays are fictional. Check official times before travel. · <a href="metro" target="_blank" rel="noopener">Metro data (ODbL)</a></div>''')
    page = page.replace('Community timetables for', 'Sample rail services and Metro schedule for')
    page = page.replace('4 December 2026 to 4 December 2027','7 December 2026 to 4 December 2027')
    page = page.replace('fogsense.saved.v1','fogsense.example.saved.v1').replace('fogsense.commute.v1','fogsense.example.commute.v1')
    page = page.replace('Replayed from a local test of the AWS Lambda handler. No email is sent.', 'Illustration based on a local AWS Lambda test. No email is sent.')
    page = page.replace('India GTFS / Northern Railway suburban timetable</a> · 4 Dec 2026', 'Metro data source</a> · Fictional rail timetable · 7 Dec 2026')
    page = page.replace('Saved trips and email watches stay unchanged.', 'Saved trips stay unchanged.')
    page = page.replace('href="metro"', 'href="/demo/metro"')
    assert (SRC / 'suburban.json').read_text().strip() not in page
    assert '64002-430' not in page and '64406-560' not in page
    (DEST / 'index.html').write_text(page)
    # Distribution copy for opening directly from disk after the demo is retired.
    # Reuse the embedded ODbL graph to keep the data link useful offline.
    download = """<script>
    ;(()=>{
      const a=document.querySelector('a[href="/demo/metro"]')
      a.href=URL.createObjectURL(new Blob([document.getElementById('ncr-data').textContent],{type:'application/json'}))
      a.download='FogSense-Metro-ODbL.json'
      a.removeAttribute('target')
    })()
    </script>"""
    (ROOT/'demo').mkdir(exist_ok=True)
    (ROOT/'demo'/'FogSense-sample.html').write_text(page.replace('</body>',download+'</body>'))
    packed = base64.b64encode(gzip.compress(page.encode(),mtime=0)).decode()
    # A single-file function for the public CloudFormation stack. Same JS implementations
    # as in the standalone page. No eval() at runtime.
    prefix = "'use strict'\nconst page=require('node:zlib').gunzipSync(Buffer.from('"
    rest = "','base64')).toString('utf8')\n"
    for filename in ['connections.js','router.js','commute.js','resilience.js']:
        rest += (SRC/filename).read_text().split("if(typeof module!==")[0]+'\n'
    rest += page[page.index('function offline('):page.index('function contrastRegions(')]
    rest += (HERE/'handler.js').read_text()
    (DEST/'function/index.js').write_text(prefix+packed+rest)
    template = yaml.safe_load((HERE/'template.yaml').read_text())
    web = template['Resources']['Web']['Properties']
    # Bound each parameter below 4 KiB. Only compressed public page data is
    # passed this way, so the direct CloudFormation API needs no S3 staging.
    pieces = {'Page%03d' % (i//3800): packed[i:i+3800] for i in range(0,len(packed),3800)}
    template['Parameters'] = {k:{'Type':'String'} for k in pieces}
    web['Code']['ZipFile'] = {'Fn::Join':['',[prefix,*[{'Ref':k} for k in pieces],rest]]}
    body=json.dumps(template,separators=(',',':'))
    assert len(body.encode())<51200 and len(pieces)<200
    (DEST/'stack.json').write_text(body)
    (DEST/'parameters.json').write_text(json.dumps([{'ParameterKey':k,'ParameterValue':v} for k,v in pieces.items()]))
    print('Public sample',len(feed['trips']),'trains.',len(body.encode()),'template bytes and',len(pieces),'page parameters.')

if __name__=='__main__':
    build()
