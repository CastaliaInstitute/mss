const decode=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-s.length%4)%4)),c=>c.charCodeAt(0));
let cached;
export async function authorize(request,env,fetcher=fetch){
 if(!/^[a-z0-9-]+\.cloudflareaccess\.com$/.test(env.ACCESS_TEAM_DOMAIN||'')||!env.ACCESS_AUD||!env.EDITOR_EMAIL)throw new Error('Access is not configured');
 const token=request.headers.get('Cf-Access-Jwt-Assertion');if(!token||token.length>16000)throw new Error('Sign in to add links');
 const parts=token.split('.');if(parts.length!==3)throw new Error('Invalid sign-in');
 const header=JSON.parse(new TextDecoder().decode(decode(parts[0]))),claims=JSON.parse(new TextDecoder().decode(decode(parts[1])));
 if(header.alg!=='RS256'||!header.kid)throw new Error('Invalid sign-in');
 const issuer='https://'+env.ACCESS_TEAM_DOMAIN;
 if(!cached||cached.issuer!==issuer||cached.until<Date.now()||!cached.keys.some(k=>k.kid===header.kid)){
  const r=await fetcher(issuer+'/cdn-cgi/access/certs',{redirect:'error',signal:AbortSignal.timeout(8000)});if(!r.ok)throw new Error('Sign-in check unavailable');
  cached={issuer,keys:(await r.json()).keys,until:Date.now()+300000};
 }
 const jwk=cached.keys.find(k=>k.kid===header.kid);if(!jwk)throw new Error('Invalid sign-in');
 const key=await crypto.subtle.importKey('jwk',jwk,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
 if(!await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,decode(parts[2]),new TextEncoder().encode(parts[0]+'.'+parts[1])))throw new Error('Invalid sign-in');
 const aud=Array.isArray(claims.aud)?claims.aud:[claims.aud];
 if(claims.iss!==issuer||!aud.includes(env.ACCESS_AUD)||typeof claims.exp!=='number'||claims.exp*1000<=Date.now()||claims.nbf*1000>Date.now()+10000||String(claims.email).toLowerCase()!==env.EDITOR_EMAIL.toLowerCase())throw new Error('This account cannot edit MSS');
 return claims.email;
}
