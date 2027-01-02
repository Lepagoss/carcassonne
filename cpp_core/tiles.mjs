import {CLASSIC_RIVER,MODERN_RIVER} from '../data/tiles-river.js'
import {BASE_TILES} from '../data/tiles-base.js'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
assert.equal(BASE_TILES.reduce((n,t)=>n+t.count,0),72)
const rows = [...BASE_TILES,...CLASSIC_RIVER,...MODERN_RIVER].map((t,i)=>{
  if(i<24) assert.equal(t.id,String.fromCharCode(65+i))
  const parts=[...t.cities,...t.roads,...(t.monastery?[{id:'monastery'}]:[]),...t.fields]
  const ports=Array(12).fill(-1)
  const segments=parts.map((s,j)=>{
    for(const d of s.edges??[]) ports['NESW'.indexOf(d)]=j
    for(const [d,p] of s.ports??[]) ports[4+2*'NESW'.indexOf(d)+Number(p)]=j
    const cities=(s.touchesCities??[]).map(id=>{
      const k=t.cities.findIndex(c=>c.id===id)
      assert.ok(k>=0)
      return k
    })
    const labels=(s.edges??s.ports??[]).map(([d,h])=>2*"NESW".indexOf(d)+Number(h??0))
    return '{"'+s.id+'",'+Number(!!s.shield)+','+(s.edges?.length??0)+',{'+cities+'},{'+labels+'}}'
  })
  const water=Array.from('NESW',d=>Number(t.edges[d]==='W'))
  return '{'+t.count+',{'+ports+'},{'+segments+'},{'+water+'}}'
})
writeFileSync(process.argv[2],rows.join(',\n'))
