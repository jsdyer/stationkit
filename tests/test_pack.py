import unittest
from scripts.pack_stations import pack


class DirectoryTest(unittest.TestCase):
    def test_directory_can_grow_without_allowing_partial_or_duplicate_ids(self):
        def record(key):
            return dict(id=key, properties=dict(msc_id=key,name='TEST '+key,province_territory='Nova Scotia',iata_id='CAAA',data_provider='MSC'))
        data=dict(timeStamp='2026-01-01T00:00:00Z',numberMatched=2,numberReturned=2,
                  features=[record('1123456'),record('1123457')])
        self.assertEqual(len(pack(data)['stations']),2)
        data['numberMatched']=3
        with self.assertRaises(ValueError): pack(data)
        data['numberReturned']=3
        data['features'].append(record('1123457'))
        with self.assertRaises(ValueError): pack(data)
        data['features'][-1]=record('1123458')
        self.assertEqual(len(pack(data)['stations']),3)
