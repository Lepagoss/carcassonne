"""Convert the public Shara KIFU base72 archive using the native replay tool."""
import argparse
import hashlib
import json
from itertools import islice
import mmap
import struct
from pathlib import Path
import re
import shutil
import subprocess
import tempfile
from zipfile import ZipFile

MOVE = re.compile(
    r"^(\d+)\. P([01]) ((?:x[A-X] )*)([A-X]):(-?\d+),(-?\d+)@([0-3])"
    r"(?:\+([A-Z]+))?(?: +\d+)? *(?:#.*)?$"
)
SOURCE_HASH = "3585770ca854fc7c4adc6bace2b6a815f4ea8b979168bf7b535addcc9ac302d9"


def digest(path):
    with path.open("rb") as file:
        return hashlib.file_digest(file, "sha256").hexdigest()


def games(archive):
    seen = set()
    for entry in sorted(archive.namelist()):
        if not entry.endswith(".kifu"):
            continue
        data = archive.read(entry)
        fingerprint = hashlib.sha256(data).digest()
        if fingerprint in seen:
            raise ValueError(f"{entry}: duplicate record")
        seen.add(fingerprint)
        lines = data.decode("utf-8").splitlines()
        for header in ("Format: Carcassonne KIFU v1.0", "Players: 2", "Rules: base72",
                       "Position: startpos"):
            if header not in lines:
                raise ValueError(f"{entry}: missing {header}")
        count = int(next(line.removeprefix("TotalMoves: ") for line in lines
                         if line.startswith("TotalMoves: ")))
        scores = next(line for line in lines if line.startswith("FinalScores: "))
        score = re.fullmatch(r"FinalScores: P0=(\d+) P1=(\d+)", scores)
        if score is None:
            raise ValueError(f"{entry}: final scores")
        moves = []
        for line in lines:
            if not re.match(r"^\d+\.", line):
                continue
            match = MOVE.fullmatch(line)
            if match is None:
                raise ValueError(f"{entry}: invalid move {line}")
            n, seat, skipped, tile, x, y, rot, follower = match.groups()
            if int(n) != len(moves) + 1:
                raise ValueError(f"{entry}: incoherent move numbering")
            discard = "".join(card[1] for card in skipped.split()) or "-"
            moves.append(f"{tile} {seat} {x} {y} {rot} {follower or '-'} {discard}\n")
        if len(moves) != count:
            raise ValueError(f"{entry}: move count")
        yield f"{entry} {count} {score[1]} {score[2]}\n" + "".join(moves)


GAME = struct.Struct("<II12h")
MOVE_ROW = struct.Struct("<IHHhhhH8h31B")
FEATURE = struct.Struct("<H4B")


