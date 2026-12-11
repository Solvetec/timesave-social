import json
from pathlib import Path
from PIL import Image
import unittest
import math

ROOT = Path(__file__).resolve().parents[1]

class BrandIconsTest(unittest.TestCase):
    def test_gold_ring_fits_mask(self):
        manifest = json.loads((ROOT/'static/manifest.webmanifest').read_text())
        for name, size in [('icon-192.png',192),('icon-512.png',512),('icon-maskable-512.png',512),('apple-touch-icon.png',180)]:
            with self.subTest(name=name):
                im = Image.open(ROOT/'static/icons'/name).convert('RGB')
                self.assertEqual(im.size,(size,size))
                gold = [(x,y) for y in range(size) for x in range(size) if (lambda r,g,b: r>115 and g>85 and r-b>40 and g-b>20)(*im.getpixel((x,y)))]
                self.assertTrue(gold)
                radius = max(math.hypot(x-(size-1)/2,y-(size-1)/2) for x,y in gold)
                self.assertLess(radius, size*.4)
                self.assertLess(min(x for x,y in gold), size*.25)
                self.assertGreater(max(x for x,y in gold), size*.75)
                self.assertLess(min(y for x,y in gold), size*.25)
                self.assertGreater(max(y for x,y in gold), size*.75)
        for entry in manifest['icons']:
            self.assertTrue(entry['src'].endswith('?v=23.59'))
    def test_favicon_sizes(self):
        with Image.open(ROOT/'static/icons/favicon.ico') as im:
            self.assertTrue({(16,16),(32,32),(48,48)} <= im.ico.sizes())
