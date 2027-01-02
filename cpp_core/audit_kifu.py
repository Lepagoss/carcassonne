"""Audit verified KIFU columns and rank one contested placement per game."""
import json
import sys
from pathlib import Path
import numpy as np
from train_combined import Kifu, file_hash


def stats(x):
    return dict(n=len(x), mean=float(x.mean()), variance=float(x.var()),
                percentiles_5_25_50_75_95=np.percentile(x,[5,25,50,75,95]).tolist())


def audit(k):
    m=k.moves
    g=np.repeat(np.arange(len(k.games)),k.games["n"])
    ply=np.arange(len(m))-k.games["move"][g]+1
    frontier=np.empty(len(m),int)
    for game in k.games:
        board={(0,0)}
        empty={(1,0),(-1,0),(0,1),(0,-1)}
        first=int(game["move"])
        for i in range(first,first+int(game["n"])):
            frontier[i]=len(empty)
            x,y=int(m["x"][i]),int(m["y"][i])
            empty.remove((x,y))
            board.add((x,y))
            empty.update({(x+1,y),(x-1,y),(x,y+1),(x,y-1)}-board)
    scores=k.games["scores"].astype(int)
    final=(scores[g,0]-scores[g,1])*(1-2*m["seat"].astype(int))
    report={"input":file_hash(k.manifest_path),"games":len(k.games)}
    for a,b in [(1,20),(21,50),(51,72),(1,72)]:
        mask=(ply>=a)&(ply<=b)
        locks=m["lock"][mask]
        placed=locks[locks!=254]
        report[f"{a}-{b}"]=dict(lead=stats(m["lead"][mask]),final=stats(final[mask]),
            placements=len(placed),frozen=int(sum((placed==255).astype(int))),
            frozenFraction=float((placed==255).mean()),returnedPlies=stats(placed[placed!=255]),
            emptyFraction=float(m["hole_count"][mask].sum()/frontier[mask].sum()))
    # Retrospective sampling only. Never pass final topology to the search.
    idx=np.flatnonzero(m["segment"])
    offsets=k.games["feature"][g[idx]]
    f=k.features[offsets+m["prefix"][idx]+m["segment"][idx]-1]
    roots=offsets+f["root"]
    sizes=np.bincount(np.repeat(k.games["feature"],k.games["segments"])+k.features["root"])
    seats=np.zeros(len(k.features),np.uint8)
    np.bitwise_or.at(seats,roots,1<<m["seat"][idx])
    selected={}
    for j in np.flatnonzero((seats[roots]==3)&np.isin(f["kind"],[0,3])&
                            (ply[idx]>=18)&(ply[idx]<=48)):
        i=idx[j]
        size=int(sizes[roots[j]])
        rank=size/(1+abs(int(m["lead"][i]))/10)
        game=int(g[i])
        candidate=(rank,game,int(ply[i]),int(f["kind"][j]),size)
        selected[game]=max(selected.get(game,candidate),candidate)
    report["contestedGames"]=len(selected)
    report["ranked"]=sorted(selected.values(),reverse=True)
    return report


if __name__=="__main__":
    print(json.dumps(audit(Kifu(Path(sys.argv[1]))),allow_nan=False))
