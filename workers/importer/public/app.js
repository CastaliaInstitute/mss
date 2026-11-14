const el=id=>document.getElementById(id);
const params=new URLSearchParams(location.search);
const incoming=params.get('url')||params.get('text')||'';
const candidate=incoming.match(/https:\/\/[^\s<>]+/);
el('url').value=candidate?candidate[0]:'';
el('text').value=(params.get('title')||'')+(candidate?'':incoming);
// Keep shared URLs out of subsequent referrers and browser reloads.
if(location.search)history.replaceState(null,'',location.pathname);
let draft,base;
async function api(path,body){
 let r;try{r=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),redirect:'error'});}catch{throw new Error('Could not connect. Check your connection, or reload to sign in again.');}
 const data=await r.json().catch(()=>({error:'Sign-in expired. Reload this page to sign in again.'}));
 if(!r.ok||!data.ok)throw new Error(data.error||'The request could not be completed.');
 return data;
}
function destination(){el('dated').hidden=!!el('target').value;el('date').required=!el('target').value;}
el('target').addEventListener('change',destination);
el('source').addEventListener('submit',async event=>{
 event.preventDefault();el('analyze').disabled=true;el('status').textContent='Reading and sorting your link…';el('review').hidden=true;el('result').hidden=true;
 try{
  const result=await api('/api/extract',{url:el('url').value,text:el('text').value});draft=result.draft;base=result.base;
  for(const field of ['kind','title','date','time','timezone','location','description'])el(field).value=draft[field]||'';
  el('target').replaceChildren(new Option('New dated calendar event',''));
  for(const item of result.events)el('target').add(new Option(item.title,item.title));
  el('target').value=draft.target||'';destination();
  el('notes').textContent=draft.notes||'Check the destination, date, and details before adding.';
  el('source-link').href=draft.source;el('review').hidden=false;el('status').textContent='Ready to review.';el('title').focus();
 }catch(error){el('status').textContent=error.message;}finally{el('analyze').disabled=false;}
});
el('review').addEventListener('submit',async event=>{
 event.preventDefault();el('save').disabled=true;el('analyze').disabled=true;el('status').textContent='Adding to MSS…';
 try{
  const data={...draft,base};for(const field of ['kind','title','date','time','timezone','location','description','target'])data[field]=el(field).value;
  const result=await api('/api/save',data);el('status').textContent=result.message;el('calendar-link').href=result.url;el('result').hidden=false;el('review').hidden=true;draft=undefined;
 }catch(error){el('status').textContent=error.message;}finally{el('save').disabled=false;el('analyze').disabled=false;}
});
