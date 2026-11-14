import {writeFile} from 'node:fs/promises';
const r=await fetch('https://import.castalia.institute/health',{redirect:'error'});
if(!r.ok||(await r.json()).ready!==true)throw new Error('Importer is not ready. Public importing remains disabled.');
await writeFile(new URL('../../../public/import.json',import.meta.url),JSON.stringify({enabled:true,endpoint:'https://import.castalia.institute/'},null,2)+'\n');
console.log('Prepared public/import.json. Publish only after verifying the real sign-in, extraction, and calendar update flow.');
