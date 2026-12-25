"""Offline tests. Only disposable files are hashed. No provider connection is made."""
import copy
import hashlib
import io
import json
import os
import tempfile
import unittest
from contextlib import redirect_stderr, redirect_stdout
from email.message import Message
from pathlib import Path
from unittest.mock import MagicMock, patch

from tools.catalog import manifest, provider
from tools.catalog.__main__ import display, run
from tools.catalog.validation import MAX_BYTES, decode, load, paths, validate_record

VECTOR = load(Path("tests/fixtures/catalog/TEST-ONLY.json"))
MODEL = VECTOR["input"]["model"]
REVISION = VECTOR["input"]["revision"]
SAMPLE = load(Path("docs/qwen-metadata.json"))
PUBLIC = SAMPLE["publisher"] + "/" + SAMPLE["name"]


class LocalFiles(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name)
        (self.root / "z").mkdir()
        (self.root / "A.txt").write_bytes(b"abc")
        (self.root / "z/empty.txt").touch()

    def test_empty_file_and_cross_language_vector(self):
        obj = manifest.local(MODEL, REVISION, self.root, ["z/empty.txt", "A.txt"])
        raw = manifest.canonical(obj)
        self.assertEqual(raw, VECTOR["canonical"].encode())
        self.assertEqual(hashlib.sha256(raw).hexdigest(), VECTOR["digest"])
        self.assertEqual(raw, manifest.canonical(VECTOR["input"]))

    def test_chunk_boundaries_and_progress(self):
        block = b"x" * manifest.CHUNK
        expected = hashlib.sha256()
        with (self.root / "large").open("wb") as output:
            for _ in range(9):
                output.write(block)
                expected.update(block)
            output.write(b"!")
            expected.update(b"!")
        events = []
        result = manifest.hash_file(self.root, "large", progress=lambda *args: events.append(args))
        self.assertEqual(result["sha256"], expected.hexdigest())
        self.assertEqual(len(events), 10)
        self.assertEqual(events[0][1], manifest.CHUNK)
        self.assertEqual(events[-1][1], 9 * manifest.CHUNK + 1)
        self.assertEqual(str(events[-1][1]), result["bytes"])

    def test_cancellation(self):
        seen = []
        with self.assertRaises(manifest.Cancelled):
            manifest.hash_file(self.root, "A.txt", cancelled=lambda: bool(seen),
                               progress=lambda *args: seen.append(args))

    def test_cli_generate_match_change_and_reference_mismatch(self):
        dest = self.root / "manifest.json"
        args = ["verify", "--root", str(self.root), "--manifest", str(dest)]
        with redirect_stderr(io.StringIO()), redirect_stdout(io.StringIO()):
            self.assertEqual(run(["manifest", "--model", MODEL, "--revision", REVISION,
                                  "--file", "A.txt", "--file", "z/empty.txt",
                                  "--root", str(self.root), "--output", str(dest)]), 0)
            self.assertEqual(dest.read_bytes(), VECTOR["canonical"].encode())
            self.assertEqual(run(args + ["--expected-digest", VECTOR["digest"]]), 0)
            self.assertEqual(run(args + ["--expected-digest", "0" * 64]), 1)
            (self.root / "A.txt").write_bytes(b"abd")
            self.assertEqual(run(args), 1)

    def test_links_and_directories(self):
        with self.assertRaises(ValueError):
            manifest.hash_file(self.root, "z")
        # Windows may disallow creating symlinks. Exercise the actual lstat guard either way.
        try:
            (self.root / "link").symlink_to(self.root / "A.txt")
        except OSError:
            original = Path.lstat
            def simulated(path):
                info = original(path)
                return os.stat_result((0o120777, *info[1:])) if path.name == "A.txt" else info
            with patch.object(Path, "lstat", simulated), self.assertRaises(ValueError):
                manifest.hash_file(self.root, "A.txt")
        else:
            with self.assertRaises(ValueError):
                manifest.hash_file(self.root, "link")

    def test_invalid_paths(self):
        for names in (["x", "X"], ["a", "a"], ["x", "X/f"], ["/x"], ["./x"], ["a//b"],
                      ["a/../b"], [".."], ["C:/a"], ["a\\b"], ["a:b"], ["NUL.txt"],
                      ["CON"], ["foo."], ["café"], ["x\n"], []):
            with self.subTest(names=names), self.assertRaises(ValueError):
                paths(names)

    def test_invalid_sizes_and_fields(self):
        for size in (-1, 1.2, "01", "+2", "0.0", None, "9223372036854775808"):
            item = copy.deepcopy(VECTOR["input"])
            item["files"][0]["bytes"] = size
            with self.assertRaises(ValueError):
                manifest.canonical(item)
        with self.assertRaises(ValueError):
            manifest.canonical({**VECTOR["input"], "time": "yesterday"})


