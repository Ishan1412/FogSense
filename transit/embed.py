"""Update offline rail components in the standalone app, retaining trained weights."""
from pathlib import Path

HERE=Path(__file__).resolve().parent

def embed():
    file=HERE.parent/'index.html'
    page=file.read_text()
    for name in ['theme.css','masthead.html','metro.css','network.json','router.js','road.js','ui.js','panel.html','trips.html','fog.html','fog.css','suburban.json','connections.js','watch.js']:
        start,end=(('/* '+name+' */','/* end '+name+' */') if name.endswith(('.css','.js'))
                   else ('<!-- '+name+' -->','<!-- end '+name+' -->'))
        left,tail=page.split(start)
        _,right=tail.split(end)
        data=(HERE/name).read_text().strip()
        if name in ('network.json','suburban.json'):
            data='<script type="application/json" id="ncr-data">'+data.replace('<',r'\u003c')+'</script>'
            if name=='suburban.json':
                data=data.replace('ncr-data','nr-data')
        page=left+start+'\n'+data+'\n'+end+right
    file.write_text(page)

if __name__=='__main__':
    embed()
