"""Prepare and run the local KIFU/N320 training pipeline."""
import argparse
from contextlib import contextmanager
import gzip
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tarfile
import tempfile
import time
from urllib.request import urlopen

from train_combined import Kifu, Teacher, dry_run, file_hash

CORE = Path(__file__).resolve().parent
REPO = CORE.parent
KIFU_RELEASE = ("https://github.com/kuboyoo/sharakussonne/releases/download/"
                "v1.0.0/kifu-dataset-10k.zip")
REFERENCE = CORE / "kifu-v1-reference.json"
CHECKPOINT_STEM = "epoch008-step00004976"


@contextmanager
def pipeline_lock(work):
    """The OS releases this lock when the process exits, including aborts."""
    with (work / "pipeline.lock").open("a+b") as lock:
        if os.name == "nt":
            import msvcrt
            if lock.tell() == 0:
                lock.write(b"0")
                lock.flush()
            lock.seek(0)
            msvcrt.locking(lock.fileno(), msvcrt.LK_NBLCK, 1)
        else:
            import fcntl
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        yield


def verify_release_dataset(path, reference):
    got = json.loads((path / "manifest.json").read_text(encoding="utf-8"))
    if got != reference:
        raise ValueError(f"{path}: KIFU manifest differs from the verified release")
    for name, metadata in reference["files"].items():
        file = path / name
        if file.stat().st_size != metadata["size"] or file_hash(file) != metadata["sha256"]:
            raise ValueError(f"{file}: KIFU size or SHA-256 mismatch")


def prepare_kifu(work, roots):
    reference = json.loads(REFERENCE.read_text(encoding="utf-8"))
    target = work / "kifu-v1-final"
    for path in [target, *(root / "kifu-v1-final" for root in roots)]:
        if path.is_dir():
            verify_release_dataset(path, reference)
            return path
    for root in roots:
        packed = root / "kifu-v1-final.tar.gz"
        if not packed.is_file():
            continue
        if file_hash(packed) != "de9ac905803de6b787c85ef165278db5b0fcc662f7bc41d36069ce47a9a13062":
            raise ValueError(f"{packed}: packed dataset SHA-256 mismatch")
        with tempfile.TemporaryDirectory(prefix=".kifu-", dir=work) as temporary:
            installed = Path(temporary) / "dataset"
            installed.mkdir()
            with tarfile.open(packed, "r:gz") as source:
                for name in ("manifest.json", *reference["files"]):
                    member = source.getmember(f"kifu-v1-final/{name}")
                    if not member.isfile():
                        raise ValueError(f"{name}: packed member is not a regular file")
                    with source.extractfile(member) as data, (installed / name).open("wb") as file:
                        shutil.copyfileobj(data, file)
            verify_release_dataset(installed, reference)
            installed.rename(target)
        return target
    archive = work / "kifu-dataset-10k.zip"
    if not archive.exists():
        partial = archive.with_suffix(".partial")
        try:
            with urlopen(KIFU_RELEASE, timeout=60) as response, partial.open("wb") as file:
                shutil.copyfileobj(response, file, length=1024 * 1024)
            if file_hash(partial) != reference["source_sha256"]:
                raise ValueError("Downloaded KIFU archive failed SHA-256")
            partial.replace(archive)
        finally:
            partial.unlink(missing_ok=True)
    if file_hash(archive) != reference["source_sha256"]:
        raise ValueError(f"{archive}: source SHA-256 mismatch")
    build = work / "cmake-kifu"
    subprocess.run(["cmake", "-S", str(CORE), "-B", str(build),
                    "-DCORE_KIFU_ONLY=ON", "-DCMAKE_BUILD_TYPE=Release"], check=True)
    subprocess.run(["cmake", "--build", str(build), "--target", "kifu_import",
                    "--config", "Release", "--parallel", "2"], check=True)
    binary = "kifu_import.exe" if os.name == "nt" else "kifu_import"
    replayer = next((p for p in (build / "Release" / binary, build / binary)
                     if p.is_file()), None)
    if replayer is None:
        raise ValueError("CMake finished without the KIFU replay executable")
    subprocess.run([sys.executable, str(CORE / "import_kifu.py"), str(archive),
                    str(replayer), str(target)], check=True)
    verify_release_dataset(target, reference)
    return target


