"""Tests for teacher staging, temperature limits and checkpoint move selection."""
import gzip
import json
from pathlib import Path
import tempfile
import sys
from unittest.mock import Mock, patch

import numpy as np
from checkpoint_move_smoke import select_moves
import pc_pipeline
from train_combined_test import teacher_row
from train_combined import split_game


with tempfile.TemporaryDirectory() as name:
    root = Path(name)
    ids = [next(str(i) for i in range(100) if bool(split_game(str(i),"n320")) == value)
           for value in (True, False)]
    original = teacher_row(ids[0])
    path = root / "teacher-n320-shard.jsonl.gz"
    with gzip.open(path,"wt",encoding="utf-8") as file:
        file.write(json.dumps(original)+"\n")
        file.write(json.dumps(original)+"\n")
        file.write(json.dumps({"schema":"tilearena-n320-game-v1","game":ids[1],
                              "positions":[teacher_row(ids[1])]})+"\n")
    target = root / "teacher-n320.jsonl"
    result = pc_pipeline.prepare_teacher([root],[],target)
    assert result == target
    assert len(result.read_text().splitlines()) == 2
    assert pc_pipeline.prepare_teacher([root],[],target) == target
    ambiguous = teacher_row(ids[0])
    ambiguous["q"] = [.8,.2]
    conflict = root / "teacher-conflict.jsonl"
    conflict.write_text(json.dumps(ambiguous)+"\n")
    before = target.read_bytes()
    try:
        pc_pipeline.prepare_teacher([root],[],target)
    except ValueError as exc:
        assert "conflicting duplicate" in str(exc)
    else:
        raise AssertionError("N320 conflict accepted")
    assert target.read_bytes() == before

with patch("pc_pipeline.temperature",return_value=71):
    pc_pipeline.check_temp("GPU-test",72)
with patch("pc_pipeline.temperature",return_value=72):
    try:
        pc_pipeline.check_temp("GPU-test",72)
    except RuntimeError as exc:
        assert "72" in str(exc)
    else:
        raise AssertionError("GPU temperature cap not applied")

child = Mock()
child.poll.return_value = None
with patch("pc_pipeline.temperature",side_effect=[71,72]), \
     patch("pc_pipeline.subprocess.Popen",return_value=child) as spawn:
    try:
        pc_pipeline.guarded_training(["test-child"],"GPU-test",72)
    except RuntimeError as exc:
        assert "Aborted training" in str(exc)
    else:
        raise AssertionError("Running child survived thermal cutoff")
    child.kill.assert_called_once()
    child.wait.assert_called_once()
    assert spawn.call_args.kwargs["env"]["CUDA_VISIBLE_DEVICES"] == "GPU-test"


synthetic = teacher_row("fixture")
cases = [{"ply":1,"choices":[{"move":[0,1,1,None],"credit":.5},
                            {"move":[0,-1,0,None],"next":synthetic}]}]
winner=select_moves(cases,lambda rows: np.full(len(rows),.125))
assert winner[0]["move"]==[0,-1,0,None] and winner[0]["rootValue"]==.875
print("PC pipeline teacher, thermal threshold and legal move ranking PASS")

if len(sys.argv)==2:
    ids=[next(str(i) for i in range(100) if bool(split_game(str(i),"n320"))==train)
         for train in (True,False)]
    Path(sys.argv[1]).write_text("".join(json.dumps(teacher_row(key))+"\n" for key in ids),
                                encoding="utf-8")
