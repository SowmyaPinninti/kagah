// Server-only integration. No requests are made without a configured key.
type EventItem={id:string;name:string;date:string;time:string;venue:string;category:string;status:string;price:string;url:string;image:string};
type RawEvent={id?:string;name?:string;url?:string;dates?:{start?:{localDate?:string;localTime?:string};status?:{code?:string}};priceRanges?:{currency?:string;min?:number;max?:number}[];images?:{url?:string;width?:number}[];classifications?:{segment?:{name?:string};genre?:{name?:string}}[];_embedded?:{venues?:{name?:string}[]}};
function safeUrl(value?:string){try{const u=new URL(value??"");return u.protocol==="https:"?u.href:"";}catch{return "";}}
export async function discoverEvents(city:string,keyword:string,key?:string):Promise<{status:"unconfigured"|"unavailable"|"live";data:EventItem[]}>{
  if(!key)return {status:"unconfigured",data:[]};
  try{
    const query=new URLSearchParams({apikey:key,countryCode:"GB",city,size:"20",sort:"date,asc"});
    if(keyword.trim())query.set("keyword",keyword.trim());
    const response=await fetch("https://app.ticketmaster.com/discovery/v2/events.json?"+query,{signal:AbortSignal.timeout(7000)});
    if(!response.ok)return {status:"unavailable",data:[]};
    const payload=await response.json() as {_embedded?:{events?:RawEvent[]}};
    const data=(payload._embedded?.events??[]).flatMap((e):EventItem[]=>{
      if(!e.id||!e.name||!safeUrl(e.url))return [];
      const range=e.priceRanges?.find(p=>p.currency==="GBP"&&typeof p.min==="number"&&Number.isFinite(p.min)&&typeof p.max==="number"&&Number.isFinite(p.max));
      return [{id:e.id,name:e.name,date:e.dates?.start?.localDate??"",time:e.dates?.start?.localTime??"",venue:e._embedded?.venues?.[0]?.name??"Venue not listed",category:[e.classifications?.[0]?.segment?.name,e.classifications?.[0]?.genre?.name].filter(Boolean).join(" · "),status:e.dates?.status?.code??"unknown",price:range?"£"+range.min!.toFixed(2)+" – £"+range.max!.toFixed(2):"Price not supplied",url:safeUrl(e.url),image:safeUrl(e.images?.find(i=>(i.width??0)>=300)?.url)}];
    });
    return {status:"live",data};
  }catch{return {status:"unavailable",data:[]};}
}
