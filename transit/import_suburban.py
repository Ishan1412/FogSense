"""Convert the Dec 4 India GTFS NCR suburban snapshot to ordered stop times."""
import csv, hashlib, io, json, sys
from pathlib import Path
from zipfile import ZipFile
from collections import defaultdict

def minutes(t):
    h,m,s=map(int,t.split(':'))
    assert s==0
    return h*60+m

def build(source):
    if hashlib.sha256(source.read_bytes()).hexdigest()!='481e16f714e20ff0540d7b31b9bbdf65cd2396a1c22870b138a6336ed1f31731':
        raise ValueError('Revalidate calendar, trips and transfers before changing feed version')
    with ZipFile(source) as z:
        def read(name):
            return list(csv.DictReader(io.StringIO(z.read(name+'.txt').decode())))
        stops={s['stop_id']:[s['stop_name'],float(s['stop_lat']),float(s['stop_lon'])] for s in read('stops')}
        seq=defaultdict(list)
        for row in read('stop_times'):
            seq[row['trip_id']].append((int(row['stop_sequence']),row['stop_id'],minutes(row['arrival_time']),minutes(row['departure_time'])))
        trips=[]
        for t in read('trips'):
            times=[s[1:] for s in sorted(seq[t['trip_id']])]
            if not all(0<=s[1]<=s[2]<2880 for s in times):raise ValueError(t)
            assert t['service_id'].startswith('D') and t['trip_short_name'].isdigit()
            trips.append([t['trip_short_name'],t['service_id'][1:],times])
        return dict(stops=stops,trips=trips,start='2026-12-04',end='2027-12-04')

if __name__=='__main__':
    d=build(Path(sys.argv[1]))
    print(len(d['stops']),len(d['trips']))
    Path(__file__).with_name('suburban.json').write_text(json.dumps(d,separators=(',',':'),ensure_ascii=False)+'\n')
