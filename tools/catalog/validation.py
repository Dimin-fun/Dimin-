"""Portable input contract. Reject ambiguous JSON before normalizing anything."""
import json
import re
from datetime import datetime
from pathlib import Path

from .files import regular_reader

MAX_BYTES = 2 * 1024 * 1024
MAX_INTEGER = 2**63 - 1
MAX_FILES = 1000
REVISION = re.compile("[0-9a-f]{40}")
DIGEST = re.compile("[0-9a-f]{64}")
PART = re.compile("[a-zA-Z0-9._-]{1,120}")
DEVICE = re.compile(r"(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?", re.I)
SOURCES = frozenset(json.loads(Path(__file__).with_name("sources.json").read_text("utf-8")))


def require(condition, message):
    if not condition:
        raise ValueError(message)


def _unique(pairs):
    result = {}
    for key, value in pairs:
        require(key not in result, "Duplicate JSON field")
        result[key] = value
    return result


def _invalid_number(_):
    raise ValueError("Non-finite JSON value")


def decode(data):
    require(len(data) <= MAX_BYTES, "Metadata exceeds the size limit")
    try:
        return json.loads(data.decode("utf-8"), object_pairs_hook=_unique,
                          parse_constant=_invalid_number)
    except (UnicodeError, json.JSONDecodeError, RecursionError) as exc:
        raise ValueError("Malformed UTF-8 JSON") from exc


def load(path):
    with regular_reader(path) as (stream, size):
        require(size <= MAX_BYTES, "Metadata exceeds the size limit")
        data = stream.read(MAX_BYTES + 1)
        require(len(data) == size, "Incomplete metadata")
    return decode(data)


def exact(obj, keys):
    require(isinstance(obj, dict) and set(obj) == set(keys.split()),
            "Missing or unexpected JSON fields")


def text(value, label="text"):
    require(isinstance(value, str) and 0 < len(value) <= 256 and value == value.strip()
            and value.isprintable(), f"Invalid {label}")
    return value


def identifier(model, revision, *, trusted=False):
    parts = text(model, "model").split("/")
    require(len(parts) == 2 and all(PART.fullmatch(p) and p[0].isalnum()
            and not p.endswith(".") for p in parts), "Expected publisher/model")
    require(REVISION.fullmatch(text(revision, "revision")), "Use an immutable 40-hex revision")
    if trusted:
        require(model in SOURCES, "Model is outside the public source allowlist")
    return parts


def decimal(value):
    require(isinstance(value, str) and re.fullmatch("0|[1-9][0-9]{0,18}", value)
            and int(value) <= MAX_INTEGER, "Invalid decimal size or count")


def paths(names):
    require(0 < len(names) <= MAX_FILES, "Expected 1 to 1000 files")
    ordered = []
    for name in names:
        require(isinstance(name, str) and 0 < len(name) <= 1024, "Invalid file path")
        for part in name.split("/"):
            require(PART.fullmatch(part) and not part.endswith(".")
                    and not DEVICE.fullmatch(part), "Unsafe or nonportable file path")
        ordered.append(name.lower() + "/")
    # With the slash included, a filename immediately precedes any descendants.
    ordered.sort()
    for previous, current in zip(ordered, ordered[1:]):
        require(not current.startswith(previous),
                "Duplicate, case-colliding or conflicting file path")


def validate_files(files, *, metadata=False):
    require(isinstance(files, list) and 0 < len(files) <= MAX_FILES, "Expected 1 to 1000 artifacts")
    for item in files:
        exact(item, "path bytes sha256")
        if not metadata or item["bytes"] is not None:
            decimal(item["bytes"])
        if not metadata or item["sha256"] is not None:
            require(DIGEST.fullmatch(text(item["sha256"])), "Expected a lowercase SHA-256 digest")
    paths([f["path"] for f in files])


def validate_record(data):
    exact(data, "format name publisher sourceUrl revision license architecture parameterCount observedAt artifacts")
    require(data["format"] == "dimin.metadata.v1", "Unsupported metadata format")
    model = text(data["publisher"]) + "/" + text(data["name"])
    revision = data["revision"]
    identifier(model, revision, trusted=True)
    require(data["sourceUrl"] == f"https://huggingface.co/{model}/tree/{revision}",
            "Missing or conflicting revision source")
    for key in ("architecture", "license"):
        if data[key] is not None:
            text(data[key], key)
    if data["parameterCount"] is not None:
        decimal(data["parameterCount"])
    stamp = text(data["observedAt"])
    require(re.fullmatch(r"[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}Z", stamp),
            "Expected a UTC observation time")
    datetime.fromisoformat(stamp)
    validate_files(data["artifacts"], metadata=True)
    return data
