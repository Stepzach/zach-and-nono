"""Integration test for adding batches to an existing photo collection."""
import json
from pathlib import Path
import sys
import tempfile
import unittest

from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
from import_photos import import_photos


class PhotoBatchTest(unittest.TestCase):
    def test_partial_batch_preserves_existing_memories_and_can_be_repeated(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            site = root / 'dist'
            manifest = site / 'albums.json'
            original = root / 'originals'
            batch = root / 'batch'

            def add_image(folder, relative, color):
                file = folder / relative
                file.parent.mkdir(parents=True, exist_ok=True)
                Image.new('RGB', (30, 20), color).save(file)

            add_image(original, 'Summer/Large/Sea.jpg', 'blue')
            add_image(original, 'Home/Evening.jpg', 'purple')
            import_photos(original, site)
            albums = json.loads(manifest.read_text())
            home, summer = albums
            lead = summer['photos'][0]
            lead.update(caption='Our first swim', displayScale=1.1)
            summer.update(subtitle='A favourite day.', paragraphs=['A favourite day.'], leadPhotoId=lead['id'])
            manifest.write_text(json.dumps(albums))

            # Only the changed original, one new picture, and one new album are in this batch.
            add_image(batch, 'Summer/Large/Sea.jpg', 'navy')
            add_image(batch, 'Summer/Picnic.jpg', 'green')
            add_image(batch, 'Winter/Snow.jpg', 'white')
            import_photos(batch, site)
            updated = json.loads(manifest.read_text())
            self.assertEqual([a['name'] for a in updated], ['Home', 'Summer', 'Winter'])
            self.assertEqual(updated[0], home)
            self.assertEqual({k: v for k, v in updated[1].items() if k != 'photos'},
                             {k: v for k, v in summer.items() if k != 'photos'})
            sea, picnic = updated[1]['photos']
            for key in ('id', 'caption', 'displayScale', 'size'):
                self.assertEqual(sea[key], lead[key])
            self.assertNotEqual(sea['sourceSha256'], lead['sourceSha256'])
            self.assertEqual(picnic['size'], 'medium')
            for album in updated:
                for photo in album['photos']:
                    for field in ('src', 'full'):
                        self.assertTrue((site / photo[field]).is_file())

            manifest_before = manifest.read_bytes()
            assets_before = {p.name: p.stat().st_mtime_ns for p in (site / 'assets').iterdir()}
            import_photos(batch, site)
            self.assertEqual(manifest.read_bytes(), manifest_before)
            self.assertEqual({p.name: p.stat().st_mtime_ns for p in (site / 'assets').iterdir()}, assets_before)


if __name__ == '__main__':
    unittest.main()