class PublicMetadata(unittest.TestCase):
    def setUp(self):
        self.reply = {"id": PUBLIC, "sha": SAMPLE["revision"], "private": False, "gated": False,
                      "siblings": [{"rfilename": "readme.txt", "size": 0, "blobId": "0" * 40}]}

    def test_malformed_and_ambiguous_json(self):
        for data in (b"{", b'{"a":1,"a":2}', b"NaN", b"\xff", b"[" * 3000, b"x" * (MAX_BYTES + 1)):
            with self.assertRaises(ValueError):
                decode(data)

    def test_missing_or_inconsistent_source(self):
        for key in ("sourceUrl", "publisher", "observedAt", "revision"):
            record = SAMPLE.copy()
            del record[key]
            with self.assertRaises(ValueError):
                validate_record(record)
        with self.assertRaises(ValueError):
            validate_record({**SAMPLE, "sourceUrl": "https://example.org"})
        with patch.object(provider, "_fetch") as fetch:
            for model, rev in [("a/unlisted", REVISION), (PUBLIC, "main"), ("https://x/y", REVISION)]:
                with self.assertRaises(ValueError):
                    provider.inspect(model, rev)
            fetch.assert_not_called()

    def test_unknown_is_never_verified(self):
        with patch.object(provider, "_fetch", return_value=self.reply):
            data = provider.inspect(PUBLIC, SAMPLE["revision"])
        output = io.StringIO()
        with redirect_stdout(output):
            display(data)
        self.assertIn("published SHA-256=Unknown", output.getvalue())
        self.assertIsNone(data["parameterCount"])
        self.assertEqual(data["artifacts"][0]["bytes"], "0")
        with self.assertRaisesRegex(ValueError, "Unknown"):
            manifest.from_record(data)

    def test_reject_duplicate_gated_and_wrong_revision(self):
        for changes in ({"siblings": self.reply["siblings"] * 2}, {"private": True},
                        {"gated": "auto"}, {"sha": REVISION}, {"author": "unknown"}):
            with patch.object(provider, "_fetch", return_value={**self.reply, **changes}):
                with self.assertRaises(ValueError):
                    provider.inspect(PUBLIC, SAMPLE["revision"])

    def test_provider_unavailable_and_redirect(self):
        with patch.object(provider.http.client, "HTTPSConnection", side_effect=TimeoutError):
            with self.assertRaises(provider.ProviderError):
                provider.inspect(PUBLIC, SAMPLE["revision"])
        for code in (302, 503, 200):
            with patch.object(provider.http.client, "HTTPSConnection") as client:
                response = MagicMock(status=code, length=MAX_BYTES + 1, headers=Message())
                response.headers["Content-Type"] = "application/json"
                response.getheader.return_value = "identity"
                client.return_value.getresponse.return_value.__enter__.return_value = response
                with self.assertRaises(provider.ProviderError):
                    provider.inspect(PUBLIC, SAMPLE["revision"])
                client.return_value.request.assert_called_once()
                response.read1.assert_not_called()
                client.return_value.close.assert_called_once()

    def test_source_time_and_license_are_outside_commitment(self):
        data = manifest.from_record(SAMPLE)
        other = manifest.from_record({**SAMPLE, "observedAt": "2024-01-02T00:00:00Z", "license": None})
        self.assertEqual(manifest.canonical(data), manifest.canonical(other))
        self.assertEqual(hashlib.sha256(manifest.canonical(data)).hexdigest(),
                         "ae6c3a782d319270a7b36bef5be9fa9de91a3cdb9a3e5a6bb8bb65ea924c625a")


class ReviewRegressions(unittest.TestCase):
    def test_wrong_size_skips_content_read(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            (root / "A.txt").write_bytes(b"wrong length")
            obj = {**VECTOR["input"], "files": [VECTOR["input"]["files"][1]]}
            with patch.object(manifest, "_hash_stream") as hasher:
                self.assertEqual(list(manifest.verify(obj, root)), [("A.txt", False)])
                hasher.assert_not_called()

    def test_file_mutation_during_streaming_is_rejected(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "changing"
            path.write_bytes(b"abc")

            def grow(*_):
                with path.open("ab") as handle:
                    handle.write(b"x")

            with self.assertRaisesRegex(ValueError, "grew|changed"):
                manifest.hash_file(path.parent, path.name, progress=grow)

    def test_large_selection_passes_via_bounded_stdin(self):
        names = [f"nested/model/artifacts/selection/{i}.bin" for i in range(1000)]
        payload = json.dumps(names).encode()
        self.assertGreater(len(payload), 32767)
        args = ["inspect", PUBLIC, "--revision", SAMPLE["revision"], "--artifacts-stdin"]
        with patch("sys.stdin") as stdin, patch("tools.catalog.__main__.inspect", return_value=SAMPLE) as inspect:
            stdin.buffer = io.BytesIO(payload)
            with redirect_stdout(io.StringIO()):
                self.assertEqual(run(args), 0)
            inspect.assert_called_once_with(PUBLIC, SAMPLE["revision"], names)
            inspect.reset_mock()
            for raw in (b"[]", b"null", b"{} ", b" " * (MAX_BYTES + 1)):
                stdin.buffer = io.BytesIO(raw)
                with self.assertRaises(ValueError):
                    run(args)
            inspect.assert_not_called()

    def test_does_not_overwrite_a_reference(self):
        with tempfile.TemporaryDirectory() as folder:
            output = Path(folder) / "reference.json"
            output.write_bytes(b"original")
            with redirect_stderr(io.StringIO()), self.assertRaises(FileExistsError):
                run(["manifest", "--metadata", "docs/qwen-metadata.json", "--output", str(output)])
            self.assertEqual(output.read_bytes(), b"original")

    def test_prefix_detection_with_punctuation_and_maximum_depth(self):
        with self.assertRaises(ValueError):
            paths(["file", "file-", "FILE/subpath"])
        paths(["a/" * 500 + "item", "a/" * 500 + "sibling"])

    def test_chunked_provider_response_limits_and_truncation(self):
        for chunks, remaining in (([b"{}"], 1), ([b"x"*65536]*32 + [b"!"], None)):
            with patch.object(provider.http.client, "HTTPSConnection") as client:
                response = MagicMock(status=200, length=remaining, headers=Message())
                response.headers["Content-Type"] = "application/json"
                response.getheader.return_value = "identity"
                response.read1.side_effect = [*chunks, b""]
                client.return_value.getresponse.return_value.__enter__.return_value = response
                with self.assertRaises(provider.ProviderError):
                    provider.inspect(PUBLIC, SAMPLE["revision"])
                client.return_value.close.assert_called_once()
