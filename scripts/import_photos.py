"""Add or update local album photos without changing the originals."""
import argparse
from contextlib import contextmanager
import filecmp
import hashlib
import json
import os
from pathlib import Path
import re
import tempfile

from PIL import Image, ImageOps


SITE = Path(__file__).resolve().parents[1] / 'dist'
THUMB_SIZES = {'large': 640, 'medium': 480, 'small': 320}
EXTENSIONS = {'.jpg', '.jpeg', '.png', '.webp', '.heic', '.heif'}


@contextmanager
def import_lock(site):
    # The OS releases the lock even when an import is interrupted.
    key = hashlib.sha256(str(site.resolve()).encode()).hexdigest()
    with (Path(tempfile.gettempdir()) / f'nono-import-{key}.lock').open('a+b') as lock:
        if os.name == 'nt':
            import msvcrt
            lock.seek(0)
            msvcrt.locking(lock.fileno(), msvcrt.LK_NBLCK, 1)
        else:
            import fcntl
            fcntl.flock(lock, fcntl.LOCK_EX)
        yield


def album_files(album):
    for entry in sorted(album.iterdir()):
        if entry.name.startswith('.'):
            continue
        if entry.is_file():
            if entry.suffix.lower() in EXTENSIONS:
                yield entry, 'medium'
            continue
        size = entry.name.strip().lower().replace('mediulm', 'medium')
        if size not in THUMB_SIZES:
            print(f'Skipping unrecognised size folder: {entry}')
            continue
        for photo in sorted(entry.rglob('*')):
            if photo.is_file() and photo.suffix.lower() in EXTENSIONS and not photo.name.startswith('.'):
                yield photo, size


def source_checksum(file):
    digest = hashlib.sha256()
    with file.open('rb') as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b''):
            digest.update(chunk)
    return digest.hexdigest()


def default_caption(stem, number):
    if re.fullmatch(r'[a-fA-F0-9-]{32,36}(?: \(\d+\))?', stem):
        return f'Memory {number:02d}'
    stem = re.sub(r'^(IMG|DSC|PXL)[_ -]*', 'Moment ', stem, flags=re.I)
    return re.sub(r'[_-]+', ' ', stem).strip()


def encode_photo(file, size, prefix, stage, site, previous):
    if file.suffix.lower() in {'.heic', '.heif'} and file.suffix.lower() not in Image.registered_extensions():
        try:
            from pillow_heif import register_heif_opener
        except ImportError:
            raise ValueError(f'{file}: install pillow-heif to import HEIC/HEIF photos.') from None
        register_heif_opener()

    with Image.open(file) as original:
        image = ImageOps.exif_transpose(original).convert('RGB')
    # Strip embedded EXIF, including location, before saving either size.
    image.info.clear()
    result = {'width': image.width, 'height': image.height}
    for field, label, maximum in [('full', 'full', 1600), ('src', 'thumb', THUMB_SIZES[size])]:
        image.thumbnail((maximum, maximum), Image.Resampling.LANCZOS)
        name = f'{prefix}-{label}.webp'
        output = stage / name
        image.save(output, 'WEBP', quality=83, method=4)
        old = previous.get(field)
        if old and (site / old).is_file() and filecmp.cmp(output, site / old, shallow=False):
            result[field] = old
            output.unlink()
        else:
            result[field] = f'assets/{name}'
    return result


def import_photos(source, site=SITE):
    manifest = site / 'albums.json'
    assets = site / 'assets'
    assets.mkdir(parents=True, exist_ok=True)
    added = updated = skipped = 0
    with import_lock(site), tempfile.TemporaryDirectory(dir=site.parent) as temporary:
        stage = Path(temporary)
        albums = json.loads(manifest.read_text(encoding='utf-8')) if manifest.exists() else []
        by_name = {album['name']: album for album in albums}
        old_assets = {p[k] for a in albums for p in a['photos'] for k in ('src', 'full')}
        # Import named albums first so loose copies can also match this batch.
        directories = sorted(source.iterdir(), key=lambda path: (path.name == 'New', path.name))
        for directory in directories:
            if not directory.is_dir() or directory.name.startswith('.'):
                continue
            curated_hashes = set()
            if directory.name == 'New':
                curated_hashes = {photo['sourceSha256'] for album in albums if album['name'] != 'New'
                                  for photo in album['photos'] if 'sourceSha256' in photo}
            album = by_name.get(directory.name)
            if album is None:
                album = {'name': directory.name, 'subtitle': '', 'photos': []}
            known = {photo['source']: photo for photo in album['photos'] if 'source' in photo}
            for file, size in album_files(directory):
                relative = file.relative_to(source).as_posix()
                photo = known.get(relative)
                checksum = source_checksum(file)
                if checksum in curated_hashes:
                    skipped += 1
                    continue
                if (photo and checksum == photo.get('sourceSha256')
                        and all((site / photo[field]).is_file() for field in ('src', 'full'))):
                    skipped += 1
                    continue
                if photo is None:
                    photo = {'id': hashlib.sha256(relative.encode()).hexdigest()[:16], 'size': size,
                             'caption': default_caption(file.stem, len(album['photos']) + 1), 'source': relative}
                    album['photos'].append(photo)
                    added += 1
                else:
                    updated += 1
                prefix = f"{photo['id']}-{checksum[:12]}"
                try:
                    photo.update(encode_photo(file, size, prefix, stage, site, photo))
                except (OSError, Image.DecompressionBombError) as error:
                    raise ValueError(f'Could not import {file}: {error}') from error
                photo['sourceSha256'] = checksum
            if album['photos'] and directory.name not in by_name:
                albums.append(album)

        if added or updated:
            # Publish complete previews before atomically making the new album list visible.
            for output in stage.glob('*.webp'):
                os.replace(output, assets / output.name)
            data = stage / 'albums.json'
            data.write_text(json.dumps(albums, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
            os.replace(data, manifest)
            current_assets = {p[k] for a in albums for p in a['photos'] for k in ('src', 'full')}
            for old in old_assets - current_assets:
                if Path(old).parent == Path('assets'):
                    (site / old).unlink(missing_ok=True)
    print(f'{added} added, {updated} updated, {skipped} already imported.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', nargs='?', type=Path, default=Path.home() / 'Downloads/Nono')
    args = parser.parse_args()
    try:
        import_photos(args.source.expanduser())
    except (OSError, ValueError) as error:
        parser.exit(1, f'Import failed: {error}\n')
