import json
import unittest
from app import compare, handler, home


def post(data):
    return handler(dict(httpMethod='POST', body=json.dumps(data)), None)


class Contrast(unittest.TestCase):
    def test_pairs(self):
        for a, b, loss in [(30,30,0),(40,10,75),(2,1,None),(20,30,-50),(40,31,22),
                           (80,70,13),(80,90,-12)]:
            self.assertEqual(compare(dict(reference=[a]*144,current=[b]*144))['loss'],loss)

    def test_detail_threshold(self):
        for n in (23,24,25):
            self.assertEqual(compare(dict(reference=[12]*n+[11]*(144-n),current=[6]*144)),
                             dict(loss=None if n<24 else 50,tiles=n))

    def test_outliers(self):
        result = post(dict(reference=[40]*144,current=[255]*30+[10]*114))
        self.assertEqual(json.loads(result['body']),dict(loss=75,tiles=144))

    def test_invalid(self):
        for frame in ([1]*143,[1]*145,[True]*144,[-1]*144,[256]*144,[None]*144,'bad'):
            self.assertEqual(post(dict(reference=frame,current=[20]*144))['statusCode'],400)
        for data in ({},None,[]):
            self.assertEqual(post(data)['statusCode'],400)

    def test_http(self):
        self.assertEqual(handler(dict(httpMethod='GET'),None)['body'],home())
        self.assertEqual(handler(dict(httpMethod='PUT'),None)['statusCode'],405)
        self.assertEqual(handler(dict(httpMethod='POST',body=' '*20001),None)['statusCode'],413)

    def test_package(self):
        from package_demo import build
        code = build()['Resources']['FogSense']['Properties']['InlineCode']
        namespace = {'__name__':'index'}
        exec(code,namespace)
        invoke = namespace['handler']
        self.assertEqual(invoke({'requestContext':{'http':{'method':'GET'}}},None)['body'],home())
        data = dict(reference=[40]*144,current=[30]*144)
        self.assertEqual(invoke(dict(httpMethod='POST',body=json.dumps(data)),None),post(data))
