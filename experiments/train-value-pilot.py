"""Offline baseline: grouped by synthetic game; predicts share of first under sampled policies."""
import json, sys, time
import numpy as np
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.linear_model import LogisticRegression
from sklearn.neural_network import MLPClassifier

data=json.load(open(sys.argv[1] if len(sys.argv)>1 else "/tmp/tilearena-value-pilot.json"))
rows=data["samples"]
groups=np.array([r["game"] for r in rows])
if not np.array_equal(np.unique(groups), np.arange(600)):
    raise ValueError("This fixed pilot expects exactly the 600 seeded games.")
y=np.array([r["y"] for r in rows])
phase=np.array([r["progress"] for r in rows])
margin=np.array([r["margin"] for r in rows])
X=np.array([r["features"] for r in rows])
M=np.stack([margin,margin*phase],axis=1)
# Fixed split at game level; no adjacent positions from a game leak into evaluation.
train=groups<400; val=(groups>=400)&(groups<500); test=groups>=500
def augmented(x, y):
    # Mirror the seat perspectives. Encode a tie as a balanced pair of binary targets,
    # dropping the doubled tie weight by also duplicating non-ties.
    a=np.concatenate([x,-x]); b=np.concatenate([y,1-y])
    return np.repeat(a,2,axis=0), np.column_stack([b>.0,b==1]).astype(int).ravel()
def evaluate(p, dest):
    p=np.clip(p,1e-8,1-1e-8); yy=y[dest]
    return {"brier":float(np.mean((p-yy)**2)),
            "logloss":float(np.mean(-yy*np.log(p)-(1-yy)*np.log(1-p))),
            "accuracy_noties":float(np.mean(((p>=.5)==(yy>=.5))[yy!=.5]))}
def train_model(x, model):
    a,b=augmented(x[train],y[train]); t=time.perf_counter(); model.fit(a,b);
    pred=lambda z:(model.predict_proba(z)[:,1]+1-model.predict_proba(-z)[:,1])/2
    return model,pred,time.perf_counter()-t
reports={}
preds={}
for label,x,algo in [("margin",M,LogisticRegression(C=1,max_iter=500)),("logistic",X,LogisticRegression(C=1,max_iter=500)),("mlp",X,MLPClassifier(hidden_layer_sizes=(24,12),max_iter=100,random_state=42,alpha=.003,early_stopping=False))]:
    model,predict,elapsed=train_model(x,make_pipeline(StandardScaler(),algo))
    p=predict(x[test]); preds[label]=p
    reports[label]={"val":evaluate(predict(x[val]),val),"test":evaluate(p,test),"seconds":elapsed}
stage_reports={}
turns=np.array([row["turn"] for row in rows])
for lo,hi in [(6,24),(30,48),(54,70)]:
    mask=test & (turns>=lo) & (turns<=hi)
    stage_reports[f"{lo}-{hi}"]=evaluate(preds["logistic"][(turns[test]>=lo)&(turns[test]<=hi)],mask)
p0=np.full(test.sum(),.5)
reports["constant"]={"test":evaluate(p0,test)}
# Paired bootstrap whole held-out games: differences in prediction loss.
labels=np.unique(groups[test]); err=(preds["logistic"]-y[test])**2-(preds["margin"]-y[test])**2
m=np.array([err[groups[test]==g].mean() for g in labels])
r=np.random.default_rng(42); boot=np.mean(r.choice(m,size=(2000,len(m)),replace=True),axis=1)
print(json.dumps({"games":len(np.unique(groups)),"train_games":len(np.unique(groups[train])),"val_games":len(np.unique(groups[val])),"test_games":len(labels),"positions":len(rows),"moves":data["numberMoves"],"ties":data["ties"],"generation_seconds":data["seconds"],"reports":reports,"logistic_by_stage":stage_reports,"logistic_minus_margin_brier_game_mean_ci95":np.quantile(boot,[.025,.975]).tolist()},indent=2))
