"""Canonical DIMIN v1 commitments and explicit, read-only local file access."""
import hashlib
import json
from pathlib import Path

from .files import regular_reader
from .validation import exact, identifier, paths, require, validate_files, validate_record

CHUNK = 1024 * 1024
FORMAT = "dimin.manifest.v1"


class Cancelled(Exception):
    pass


def _hash_stream(stream, name, total, *, progress=None, cancelled=None):
    digest = hashlib.sha256()
    count = 0
    while True:
        if cancelled and cancelled():
            raise Cancelled
        block = stream.read(CHUNK)
        if not block:
            break
        count += len(block)
        require(count <= total, "File grew during hashing")
        digest.update(block)
        if progress:
            progress(name, count, total)
    require(count == total, "Incomplete file read")
    if not count and progress:
        progress(name, 0, 0)
    return {"path": name, "bytes": str(count), "sha256": digest.hexdigest()}


def hash_file(root, name, *, progress=None, cancelled=None):
    paths([name])
    with regular_reader(Path(root) / name) as (stream, total):
        return _hash_stream(stream, name, total, progress=progress, cancelled=cancelled)


def normalize(obj):
    exact(obj, "format model revision files")
    require(obj["format"] == FORMAT, "Unsupported manifest format")
    identifier(obj["model"], obj["revision"])
    validate_files(obj["files"])
    return {**obj, "files": sorted(obj["files"], key=lambda f: f["path"])}


def canonical(obj):
    return json.dumps(normalize(obj), sort_keys=True, separators=(",", ":"),
                      ensure_ascii=False, allow_nan=False).encode("utf-8")


def from_record(record):
    validate_record(record)
    for artifact in record["artifacts"]:
        require(None not in artifact.values(),
                f"Size or published SHA-256 Unknown for {artifact['path']}")
    return normalize({"format": FORMAT, "model": record["publisher"] + "/" + record["name"],
                      "revision": record["revision"], "files": record["artifacts"]})


def local(model, revision, root, names, **options):
    identifier(model, revision)
    paths(names)
    return normalize({"format": FORMAT, "model": model, "revision": revision,
                      "files": [hash_file(root, name, **options) for name in names]})


def verify(obj, root, **options):
    for expected in normalize(obj)["files"]:
        name = expected["path"]
        with regular_reader(Path(root) / name) as (stream, total):
            # A size mismatch is definitive, even for a multi-gigabyte file.
            matches = str(total) == expected["bytes"] and (
                _hash_stream(stream, name, total, **options) == expected
            )
        yield name, matches
