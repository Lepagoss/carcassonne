import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'

export function layout(h, d, o) {
  const shapes = new Map()
  function linear(name, i, j, b = true) {
    shapes.set(name + '.weight', [ j, i ])
    if (b) shapes.set(name + '.bias', [ j ])
  }
  linear('enc', 129, h)
  for (let i = 0; i < d; i++) {
    const p = 'blocks.' + i
    linear(p + '.msg', h, h, false)
    linear(p + '.selflin', h, h)
    shapes.set(p + '.gate.weight', [ 39, h ])
    shapes.set(p + '.norm.weight', [ h ])
    shapes.set(p + '.norm.bias', [ h ])
  }
  shapes.set('old.mean', [ 48 ])
  shapes.set('old.scale', [ 48 ])
  linear('old.net.0', 48, o)
  linear('old.net.2', o, 1)
  shapes.set('rot.weight', [ 4, 24 ])
  shapes.set('tile.weight', [ 25, 32 ])
  for (const [name, i, j] of [[ 'value', 3 * h + 48, 2 ],
                              [ 'pl', 3 * h + 56, 1 ],
                              [ 'me', 4 * h + 77, 1 ]]) {
    linear(name + '.0', i, h)
    linear(name + '.2', h, j)
  }
  return shapes
}
export function prepare(m, bytes, r) {
  assert(m.schema === 'frontier-policy-v1' && m.graph_dim === 129 &&
         m.relations === 39 && m.action_dim === 19 &&
         m.dtype === 'float32-le' && m.offset_unit === 'bytes' &&
         m.layer_norm_eps === 1e-5)
  assert.equal(bytes.length, m.byteLength)
  assert.equal(createHash('sha256').update(bytes).digest('hex'), m.sha256)
  const map = new Map()
  let offset = 0
  for (const t of [...m.tensors].sort((a, b) => a.offset - b.offset)) {
    assert(!map.has(t.name) && t.dtype === m.dtype && t.offset === offset &&
           t.shape.every(n => Number.isSafeInteger(n) && n > 0))
    assert.equal(t.bytes, t.shape.reduce((a, b) => a * b, 4))
    offset += t.bytes
    map.set(t.name, t)
  }
  assert.equal(offset, bytes.length)
  const dims =
      [ m.width, m.depth, map.get('old.net.0.weight').shape[0], r?.hidden ?? 0 ]
  assert(dims.every((v, i) => Number.isInteger(v) && v >= (i === 3 ? 0 : 1) &&
                              v <= (i === 1 ? 64 : 4096)))
  const w = new Float32Array(offset / 4)
  let n = 0
  for (const [name, shape] of layout(...dims)) {
    const t = map.get(name)
    assert.deepEqual(t.shape, shape)
    for (let i = 0; i < t.bytes; i += 4) {
      const x = bytes.readFloatLE(t.offset + i)
      assert(Number.isFinite(x) && (name !== 'old.scale' || x > 0))
      w[n++] = x
    }
  }
  const patch = []
  if (r) {
    assert(r.schema === 'frontier-field-residual-v1' &&
           r.fieldSchema === 'tilearena-field-aggregate-v1' && r.angles === 1 &&
           r.checkpoint === m.sha256 && r.hidden > 0)
    const h = r.hidden
    function add(x, [ a, ...rest ]) {
      if (a === undefined) {
        assert(Number.isFinite(x));
        patch.push(x);
        return
      }
      assert(Array.isArray(x) && x.length === a)
      for (const row of x) add(row, rest)
    }
    assert.equal(r.weights.length, 4);
    [[ 32, h ], [ h ], [ h, 3 ], [ 3 ]].forEach((shape, i) =>
                                                    add(r.weights[i], shape))
  }
  return [ Uint32Array.from(dims), w.subarray(0, n), Float64Array.from(patch) ]
}
export function loadGen2(bridge, manifest, bin, residual) {
  const raw = readFileSync(manifest)
  const patch = residual && JSON.parse(readFileSync(residual,'utf8'))
  if (patch?.manifestHash)
    assert.equal(createHash('sha256').update(raw).digest('hex'),patch.manifestHash)
  const args = prepare(JSON.parse(raw), readFileSync(bin), patch)
  const predict = input => bridge.gen2(input, ...args)
  const search = (input,champion,seed,budget=40,audit=false)=>bridge.nativeSearch(input,...args,champion,seed,budget,Number(audit))
  const searchGumbel = (input, champion, seed, budget=40, candidates=16) =>
    bridge.nativeGumbel(input,...args,champion,seed,budget,candidates)
  // Independent roots only. Preserve request order and isolate per-root caches.
  const searchBatch = (requests,champion,width=8) => {
    assert([1,4,8].includes(width))
    const result=[]
    for(let i=0;i<requests.length;i+=width){
      const group=requests.slice(i,i+width)
      result.push(...bridge.nativeBatch(group.map(r=>r.input),...args,champion,
        group.map(r=>r.seed),group.map(r=>r.budget??40),0))
    }
    return result
  }
  return { predict, search, searchGumbel, searchBatch, batch: inputs => inputs.map(predict) }
}

// RootPuct serializes a legacy two-seat state with canonical p1/p2 identifiers.
export function inputFromKey(key) {
  const [version,edition,,turn,current,seat,players,cells,bag]=JSON.parse(key)
  assert(version===1&&edition===null&&turn===cells.length&&players.length===2)
  return [current??'-',seat,...players.flatMap(([,score,left])=>[score,left]),
    ...bag.map(([,count])=>count),cells.length,...cells.flatMap(([x,y,id,r,m])=>
      [x,y,id,r,m?players.findIndex(([p])=>p===m[0]):-1,m?.[2]??'-'])].join(' ')
}

export function searchAdapter(predict,rank) {
  return (role,key,graph)=>{
    if(role==='rank')return rank(Number(key),graph)
    const out=predict(inputFromKey(key))
    if(role==='policy'){
      assert.equal(out.joint.length,graph.keys.length)
      return Float64Array.from([...out.valueProbs,...out.joint])
    }
    assert.equal(role,'value')
    return out.patchedProbs
  }
}

export function championParameters(w,coefficients){
  const p=w.state,rows=p['net.0.weight'],h=rows.length
  assert(h>0&&rows.every(row=>row.length===48)&&coefficients.length===7)
  assert(w.mean.length===48&&w.scale.length===48&&w.scale.every(x=>x>0))
  assert(p['net.0.bias'].length===h&&p['net.2.weight'].length===1&&
    p['net.2.weight'][0].length===h&&p['net.2.bias'].length===1)
  const values=[...coefficients,...w.mean,...w.scale,...rows.flat(),...p['net.0.bias'],
    ...p['net.2.weight'][0],...p['net.2.bias']]
  assert(values.every(Number.isFinite))
  return Float64Array.from(values)
}
