"""Run with python -m tools.catalog."""
import argparse
import hashlib
import json
import sys
import time
from pathlib import Path

from . import manifest
from .provider import ProviderError, inspect
from .validation import DIGEST, MAX_BYTES, decode, load, require


def progress_reporter():
    last = 0.0

    def report(name, current, total):
        nonlocal last
        now = time.monotonic()
        if current == total or now - last >= 0.25:
            print(f"{name}  {current}/{total} bytes", file=sys.stderr)
            last = now

    return report


def write(data, output):
    require(len(data) <= MAX_BYTES, "Output exceeds 2 MiB")
    if output is None:
        sys.stdout.buffer.write(data)
        return
    with output.open("xb") as handle:
        try:
            handle.write(data)
            handle.flush()
        except (OSError, KeyboardInterrupt):
            handle.close()
            output.unlink(missing_ok=True)
            raise


def display(record):
    for key, value in record.items():
        if key == "artifacts":
            for item in value:
                size = item["bytes"] if item["bytes"] is not None else "Unknown"
                print(f"{item['path']}  bytes={size}  published SHA-256={item['sha256'] or 'Unknown'}")
        else:
            print(f"{key} = {value if value is not None else 'Unknown'}")


def read_args(argv):
    parser = argparse.ArgumentParser(prog="python -m tools.catalog", allow_abbrev=False)
    commands = parser.add_subparsers(required=True, dest="command")
    info = commands.add_parser("inspect", help="Inspect a pinned public Hugging Face revision",
                               allow_abbrev=False)
    info.add_argument("model", help="publisher/model")
    info.add_argument("--revision", required=True)
    selection = info.add_mutually_exclusive_group()
    selection.add_argument("--artifact", action="append", help="Explicit subset, repeatable")
    selection.add_argument("--artifacts-stdin", action="store_true",
                           help="Read a JSON array of selected artifact paths from stdin")
    info.add_argument("--output", type=Path, help="Create a validated metadata JSON file")
    info.add_argument("--json", action="store_true", help="Print JSON instead of the summary")

    make = commands.add_parser("manifest", help="Generate canonical v1 bytes", allow_abbrev=False)
    source = make.add_mutually_exclusive_group(required=True)
    source.add_argument("--metadata", type=Path)
    source.add_argument("--model")
    make.add_argument("--revision")
    make.add_argument("--root", type=Path)
    make.add_argument("--file", action="append")
    make.add_argument("--output", type=Path, help="Write a new file instead of stdout")

    check = commands.add_parser("verify", help="Compare local files to a supplied reference",
                                allow_abbrev=False)
    source = check.add_mutually_exclusive_group(required=True)
    source.add_argument("--manifest", type=Path)
    source.add_argument("--metadata", type=Path)
    check.add_argument("--root", required=True, type=Path)
    check.add_argument("--expected-digest", help="Independently trusted SHA-256 of manifest v1")
    return parser.parse_args(argv)


def run(argv=None):
    args = read_args(argv)
    if args.command == "inspect":
        selected = args.artifact
        if args.artifacts_stdin:
            selected = decode(sys.stdin.buffer.read(MAX_BYTES + 1))
            require(isinstance(selected, list) and selected, "Expected a nonempty artifact list")
        record = inspect(args.model, args.revision, selected)
        data = json.dumps(record, ensure_ascii=False, indent=2, allow_nan=False).encode("utf-8")
        if args.output:
            write(data, args.output)
        if args.json:
            write(data, None)
        else:
            display(record)
        return 0

    progress = progress_reporter()
    if args.metadata:
        if args.command == "manifest":
            require(args.root is None and not args.file and args.revision is None,
                    "Metadata and local file options cannot be combined")
        obj = manifest.from_record(load(args.metadata))
    elif args.command == "verify":
        obj = manifest.normalize(load(args.manifest))
    else:
        require(args.revision and args.root and args.file,
                "Local generation requires --model --revision --root --file")
        obj = manifest.local(args.model, args.revision, args.root, args.file, progress=progress)

    data = manifest.canonical(obj)
    digest = hashlib.sha256(data).hexdigest()
    print(f"Manifest SHA-256 = {digest}", file=sys.stderr)
    if args.command == "manifest":
        write(data, args.output)
        return 0
    if args.expected_digest is not None:
        require(DIGEST.fullmatch(args.expected_digest), "Invalid expected manifest digest")
        if digest != args.expected_digest:
            print("Manifest digest mismatch", file=sys.stderr)
            return 1
    failed = False
    for name, matches in manifest.verify(obj, args.root, progress=progress):
        print(f"{name}  {'Match' if matches else 'Mismatch'}")
        failed |= not matches
    return int(failed)


def main():
    try:
        return run()
    except (KeyboardInterrupt, manifest.Cancelled):
        print("Cancelled", file=sys.stderr)
        return 130
    except FileExistsError:
        print("Output already exists. Choose a new filename.", file=sys.stderr)
    except (OSError, ProviderError, ValueError) as exc:
        print(f"Catalog error: {exc}", file=sys.stderr)
    return 2


if __name__ == "__main__":
    sys.exit(main())
