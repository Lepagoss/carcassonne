"""Generate deterministic, resumable JSONL batches from ranked KIFU games."""
from concurrent.futures import ThreadPoolExecutor
import json
from pathlib import Path
import subprocess
import sys
from train_combined import Kifu, Teacher, file_hash


def generate(item):
    _,g,p,_,_=item
    start=int(k.games[g]["move"])
    rows=k.moves[start:start+p]
    m=rows[-1]
    seed=734+g
    state=dict(current=int(m["tile"]),seat=int(m["seat"]),lead=int(m["lead"]),
               stock=m["stock"].tolist(),bag=m["bag"].tolist())
    inputs=[seed,p,state["current"],state["seat"],state["lead"],*state["stock"]]
    cells=[[0,0,3,0,-1,0]]
    for j,row in enumerate(rows[:-1]):
        x,y,t,r,s,a,l=(int(row[key]) for key in
            ("x","y","tile","rotation","segment","seat","lock"))
        inputs.extend([x,y,t,r,s,a])
        active=s and j+l>=p-1
        cells.append([x,y,t,r,a if active else -1,s if active else 0])
    payload=" ".join(map(str,inputs+state["bag"]))+"\n"
    lines=subprocess.check_output([exe],input=payload,text=True).splitlines()
    n,best=map(int,lines[0].split())
    lead,lock=map(int,lines[-1].split())
    actions=[]; visits=[]; q=[]
    for line in lines[1:-1]:
        *move,count,value=line.split()
        actions.append(list(map(int,move)))
        visits.append(int(count))
        q.append(float(value))
    if n!=len(actions) or not visits[best]:
        raise ValueError("search result")
    record=dict(schema="tilearena-n320-v1",game=f"kifu:{g}",seed=seed,state=state,
                cells=cells,finalLead=lead,outcome=1 if lead>0 else 0 if lead<0 else .5,
                actions=actions,chosen=best,lock=lock,visits=visits,q=q)
    Teacher.parse(record,0,.25)
    return json.dumps(record,allow_nan=False,separators=(",",":"))+"\n"


if __name__=="__main__":
    _,dataset,audit,exe,out,limit,threads=sys.argv
    k=Kifu(Path(dataset))
    report=json.loads(Path(audit).read_text())
    if report["input"]!=file_hash(k.manifest_path):
        raise ValueError("audit mismatch")
    ranked=report["ranked"][:int(limit)]
    dest=Path(out)
    dest.mkdir(exist_ok=True)
    identity=[file_hash(Path(exe)),file_hash(Path(audit)),file_hash(Path(__file__))]
    with ThreadPoolExecutor(int(threads)) as pool:
        for i in range(0,len(ranked),32):
            path=dest/f"batch-{i:06}.jsonl"
            meta=path.with_suffix(".json")
            batch=ranked[i:i+32]
            if path.exists() and meta.exists() and json.loads(meta.read_text())==[
                    identity,len(batch),file_hash(path)]:
                continue
            tmp=path.with_suffix(".tmp")
            tmp.write_text("".join(pool.map(generate,batch)))
            tmp.replace(path)
            meta.write_text(json.dumps([identity,len(batch),file_hash(path)]))
            print(i+len(batch),flush=True)
