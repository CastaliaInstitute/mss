const decode=s=>new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g,'')),c=>c.charCodeAt(0)));
export function github(env,fetcher=fetch){
 const root='https://api.github.com/repos/'+env.REPOSITORY;
 const call=async(path,body,method)=>{
  const r=await fetcher(root+path,{method:method||(body?'POST':'GET'),redirect:'error',signal:AbortSignal.timeout(12000),headers:{Authorization:'Bearer '+env.GITHUB_TOKEN,Accept:'application/vnd.github+json','Content-Type':'application/json','User-Agent':'MSS-Link-Importer','X-GitHub-Api-Version':'2022-11-28'},...(body?{body:JSON.stringify(body)}:{})});
  if(!r.ok)throw new Error(r.status===422||r.status===409?'The calendar changed. Review the import again before saving.':'Calendar publishing is unavailable');
  return r.json();
 };
 return {
  async snapshot(){
   const ref=await call('/git/ref/heads/'+env.BRANCH),sha=ref.object.sha;
   const commit=await call('/git/commits/'+sha);
   const get=async path=>decode((await call('/contents/'+path+'?ref='+sha)).content);
   const [ics,agendas,supplemental]=await Promise.all([get('public/MSS.ics'),get('public/recipes/agendas.json'),get('public/recipes/hindu-buddhist-agendas.json')]);
   return {sha,tree:commit.tree.sha,ics,agendas:JSON.parse(agendas),supplemental:JSON.parse(supplemental)};
  },
  async commit(snapshot,files,title){
   const tree=await call('/git/trees',{base_tree:snapshot.tree,tree:Object.entries(files).map(([path,content])=>({path,mode:'100644',type:'blob',content}))});
   const commit=await call('/git/commits',{message:'Import shared link: '+title,tree:tree.sha,parents:[snapshot.sha]});
   // A fast-forward only update refuses to overwrite someone else's work.
   await call('/git/refs/heads/'+env.BRANCH,{sha:commit.sha,force:false},'PATCH');
   return commit.sha;
  },
 };
}
