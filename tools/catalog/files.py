"""Read only regular, stable files without following symbolic links or junctions."""
import os
import stat
from contextlib import contextmanager
from pathlib import Path


def _check_path(path):
    for part in (*reversed(path.parents), path):
        meta = part.lstat()
        if stat.S_ISLNK(meta.st_mode) or (
            getattr(meta, "st_file_attributes", 0) & stat.FILE_ATTRIBUTE_REPARSE_POINT
        ):
            raise ValueError("Links and reparse points are not allowed")
    if not stat.S_ISREG(meta.st_mode):
        raise ValueError("Expected a regular file")
    return meta


def _opener(filename, flags):
    return os.open(filename, flags | getattr(os, "O_NOFOLLOW", 0)
                   | getattr(os, "O_NONBLOCK", 0))


@contextmanager
def regular_reader(path):
    absolute = Path(path).absolute()
    initial = _check_path(absolute)
    with open(absolute, "rb", opener=_opener) as stream:
        if not os.path.samestat(initial, os.fstat(stream.fileno())):
            raise ValueError("File changed before reading")
        yield stream, initial.st_size
        final = _check_path(absolute)
        if (not os.path.samestat(initial, final) or initial.st_size != final.st_size
                or initial.st_mtime_ns != final.st_mtime_ns):
            raise ValueError("File changed during reading")
