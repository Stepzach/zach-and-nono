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
    def test_new_folder_skips_copies_already_filed_in_named_albums(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            site = root / 'dist'
            manifest = site / 'albums.json'
            first = root / 'first' / 'Summer'
            first.mkdir(parents=True)
            Image.new('RGB', (30, 20), 'blue').save(first / 'sea.jpg')
            import_photos(first.parent, site)
            summer, = json.loads(manifest.read_text())
            summer['photos'][0]['caption'] = 'At the beach'
            manifest.write_text(json.dumps([summer]))

            batch = root / 'batch'
            loose = batch / 'New'
            winter = batch / 'Winter'
            loose.mkdir(parents=True)
            winter.mkdir()
            (loose / 'holiday.jpg').write_bytes((first / 'sea.jpg').read_bytes())
            Image.new('RGB', (30, 20), 'white').save(winter / 'snow.jpg')
            (loose / 'winter copy.jpg').write_bytes((winter / 'snow.jpg').read_bytes())
            import_photos(batch, site)
            albums = json.loads(manifest.read_text())
            self.assertEqual([album['name'] for album in albums], ['Summer', 'Winter'])
            self.assertEqual(albums[0], summer)

            # A named entry may still be updated to the same bytes as another album.
            # A fresh picture left in New should also import normally.
            (winter / 'snow.jpg').write_bytes((first / 'sea.jpg').read_bytes())
            (loose / 'winter copy.jpg').unlink()
            Image.new('RGB', (30, 20), 'green').save(loose / 'garden.jpg')
            import_photos(batch, site)
            summer_after, winter_after, new = json.loads(manifest.read_text())
            self.assertEqual(summer_after, summer)
            self.assertEqual(winter_after['photos'][0]['id'], albums[1]['photos'][0]['id'])
            self.assertEqual(winter_after['photos'][0]['sourceSha256'], summer['photos'][0]['sourceSha256'])
            self.assertEqual([p['source'] for p in new['photos']], ['New/garden.jpg'])
            before = manifest.read_bytes()
            import_photos(batch, site)
            self.assertEqual(manifest.read_bytes(), before)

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
