"""Train a new public-state value model from KIFU plus N320 teacher rows."""
import argparse
import hashlib
import json
from pathlib import Path
import math
import os

import numpy as np

TILES = "ABCDEFGHIJKLMNOPQRSTUVWX"
PARTS = (3,2,1,4,2,3,3,3,3,4,4,7,2,2,4,4,2,2,4,4,3,3,6,8)
GAMES = np.dtype([
    ("move","<u4"),("feature","<u4"),("n","<u2"),("segments","<u2"),
    ("scores","<i2",2),("categories","<i2",(2,4)),
])
MOVES = np.dtype([
    ("holes","<u4"),("hole_count","<u2"),("prefix","<u2"),
    ("x","<i2"),("y","<i2"),("lead","<i2"),("credit","<f2"),
    ("categories","<i2",(2,4)),("tile","u1"),("rotation","u1"),
    ("seat","u1"),("segment","u1"),("stock","u1",2),("lock","u1"),
    ("bag","u1",24),
])
FEATURES = np.dtype([
    ("root","<u2"),("kind","u1"),("completion","u1"),("owners","u1"),("release","u1"),
])


def file_hash(path):
    with open(path,"rb") as file:
        return hashlib.file_digest(file,"sha256").hexdigest()


def check(condition, message):
    if not condition:
        raise ValueError(message)


def rotate(x,y,r):
    for _ in range(r):
        x,y=-y,x
    return x,y


def encode(cells,context,action,rotation):
    """Fixed-capacity token buffers. Only state and current decision geometry."""
    x = np.zeros((72,9), dtype=np.float32)
    tile = np.zeros(72,dtype=np.int64)
    for i,(cx,cy,t,turn,seat,segment) in enumerate(cells):
        cx,cy=rotate(cx,cy,rotation)
        x[i,:5]=(cx/16,cy/16,float(seat==context["seat"]),
                 float(seat>=0 and seat!=context["seat"]),segment/8)
        x[i,5+(turn+rotation)%4]=1
        tile[i]=t+1
    current=np.zeros(24,dtype=np.float32)
    current[context["current"]]=1
    seat=context["seat"]
    stock=context["stock"]
    board_context=np.concatenate((
        current,np.array(context["bag"],dtype=np.float32)/9,
        np.array([context["lead"]/100,stock[seat]/7,stock[1-seat]/7,len(cells)/72],
                 dtype=np.float32),
    ))
    chosen=np.zeros(7,dtype=np.float32)
    if action is not None:
        ax,ay,ar,segment=action
        ax,ay=rotate(ax,ay,rotation)
        chosen[:3]=(ax/16,ay/16,segment/8)
        chosen[3+(ar+rotation)%4]=1
    return x,tile,board_context,chosen


def policy_target(actions,counts,r):
    # Marginals over board coordinates, orientation and local follower slot.
    y=np.zeros(299,np.float32)
    for (x0,y0,turn,seg),n in zip(actions,counts,strict=True):
        x,z=rotate(x0,y0,r)
        check(-71<=x<=71 and -71<=z<=71 and 0<=turn<4 and 0<=seg<=8,"policy action")
        y[[71+x,214+z,286+(turn+r)%4,290+seg]]+=n
    return y/sum(counts) if counts else y