def verify(directory, counts):
    """Decode and validate every row, including the Float16 target bits."""
    names = ("games", "moves", "features", "holes")
    from contextlib import ExitStack
    with ExitStack() as stack:
        game_file, move_file, feature_file, hole_file = (
            stack.enter_context(mmap.mmap(
                stack.enter_context((directory/f"{name}.bin").open("rb")).fileno(),
                0, access=mmap.ACCESS_READ)) for name in names
        )
        move_index = feature_index = hole_index = ties = 0
        for row in GAME.iter_unpack(game_file):
            start, feature_start, n, segments, score0, score1, *cats = row
            if (start, feature_start) != (move_index, feature_index):
                raise ValueError("noncontiguous game rows")
            if sum(cats[:4]) != score0 or sum(cats[4:]) != score1:
                raise ValueError("final score split")
            ties += score0 == score1
            moves = [MOVE_ROW.unpack_from(move_file,MOVE_ROW.size*(start+i))
                     for i in range(n)]
            final_cells = {(0,0)} | {(row[3],row[4]) for row in moves}
            if len(final_cells)!=n+1:
                raise ValueError("duplicate placement")
            prior_prefix = -1
            for ply, row in enumerate(moves):
                offset, size, prefix, x, y, lead, credit, *data = row
                categories = data[:8]
                tile, rotation, seat, follower, stock0, stock1, lock = data[8:15]
                expected = 0x3800 if score0==score1 else (
                    0x3c00 if (score0>score1)==(seat==0) else 0)
                relative = (sum(categories[:4])-sum(categories[4:]))*(1-2*seat)
                if (credit!=expected or relative!=lead or seat!=ply%2 or
                    tile>=24 or rotation>=4 or stock0>7 or stock1>7 or
                    not prior_prefix<prefix<segments or
                    (follower==0)!=(lock==254) or
                    (follower and lock!=255 and lock>=n-ply)):
                    raise ValueError("move targets")
                prior_prefix = prefix
                if offset != hole_index:
                    raise ValueError("noncontiguous frontier rows")
                for i in range(offset,offset+size):
                    cell = (hole_file[i*2]-71,hole_file[i*2+1]-71)
                    if cell in final_cells:
                        raise ValueError("labelled unfilled cell is occupied")
                hole_index += size
            for i in range(feature_start,feature_start+segments):
                root, kind, completion, owners, release = FEATURE.unpack_from(
                    feature_file,i*FEATURE.size)
                if (root>=segments or kind>3 or completion>2 or
                    (completion==2)!=(kind==3) or owners>3 or
                    (release!=255 and release>=n)):
                    raise ValueError("feature targets")
                identity, root_kind, root_done, root_owners, _ = FEATURE.unpack_from(
                    feature_file,(feature_start+root)*FEATURE.size)
                if (identity,root_kind,root_done,root_owners)!=(root,kind,completion,owners):
                    raise ValueError("inconsistent feature component")
            move_index += n
            feature_index += segments
        if (move_index, feature_index, hole_index, ties) != counts:
            raise ValueError("dataset totals")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", type=Path)
    parser.add_argument("replayer", type=Path)
    parser.add_argument("destination", type=Path)
    parser.add_argument("--limit", type=int)
    args = parser.parse_args()
    if args.destination.exists():
        parser.error("destination already exists")
    if args.limit is not None and args.limit < 1:
        parser.error("--limit must be positive")
    source_hash = digest(args.archive)
    if source_hash != SOURCE_HASH:
        parser.error("unexpected source SHA-256")
    staging = Path(tempfile.mkdtemp(prefix=".kifu-", dir=args.destination.parent))
    try:
        with ZipFile(args.archive) as source, tempfile.TemporaryFile() as result:
            with subprocess.Popen([str(args.replayer.resolve()), str(staging)],
                                  stdin=subprocess.PIPE, stdout=result) as process:
                try:
                    with process.stdin as pipeline:
                        for record in islice(games(source), args.limit):
                            pipeline.write(record.encode("ascii"))
                except BrokenPipeError:
                    pass  # The native converter reports the record and ply on stderr.
                if process.wait():
                    raise RuntimeError("native replay failed")
            result.seek(0)
            count, moves, ties, discarded, segments, holes = map(int, result.read().split())
        if args.limit is None and (count, moves, ties) != (10066, 714259, 209):
            raise ValueError("archive totals")
        lengths = {"games.bin": count*32, "moves.bin": moves*63,
                   "features.bin": segments*6, "holes.bin": holes*2}
        files = {}
        for name, length in lengths.items():
            path = staging/name
            if path.stat().st_size != length:
                raise ValueError(f"wrong size for {name}: {path.stat().st_size} vs {length}")
            files[name] = {"size": length, "sha256": digest(path)}
        verify(staging, (moves, segments, holes, ties))
        manifest = {"schema": "tilearena-kifu-v1", "source_sha256": source_hash,
                    "byte_order": "little", "games": count, "moves": moves, "ties": ties,
                    "discarded": discarded, "segments": segments, "holes": holes, "files": files}
        (staging/"manifest.json").write_text(json.dumps(manifest, indent=2)+"\n")
        staging.rename(args.destination)
        print(json.dumps(manifest, indent=2))
    finally:
        if staging.exists():
            shutil.rmtree(staging)


if __name__ == "__main__":
    main()
