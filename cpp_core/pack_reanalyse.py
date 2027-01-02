"""Verify every batch hash, search budget, split and finite C4 training tensor."""
import gzip
import json
from pathlib import Path
import sys
import numpy as np
from train_combined import Teacher, file_hash, split_game


def pack(output,folders):
    seen=set()
    splits=[0,0]
    batches={}
    visits=0
    temp=output.with_suffix(".partial")
    with temp.open("wb") as raw, gzip.GzipFile(filename="",fileobj=raw,mode="wb",mtime=0) as stream:
        for folder in folders:
            for path in sorted(folder.glob("batch-*.jsonl")):
                identity,n,digest=json.loads(path.with_suffix(".json").read_text())
                lines=path.read_bytes().splitlines()
                if digest!=file_hash(path) or n!=len(lines):
                    raise ValueError(f"batch mismatch {path}")
                batches[folder.name+"/"+path.name]=digest
                for line in lines:
                    row=json.loads(line)
                    game=row["game"]
                    if game in seen:
                        raise ValueError("duplicate root game")
                    seen.add(game)
                    splits[int(bool(split_game(game,"n320")))]+=1
                    visits+=sum(row["visits"])
                    for r in range(4):
                        fields=Teacher.parse(row,r,.25)
                        if not all(np.isfinite(v).all() for v in fields):
                            raise ValueError("nonfinite training tensor")
                    stream.write(line+b"\n")
    if min(splits)==0:
        raise ValueError("missing split")
    temp.replace(output)
    manifest=dict(file=output.name,sha256=file_hash(output),bytes=output.stat().st_size,
                  rows=len(seen),train=splits[1],validation=splits[0],visits=visits,
                  schema="tilearena-n320-v1",batches=batches)
    output.with_suffix(".manifest.json").write_text(json.dumps(manifest,indent=2)+"\n")
    print(output.name,len(seen),splits,visits,manifest["sha256"])


if __name__=="__main__":
    pack(Path(sys.argv[1]),list(map(Path,sys.argv[2:])))
