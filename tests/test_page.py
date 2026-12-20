"""Structural checks on the actual offline page, including embedded assets."""
import json
import re
import unittest
from html.parser import HTMLParser
from pathlib import Path

from app import home


class PageParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids = []
        self.invalid_attrs = []
        self.network_scripts = []

    def handle_starttag(self, tag, attrs):
        if tag == 'script' and 'src' in dict(attrs):
            self.network_scripts.append(dict(attrs)['src'])
        for key, value in attrs:
            if key == 'id':
                self.ids.append(value)
            if '<' in key:
                self.invalid_attrs.append(key)


class PageTests(unittest.TestCase):
    def test_html(self):
        doc = PageParser()
        doc.feed(home())
        self.assertEqual(doc.invalid_attrs, [])
        self.assertEqual(doc.network_scripts, [])
        self.assertEqual(len(doc.ids), len(set(doc.ids)))
        for source in ('watch.js', 'ui.js', 'discovery.js', 'trip-map.js', 'trip-tools.js', 'resilience.js', 'trip-ui.js'):
            code = (Path(__file__).resolve().parents[1] / 'transit' / source).read_text()
            for key in re.findall(r"(?:\$|by)\('([a-zA-Z][a-zA-Z0-9]*)'\)", code):
                self.assertIn(key, doc.ids, source)

    def test_styles(self):
        css = home().split('<style>', 1)[1].split('</style>', 1)[0]
        self.assertNotRegex(css, r'<[/!]?[a-zA-Z]')
        self.assertEqual(css.count('{'), css.count('}'))
        self.assertIn('.fogFields{', css)

    def test_embedded_data(self):
        for key, filename in [('replay-data', 'replay'), ('nr-data', 'suburban'), ('ncr-data', 'network')]:
            content = home().split(f'id="{key}">', 1)[1].split('</script>', 1)[0]
            src = Path(__file__).resolve().parents[1] / 'transit' / f'{filename}.json'
            self.assertEqual(json.loads(content), json.loads(src.read_text()))
