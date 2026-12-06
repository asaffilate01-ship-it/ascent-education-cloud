import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
import ts from 'typescript';

// Static navigation evidence, NOT an authenticated browser, RLS, API or
// full-feature acceptance test. Unknown guard/destination shapes fail closed.
const parse=(name,source)=>ts.createSourceFile(name,source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
function walk(node,visit){visit(node);ts.forEachChild(node,child=>walk(child,visit));}
function unwrap(node){
 while(node&&(ts.isParenthesizedExpression(node)||ts.isAsExpression(node)||ts.isSatisfiesExpression(node)||ts.isTypeAssertionExpression(node)||ts.isNonNullExpression(node)))node=node.expression;
 return node;
}
function declaration(file,name){
 let match;
 walk(file,node=>{if(ts.isVariableDeclaration(node)&&ts.isIdentifier(node.name)&&node.name.text===name)match=node;});
 if(!match?.initializer)throw Error('Missing static declaration: '+name);
 return unwrap(match.initializer);
}
const literal=node=>node&&ts.isStringLiteralLike(node)?node.text:null;
const nameOf=node=>node&&(ts.isIdentifier(node)||ts.isStringLiteralLike(node))?node.text:null;
function objectProperties(node,label){
 if(!node||!ts.isObjectLiteralExpression(node))throw Error('Expected static object: '+label);
 return node.properties.map(property=>{
  if(!ts.isPropertyAssignment(property)||!nameOf(property.name))throw Error('Unresolved property in '+label);
  return [nameOf(property.name),unwrap(property.initializer)];
 });
}
function stringArray(node,label){
 node=unwrap(node);
 if(!node||!ts.isArrayLiteralExpression(node))throw Error('Expected static role array: '+label);
 const values=node.elements.map(literal);
 if(values.some(v=>v===null))throw Error('Unresolved role in '+label);
 return values;
}
const opening=node=>ts.isJsxElement(node)?node.openingElement:ts.isJsxSelfClosingElement(node)?node:null;
function jsxAttribute(node,name){
 const prop=node.attributes.properties.find(p=>ts.isJsxAttribute(p)&&nameOf(p.name)===name);
 const value=prop?.initializer;
 return value&&ts.isJsxExpression(value)?unwrap(value.expression):value;
}
function guardOf(node,wrappers){
 node=unwrap(node);
 if(!node)return null;
 const tag=opening(node);
 if(!tag)return null;
 const name=tag.tagName.getText();
 if(name==='ProtectedRoute')return {kind:'authenticated',roles:null};
 if(name==='RoleGuard'){
  try{return {kind:'roles',roles:stringArray(jsxAttribute(tag,'allowed'),'RoleGuard')};}catch{return null;}
 }
 return wrappers.get(name)||null;
}
function collectNav(file,variable){
 const out=new Map();
 for(const [role,node] of objectProperties(declaration(file,variable),variable)){
  const paths=[];
  walk(node,item=>{
   if(ts.isPropertyAssignment(item)&&nameOf(item.name)==='path'){
    const path=literal(unwrap(item.initializer));
    if(!path||!path.startsWith('/'))throw Error('Unresolved navigation destination in '+variable+' for '+role);
    paths.push(path);
   }
  });
  if(!paths.length)throw Error('No navigation destinations for '+role+' in '+variable);
  out.set(role,paths);
 }
 return out;
}
export function auditDemoNavigation({app,auth,sidebar,mobile,roleMembership}){
 const application=parse('src/App.tsx',app);
 const known=stringArray(declaration(parse('src/lib/roleMembership.ts',roleMembership),'KNOWN_UNIPATHWAY_ROLES'),'role catalogue');
 if(new Set(known).size!==known.length)throw Error('Duplicate known role');
 const homes=new Map(objectProperties(declaration(parse('src/contexts/AuthContext.tsx',auth),'ROLE_HOME'),'ROLE_HOME').map(([role,node])=>[role,literal(node)]));
 const desktop=collectNav(parse('src/components/layout/DashboardSidebar.tsx',sidebar),'NAV_CONFIG');
 const tabs=collectNav(parse('src/components/MobileBottomNav.tsx',mobile),'BOTTOM_NAV');
 const issues=[];
 for(const [name,map] of [['ROLE_HOME',homes],['NAV_CONFIG',desktop],['BOTTOM_NAV',tabs]]){
  for(const role of known)if(!map.has(role))issues.push({role,source:name,reason:'missing role'});
  for(const role of map.keys())if(!known.includes(role))issues.push({role,source:name,reason:'unknown role'});
 }
 const wrappers=new Map();
 // Only inspect each declaration's own JSX root; never cross into another
 // component or treat an inner guard in an unrelated wrapper as authority.
 walk(application,node=>{
  if(!ts.isVariableDeclaration(node)||!ts.isIdentifier(node.name)||!node.initializer)return;
  const expression=unwrap(node.initializer);
  if(!ts.isArrowFunction(expression)&&!ts.isFunctionExpression(expression))return;
  const body=expression.body;
  if(ts.isBlock(body))return;
  const guard=guardOf(body,wrappers);
  if(guard)wrappers.set(node.name.text,guard);
 });
 const routes=new Map();
 walk(application,node=>{
  if(!ts.isJsxSelfClosingElement(node)||node.tagName.getText()!=='Route')return;
  const path=literal(jsxAttribute(node,'path'));
  if(!path)return;
  const guard=guardOf(jsxAttribute(node,'element'),wrappers);
  const line=application.getLineAndCharacterOfPosition(node.getStart()).line+1;
  if(!routes.has(path))routes.set(path,[]);
  routes.get(path).push({guard,line});
 });
 const rows=[];
 for(const role of known){
  const home=homes.get(role),desktopPaths=desktop.get(role)||[],mobilePaths=tabs.get(role)||[];
  const unique=[...new Set([home,...desktopPaths,...mobilePaths].filter(Boolean))];
  const destinations=unique.map(path=>{
   const match=routes.get(path)||[];
   const source=['home','desktop','mobile'].filter(s=>s==='home'?home===path:s==='desktop'?desktopPaths.includes(path):mobilePaths.includes(path));
   const rule=match.length===1?match[0].guard:null;
   const allowed=rule&&(rule.kind==='authenticated'||rule.roles.includes(role));
   if(!allowed)issues.push({role,path,source:source.join(', '),reason:!match.length?'missing route':match.length!==1?'ambiguous route':!rule?'unknown guard':'active role excluded by route guard'});
   return {path,source,guard:rule?.kind||'unknown',sourceLine:match.length===1?match[0].line:null,sourceNavigation:allowed?'matched':'review required',hostedRead:'not verified',hostedWrite:'not verified'};
  });
  rows.push({role,home,desktopEntries:desktopPaths.length,mobileEntries:mobilePaths.length,destinations});
 }
 return {scope:'Static source navigation only. Hosted role permissions, data, provider actions, buttons, and device behaviour are not verified.',roleCount:known.length,desktopEntries:rows.reduce((sum,r)=>sum+r.desktopEntries,0),mobileEntries:rows.reduce((sum,r)=>sum+r.mobileEntries,0),roleDestinationPairs:rows.reduce((sum,r)=>sum+r.destinations.length,0),roles:rows,issues};
}
export function repositoryDemoNavigation(){
 const read=path=>fs.readFileSync(path,'utf8');
 return auditDemoNavigation({app:read('src/App.tsx'),auth:read('src/contexts/AuthContext.tsx'),sidebar:read('src/components/layout/DashboardSidebar.tsx'),mobile:read('src/components/MobileBottomNav.tsx'),roleMembership:read('src/lib/roleMembership.ts')});
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const result=repositoryDemoNavigation();
 if(process.argv.includes('--json'))console.log(JSON.stringify(result,null,2));
 else{
  console.log(result.scope);
  console.log(result.roleCount+' roles; '+result.desktopEntries+' desktop entries; '+result.mobileEntries+' mobile entries; '+result.roleDestinationPairs+' unique role/destination pairs.');
  for(const row of result.roles)console.log(row.role+': '+row.home+' ('+row.destinations.length+' distinct destinations)');
  if(result.issues.length)console.error(JSON.stringify(result.issues,null,2));
 }
 if(result.issues.length)process.exitCode=1;
}