class Kifu:
    def __init__(self, path):
        self.manifest_path=path/"manifest.json"
        m=json.loads(self.manifest_path.read_text())
        check(m["schema"]=="tilearena-kifu-v1" and m["byte_order"]=="little","KIFU schema")
        for name,expected in m["files"].items():
            file=path/name
            check(file.stat().st_size==expected["size"] and file_hash(file)==expected["sha256"],
                  f"KIFU integrity: {name}")
        self.games=np.memmap(path/"games.bin",dtype=GAMES,mode="r")
        self.moves=np.memmap(path/"moves.bin",dtype=MOVES,mode="r")
        self.features=np.memmap(path/"features.bin",dtype=FEATURES,mode="r")
        check((len(self.games),len(self.moves),len(self.features))==
              (m["games"],m["moves"],m["segments"]), "KIFU row counts")

    def get(self,g,p,r):
        game=self.games[g]
        moves=self.moves[int(game["move"]):int(game["move"])+p+1]
        row=moves[-1]
        actor=int(row["seat"])
        cells=[(0,0,3,0,-1,0)]
        for j,move in enumerate(moves[:-1]):
            lock=int(move["lock"])
            active=lock==255 or (lock!=254 and j+lock>=p)
            cells.append((int(move["x"]),int(move["y"]),int(move["tile"]),
                          int(move["rotation"]),int(move["seat"]) if active else -1,
                          int(move["segment"]) if active else 0))
        action=tuple(int(row[k]) for k in ("x","y","rotation","segment"))
        features=self.features[int(game["feature"]):int(game["feature"])+int(row["prefix"])]
        ownership=np.full((72,8),-1,dtype=np.int64)
        complete=ownership.copy()
        offset=0
        for i,(_,_,tile,_,_,_) in enumerate(cells):
            width=PARTS[tile]
            observed=features[offset:offset+width]
            owner=observed["owners"]
            ownership[i,:width]=owner if actor==0 else ((owner&1)<<1)|((owner&2)>>1)
            complete[i,:width]=np.where(observed["completion"]<2,observed["completion"].astype(np.int64),-1)
            offset+=width
        check(offset==len(features),"KIFU feature prefix")
        context={"current":int(row["tile"]),"seat":actor,"stock":row["stock"],
                 "bag":row["bag"],"lead":int(row["lead"])}
        scores=game["scores"]
        lock=int(row["lock"])
        return (*encode(cells,context,action,r),float(row["credit"]),
                (int(scores[actor])-int(scores[1-actor]))/100,
                ownership,complete,-1 if lock in (254,255) else lock/71,
                -1 if lock==254 else float(lock==255),policy_target([action],[1],r))


class Teacher:
    """Indexed JSONL. Offsets and game grouping stay in RAM, input rows on disk."""
    def __init__(self,path):
        self.path=path
        self.groups={}
        with path.open("rb") as file:
            while True:
                pos=file.tell()
                line=file.readline()
                if not line:
                    break
                row=json.loads(line)
                game=row["game"]
                check(isinstance(game,str) and game, "N320 game id")
                self.parse(row,0,0.25)
                self.groups.setdefault(game,[]).append(pos)
        check(len(self.groups)>=2,"at least two distinct N320 games required")

    def get(self,pos,r,distill):
        with self.path.open("rb") as file:
            file.seek(pos)
            return self.parse(json.loads(file.readline()),r,distill)

    @staticmethod
    def parse(row,r,distill):
        check(row["schema"]=="tilearena-n320-v1","N320 schema")
        cells=row["cells"]
        context=row["state"]
        check(0<len(cells)<=71 and context["seat"] in (0,1)
              and 0<=context["current"]<24 and len(context["bag"])==24
              and len(context["stock"])==2 and all(0<=v<=9 for v in context["bag"])
              and all(0<=v<=7 for v in context["stock"])
              and math.isfinite(context["lead"]), "N320 state")
        check(all(len(cell)==6 and all(type(v) is int for v in cell)
                  and -71<=cell[0]<=71 and -71<=cell[1]<=71 and 0<=cell[2]<24
                  and 0<=cell[3]<4 and cell[4] in (-1,0,1)
                  and (cell[5]==0 if cell[4]==-1 else 1<=cell[5]<=PARTS[cell[2]])
                  for cell in cells), "N320 cells")
        check(len({tuple(cell[:2]) for cell in cells})==len(cells),"N320 duplicate tile")
        outcome=row["outcome"]
        counts=row["visits"]
        q=row["q"]
        check(outcome in (0,.5,1) and len(counts)==len(q)>0 and sum(counts)==320
              and all(type(n) is int and n>=0 for n in counts)
              and all(0<=v<=1 for v in q), "N320 search targets")
        value=(1-distill)*outcome+distill*sum(n*v for n,v in zip(counts,q))/320
        lead=row["finalLead"]/100
        check(math.isfinite(lead) and (1 if lead>0 else 0 if lead<0 else .5)==outcome,
              "N320 final lead")
        ownership=np.full((72,8),-1,dtype=np.int64)
        complete=ownership.copy()
        # Missing auxiliary labels remain masked. No imitation of N320
        # features for which the source contains no target.
        actions=row.get("actions",[])
        chosen=None
        lock=254
        if actions:
            check(len(actions)==len(counts) and 0<=row["chosen"]<len(actions)
                  and counts[row["chosen"]]>0,"chosen search action")
            chosen=actions[row["chosen"]]
            lock=row["lock"]
            check(lock in (254,255) or 0<=lock<=71,"search lock")
            check((chosen[3]==0)==(lock==254),"search follower")
        return (*encode(cells,context,chosen,r),value,lead,ownership,complete,
                lock/71 if lock<254 else -1,-1 if lock==254 else float(lock==255),
                policy_target(actions,counts if actions else [],r))


