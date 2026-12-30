// Conservative display of today's published opening-hours schedule in UK local time.
export function todayHours(schedule?:string, now=new Date()):string {
  if(!schedule?.trim())return "Not listed — check venue";
  if(schedule.trim()==="24/7")return "Open 24 hours";
  const days=["Mo","Tu","We","Th","Fr","Sa","Su"];
  const index=days.indexOf(new Intl.DateTimeFormat("en-GB",{weekday:"short",timeZone:"Europe/London"}).format(now).slice(0,2));
  const matches:string[]=[];
  for(const rule of schedule.split(";").map(s=>s.trim())){
    const m=rule.match(/^(?:([A-Za-z,-]+)\s+)?(off|closed|\d{2}:\d{2}\s*-\s*\d{2}:\d{2}(?:\s*,\s*\d{2}:\d{2}\s*-\s*\d{2}:\d{2})*)$/);
    if(!m||index<0)return "Check venue — complex schedule";
    const parts=m[1]?.split(",")??[];
    if(parts.some(part=>part.split("-").some(d=>!days.includes(d))))return "Check venue — complex schedule";
    const applies=!parts.length||parts.some(part=>{const [start,end]=part.split("-");const a=days.indexOf(start!),b=end?days.indexOf(end):a;return a<=b?index>=a&&index<=b:index>=a||index<=b;});
    if(applies)matches.push(m[2]!);
  }
  if(matches.length!==1)return "Check venue — today's hours not confirmed";
  if(/^(off|closed)$/.test(matches[0]!))return "Closed today (listed)";
  return matches[0]!.split(",").map(range=>{
    const [start,end]=range.split("-").map(t=>t.trim());
    return start+" – "+end+(end!<start!?" (next day)":"");
  }).join(" · ");
}
