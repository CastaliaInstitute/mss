(function(){
 var params=new URLSearchParams(location.search);
 var incoming=params.get('url')||params.get('text')||'';
 var match=incoming.match(/https:\/\/[^\s<>]+/);
 var input=document.getElementById('url'),note=document.getElementById('note'),button=document.getElementById('continue'),status=document.getElementById('status');
 input.value=match?match[0]:'';note.value=params.get('title')||(!match?incoming:'');
 // Do not send shared links until the user chooses to continue.
 if(location.search)history.replaceState(null,'',location.pathname);
 var endpoint;
 fetch('/import.json',{cache:'no-store'}).then(function(r){if(!r.ok)throw Error();return r.json();}).then(function(config){
  var target=new URL(config.endpoint);
  if(config.enabled!==true||target.origin!=='https://import.castalia.institute'||target.pathname!=='/')throw Error();
  endpoint=target;button.disabled=false;status.textContent='Continue to sign in and sort this link.';
 }).catch(function(){status.textContent='AI link importing is not connected yet. Your shared link is kept in this form; you can copy it or open the original page.';});
 document.getElementById('share').addEventListener('submit',function(event){
  event.preventDefault();if(!endpoint)return;
  try{var source=new URL(input.value);if(source.protocol!=='https:'||source.username||source.password)throw Error();endpoint.searchParams.set('url',source.href);endpoint.searchParams.set('title',note.value);location.assign(endpoint.href);}catch(e){status.textContent='Enter a valid HTTPS page link.';}
 });
})();
