import { lookupLocation } from "./location";
import { findNearbyAttractions } from "./attractions";
import { calculateBudget } from "./budget";
import type { AgentCard, AgentReply, AttractionCategory } from "./types";
const CATS: AttractionCategory[] = ["heritage","nature","museums","coast","family","nightlife"];
export async function runAgent(message:string):Promise<AgentReply>{
  const m=message.toLowerCase(), cards:AgentCard[]=[];
  const postcode=message.match(/\b[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}\b/i)?.[0];
  const named=message.match(/\b(?:in|near|around|to|visit)\s+([a-z][a-z .'-]{1,70}?)(?=\s+(?:for|with|on|under|from)\b|[?!,£]|$)/i)?.[1]?.trim();
  const query=postcode??named;
  if(!query)return {engine:"rules-live",cards,text:"Tell me a UK destination or postcode, for example 'Indian restaurants in Shrewsbury' or 'hotels in Bath'. For transport, use the transport page to compare routes and provider fares."};
  try{
    const loc=await lookupLocation(query);
    if(!loc.data)return {engine:"rules-live",cards,text:"I couldn't find that destination. Try a full UK town name or postcode."};
    const place=loc.data;
    cards.push({type:"location",source:loc.source,location:place});
    const sections:[RegExp,"food"|"stays"|"shopping"|"events"][]=[[/eat|food|restaurant|dinner|lunch|pub|dessert|waffle|gelato/,"food"],[/hotel|hostel|stay|accommodation/,"stays"],[/shop|market|souvenir/,"shopping"],[/concert|sport|match|comedy|ticket|stadium|event/,"events"]];
    for(const [pattern,section] of sections)if(pattern.test(m))cards.push({type:"discovery",section,source:"reference",destination:place.label,query:place.query,...(section==="food" && /\b(indian|pakistani|nepalese|bangladeshi|south asian|sri lankan)\b/i.test(message)?{foodCategory:"indian" as const}:{})});
    let unavailable=false;
    if(/things|attraction|see|museum|castle|walk|hike|visit/.test(m)||CATS.some(c=>m.includes(c))){
      try{const result=await findNearbyAttractions(place.lat,place.lng,CATS.filter(c=>m.includes(c)));cards.push({type:"attractions",source:result.source,items:result.data.slice(0,6)});}catch{unavailable=true;}
    }
    const money=m.match(/£\s?(\d+)/);
    if(money){const start=new Date().toISOString().slice(0,10),end=new Date(Date.now()+2*86400000).toISOString().slice(0,10);cards.push({type:"budget",source:"mock",budget:calculateBudget({startDate:start,endDate:end,travellers:2,budgetGBP:Number(money[1])})});}
    return {engine:"rules-live",cards,text:"Here are travel tools for "+place.label+". Open the discovery cards to browse current places and provider links. Budget estimates assume two travellers and two nights; rates and ticket availability must be checked with providers."+(unavailable?" Live attraction search is temporarily unavailable.":"")+(/train|coach|transport|drive/.test(m)?" Use Transport to check routes and official fares.":"")};
  }catch{return {engine:"rules-live",cards,text:"Location lookup is temporarily unavailable. Please retry."};}
}
