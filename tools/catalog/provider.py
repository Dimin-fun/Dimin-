"""One anonymous fixed-origin API request. No redirects, credentials or file fetches."""
import http.client
import time
from concurrent.futures import Future
from threading import Thread
from datetime import datetime, timezone

from .validation import (MAX_BYTES, MAX_FILES, MAX_INTEGER, decode, identifier,
                         paths, require, validate_record)


class ProviderError(Exception):
    """The upstream response could not establish public metadata."""


def _request(model, revision):
    deadline = time.monotonic() + 15
    client = http.client.HTTPSConnection("huggingface.co", timeout=5)
    try:
        client.request("GET", f"/api/models/{model}/revision/{revision}?blobs=true",
                       headers={"Accept": "application/json", "Accept-Encoding": "identity",
                                "User-Agent": "DIMIN-catalog/1"})
        with client.getresponse() as response:
            if response.status != 200:
                raise ProviderError(f"Metadata unavailable (HTTP {response.status})")
            if (response.headers.get_content_type() != "application/json"
                    or response.getheader("Content-Encoding", "identity") != "identity"):
                raise ProviderError("Unexpected metadata content type")
            if response.length is not None and response.length > MAX_BYTES:
                raise ProviderError("Metadata exceeds 2 MiB")
            body = bytearray()
            while True:
                if time.monotonic() >= deadline:
                    raise ProviderError("Metadata request timed out")
                chunk = response.read1(min(65536, MAX_BYTES + 1 - len(body)))
                if not chunk:
                    break
                body.extend(chunk)
                if len(body) > MAX_BYTES:
                    raise ProviderError("Metadata exceeds 2 MiB")
            if response.length:
                raise ProviderError("Incomplete metadata")
            return decode(body)
    except (OSError, http.client.HTTPException) as exc:
        raise ProviderError("Metadata provider unavailable") from exc
    finally:
        client.close()


def _fetch(model, revision):
    # Bound DNS and slow headers as well as socket inactivity and response size.
    result = Future()

    def request():
        try:
            result.set_result(_request(model, revision))
        except Exception as exc:
            result.set_exception(exc)

    Thread(target=request, daemon=True).start()
    try:
        return result.result(timeout=15)
    except TimeoutError as exc:
        raise ProviderError("Metadata request timed out") from exc


def _count(value):
    if value is None:
        return None
    require(type(value) is int and 0 <= value <= MAX_INTEGER, "Invalid upstream size or count")
    return str(value)


def _section(obj, key):
    section = obj.get(key)
    require(section is None or isinstance(section, dict), "Invalid metadata section")
    return section or {}


def inspect(model, revision, selected=None):
    publisher, name = identifier(model, revision, trusted=True)
    if selected:
        paths(selected)
    info = _fetch(model, revision)
    require(isinstance(info, dict) and info.get("id") == model and info.get("sha") == revision
            and info.get("author", publisher) == publisher, "Upstream identity mismatch")
    require(info.get("private") is False and info.get("gated") is False
            and not info.get("disabled"), "Public ungated access could not be established")
    siblings = info.get("siblings")
    require(isinstance(siblings, list) and 0 < len(siblings) <= MAX_FILES,
            "Missing or oversized upstream artifact list")
    wanted = set(selected or [])
    files = []
    for item in siblings:
        require(isinstance(item, dict) and isinstance(item.get("rfilename"), str),
                "Invalid upstream file entry")
        path = item["rfilename"]
        if wanted and path not in wanted:
            continue
        lfs = _section(item, "lfs")
        size = _count(item.get("size"))
        lfs_size = _count(lfs.get("size"))
        require(size is None or lfs_size is None or size == lfs_size, "Conflicting file sizes")
        files.append({"path": path, "bytes": size or lfs_size, "sha256": lfs.get("sha256")})
    require(not wanted or wanted == {f["path"] for f in files}, "Requested file not listed")
    architectures = _section(info, "config").get("architectures")
    require(architectures is None or isinstance(architectures, list), "Invalid architecture")
    return validate_record({
        "format": "dimin.metadata.v1",
        "name": name, "publisher": publisher, "revision": revision,
        "sourceUrl": f"https://huggingface.co/{model}/tree/{revision}",
        "license": _section(info, "cardData").get("license"),
        "architecture": architectures[0] if architectures and len(architectures) == 1 else None,
        "parameterCount": _count(_section(info, "safetensors").get("total")),
        "artifacts": sorted(files, key=lambda f: f["path"]),
        "observedAt": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
    })
