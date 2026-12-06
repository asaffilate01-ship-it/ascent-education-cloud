/** Original fictional worksheet arithmetic. Values are in millions of
 * fictional credits except price per share and EPS. No live market inputs. */
export type DcfInput={baseFcf:number;annualGrowth:number;wacc:number;terminalGrowth:number;netDebt:number;shares:number};
export const sampleDcf:DcfInput={baseFcf:20,annualGrowth:5,wacc:10,terminalGrowth:2,netDebt:30,shares:10};
const between=(n:number,a:number,b:number)=>Number.isFinite(n)&&n>=a&&n<=b;
export function calculateDcf(i:DcfInput){
 if(!between(i.baseFcf,0.01,10000)||!between(i.annualGrowth,-30,50)||!between(i.wacc,1,50)||!between(i.terminalGrowth,-10,15)||i.wacc-i.terminalGrowth<1||!between(i.netDebt,-10000,10000)||!between(i.shares,0.01,10000))return null;
 const w=i.wacc/100,g=i.terminalGrowth/100;
 const forecasts=Array.from({length:5},(_,j)=>{const year=j+1,fcf=i.baseFcf*(1+i.annualGrowth/100)**year;return {year,fcf,pv:fcf/(1+w)**year};});
 const terminal=forecasts[4].fcf*(1+g)/(w-g);
 const terminalPv=terminal/(1+w)**5;
 const enterprise=forecasts.reduce((sum,row)=>sum+row.pv,terminalPv);
 const equity=enterprise-i.netDebt;
 return {forecasts,terminal,terminalPv,enterprise,equity,perShare:equity/i.shares};
}
export type DealInput={buyerIncome:number;buyerShares:number;buyerPrice:number;targetIncome:number;consideration:number;afterTaxSynergies:number};
export const sampleDeal:DealInput={buyerIncome:100,buyerShares:50,buyerPrice:20,targetIncome:15,consideration:200,afterTaxSynergies:2};
export function calculateStockDeal(i:DealInput){
 if(!between(i.buyerIncome,0.01,10000)||!between(i.buyerShares,0.01,10000)||!between(i.buyerPrice,0.01,10000)||!between(i.targetIncome,-10000,10000)||!between(i.consideration,0.01,10000)||!between(i.afterTaxSynergies,-10000,10000))return null;
 const issued=i.consideration/i.buyerPrice,buyerEps=i.buyerIncome/i.buyerShares,combinedIncome=i.buyerIncome+i.targetIncome+i.afterTaxSynergies,combinedShares=i.buyerShares+issued,combinedEps=combinedIncome/combinedShares;
 return {issued,buyerEps,combinedIncome,combinedShares,combinedEps,changePct:(combinedEps/buyerEps-1)*100};
}
export const islamicCaseStudies=[
 {id:'murabaha',title:'Asset purchase and resale',question:'A financier buys equipment and then resells it to the customer at a disclosed cost and profit. Which structure is being illustrated?',options:['Murabaha','Mudarabah','Takaful'],answer:0,explanation:'Murabaha illustrates a disclosed cost-plus sale. Ownership, possession, disclosure and actual contract terms still need specialist review.'},
 {id:'musharakah',title:'Shared business venture',question:'Two parties both contribute capital to a joint business. Which structure is the closest conceptual match?',options:['Ijara','Musharakah','Salam'],answer:1,explanation:'Musharakah is a partnership concept. Profit-sharing arrangements and loss allocation depend on the contract and applicable standards.'},
 {id:'governance',title:'Shariah governance',question:'What should a learner do before describing a real sukuk or trading arrangement as Shariah compliant?',options:['Assume the product name proves compliance','Use the simulated profit as proof','Refer the full structure and terms for qualified specialist review'],answer:2,explanation:'A label, simulator or AI output cannot certify compliance. Review the asset structure, contractual terms, applicable standards and qualified governance decision.'}
] as const;
