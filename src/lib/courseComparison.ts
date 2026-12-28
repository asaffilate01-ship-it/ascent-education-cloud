import {studyKey,type StudyItem} from './studyPlanner';

// Explicit export of public course identifiers only. Never copy the current
// address, tracking parameters, contact details or an application identifier.
const prefix='#compare-v1=';
export function comparisonLink(items:StudyItem[]){
 const keys=Array.from(new Set(items.map(studyKey)));
 if(!keys.length||keys.length>3)return '';
 const hash=prefix+encodeURIComponent(JSON.stringify(keys));
 return hash.length<=4096?'https://unipathway.pk/find-a-course'+hash:'';
}
export function readComparison(hash:string,courses:StudyItem[]){
 if(!hash.startsWith(prefix))return undefined;
 if(hash.length>4096)return null;
 try{
  const keys:unknown=JSON.parse(decodeURIComponent(hash.slice(prefix.length)));
  if(!Array.isArray(keys)||!keys.length||keys.length>3||new Set(keys).size!==keys.length)return null;
  const index=new Map(courses.map(item=>[studyKey(item),item]));
  if(!keys.every(key=>typeof key==='string'&&index.has(key)))return null;
  return keys.map(key=>index.get(key)!);
 }catch{return null;}
}
