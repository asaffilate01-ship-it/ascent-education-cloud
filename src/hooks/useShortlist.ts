import {useState} from 'react';
import {restoreChoices,studyKey,type StudyItem} from '@/lib/studyPlanner';
const storeKey='up-shortlist-v1';
export function useShortlist(items:StudyItem[]){
 const [keys,setKeys]=useState<string[]>(()=>{
  try{return restoreChoices(sessionStorage.getItem(storeKey),items)}catch{return []}
 });
 function update(next:string[]){
  setKeys(next);
  try{sessionStorage.setItem(storeKey,JSON.stringify(next))}catch{/* Remain usable in memory. */}
 }
 return {keys,items:itemsForKeys(keys,items),clear:()=>update([]),
  replace:(incoming:StudyItem[])=>update(restoreChoices(JSON.stringify(incoming.map(studyKey)),items)),
  toggle:(item:StudyItem)=>{
   const key=studyKey(item);
   if(keys.includes(key))update(keys.filter(k=>k!==key));
   else if(keys.length<3)update([...keys,key]);
  }};
}
export type Shortlist=ReturnType<typeof useShortlist>;

function itemsForKeys(keys:string[],items:StudyItem[]){
 const index=new Map(items.map(item=>[studyKey(item),item]));
 return keys.flatMap(key=>index.has(key)?[index.get(key)!]:[]);
}
