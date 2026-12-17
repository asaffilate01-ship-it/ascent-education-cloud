import {useState} from 'react';
import {Button} from '@/components/ui/button';
import TradingPracticeLab from './TradingPracticeLab';
import {FinancialModellingLab,IslamicFinancePractice} from './FinanceEducationWorksheets';
type View='markets'|'modelling'|'islamic';
export default function FinanceLearningLab({multi=false}:{multi?:boolean}){
 const [view,setView]=useState<View>('markets');
 return <div className="min-w-0 space-y-4"><nav aria-label="Finance learning areas" className="grid gap-2 sm:grid-cols-3">{([{id:'markets',label:'Paper trading exercises'},{id:'modelling',label:'Investment banking models'},{id:'islamic',label:'Islamic finance concepts'}] as const).map(({id,label})=><Button key={id} variant={view===id?'default':'outline'} aria-pressed={view===id} className="h-auto min-h-11 whitespace-normal" onClick={()=>setView(id)}>{label}</Button>)}</nav>
  <div hidden={view!=='markets'}><TradingPracticeLab multi={multi&&view==='markets'}/></div>
  <div hidden={view!=='modelling'}><FinancialModellingLab/></div>
  <div hidden={view!=='islamic'}><IslamicFinancePractice/></div>
 </div>;
}
