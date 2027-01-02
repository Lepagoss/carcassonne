"""Small public fixture for the input contract and C4 dry run."""
from pathlib import Path
import tempfile

import numpy as np

from train_combined import GAMES, MOVES, FEATURES, Kifu, Teacher, dry_run, file_hash, split_game
import json


def teacher_row(game):
    return {"schema":"tilearena-n320-v1","game":game,
            "state":{"seat":0,"current":1,"stock":[7,7],"bag":[0]*24,"lead":0},
            "cells":[[0,0,3,0,-1,0],[1,0,20,1,-1,0]],"finalLead":0,
            "outcome":.5,"visits":[240,80],"q":[.75,.25]}


def main():
    with tempfile.TemporaryDirectory() as name:
        d=Path(name)
        games=np.zeros(1,dtype=GAMES)
        games["n"]=2
        games["segments"]=9
        moves=np.zeros(2,dtype=MOVES)
        moves["credit"]=.5
        moves["tile"]=[1,2]
        moves["x"]=[1,1]
        moves["y"]=[0,1]
        moves["prefix"]=[4,6]
        moves["rotation"]=[1,0]
        moves["seat"]=[0,1]
        moves["stock"]=[[7,7],[7,7]]
        moves["lock"]=254
        features=np.zeros(9,dtype=FEATURES)
        features["completion"]=1
        features["completion"][0]=2
        files={}
        for filename,rows in [("games.bin",games),("moves.bin",moves),("features.bin",features)]:
            p=d/filename
            rows.tofile(p)
            files[filename]={"size":p.stat().st_size,"sha256":file_hash(p)}
        (d/"manifest.json").write_text(json.dumps({
            "schema":"tilearena-kifu-v1","byte_order":"little","games":1,
            "moves":2,"segments":9,"files":files,
        }))
        n320=d/"teacher.jsonl"
        train_id=next(str(i) for i in range(100) if split_game(str(i),"n320"))
        valid_id=next(str(i) for i in range(100) if not split_game(str(i),"n320"))
        n320.write_text("".join(json.dumps(teacher_row(key))+"\n"
                                for key in [train_id,valid_id]))
        teacher=Teacher(n320)
        assert Kifu(d).get(0,0,0)[7][0,0]==-1
        assert split_game("kifu:42","n320")==split_game(42,"kifu")
        pos=teacher.groups[train_id][0]
        assert teacher.get(pos,0,.25)[4]==.53125
        bad=teacher_row("wrong")
        bad["visits"]=[239,80]
        try:
            teacher.parse(bad,0,.25)
        except ValueError:
            pass
        else:
            raise AssertionError("incorrect N320 search budget admitted")
        dry_run(Kifu(d),teacher,.25)


if __name__=="__main__":
    main()
