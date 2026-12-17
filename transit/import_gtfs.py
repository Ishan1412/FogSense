"""Build the offline ODbL station graph from a verified India Metro GTFS release."""
from collections import defaultdict
import csv, hashlib, io, json, sys
from pathlib import Path
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parent
SHA = '80ae0c4905e4f06c6ee1e61cb3583eca6c1811d6ddfef63e12c854efa15c76e3'


def seconds(t):
    h, m, s = map(int, t.split(':'))
    return h*3600+m*60+s


def convert(source):
    if hashlib.sha256(source.read_bytes()).hexdigest() != SHA:
        raise ValueError('Expected the 2026-12-07 release. Review the schema and calendar before updating.')
    with ZipFile(source) as z:
        def table(name):
            return list(csv.DictReader(io.StringIO(z.read(name+'.txt').decode('utf-8-sig'))))
        stations, platforms, walks, patterns = {}, {}, {}, {}
        stops = {s['stop_id']:s for s in table('stops')}
        routes = {r['route_id']:[r['route_long_name'], r['route_color']] for r in table('routes')}
        times = defaultdict(list)
        for row in table('stop_times'):
            assert row['arrival_time']==row['departure_time']
            station = row['stop_id']
            place = stops[station]['parent_station'] or station
            st = stops[place]
            stations[place] = [st['stop_name'], float(st['stop_lat']), float(st['stop_lon'])]
            pid = platforms.setdefault(station,len(platforms))
            times[row['trip_id']].append((int(row['stop_sequence']),pid,seconds(row['arrival_time'])))
        for k,extra in [('madhuban_chowk:red','Red'),('new_ashok_nagar:rrts','RRTS'),('punjabi_bagh_west:green','Green')]:
            stations[k][0]+=' ('+extra+')'
        assert len({s[0] for s in stations.values()})==len(stations)
        for edge in table('transfers'):
            assert edge['transfer_type']=='2'
            walks.setdefault(platforms[edge['from_stop_id']],[]).append([platforms[edge['to_stop_id']],int(edge['min_transfer_time'])])
        frequency = {f['trip_id']:f for f in table('frequencies')}
        for trip in table('trips'):
            key = trip['trip_id']
            rows=sorted(times[key])
            start=rows[0][2]
            seq=tuple((platform,t-start) for _,platform,t in rows)
            assert all(a[1]<=b[1] for a,b in zip(seq,seq[1:]))
            schedule=patterns.setdefault((trip['route_id'],seq),[[],[],[]])
            day=schedule[['MF','SA','SU'].index(trip['service_id'])]
            if key in frequency:
                f=frequency[key]
                assert f['exact_times']=='0' and start==seconds(f['start_time'])
                day.append([start,seconds(f['end_time']),int(f['headway_secs'])])
            else:
                day.append([start])
        lines=[[r,seq,[sorted(d) for d in days]] for (r,seq),days in patterns.items()]
        places=[stops[s]['parent_station'] or s for s in platforms]
        return dict(version='2026-12-07',expires='2027-12-07',stations=stations,places=places,
                    routes=routes,walks=walks,lines=lines)


if __name__=='__main__':
    graph=convert(Path(sys.argv[1]))
    print(len(graph['stations']), 'stations', len(graph['lines']), 'directed patterns')
    (ROOT/'network.json').write_text(json.dumps(graph,ensure_ascii=False,separators=(',',':'))+'\n')
