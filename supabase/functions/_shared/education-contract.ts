/** Identical versioned educational contract in both repositories. Synthetic
 * exercise prices in fictional credits; never live market data or broker orders. */
export const EDUCATION_VERSION='zakstrader-education-v1';
export const educationScenarios=[
 {id:'equity',title:'Equities and shares',topic:'Bid/ask spread, liquidity and price risk',prices:[5000,5100,4950,5250,5150],multiplier:1,fee:25},
 {id:'etf',title:'ETFs and indices',topic:'Index exposure, tracking and diversification',prices:[10000,10150,10050,9950,10300],multiplier:1,fee:20},
 {id:'fx',title:'Foreign exchange',topic:'Currency pairs, quote direction and exposure',prices:[12500,12450,12600,12350,12550],multiplier:1,fee:15},
 {id:'energy',title:'Energy',topic:'Oil and gas price shocks and inventory effects',prices:[7500,7900,7200,7650,7400],multiplier:1,fee:30},
 {id:'commodity',title:'Commodities and metals',topic:'Supply, demand and commodity exposure',prices:[6500,6700,6400,6800,6600],multiplier:1,fee:30},
 {id:'crypto',title:'Digital assets',topic:'Volatility, custody and operational risk',prices:[15000,16700,13800,15300,14200],multiplier:1,fee:60},
 {id:'future',title:'Futures',topic:'Contract multiplier and mark-to-market; no real margin or expiry',prices:[4000,4050,3900,4100,3980],multiplier:5,fee:40},
 {id:'option',title:'Options premium',topic:'Premium changes only; no exercise, Greeks or assignment model',prices:[900,1050,750,1200,850],multiplier:10,fee:40},
 {id:'gilt',title:'UK gilts and sovereign debt',topic:'Bond price changes; coupon and yield calculations taught separately',prices:[9800,9700,9900,9650,9850],multiplier:1,fee:20},
 {id:'bond',title:'Corporate bonds',topic:'Credit spread and interest rate sensitivity; clean-price exercise',prices:[10100,10000,9750,9950,10050],multiplier:1,fee:25},
 {id:'sukuk',title:'Sukuk and Islamic capital markets',topic:'Asset structure, pricing and governance; no Shariah approval implied',prices:[10000,10050,9950,10080,10020],multiplier:1,fee:20},
 {id:'rates',title:'Interest rates and swaps',topic:'Illustrative valuation changes only; no swap cash-flow pricing',prices:[2000,2050,1950,2100,2020],multiplier:5,fee:30}
] as const;
export type EducationScenario=typeof educationScenarios[number];
export function educationCatalog(){return {version:EDUCATION_VERSION,mode:'synthetic' as const,unit:'fictional-credit-minor' as const,scenarios:educationScenarios};}
/** Exact schema and approved values; reject unsolicited external text and
 * values, rather than treating an arbitrary remote object as trusted content. */
export function matchesEducationCatalog(value:unknown):boolean{
 try{return JSON.stringify(value)===JSON.stringify(educationCatalog());}catch{return false;}
}
