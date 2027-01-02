"""Load a new combined checkpoint and rank legal moves on public smoke positions."""
import argparse
import json
from pathlib import Path
import subprocess

import numpy as np
from train_combined import build_model, encode, file_hash


def select_moves(cases, predict):
    selected = []
    for case in cases:
        choices = case["choices"]
        values = np.empty(len(choices))
        pending = []
        indices = []
        for i, choice in enumerate(choices):
            if "credit" in choice:
                values[i] = choice["credit"]
            else:
                position = choice["next"]
                pending.extend(encode(position["cells"], position["state"], None, r)
                               for r in range(4))
                indices.append(i)
        if pending:
            estimates = np.asarray(predict(pending))
            if (estimates.size != 4 * len(indices) or not np.isfinite(estimates).all()
                    or np.any((estimates < 0) | (estimates > 1))):
                raise ValueError("Invalid checkpoint win credit")
            values[indices] = 1 - estimates.reshape(-1,4).mean(axis=1)
        winner = int(np.argmax(values))
        selected.append({"ply":case["ply"], "legal":len(choices),
                         "move":choices[winner]["move"], "rootValue":float(values[winner])})
    return selected


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("checkpoint", type=Path)
    parser.add_argument("--kifu-manifest", type=Path, required=True)
    parser.add_argument("--teacher", type=Path, required=True)
    args = parser.parse_args()
    import torch

    torch.set_num_threads(2)
    checkpoint = torch.load(args.checkpoint, map_location="cpu", weights_only=True)
    identity = checkpoint["identity"]
    if (identity["schema"] != "tilearena-combined-policy-v2" or checkpoint["epoch"] != 8
            or identity["kifu"] != file_hash(args.kifu_manifest)
            or identity["teacher"] != file_hash(args.teacher)):
        raise ValueError("Checkpoint does not match the final epoch and current datasets")
    model = build_model()
    model.load_state_dict(checkpoint["model"])
    model.eval()
    fixture = Path(__file__).with_name("checkpoint_move_fixture.mjs")
    cases = json.loads(subprocess.check_output(["node", str(fixture)], text=True))

    def predict(rows):
        batches = [torch.from_numpy(np.stack(arrays)) for arrays in zip(*rows)]
        with torch.inference_mode():
            return model(*batches)[0].sigmoid().numpy()

    print(json.dumps({"move_smoke":"pass","device":"cpu",
                      "selection":select_moves(cases,predict)}))


if __name__=="__main__":
    main()
