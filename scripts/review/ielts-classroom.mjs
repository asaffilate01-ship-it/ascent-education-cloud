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
const consoleCode=read('src/pages/labs/LabTeachingConsole.tsx')
const preset=consoleCode.slice(consoleCode.indexOf('function useLessonPreset'),consoleCode.indexOf('function SessionList'))
const compiled=ts.transpileModule(preset,{compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText
function resolve(id,subject='language'){
 return new Function('useSearchParams','promptById','sentenceById',compiled+';return useLessonPreset()')(
  ()=>[new URLSearchParams({subject,ielts:id})],exports.promptById,exports.sentenceById)
}
for(const [index,row] of rows.filter(x=>x.r!=='G').entries()){
 const lesson=resolve(String(index+1))
 assert.equal(lesson?.mode,row.skill==='Speaking'?'speaking':row.skill==='Listening'?'dictation':undefined)
 if(lesson)assert.equal(lesson.id,'en-ielts-class-'+(index+1))
}
for(const invalid of ['0','01','-1','1/','1&','25',' 2','2.0','2e0',''])assert.equal(resolve(invalid),null)
assert.equal(resolve('1','tech'),null)