def split_game(group,source):
    if source=="n320" and str(group).startswith("kifu:"):
        return split_game(int(group[5:]),"kifu")
    return int.from_bytes(hashlib.sha256(f"{source}:{group}".encode()).digest()[:4],"little")%10


def pack(rows):
    return tuple(np.stack(field) for field in zip(*rows))


def dry_run(kifu,teacher,distill):
    g=0
    p=min(12,int(kifu.games[g]["n"])-1)
    teacher_split={bool(split_game(game,"n320")) for game in teacher.groups}
    check(len(teacher_split)==2,"N320 needs games in both deterministic splits")
    pos=next(iter(teacher.groups.values()))[0]
    rows=[kifu.get(g,p,r) for r in range(4)]+[teacher.get(pos,r,distill) for r in range(4)]
    batch=pack(rows)
    check(all(np.isfinite(field).all() for field in batch),"nonfinite input")
    for start in (0,4):
        for r in range(4):
            a,b=rows[start+r][0],rows[start+(r+1)%4][0]
            check(np.array_equal(a[:,0],b[:,1]) and np.array_equal(-a[:,1],b[:,0]),
                  "C4 coordinates")
            occupied=rows[start+r][1]!=0
            check(np.array_equal(np.roll(a[occupied,5:9],1,axis=1),b[occupied,5:9]),
                  "C4 tile orientation")
            check(rows[start+r][4:6]==rows[start][4:6],"C4 label")
    print(json.dumps({"dry_run":"pass","kifu_games":len(kifu.games),
                      "teacher_games":len(teacher.groups),"shapes":[list(x.shape) for x in batch]}))


def build_model():
    from torch import nn
    from torch.nn import functional as F
    import torch

    class Net(nn.Module):
        def __init__(self):
            super().__init__()
            self.tile=nn.Embedding(25,32,padding_idx=0)
            self.entry=nn.Linear(41,96)
            self.context=nn.Linear(52,96)
            self.layers=nn.TransformerEncoder(
                nn.TransformerEncoderLayer(96,4,192,dropout=0,batch_first=True),
                2,enable_nested_tensor=False,
            )
            self.policy=nn.Linear(96,299)
            self.value=nn.Linear(96,1)
            self.score=nn.Linear(96,1)
            self.owner=nn.Linear(96,32)
            self.complete=nn.Linear(96,8)
            self.lock=nn.Sequential(nn.Linear(103,64),nn.SiLU(),nn.Linear(64,2))

        def forward(self,x,tile,context,action):
            z=self.entry(torch.cat([x,self.tile(tile)],dim=-1))
            tokens=torch.cat([self.context(context).unsqueeze(1),z],dim=1)
            mask=F.pad(tile==0,(1,0),value=False)
            tokens=self.layers(tokens,src_key_padding_mask=mask)
            pool=tokens[:,0]
            pieces=tokens[:,1:]
            return (self.value(pool).flatten(),self.score(pool).flatten(),
                    self.owner(pieces).reshape(-1,72,8,4),self.complete(pieces),
                    self.lock(torch.cat([pool,action],dim=-1)),self.policy(pool))

    return Net()


