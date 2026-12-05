import {readdir,readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import path from 'node:path';
import ts from 'typescript';

const sourcePath=p=>p.split(path.sep).join('/');
const validName=/^[a-zA-Z0-9_-]+$/;
function memberName(node){
 if(ts.isPropertyAccessExpression(node))return node.name.text;
 if(ts.isElementAccessExpression(node)&&node.argumentExpression&&ts.isStringLiteralLike(node.argumentExpression))return node.argumentExpression.text;
 return undefined;
}
function scanSource(file,text){
 const source=ts.createSourceFile(file,text,ts.ScriptTarget.Latest,true);
 const found=new Map();
 function add(node,kind,target){
  const line=source.getLineAndCharacterOfPosition(node.getStart(source)).line+1;
  const reference={file:sourcePath(file),line,kind,target};
  found.set(JSON.stringify(reference),reference);
 }
 function visit(node){
  if(ts.isCallExpression(node)){
   const callee=node.expression;
   if((ts.isPropertyAccessExpression(callee)||ts.isElementAccessExpression(callee))&&memberName(callee)==='invoke'&&memberName(callee.expression)==='functions'){
    const name=node.arguments[0];
    if(name&&ts.isStringLiteralLike(name)&&validName.test(name.text))add(node,'SDK invocation',name.text);
    else add(node,'Unresolved SDK target',null);
   }
  }
  // Inspect source string nodes rather than comments; these are references, not proof of a call.
  if(ts.isStringLiteralLike(node)||ts.isTemplateHead(node)||ts.isTemplateMiddle(node)||ts.isTemplateTail(node)){
   const isInterpolated=ts.isTemplateHead(node)||ts.isTemplateMiddle(node);
   // A literal can be the right operand of an earlier concatenation, e.g. base + '/functions/v1/part-' + suffix.
   // Follow the enclosing concatenation chain to see whether additional characters may follow it.
   let segment=node;
   let parent=segment.parent;
   while(parent&&(ts.isParenthesizedExpression(parent)||(ts.isBinaryExpression(parent)&&parent.operatorToken.kind===ts.SyntaxKind.PlusToken&&parent.right===segment))){
    segment=parent;parent=segment.parent;
   }
   const isConcatenated=parent&&ts.isBinaryExpression(parent)&&parent.left===segment&&parent.operatorToken.kind===ts.SyntaxKind.PlusToken;
   for(const match of node.text.matchAll(/\/functions\/v1\/([a-zA-Z0-9_-]+)?/g)){
    const endsAtBoundary=match.index+match[0].length===node.text.length;
    if(!match[1]||(endsAtBoundary&&(isInterpolated||isConcatenated)))add(node,'Unresolved URL target',null);
    else add(node,'URL string reference',match[1]);
   }
  }
  ts.forEachChild(node,visit);
 }
 visit(source);
 return [...found.values()].sort((a,b)=>a.line-b.line||a.kind.localeCompare(b.kind)||String(a.target).localeCompare(String(b.target)));
}
function selfTest(){
 const fixture=[
  "// supabase.functions.invoke('comment-only')",
  "const a = supabase.functions.invoke<Result>('typed');",
  "const b = supabase.functions?.invoke('optional');",
  "const c = supabase['functions']['invoke']('bracketed');",
  "supabase.functions.invoke(functionName);",
  "fetch(base+'/functions/v1/direct');",
  "fetch(base+'/functions/v1/'+functionName);",
  "fetch(base+'/functions/v1/part-'+suffix);",
  "fetch((base+'/functions/v1/other-')+suffix);",
  "const url = " + String.fromCharCode(96) + "/functions/v1/" + "$" + "{name}" + String.fromCharCode(96) + ";",
  "other.invoke('not-supabase');",
 ].join('\n');
 const refs=scanSource('src/fixture.tsx',fixture);
 assert.deepEqual(refs.filter(r=>r.target).map(r=>r.target),['typed','optional','bracketed','direct']);
 assert.deepEqual(refs.filter(r=>!r.target).map(r=>r.kind),['Unresolved SDK target','Unresolved URL target','Unresolved URL target','Unresolved URL target','Unresolved URL target']);
 assert.equal(refs[0].line,2);
}
async function files(dir){
 const entries=await readdir(dir,{withFileTypes:true});
 return (await Promise.all(entries.map(e=>e.isDirectory()?files(path.join(dir,e.name)):e.isFile()?[path.join(dir,e.name)]:[]))).flat();
}
function isApplicationSource(file){
 const normalized=sourcePath(file);
 return /\.[jt]sx?$/.test(normalized)&&!/(?:^|\/)(?:test|tests|__tests__)(?:\/|$)/.test(normalized)&&!/\.(?:test|spec|d)\.[jt]sx?$/.test(normalized);
}
selfTest();
if(process.argv.includes('--self-test')){
 console.log('Function wiring scanner fixtures passed.');
}else{
 const sourceFiles=(await files('src')).filter(isApplicationSource).sort();
 const references=(await Promise.all(sourceFiles.map(async file=>scanSource(file,await readFile(file,'utf8'))))).flat();
 const functions=(await readdir('supabase/functions',{withFileTypes:true})).filter(e=>e.isDirectory()&&!e.name.startsWith('_')).map(e=>e.name).sort();
 const known=new Set(functions);
 const rows=functions.map(name=>({name,refs:references.filter(r=>r.target===name)}));
 const missing=references.filter(r=>r.target&&!known.has(r.target));
 const dynamic=references.filter(r=>!r.target);
 const site=r=>r.file+':'+r.line+' ('+r.kind+')';
 const output=[
  '# Edge Function frontend wiring inventory','',
  'Generated with npm run audit:wiring. Static TypeScript/JavaScript source evidence only. Literal SDK invocations and URL string references are inventoried; dynamic targets are listed for manual review without printing their expressions. Comments and application test/spec files are excluded.',
  'Absence does not prove an endpoint is unused (aliases, dynamically assembled targets, webhooks, schedules, workers and external callers may be outside this scan). Presence does not prove a reachable UI, deployment, permissions, credentials or successful execution. Missing directory references may be legitimate external functions; investigate, do not delete or activate automatically.','',
  'Function directories: '+rows.length+'. With literal frontend references: '+rows.filter(r=>r.refs.length).length+'. Without: '+rows.filter(r=>!r.refs.length).length+'.','',
  'Literal references without a matching local directory: '+missing.length+'. Unresolved dynamic or malformed targets: '+dynamic.length+'.','',
  '## Local directory inventory','','| Function | Frontend source references |','|---|---|',
  ...rows.map(r=>'| '+r.name+' | '+(r.refs.length?r.refs.map(site).join(', '):'None found')+' |'),
  '','## Literal targets without a matching directory','','| Target | Source |','|---|---|',
  ...(missing.length?missing.map(r=>'| '+r.target+' | '+site(r)+' |'):['| None found | — |']),
  '','## Dynamic or malformed targets requiring review','','| Source |','|---|',
  ...(dynamic.length?dynamic.map(r=>'| '+site(r)+' |'):['| None found |']),
  '',
 ].join('\n');
 await writeFile('docs/UNIPATHWAY_FUNCTION_WIRING.md',output);
 console.log('Audited '+rows.length+' function directories; '+missing.length+' unmatched literal references and '+dynamic.length+' unresolved targets.');
}
