export function publicUrl(value) {
 const u=new URL(value);
 const host=u.hostname.toLowerCase();
 if(u.protocol!=='https:'||u.username||u.password||u.port||!host.includes('.')||/^\d+(\.\d+)*$/.test(host)||host.includes(':')||host.startsWith('[')||/(^|\.)(localhost|local|internal|test|invalid|onion)$/.test(host)) throw new Error('Use a public HTTPS page URL');
 u.hash='';return u.href;
}
export async function readLimited(response,max=600000) {
 const reader=response.body?.getReader();if(!reader)return '';
 let total=0;const parts=[];
 while(true){const {done,value}=await reader.read();if(done)break;total+=value.length;if(total>max){await reader.cancel();throw new Error('Page is too large');}parts.push(value);}
 const result=new Uint8Array(total);let offset=0;for(const p of parts){result.set(p,offset);offset+=p.length;}return new TextDecoder().decode(result);
}
export function pageText(html) {
 const structured=[...html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)].map(m=>m[1]).join('\n').slice(0,12000);
 const title=html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1]||'';
 const clean=html.replace(/<(script|style|noscript)\b[^>]*>[\s\S]*?<\/\1>/gi,' ').replace(/<[^>]+>/g,' ').replace(/&#(x[\da-f]+|\d+);/gi,(_,n)=>{const code=n[0].toLowerCase()==='x'?parseInt(n.slice(1),16):Number(n);return code>0&&code<=0x10ffff?String.fromCodePoint(code):' ';}).replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'").replace(/&nbsp;/g,' ').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/\s+/g,' ').trim();
 return `TITLE: ${title}\nSTRUCTURED DATA: ${structured}\nPAGE TEXT: ${clean.slice(0,20000)}`;
}
export function publicAddress(address){
 if(address.includes(':'))return /^[23][0-9a-f]{0,3}:/i.test(address);
 const p=address.split('.').map(Number);if(p.length!==4||p.some(n=>!Number.isInteger(n)||n<0||n>255))return false;
 return !(p[0]===0||p[0]===10||p[0]===127||p[0]>=224||(p[0]===169&&p[1]===254)||(p[0]===172&&p[1]>=16&&p[1]<=31)||(p[0]===192&&[0,168].includes(p[1]))||(p[0]===100&&p[1]>=64&&p[1]<=127)||(p[0]===198&&[18,19].includes(p[1])));
}
export async function publicHost(url,fetcher=fetch){
 const host=new URL(url).hostname;
 const answers=await Promise.all(['A','AAAA'].map(async type=>{
  const r=await fetcher('https://cloudflare-dns.com/dns-query?name='+encodeURIComponent(host)+'&type='+type,{headers:{Accept:'application/dns-json'},redirect:'error',signal:AbortSignal.timeout(8000)});
  if(!r.ok)throw new Error('Page host could not be checked');
  const data=await r.json();return (data.Answer||[]).filter(a=>[1,28].includes(a.type)).map(a=>a.data);
 }));
 const addresses=answers.flat();if(!addresses.length||addresses.some(a=>!publicAddress(a)))throw new Error('Use a public HTTPS page URL');
}
export async function fetchPage(url,fetcher=fetch) {
 let current=publicUrl(url);
 for(let n=0;n<4;n++){
  await publicHost(current,fetcher);
  const r=await fetcher(current,{redirect:'manual',signal:AbortSignal.timeout(12000),headers:{Accept:'text/html,application/xhtml+xml,text/plain'}});
  if([301,302,303,307,308].includes(r.status)){await r.body?.cancel();current=publicUrl(new URL(r.headers.get('Location'),current).href);continue;}
  if(!r.ok)throw new Error('The site could not be read. Paste the event details and try again.');
  const type=r.headers.get('Content-Type')||'';if(!/text\/html|application\/xhtml\+xml|text\/plain/.test(type))throw new Error('Share a web page, or paste its details.');
  return {url:current,text:pageText(await readLimited(r))};
 }
 throw new Error('Too many page redirects');
}
export const unfold=s=>s.replace(/\r?\n[ \t]/g,'');
export function eventsFrom(ics) {
 return [...ics.matchAll(/BEGIN:VEVENT[\s\S]*?END:VEVENT/g)].map(m=>{
  const b=unfold(m[0]);const prop=k=>b.match(new RegExp('^'+k+'(?:;[^:]*)?:(.*)$','mi'))?.[1]?.trim()||'';
  return {uid:prop('UID'),title:prop('SUMMARY').replace(/\\,/g,',').replace(/\\;/g,';').replace(/\\n/gi,'\n').replace(/\\\\/g,'\\'),date:prop('DTSTART').slice(0,8),category:prop('CATEGORIES'),url:prop('URL')};
 }).filter(e=>e.title);
}
export function validateDraft(input,save=false) {
 const field=(key,max,optional=false)=>{let v=input[key];if(optional&&(v==null||v===''))return '';if(typeof v!=='string'||v.length>max||/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(v))throw new Error('Invalid '+key);return v.trim();};
 const d={kind:field('kind',20),title:field('title',200),date:field('date',10,true),time:field('time',5,true),timezone:field('timezone',80,true),location:field('location',300,true),description:field('description',3000),target:field('target',300,true),source:publicUrl(field('source',2048)),notes:field('notes',1500,true)};
 if(Object.values(d).some(v=>/(?:BEGIN|END):V(?:EVENT|CALENDAR)/i.test(v)))throw new Error('Invalid calendar marker in shared text');
 if(!['event','recipe','film','tradition','resource'].includes(d.kind)||!d.title||/[\r\n]/.test(d.title)||!d.description)throw new Error('An event title and description are required');
 if(d.date&&(!/^20\d\d-\d\d-\d\d$/.test(d.date)||!Number.isFinite(Date.parse(d.date))||new Date(d.date).toISOString().slice(0,10)!==d.date))throw new Error('Choose a valid date');
 if(d.time&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(d.time))throw new Error('Choose a valid time');
 if(d.timezone){try{new Intl.DateTimeFormat('en',{timeZone:d.timezone});}catch{throw new Error('Choose a valid IANA time zone');}}
 if(save&&!d.target&&!d.date)throw new Error('Choose a date or an existing holiday');
 if(save&&!d.target&&d.time&&!d.timezone)throw new Error('A timed event needs its time zone');
 if(save&&!d.target&&d.kind!=='event')throw new Error('Choose the holiday for this link');
 return d;
}
const esc=s=>s.replace(/\\/g,'\\\\').replace(/\r?\n/g,'\\n').replace(/;/g,'\\;').replace(/,/g,'\\,');
export function fold(line){const result=[];let part='';for(const c of line){if(new TextEncoder().encode(part+c).length>72){result.push(part);part=' ';}part+=c;}result.push(part);return result.join('\r\n');}
export async function shortHash(value){const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value));return [...new Uint8Array(hash)].map(b=>b.toString(16).padStart(2,'0')).join('').slice(0,24);}
export async function prepareChanges({ics,agendas,supplemental={}},d,now=new Date()) {
 const files={};let calendarDate=d.date,agendaSlug;const sourceEvents=eventsFrom(ics);
 if(d.target){
  const event=sourceEvents.find(e=>e.title===d.target);if(!event)throw new Error('That holiday is no longer in the calendar');
  const sourceAgenda=agendas[d.target]||supplemental[d.target];
  const agenda=structuredClone(sourceAgenda||{slug:'shared-'+await shortHash(d.target),title:d.target,intro:'Shared links and plans for '+d.target,schedule:[]});
  agenda.resources||=[];
  const existing=agenda.resources.find(r=>r.url===d.source);
  if(existing)existing.label=d.title;else agenda.resources.push({label:d.title,url:d.source});
  const label='Shared '+d.kind+': '+d.title;
  const old=agenda.schedule.find(s=>s.sourceUrl===d.source);
  const step={time:'To plan',activity:label,detail:d.description,recipes:[],sourceUrl:d.source};
  if(old)Object.assign(old,step);else agenda.schedule.push(step);
  agendaSlug=agenda.slug;agendas[d.target]=agenda;files['public/recipes/agendas.json']=JSON.stringify(agendas,null,2)+'\n';
  calendarDate=event.date?event.date.slice(0,4)+'-'+event.date.slice(4,6)+'-'+event.date.slice(6,8):'';
 } else {
  const id='shared-'+await shortHash(d.source+'\n'+d.date)+'@maybesomethingseasonal.com';
  const date=d.date.replace(/-/g,'');const stamp=now.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');
  const start=d.time?`DTSTART;TZID=${d.timezone}:${date}T${d.time.replace(':','')}00`:`DTSTART;VALUE=DATE:${date}`;
  let description='Tentative plan.\n'+d.description+'\nSource: '+d.source;
  if(!d.time)description+='\nTime to be confirmed.';else description+='\nTime: '+d.time+' ('+d.timezone+')';
  if(d.location)description+='\nLocation: '+d.location;
  const lines=['BEGIN:VEVENT','UID:'+id,'DTSTAMP:'+stamp,start,'SUMMARY:'+esc(d.title),'DESCRIPTION:'+esc(description),'URL:'+d.source,'LOCATION:'+esc(d.location),'CATEGORIES:cultural','X-MSS-ONE-OFF:TRUE','STATUS:TENTATIVE','TRANSP:TRANSPARENT','END:VEVENT'];
  const block=lines.map(fold).join('\r\n');
  // Same source and date updates the same imported event instead of duplicating it.
  let found=false;ics=ics.replace(/BEGIN:VEVENT[\s\S]*?END:VEVENT/g,b=>{if(unfold(b).split(/\r?\n/).includes('UID:'+id)){found=true;return block;}return b;});
  if(!found)ics=ics.replace('END:VCALENDAR',block+'\r\nEND:VCALENDAR');
  files['public/MSS.ics']=ics;
 }
 return {files,date:calendarDate,agendaSlug};
}
