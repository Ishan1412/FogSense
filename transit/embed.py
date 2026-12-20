"""Update offline rail components in the standalone app, retaining trained weights."""
from pathlib import Path

HERE=Path(__file__).resolve().parent

def embed():
    file=HERE.parent/'index.html'
    page=file.read_text()
    for name in ['theme.css','masthead.html','metro.css','network.json','router.js','road.js','ui.js','panel.html','trips.html','fog.html','fog.css','finder.css','replay.json','suburban.json','connections.js','finder.js','discovery.js','watch.js',
                 'commute.css','commute.html','commute.js','trip-map.js','trip-card.js','trip-tools.js','resilience.js','trip-ui.js']:
        start,end=(('/* '+name+' */','/* end '+name+' */') if name.endswith(('.css','.js'))
                   else ('<!-- '+name+' -->','<!-- end '+name+' -->'))
        left,tail=page.split(start)
        _,right=tail.split(end)
        data=(HERE/name).read_text().strip()
        if name.endswith('.css') and '<div' in data:
            raise ValueError(f'Unexpected HTML in {name}')
        if name.endswith('.json'):
            data='<script type="application/json" id="ncr-data">'+data.replace('<',r'\u003c')+'</script>'
            if name=='replay.json':
                data=data.replace('ncr-data','replay-data')
            if name=='suburban.json':
                data=data.replace('ncr-data','nr-data')
        page=left+start+'\n'+data+'\n'+end+right
    file.write_text(page)

if __name__=='__main__':
    embed()
