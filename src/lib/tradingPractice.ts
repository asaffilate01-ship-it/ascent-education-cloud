import {educationScenarios,type EducationScenario} from '../../supabase/functions/_shared/education-contract';
export type Direction='long'|'short';
export type Position={direction:Direction;quantity:number;entryIndex:number};
export type PracticeTrade={id:number;scenario:string;direction:Direction;quantity:number;entry:number;exit:number;net:number};
export type LabState={scenarioId:string;index:number;balance:number;position:Position|null;history:PracticeTrade[]};
export const STARTING_CREDITS=1000000;
export const scenarioFor=(id:string):EducationScenario=>educationScenarios.find(s=>s.id===id)||educationScenarios[0];
export const newLab=(scenarioId:string='equity'):LabState=>({scenarioId:scenarioFor(scenarioId).id,index:0,balance:STARTING_CREDITS,position:null,history:[]});
const quote=(s:LabState)=>scenarioFor(s.scenarioId).prices[s.index];
export function positionPnl(state:LabState){
 const p=state.position;if(!p)return 0;
 const s=scenarioFor(state.scenarioId);
 return (quote(state)-s.prices[p.entryIndex])*s.multiplier*p.quantity*(p.direction==='long'?1:-1)-s.fee*2*p.quantity;
}
export type LabCommand={kind:'open';direction:Direction;quantity:number}|{kind:'step'}|{kind:'close'}|{kind:'scenario';id:string}|{kind:'reset'};
export function applyLab(state:LabState,command:LabCommand):{state:LabState;message:string;ok:boolean}{
 const no=(message:string)=>({state,message,ok:false});
 const yes=(next:LabState,message:string)=>({state:next,message,ok:true});
 const s=scenarioFor(state.scenarioId);
 if(command.kind==='reset')return yes(newLab(state.scenarioId),'Fictional session reset.');
 if(command.kind==='scenario'){
  if(state.position)return no('Close the open practice position before changing exercises.');
  if(!educationScenarios.some(x=>x.id===command.id))return no('Unknown exercise.');
  return yes({...state,scenarioId:command.id,index:0},'Practice scenario selected.');
 }
 if(command.kind==='step'){
  if(state.index>=s.prices.length-1)return no('End of the five-step scenario. Close any position or reset the session.');
  return yes({...state,index:state.index+1},'Advanced to the next fictional price.');
 }
 if(command.kind==='open'){
  if(state.position||state.index>=s.prices.length-1||state.history.length>=50)return no('Close the current position or select a fresh scenario.');
  if(!['long','short'].includes(command.direction)||!Number.isInteger(command.quantity)||command.quantity<1||command.quantity>100)return no('Use a whole-number quantity from 1 to 100.');
  const required=(quote(state)*s.multiplier+s.fee*2)*command.quantity;
  if(required>state.balance)return no('Fictional exposure and fees exceed available credits. No leverage is permitted.');
  return yes({...state,position:{direction:command.direction,quantity:command.quantity,entryIndex:state.index}},'Fictional position opened; no order was sent.');
 }
 if(command.kind==='close'){
  if(!state.position)return no('No open practice position.');
  const p=state.position,net=positionPnl(state);
  return yes({...state,position:null,balance:state.balance+net,history:[{id:state.history.length+1,scenario:s.title,direction:p.direction,quantity:p.quantity,entry:s.prices[p.entryIndex],exit:quote(state),net},...state.history]},'Fictional position closed and net result recorded.');
 }
 return no('Unknown practice action.');
}
