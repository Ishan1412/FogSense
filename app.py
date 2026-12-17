import json
import math
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

MAX_BODY = 20000


def valid_frame(frame):
    return (isinstance(frame, list) and len(frame) == 144
            and all(type(v) in (float, int) and 0 <= v <= 255 for v in frame))


def compare(data):
    reference, current = data['reference'], data['current']
    if not all(map(valid_frame, (reference, current))):
        raise ValueError
    ratios = sorted(y / x for x, y in zip(reference, current) if x >= 12)
    n = len(ratios)
    if n < 24:
        return dict(loss=None, tiles=n)
    median = (ratios[(n - 1) // 2] + ratios[n // 2]) / 2
    # Match JavaScript Math.round, including negative half steps.
    loss = 100 * (1 - median)
    lower = math.floor(loss)
    return dict(loss=lower + int(loss - lower >= 0.5), tiles=n)


def home():
    return Path(__file__).with_name('index.html').read_text(encoding='utf-8')


def response(status, body, mime='text/plain'):
    return dict(statusCode=status, headers={'Content-Type': mime + '; charset=utf-8',
                                             'Cache-Control': 'no-store'}, body=body)


def handler(event, context):
    method = event.get('httpMethod') or event.get('requestContext', {}).get('http', {}).get('method')
    if method == 'GET':
        return response(200, home(), 'text/html')
    if method != 'POST':
        return response(405, 'Method not allowed')
    body = event.get('body')
    if not isinstance(body, (str, bytes)) or event.get('isBase64Encoded'):
        return response(400, 'Expected JSON')
    if len(body) > MAX_BODY:
        return response(413, 'Request too large')
    try:
        result = compare(json.loads(body))
    except (TypeError, ValueError, KeyError, OverflowError, RecursionError):
        return response(400, 'Invalid contrast measurements')
    return response(200, json.dumps(result), 'application/json')


class Local(BaseHTTPRequestHandler):
    def do_GET(self):
        try:
            size = int(self.headers.get('Content-Length', 0))
        except ValueError:
            return self.send_error(400)
        if not 0 <= size <= MAX_BODY:
            return self.send_error(413)
        result = handler(dict(httpMethod=self.command, body=self.rfile.read(size)), None)
        self.send_response(result['statusCode'])
        for key, value in result['headers'].items():
            self.send_header(key, value)
        self.end_headers()
        self.wfile.write(result['body'].encode())

    do_POST = do_GET


if __name__ == '__main__':
    HTTPServer(('127.0.0.1', 8080), Local).serve_forever()
