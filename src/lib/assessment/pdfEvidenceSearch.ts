/** Local reviewer-only extraction. Never treat extracted text as complete evidence. */
export const PDF_TEXT_LIMIT=20000;
export const PDF_SEARCH_PAGE_LIMIT=60;
export const PDF_SEARCH_TOTAL_LIMIT=600000;
type TextItem={str?:unknown;hasEOL?:unknown};
export function boundedPdfText(items:readonly unknown[],limit=PDF_TEXT_LIMIT){
 let text='',truncated=false;
 for(const value of items){
  if(!value||typeof value!=='object')continue;
  const item=value as TextItem;
  if(typeof item.str!=='string')continue;
  const tail=item.hasEOL?'\n':' ';
  const room=limit-text.length;
  if(item.str.length+tail.length>room){
   text+=item.str.slice(0,Math.max(0,room));truncated=true;break;
  }
  text+=item.str+tail;
 }
 return {text,truncated};
}
export type PdfSearchMatch={page:number;excerpt:string};
export type PdfSearchResult={scanned:number;pageCount:number;unreadable:number;truncatedPages:number;limited:boolean;matches:PdfSearchMatch[]};
type PdfSearchSource={numPages:number;getPage:(page:number)=>Promise<{getTextContent:()=>Promise<{items:readonly unknown[]}>}>};
export async function searchPdfEvidence(source:PdfSearchSource,query:string,signal:AbortSignal):Promise<PdfSearchResult>{
 const needle=query.trim().replace(/\s+/g,' ').toLowerCase();
 if(!needle||needle.length>120||!Number.isSafeInteger(source.numPages)||source.numPages<1)throw Error('Valid document and search term required');
 let scanned=0,unreadable=0,truncatedPages=0,total=0;
 const matches:PdfSearchMatch[]=[];
 for(let page=1;page<=Math.min(source.numPages,PDF_SEARCH_PAGE_LIMIT);page++){
  if(signal.aborted)throw Error('Search cancelled');
  if(total>=PDF_SEARCH_TOTAL_LIMIT)break;
  const current=await source.getPage(page);
  const data=await current.getTextContent();
  if(signal.aborted)throw Error('Search cancelled');
  const part=boundedPdfText(data.items,Math.min(PDF_TEXT_LIMIT,PDF_SEARCH_TOTAL_LIMIT-total));
  total+=part.text.length;scanned++;
  if(part.truncated)truncatedPages++;
  const flat=part.text.replace(/\s+/g,' ').trim();
  if(!flat){unreadable++;continue;}
  const match=flat.toLowerCase().indexOf(needle);
  if(match>=0)matches.push({page,excerpt:(match>60?'…':'')+flat.slice(Math.max(0,match-60),match+needle.length+100)+(match+needle.length+100<flat.length?'…':'')});
 }
 return {scanned,pageCount:source.numPages,unreadable,truncatedPages,limited:scanned<source.numPages||truncatedPages>0,matches};
}
