import fs from 'node:fs'
import assert from 'node:assert/strict'
import ts from 'typescript'
const read=p=>fs.readFileSync(p,'utf8')
const rows=JSON.parse(read('src/lib/ieltsClasses.json'))
const exports={}
const output=ts.transpileModule(read('src/data/labs/languageLabCatalogue.ts'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022},reportDiagnostics:true})
assert.equal(output.diagnostics.length,0)
new Function('exports',output.outputText)(exports)
for(const route of ['A','G']){
 const group=rows.filter(x=>'SLRW'.includes(x.r)||x.r===route)
 assert.equal(group.length,24)
 assert.equal(new Set(group.map(x=>x.title)).size,24)
 for(const [n,row] of group.entries()){
  for(const key of ['title','goal','src','lab','hw','case','ex'])assert(row[key]?.trim())
  const id='en-ielts-class-'+(n+1)
  if(row.skill==='Speaking')assert.equal(exports.promptById(id)?.language,'en')
  if(row.skill==='Listening')assert.equal(exports.sentenceById(id)?.language,'en')
 }
 assert.match(group[4].title,route==='A'?/Overview/:/formal request/)
}
for(const list of [exports.SPEAKING_PROMPTS,exports.DRILL_SENTENCES])assert.equal(new Set(list.map(x=>x.id)).size,list.length)
console.log('Both IELTS routes and all twelve lab references passed')
