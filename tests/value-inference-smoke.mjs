import assert from "node:assert/strict";
import {createGame,applyMove} from "../src/engine/index.js";
import {valueFeatures,createValuePredictor} from "../src/ai/value-inference.js";
import {searchBaseMove} from "../src/ai/search-v2.js";
import {trainingBudget,surpriseWeights} from "../src/ai/training-policy.js";
const zeros=n=>Array(n).fill(0),mean=zeros(48),scale=Array(48).fill(1);
const w=zeros(48);w[0]=1;
const simple={config:[1,1,false,0,.001],mean,scale,state:{
 "encoder.0.weight":[w],"encoder.0.bias":[0],"out.0.weight":[[1]],"out.0.bias":[0],"out.2.weight":[[1]],"out.2.bias":[0]
}};
const predictor=createValuePredictor(simple,{kind:"mlp"});
const rowA=zeros(48),rowB=zeros(48);rowA[0]=1;
const result=predictor.predictRows([rowA,rowB]);
const silu=x=>x/(1+Math.exp(-x));
const expected=1/(1+Math.exp(-silu(silu(1))));
assert.ok(Math.abs(result[0]-expected)<1e-12);
const gated={config:[1,2,false],mean,scale,state:{
 "encoder.0.weight":[w],"encoder.0.bias":[0],"encoder.2.weight":[[1]],"encoder.2.bias":[0],
 "experts.0.weight":[[1,0,0]],"experts.0.bias":[0],"experts.3.weight":[[1],[2]],"experts.3.bias":[0,0],
 "gating.0.weight":[[0,0]],"gating.0.bias":[0],"gating.2.weight":[[1],[1]],"gating.2.bias":[0,0]
}};
const gp=createValuePredictor(gated,{kind:"gated"}),p=gp.predictRows([rowA,rowB]);
const exp=1/(1+Math.exp(-1.5*silu(silu(silu(1)))));
assert.ok(Math.abs(p[0]-exp)<1e-12);
const s=createGame({seed:81800111,players:[{name:"A"},{name:"B"},{name:"C"}]});
assert.equal(valueFeatures(s)[0].length,48);
const search=searchBaseMove(s,{simulations:3,rootCandidates:2,horizon:1,rolloutPlacements:1,budgetMs:25000,valueModel:predictor});
assert.ok(search.simulations>0);assert.doesNotThrow(()=>applyMove(s,search.move));
assert.deepEqual(trainingBudget({gameId:1,turn:5}),trainingBudget({gameId:1,turn:5}));
const weights=surpriseWeights([{teacher:[.9,.1],prior:[.9,.1]},{teacher:[.9,.1],prior:[.1,.9]}]);
assert.ok(weights[1]>weights[0]);assert.ok(Math.abs(weights[0]+weights[1]-2)<1e-12);
console.log("PASS portable inference parity, search integration and training utilities");
