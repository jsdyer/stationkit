"""Reduce an already downloaded MSC SWOB inventory. Never fetch during a build."""
from pathlib import Path
import json, re, sys


def pack(raw):
    entries = {}
    for feature in raw['features']:
        p = feature['properties']
        mid = p['msc_id']
        if not re.fullmatch('[0-9A-Z]{7}', mid) or mid != feature['id'] or mid in entries or not p['name'].strip():
            raise ValueError('Review station names, IDs and duplicates')
        entries[mid] = [mid, p['name'], p['province_territory'], p['iata_id'], p['data_provider']]
    if not (entries and len(entries) == raw['numberMatched'] == raw['numberReturned']):
        raise ValueError('Directory incomplete')
    return dict(checked=raw['timeStamp'], stations=sorted(entries.values(), key=lambda a:a[1].casefold()))


if __name__ == '__main__':
    packed = pack(json.loads(Path(sys.argv[1]).read_text()))
    out = Path(__file__).resolve().parents[1]/'web'/'stations.json'
    out.write_text(json.dumps(packed, ensure_ascii=False, separators=(',', ':'))+'\n')
    print(len(packed['stations']), 'stations at', packed['checked'])
