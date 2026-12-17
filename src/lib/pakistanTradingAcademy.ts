// Public curriculum projection from Quantminster Academy PR #128, revision 8b991bb7e6ea1348142bd67807119101b29a3051.
// UniPathway owns Pakistan admissions. No SkillFinch identity, fee, booking or learner data.
export const PAKISTAN_ACADEMY_MARKET='PK' as const;
export const PAKISTAN_ACADEMY_CURRENCY='PKR' as const;
export const PAKISTAN_ACADEMY_PROGRAMMES=[
  {
    "id": "foundation",
    "title": "Financial Markets Foundation",
    "group": "Foundations",
    "weeks": 4,
    "themes": [
      "Market orientation and professional conduct",
      "Economics and accounting literacy",
      "Trading mechanics and market structure",
      "Portfolio, risk and foundation review"
    ]
  },
  {
    "id": "trading",
    "title": "Professional Financial Markets & Trading",
    "group": "Markets and trading",
    "weeks": 12,
    "themes": [
      "Orientation and market structure",
      "Financial mathematics and account reconciliation",
      "Equity research and market exposure",
      "FX and economic releases",
      "Order book and execution",
      "Digital assets, liquidity and funding",
      "Energy and commodities",
      "Bonds, rates and energy curves",
      "Futures, options and funding",
      "Portfolio and risk",
      "Quantitative and AI research",
      "Professional floor and capstone"
    ]
  },
  {
    "id": "crypto",
    "title": "Crypto & Digital Asset Markets",
    "group": "Markets and trading",
    "weeks": 8,
    "themes": [
      "Digital asset foundations",
      "Spot order-book mechanics",
      "Wallets, custody and operational risk",
      "Market research and liquidity",
      "Perpetual funding and derivatives",
      "Risk controls and venue stress",
      "Research discipline and conduct",
      "Crypto desk capstone"
    ]
  },
  {
    "id": "energy",
    "title": "Energy & Commodity Trading",
    "group": "Markets and trading",
    "weeks": 8,
    "themes": [
      "Energy markets and conduct",
      "Crude oil benchmarks and basis",
      "Natural gas demand and storage",
      "Power, load and physical risk",
      "Futures curves and roll assumptions",
      "Derivatives and hedging",
      "Supply shock and desk risk",
      "Energy desk capstone"
    ]
  },
  {
    "id": "forex",
    "title": "Forex & Global Markets",
    "group": "Markets and trading",
    "weeks": 8,
    "themes": [
      "Currency and ethics foundations",
      "Quote direction, pips and spreads",
      "Macroeconomics and releases",
      "Currency exposures and rates",
      "Execution and evidence",
      "Hedge concepts and risk",
      "Scenario practice and risk review",
      "FX capstone"
    ]
  },
  {
    "id": "derivatives",
    "title": "Futures, Options & Derivatives",
    "group": "Markets and trading",
    "weeks": 8,
    "themes": [
      "Contract foundations",
      "Futures ticks and execution",
      "Mark-to-market and collateral",
      "Calls and puts",
      "Options payoff and FX",
      "Curves, bonds and funding",
      "Hedge and stress review",
      "Contract capstone"
    ]
  },
  {
    "id": "risk",
    "title": "Portfolio & Risk Management",
    "group": "Risk and investment",
    "weeks": 8,
    "themes": [
      "Objectives and constraints",
      "Accounting and asset allocation",
      "Rate and factor exposure",
      "Market and liquidity risk",
      "Credit and operational controls",
      "Attribution and stress testing",
      "Governance and model oversight",
      "Committee capstone"
    ]
  },
  {
    "id": "quant",
    "title": "Quantitative Finance, AI & Algorithmic Trading",
    "group": "Quantitative and AI",
    "weeks": 12,
    "themes": [
      "Quantitative foundations",
      "Data hygiene and event time",
      "Probability and reproducibility",
      "Returns and transaction costs",
      "Strategy specification",
      "Chronological train/validation splits",
      "Backtesting design",
      "Bias, robustness and evidence",
      "Portfolio risk and attribution",
      "LLMs and MCP research boundaries",
      "Independent model review",
      "Quantitative capstone"
    ]
  },
  {
    "id": "banking",
    "title": "Investment Banking & Financial Modelling",
    "group": "Investment banking",
    "weeks": 12,
    "themes": [
      "Accounting and professional conduct",
      "Cash flow and working capital",
      "Corporate finance and capital",
      "Comparable companies",
      "DCF and assumptions",
      "Terminal value and sensitivity",
      "M&A rationale and synergies",
      "Merger EPS bridge",
      "Leveraged buyouts and debt",
      "Equity and debt capital markets",
      "Diligence and committee",
      "Investment banking capstone"
    ]
  },
  {
    "id": "advanced",
    "title": "Advanced Multi-Asset Trading Programme",
    "group": "Integrated programmes",
    "weeks": 24,
    "themes": [
      "Orientation and market structure",
      "Financial mathematics and account reconciliation",
      "Equity research and market exposure",
      "FX and economic releases",
      "Order book and execution",
      "Digital assets, liquidity and funding",
      "Energy and commodities",
      "Bonds, rates and energy curves",
      "Futures, options and funding",
      "Portfolio and risk",
      "Quantitative and AI research",
      "Professional floor and capstone",
      "Advanced equity and valuation interpretation",
      "Advanced FX and macro event timing",
      "Digital asset depth and custody",
      "Digital asset funding and stress",
      "Crude and physical basis",
      "Gas, power and energy curves",
      "Multi-asset contract and settlement",
      "Portfolio attribution and downside",
      "Independent risk and conduct review",
      "Quantitative replay design",
      "AI evidence and model governance",
      "Cross-desk integrated capstone"
    ]
  },
  {
    "id": "complete",
    "title": "Complete Professional Finance Programme",
    "group": "Integrated programmes",
    "weeks": 36,
    "themes": [
      "Orientation and market structure",
      "Financial mathematics and account reconciliation",
      "Equity research and market exposure",
      "FX and economic releases",
      "Order book and execution",
      "Digital assets, liquidity and funding",
      "Energy and commodities",
      "Bonds, rates and energy curves",
      "Futures, options and funding",
      "Portfolio and risk",
      "Quantitative and AI research",
      "Professional floor and capstone",
      "Accounting and professional conduct",
      "Cash flow and working capital",
      "Corporate finance and capital",
      "Comparable companies",
      "DCF and assumptions",
      "Terminal value and sensitivity",
      "M&A rationale and synergies",
      "Merger EPS bridge",
      "Leveraged buyouts and debt",
      "Equity and debt capital markets",
      "Diligence and committee",
      "Investment banking capstone",
      "Quantitative foundations and timestamp discipline",
      "Replay design and execution",
      "Financial AI and evidence controls",
      "Advanced crypto research",
      "Advanced energy exposure and basis",
      "Portfolio allocation and risk committees",
      "Derivatives and liquidity stress",
      "Independent conduct and operations",
      "Virtual investment bank committee",
      "Cross-desk modelling and research",
      "Supervised capstone rehearsal",
      "Final integrated professional simulation"
    ]
  }
] as const;
export type PakistanAcademyProgramme=typeof PAKISTAN_ACADEMY_PROGRAMMES[number];
export const TRADING_ACADEMY_NAME='UniPathway Trading Academy';
export const academyCourseTitle=(p:PakistanAcademyProgramme)=>TRADING_ACADEMY_NAME+' — '+p.title;
export const knownPakistanAcademyCourse=(title?:string|null)=>PAKISTAN_ACADEMY_PROGRAMMES.find(p=>academyCourseTitle(p)===title||'Quantminster Academy — '+p.title===title||'ZaksTrader Academy — '+p.title===title);
export function academyPakistanInterest(id:string,mode:'undecided'|'online'|'centre'|'blended'='undecided'){
 const programme=PAKISTAN_ACADEMY_PROGRAMMES.find(p=>p.id===id);
 if(!programme)return '/trading-academy#trading-programmes';
 const params=new URLSearchParams({area:'accounting',course:academyCourseTitle(programme),level:'short'});
 if(['online','centre','blended'].includes(mode))params.set('mode',mode);
 return '/apply?'+params.toString();
}
export function academyPakistanFilter(query:string,group:string){
 const terms=query.trim().toLowerCase().split(/\s+/).filter(Boolean);
 return PAKISTAN_ACADEMY_PROGRAMMES.filter(p=>(group==='all'||p.group===group)&&terms.every(t=>[p.title,p.group,...p.themes].join(' ').toLowerCase().includes(t)));
}