# Training target standard deviations after scaling final lead by 100 and
# returned plies by 71. Include the Bernoulli variance of the frozen flag.
LOCK_WEIGHT=(333.61899064632127/10000 /
             (162.7958527692409/71**2+.40468361*(1-.40468361)))**.5


def guarded_backward(model,value,policy,aux):
    """Project conflicting task gradients in the shared transformer only."""
    import torch
    shared=[p for name,p in model.named_parameters()
            if name.split(".")[0] in ("tile","entry","context","layers")]
    def grad(task):
        return torch.cat([x.flatten() for x in torch.autograd.grad(
            task,shared,retain_graph=True)])
    v,p=grad(value),grad(policy)
    dot=v@p
    def remove(x,y):
        return x-y*((x@y).clamp(max=0)/(y@y).clamp(min=1e-12))
    main=remove(v,p)+remove(p,v)
    (value+policy+aux).backward()
    extra=torch.cat([x.grad.flatten() for x in shared])-v-p
    merged=main+remove(extra,main)
    for param,chunk in zip(shared,merged.split([x.numel() for x in shared])):
        param.grad.copy_(chunk.view_as(param))
    return (dot<0).float()


def train(args,kifu,teacher):
    import torch
    from torch.nn import functional as F
    from torch.utils.data import DataLoader, Dataset

    class Combined(Dataset):
        def __init__(self,train_split):
            self.kgroups=[i for i in range(len(kifu.games))
                          if bool(split_game(i,"kifu"))==train_split]
            self.tpos=[p for name,offsets in teacher.groups.items()
                       if bool(split_game(name,"n320"))==train_split for p in offsets]
            check(self.kgroups and self.tpos,"both sources must have training and validation games")
            self.offsets=np.cumsum([0]+[int(kifu.games[g]["n"]) for g in self.kgroups])

        def __len__(self):
            return 4*(int(self.offsets[-1])+len(self.tpos))

        def __getitem__(self,i):
            pos,r=divmod(i,4)
            if pos>=self.offsets[-1]:
                return (*teacher.get(self.tpos[pos-self.offsets[-1]],r,args.distill),1)
            k=int(np.searchsorted(self.offsets,pos,side="right")-1)
            return (*kifu.get(self.kgroups[k],pos-self.offsets[k],r),0)

    def masked(loss,mask):
        return (loss*mask).sum()/mask.sum().clamp(min=1)

    def loss(model,row,device):
        x,tile,context,action,target,lead,owner,complete,lock,frozen,pi,source=[
            p.to(device) for p in row]
        v,s,o,c,l,logits=model(x,tile,context,action)
        value_losses=F.binary_cross_entropy_with_logits(v,target.float(),reduction="none")
        present=(source==0).any().float()+ (source==1).any().float()
        value=(masked(value_losses,source==0)+masked(value_losses,source==1))/present
        score=F.smooth_l1_loss(s,lead.float())
        ownership=F.cross_entropy(o.reshape(-1,4),owner.flatten(),ignore_index=-1,
                                  reduction="sum")/(owner>=0).sum().clamp(min=1)
        completion=masked(F.binary_cross_entropy_with_logits(c,complete.clamp(min=0).float(),
                                                             reduction="none"),complete>=0)
        lock_loss=masked(F.smooth_l1_loss(l[:,0],lock.float(),reduction="none"),lock>=0)
        lock_loss+=masked(F.binary_cross_entropy_with_logits(l[:,1],frozen.clamp(min=0).float(),
                                                            reduction="none"),frozen>=0)
        terms=[-(y*F.log_softmax(h,dim=1)).sum(1) for y,h in zip(
            pi.split([143,143,4,9],1),logits.split([143,143,4,9],1))]
        active=pi.sum(1)>0
        policy=masked(sum(terms)/4,active)
        aux=args.aux*(score+ownership/3+completion/3+LOCK_WEIGHT*lock_loss)
        return value,policy,aux,active.sum()

    torch.manual_seed(args.seed)
    torch.set_num_threads(2)
    device=torch.device(args.device)
    model=build_model().to(device)
    optimizer=torch.optim.AdamW(model.parameters(),lr=args.lr)
    identity={"schema":"tilearena-combined-policy-v2","kifu":file_hash(kifu.manifest_path),
              "teacher":file_hash(teacher.path),"distill":args.distill,"aux":args.aux,
              "seed":args.seed,"batch":args.batch,"lr":args.lr}
    first=1
    if args.resume:
        checkpoint=torch.load(args.resume,map_location=device,weights_only=True)
        check(checkpoint["identity"]==identity,"checkpoint inputs or settings changed")
        model.load_state_dict(checkpoint["model"])
        optimizer.load_state_dict(checkpoint["optimizer"])
        first=checkpoint["epoch"]+1
    check(first<=args.epochs,"checkpoint already meets requested epoch count")
    for epoch in range(first,args.epochs+1):
        output=args.out/f"epoch-{epoch:03d}.pt"
        check(not output.exists(),f"checkpoint already exists: {output}")
        metrics={}
        for training in (True,False):
            model.train(training)
            loader=DataLoader(Combined(training),batch_size=args.batch,shuffle=training,
                              generator=torch.Generator().manual_seed(args.seed+epoch))
            sums=torch.zeros(5,device=device,dtype=torch.float64)
            examples=0
            with torch.set_grad_enabled(training):
                for batch in loader:
                    value,policy,aux,count=loss(model,batch,device)
                    total=value+policy+aux
                    conflict=value.new_zeros(())
                    if training:
                        optimizer.zero_grad(set_to_none=True)
                        conflict=guarded_backward(model,value,policy,aux)
                        optimizer.step()
                    n=len(batch[0])
                    sums+=torch.stack([total*n,value*n,policy*count,count,conflict]).detach()
                    examples+=n
            sums=sums.cpu().numpy()
            check(np.isfinite(sums).all(),"nonfinite loss")
            metrics["train" if training else "validation"]={
                "loss":float(sums[0]/examples),"valueCE":float(sums[1]/examples),"samples":examples,
                "policyCE":float(sums[2]/max(1,sums[3])),"policySamples":int(sums[3]),
                "conflictingBatches":int(sums[4]) if training else None}
        partial=output.with_suffix(f".{os.getpid()}.partial")
        torch.save({"identity":identity,"epoch":epoch,"model":model.state_dict(),
                    "optimizer":optimizer.state_dict(),"metrics":metrics},partial)
        try:
            os.link(partial,output)
        finally:
            partial.unlink()
        print(json.dumps({"epoch":epoch,**metrics}),flush=True)


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--kifu",type=Path,required=True)
    parser.add_argument("--teacher",type=Path,required=True)
    parser.add_argument("--out",type=Path)
    parser.add_argument("--epochs",type=int,default=8)
    parser.add_argument("--batch",type=int,default=64)
    parser.add_argument("--seed",type=int,default=734)
    parser.add_argument("--lr",type=float,default=4e-4)
    parser.add_argument("--distill",type=float,default=.25)
    parser.add_argument("--aux",type=float,default=.10)
    parser.add_argument("--device",choices=("cpu","cuda"),default="cpu")
    parser.add_argument("--resume",type=Path)
    parser.add_argument("--dry-run",action="store_true")
    args=parser.parse_args()
    check(0<=args.distill<=1 and .05<=args.aux<=.15 and args.epochs>0 and args.batch>0
          and math.isfinite(args.lr) and args.lr>0,"training settings")
    kifu,teacher=Kifu(args.kifu),Teacher(args.teacher)
    if args.dry_run:
        dry_run(kifu,teacher,args.distill)
    else:
        check(args.out is not None,"--out is required for training")
        args.out.mkdir(parents=True,exist_ok=True)
        train(args,kifu,teacher)


if __name__=="__main__":
    main()