def teacher_files(roots, explicit, target):
    if explicit:
        return sorted(set(path.resolve() for path in explicit))
    paths = set()
    for root in roots:
        if not root.is_dir():
            continue
        for pattern in ("*n320*.jsonl", "*n320*.jsonl.gz", "*teacher*.jsonl", "*teacher*.jsonl.gz"):
            paths.update(p.resolve() for p in root.rglob(pattern) if p.is_file())
    paths.discard(target.resolve())
    return sorted(paths)


def prepare_teacher(roots, explicit, target):
    paths = teacher_files(roots, explicit, target)
    if not paths:
        if target.is_file() and not explicit:
            Teacher(target)
            return target
        raise ValueError("No N320 JSONL found. Set -DataRoot or -Teacher to local exports.")
    seen = {}
    partial = target.with_suffix(".partial")
    try:
        with partial.open("w", encoding="utf-8", newline="\n") as out:
            for path in paths:
                opener = gzip.open if path.suffix == ".gz" else open
                with opener(path, "rt", encoding="utf-8-sig") as file:
                    for number, line in enumerate(file, 1):
                        if not line.strip():
                            continue
                        try:
                            row = json.loads(line)
                            if row.get("schema") == "tilearena-n320-game-v1":
                                game = row["game"]
                                rows = [dict(position, schema="tilearena-n320-v1", game=game)
                                        for position in row["positions"]]
                            else:
                                rows = [row]
                            for record in rows:
                                Teacher.parse(record, 0, .25)
                                key = (record["game"], len(record["cells"]))
                                canonical = json.dumps(record, sort_keys=True, separators=(",", ":"))
                                if key in seen:
                                    if seen[key] != canonical:
                                        raise ValueError("conflicting duplicate game/ply")
                                    continue
                                seen[key] = canonical
                                out.write(canonical + "\n")
                        except (ValueError, KeyError, TypeError, AttributeError) as error:
                            raise ValueError(f"{path}:{number}: {error}") from error
        Teacher(partial)
        if target.exists() and file_hash(partial) == file_hash(target):
            return target
        partial.replace(target)
        print(f"N320: {len(seen)} verified positions from {len(paths)} files", flush=True)
        return target
    finally:
        partial.unlink(missing_ok=True)


def inspect_checkpoint(roots):
    candidates = sorted({p.resolve() for root in roots if root.is_dir()
                         for p in root.rglob(CHECKPOINT_STEM + "*.pt")})
    if not candidates:
        print(f"No local checkpoint matching {CHECKPOINT_STEM}", flush=True)
        return
    try:
        import torch
        for path in candidates:
            try:
                payload = torch.load(path, map_location="cpu", weights_only=True)
                metrics = payload.get("metrics", {}) if isinstance(payload, dict) else {}
                for key in ("validation", "val", "validation_metrics", "val_metrics"):
                    if isinstance(payload, dict) and isinstance(payload.get(key), dict):
                        metrics = dict(metrics, **{key: payload[key]})
                def numeric(value):
                    if isinstance(value, dict):
                        return {str(k): numeric(v) for k, v in value.items()
                                if isinstance(v, (dict, float, int))}
                    return value if isinstance(value, (int, float)) else None
                print(json.dumps({"checkpoint": path.name, "metrics": numeric(metrics),
                                  "epoch": numeric(payload.get("epoch")) if isinstance(payload, dict) else None,
                                  "step": numeric(payload.get("step")) if isinstance(payload, dict) else None}),
                      flush=True)
            except Exception as error:
                print(f"{path.name}: metrics unavailable ({type(error).__name__})", flush=True)
    except ImportError:
        print("PyTorch unavailable for checkpoint metadata inspection", flush=True)


def smi(query, selector=None, group="gpu"):
    cmd = ["nvidia-smi", f"--query-{group}={query}", "--format=csv,noheader,nounits"]
    if selector:
        cmd.extend(["-i", selector])
    return subprocess.check_output(cmd, text=True, timeout=5).strip()


