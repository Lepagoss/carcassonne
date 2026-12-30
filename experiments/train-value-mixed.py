"""Multiplayer shared value model. Experimental offline training, not deployed."""
import json, sys, glob, time
from pathlib import Path
import numpy as np
from scipy.optimize import minimize
folder=Path(sys.argv[1])
rows=[];moves=0;counts={}
for file in sorted(folder.glob('shard-*.json')):
    d=json.loads(file.read_text())
    rows.extend(d["rows"]);moves+=d["moves"]
    for k,v in d["gameCounts"].items(): counts[k]=counts.get(k,0)+v
if not rows: raise ValueError("No shards")
g=np.array([r["game"] for r in rows]); turns=np.array([r["turn"] for r in rows]); n=np.array([r["n"] for r in rows])
D=len(rows[0]["features"][0]); X=np.zeros((len(rows),5,D)); Y=np.zeros((len(rows),5)); mask=np.arange(5)[None,:]<n[:,None]
for i,r in enumerate(rows): X[i,:r["n"]]=r["features"];Y[i,:r["n"]]=r["y"]
assert np.allclose(Y.sum(1),1)
# Deterministic complete-game split, stratified by player count.
rng=np.random.default_rng(20261230); partitions={}
for k in range(2,6):
    ids=np.unique(g[n==k]);rng.shuffle(ids)
    a=int(len(ids)*.7);b=int(len(ids)*.85)
    for label,part in [('train',ids[:a]),('val',ids[a:b]),('test',ids[b:])]:partitions.setdefault(label,[]).extend(part.tolist())
splits={k:np.isin(g,v) for k,v in partitions.items()}
train=splits['train'];valid=splits['val'];test=splits['test']
def softmax(logits,m):
  a=np.where(m,logits,-1e9);a-=a.max(1,keepdims=True)
  z=np.exp(a)*m;return z/z.sum(1,keepdims=True)
def metrics(p,idx):
  y=Y[idx]; m=mask[idx]; k=n[idx]
  return {"brier_mean_seat":float(np.mean(np.sum((p-y)**2*m,axis=1)/k)),
          "logloss":float(np.mean(-np.sum(y*np.log(np.clip(p,1e-12,1)),axis=1))),
          "top1_tie_credit":float(np.mean(y[np.arange(len(y)),p.argmax(1)]))}
def fit_linear(z,cols):
  x=z[train];y=Y[train];m=mask[train];D=x.shape[-1]
  def fn(w):
    p=softmax(x@w,m); loss=-np.sum(y*np.log(np.clip(p,1e-12,1)))/len(x)+.0001*np.sum(w*w)/2
    grad=np.einsum('np,npd->d', p-y,x)/len(x)+.0001*w
    return loss,grad
  opt=minimize(fn,np.zeros(D),jac=True,method="L-BFGS-B",options={"maxiter":100})
  return opt.x, {"converged":bool(opt.success),"iterations":int(opt.nit),"columns":cols}
def mlp_fit(z,H=16,epochs=15):
  x=z[train];y=Y[train];m=mask[train];D=x.shape[-1]
  r=np.random.default_rng(77);W=r.normal(0,.15,(D,H));b=np.zeros(H);v=r.normal(0,.15,H)
  params=[W,b,v];mom=[np.zeros_like(p) for p in params];var=[np.zeros_like(p) for p in params];steps=0
  l2=.0003; best=None; best_val=1e9;history=[]
  for epoch in range(epochs):
    for ids in np.array_split(r.permutation(len(x)),max(1,len(x)//512)):
      xx=x[ids]; yy=y[ids]; mm=m[ids]; h=np.tanh(xx@W+b);p=softmax(h@v,mm)
      dl=(p-yy)/len(ids)
      gv=np.einsum('np,nph->h',dl,h)+l2*v
      dh=(dl[...,None]*v)*(1-h*h)
      gW=np.einsum('npd,nph->dh',xx,dh)+l2*W
      gb=dh.sum((0,1))
      steps+=1
      for j,(pr,gr) in enumerate(zip(params,[gW,gb,gv])):
        mom[j]=.9*mom[j]+.1*gr;var[j]=.999*var[j]+.001*gr**2
        pr-=.003*(mom[j]/(1-.9**steps))/(np.sqrt(var[j]/(1-.999**steps))+1e-8)
    pv=softmax(np.tanh(z[valid]@W+b)@v,mask[valid]);loss=metrics(pv,valid)["logloss"];history.append(loss)
    if loss<best_val:
      best_val=loss;best=[p.copy() for p in params]
    if epoch%5==4: print("epoch",epoch+1,loss,flush=True)
  return best,history
def standardize(raw):
    a=raw[train][mask[train]];mu=a.mean(0);sd=a.std(0);sd[sd<1e-8]=1
    return (raw-mu)/sd,mu,sd
reports={};exports={};preds={}
# Compare a stage-dependent virtual score contrast against full feature model on identical holdout.
cols=[10,32]; z,mu,sd=standardize(X[:,:,cols]);w,info=fit_linear(z,cols)
def record(name,pred,pack):
    out={};out["validation"]=metrics(pred[valid],valid);out["test"]=metrics(pred[test],test)
    stage={};counts_out={}
    for count in range(2,6):
      idx=test&(n==count);counts_out[str(count)]=metrics(pred[idx],idx)
    for lo,hi in [(6,24),(30,48),(54,70)]:
      idx=test&(turns>=lo)&(turns<=hi);stage[f"{lo}-{hi}"]=metrics(pred[idx],idx)
    out.update(by_players=counts_out,by_stage=stage);reports[name]=out;exports[name]=pack;preds[name]=pred
record("margin",softmax(z@w,mask),{"kind":"linear","columns":cols,"mean":mu.tolist(),"scale":sd.tolist(),"w":w.tolist(),"fit":info})
z,mu,sd=standardize(X);w,info=fit_linear(z,list(range(D)))
record("linear",softmax(z@w,mask),{"kind":"linear","columns":list(range(D)),"mean":mu.tolist(),"scale":sd.tolist(),"w":w.tolist(),"fit":info})
best,history=mlp_fit(z)
W,b,v=best
record("mlp",softmax(np.tanh(z@W+b)@v,mask),{"kind":"mlp","columns":list(range(D)),"mean":mu.tolist(),"scale":sd.tolist(),"W":W.tolist(),"b":b.tolist(),"v":v.tolist(),"val_history":history})
p=mask/n[:,None];reports["uniform"]={"test":metrics(p[test],test)}
chosen=min(["margin","linear","mlp"],key=lambda x:reports[x]["validation"]["logloss"])
result={"games":len(np.unique(g)),"games_by_n":counts,"positions":len(rows),"moves":moves,"split":{k:len(v) for k,v in partitions.items()},"reports":reports,"chosen_by_validation_logloss":chosen}
# Whole-game paired bootstrap vs margin for selected model.
err=lambda p:np.sum((p-Y)**2*mask,axis=1)/n
delta=err(preds[chosen])-err(preds["margin"])
groups=np.unique(g[test]);arr=np.array([delta[g==v].mean() for v in groups]);boots=np.mean(rng.choice(arr,size=(2000,len(arr))),axis=1)
result["chosen_minus_margin_paired_brier_ci95"]=np.quantile(boots,[.025,.975]).tolist()
print(json.dumps(result,indent=2))
(folder/"report.json").write_text(json.dumps(result,indent=2))
(folder/"weights.json").write_text(json.dumps({"selected":chosen,"models":exports},separators=(",",":")))
