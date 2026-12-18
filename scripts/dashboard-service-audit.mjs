// Run from the repository root. Output is read-only SQL for the hosted catalogue.
// A matching name does not establish signatures, permissions or successful execution.
import ts from 'typescript';
import {readFileSync, readdirSync} from 'node:fs';
import {join} from 'node:path';
const calls = new Map();
function scan(dir) {
  for(const name of readdirSync(dir,{withFileTypes:true})){
    const path=join(dir,name.name);
    if(name.isDirectory()){
      if(!['test','tests','__tests__'].includes(name.name)) scan(path);
      continue;
    }
    if(!/\.tsx?$/.test(path)||/\.(test|spec|d)\.tsx?$/.test(path))continue;
    const source=readFileSync(path,'utf8');
    if(!source.includes('.rpc'))continue;
    const ast=ts.createSourceFile(path,source,ts.ScriptTarget.Latest,true);
    function visit(node){
      if(ts.isCallExpression(node)){
        let target=node.expression;
        while(ts.isParenthesizedExpression(target)||ts.isAsExpression(target)||ts.isNonNullExpression(target))target=target.expression;
        const arg=node.arguments[0];
        if(ts.isPropertyAccessExpression(target)&&target.name.text==='rpc'&&arg&&ts.isStringLiteralLike(arg)){
          if(!calls.has(arg.text))calls.set(arg.text,new Set());
          calls.get(arg.text).add(path);
        }
      }
      ts.forEachChild(node,visit);
    }
    visit(ast);
  }
}
scan('src');
const names=[...calls.keys()].sort();
if(process.argv.includes('--json')){
 console.log(JSON.stringify(Object.fromEntries(names.map(n=>[n,[...calls.get(n)].sort()]))));
}else{
 const rows=names.map(n=>"('"+n.replaceAll("'","''")+"')").join(',\n');
 console.log(`with client(name) as (values ${rows})
select name from client where not exists
(select 1 from pg_catalog.pg_proc p where p.pronamespace='public'::regnamespace and p.proname=client.name and p.prokind='f') order by name;`);
}
