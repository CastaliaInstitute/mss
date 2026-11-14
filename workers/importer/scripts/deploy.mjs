import {spawnSync} from 'node:child_process';
const required=['CLOUDFLARE_API_TOKEN','CLOUDFLARE_ACCOUNT_ID','IMPORT_GITHUB_TOKEN','IMPORT_ACCESS_TEAM_DOMAIN','IMPORT_ACCESS_AUD'];
const missing=required.filter(key=>!process.env[key]);
if(missing.length)throw new Error('Missing deployment settings: '+missing.join(', '));
if(!/^[a-z0-9-]+\.cloudflareaccess\.com$/.test(process.env.IMPORT_ACCESS_TEAM_DOMAIN))throw new Error('Invalid Access team domain');
function run(args,input){const result=spawnSync('npx',['--no-install','wrangler',...args],{input,stdio:['pipe','inherit','inherit']});if(result.status!==0)process.exit(result.status??1);}
run(['secret','bulk'],JSON.stringify({GITHUB_TOKEN:process.env.IMPORT_GITHUB_TOKEN}));
run(['deploy','--var','ACCESS_TEAM_DOMAIN:'+process.env.IMPORT_ACCESS_TEAM_DOMAIN,'--var','ACCESS_AUD:'+process.env.IMPORT_ACCESS_AUD]);