def select_gpu():
    devices = [line.split(",", 1) for line in smi("uuid,name").splitlines()]
    matches = [uid.strip() for uid, name in devices
               if uid.strip().startswith("GPU-") and re.search(r"\bRTX 3060\b", name, re.I)]
    if len(matches) != 1:
        raise ValueError("Expected exactly one RTX 3060 in nvidia-smi")
    uuid = matches[0]
    jobs = smi("gpu_uuid,pid", group="compute-apps")
    if any(line.partition(",")[0].strip() == uuid for line in jobs.splitlines()):
        raise RuntimeError("The RTX 3060 already has an active CUDA process")
    return uuid


def temperature(uuid):
    return int(smi("temperature.gpu", uuid))


def check_temp(uuid, limit):
    actual = temperature(uuid)
    if actual >= limit:
        raise RuntimeError(f"GPU temperature is {actual} C, stopping at limit {limit} C")


def guarded_training(command, uuid, limit):
    check_temp(uuid, limit)
    env = dict(os.environ, CUDA_VISIBLE_DEVICES=uuid)
    child = subprocess.Popen(command, env=env)
    try:
        sample = 0
        while child.poll() is None:
            current = temperature(uuid)
            if sample % 15 == 0:
                print(f"GPU {current} C", flush=True)
            if current >= limit:
                raise RuntimeError(f"GPU reached {current} C. Aborted training at limit {limit} C.")
            sample += 1
            time.sleep(2)
        if child.returncode:
            raise subprocess.CalledProcessError(child.returncode, command)
    finally:
        if child.poll() is None:
            child.kill()
            child.wait()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    default_dir = Path(os.environ.get("LOCALAPPDATA", Path.home())) / "TileArena" / "cpu-training-tools"
    parser.add_argument("--work-dir", type=Path, default=default_dir)
    parser.add_argument("--data-root", type=Path, action="append", default=[])
    parser.add_argument("--teacher", type=Path, action="append", default=[])
    parser.add_argument("--max-gpu-c", type=int, default=72)
    parser.add_argument("--prepare-only", action="store_true")
    args = parser.parse_args()
    if not 1 <= args.max_gpu_c <= 72:
        parser.error("--max-gpu-c must be between 1 and 72")
    work = args.work_dir.resolve()
    work.mkdir(parents=True, exist_ok=True)
    configured = os.environ.get("TILEARENA_LOCAL_DATA")
    roots = list(dict.fromkeys([work, *[p.resolve() for p in args.data_root],
                               *([Path(configured).resolve()] if configured else []),
                               *(REPO / name for name in ("training", "exports", "artifacts", "checkpoints")),
                               Path.cwd(), REPO]))
    with pipeline_lock(work):
        inspect_checkpoint(roots)
        teacher = prepare_teacher(roots, args.teacher, work / "teacher-n320.jsonl")
        kifu = prepare_kifu(work, roots)
        dry_run(Kifu(kifu), Teacher(teacher), .25)
        if args.prepare_only:
            return
        output = work / "combined-policy-v2"
        latest = output / "epoch-008.pt"
        if not latest.is_file():
            uuid = select_gpu()
            if subprocess.run([sys.executable, "-c",
                               "import torch; assert torch.cuda.is_available()"],
                              env=dict(os.environ, CUDA_VISIBLE_DEVICES=uuid)).returncode:
                raise RuntimeError("CUDA PyTorch is unavailable on the chosen RTX 3060")
            train = [sys.executable, str(CORE / "train_combined.py"), "--kifu", str(kifu),
                     "--teacher", str(teacher), "--out", str(output), "--device", "cuda",
                     "--epochs", "8"]
            previous = sorted(output.glob("epoch-[0-9][0-9][0-9].pt"))
            if previous:
                train.extend(["--resume", str(previous[-1])])
            guarded_training(train, uuid, args.max_gpu_c)
        subprocess.run([sys.executable, str(CORE / "checkpoint_move_smoke.py"), str(latest),
                        "--kifu-manifest", str(kifu / "manifest.json"),
                        "--teacher", str(teacher)], check=True)


if __name__ == "__main__":
    main()
