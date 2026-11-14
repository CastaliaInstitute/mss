import {test,expect,type Page} from '@playwright/test';
import {readFileSync} from 'node:fs';
const source='https://example.org/holiday?day=25&month=11';

test('shared URLs and titles survive the iOS receiver without sending anything automatically',async({page})=>{
 let sent=false;await page.route('https://import.castalia.institute/**',route=>{sent=true;return route.abort();});
 await page.goto('/add/?url='+encodeURIComponent(source)+'&title='+encodeURIComponent('Holiday film'));
 await expect(page.getByLabel('Page link',{exact:true})).toHaveValue(source);
 await expect(page.getByLabel('Title or note (optional)')).toHaveValue('Holiday film');
 await expect(page.getByRole('status')).toContainText('not connected');
 await expect(page.getByRole('button',{name:'Continue to AI sorting'})).toBeDisabled();
 expect(sent).toBe(false);expect(new URL(page.url()).search).toBe('');
 await expect(page.getByRole('heading',{name:'Share from iPhone or iPad'})).toBeVisible();
});

test('configured receiver sends the encoded link only after an explicit continue',async({page})=>{
 await page.route('**/import.json',route=>route.fulfill({json:{enabled:true,endpoint:'https://import.castalia.institute/'}}));
 let destination='';await page.route('https://import.castalia.institute/**',route=>{destination=route.request().url();return route.fulfill({contentType:'text/html',body:'<h1>Importer sign in</h1>'});});
 await page.goto('/add/?url='+encodeURIComponent(source));
 await expect(page.getByRole('button',{name:'Continue to AI sorting'})).toBeEnabled();expect(destination).toBe('');
 await page.getByRole('button',{name:'Continue to AI sorting'}).click();
 await expect(page.getByRole('heading',{name:'Importer sign in'})).toBeVisible();
 expect(new URL(destination).searchParams.get('url')).toBe(source);
});

test('receiver rejects an unexpected backend origin',async({page})=>{
 await page.route('**/import.json',route=>route.fulfill({json:{enabled:true,endpoint:'https://attacker.example.org/'}}));
 await page.goto('/add/');await expect(page.getByRole('status')).toContainText('not connected');await expect(page.getByRole('button',{name:'Continue to AI sorting'})).toBeDisabled();
});

async function importer(page:Page,draft:Record<string,string>){
 await page.route(/\/worker-importer(?:\?|$)/,route=>route.fulfill({contentType:'text/html',body:readFileSync('workers/importer/public/index.html','utf8')}));
 await page.route('**/app.js',route=>route.fulfill({contentType:'application/javascript',body:readFileSync('workers/importer/public/app.js','utf8')}));
 await page.route('**/style.css',route=>route.fulfill({contentType:'text/css',body:readFileSync('workers/importer/public/style.css','utf8')}));
 await page.route('**/api/extract',route=>route.fulfill({json:{ok:true,base:'snapshot',draft,events:[{title:"St. Catherine's Day"}]}}));
 await page.goto('/worker-importer?url='+encodeURIComponent(source));
 await page.getByRole('button',{name:'Sort with AI'}).click();await expect(page.getByRole('heading',{name:'Check your addition'})).toBeVisible();
}
const draft={kind:'event',title:'Winter show',date:'2026-12-18',time:'18:30',timezone:'America/Denver',location:'Colorado Springs',description:'Evening performance.',target:'',source,notes:'Confirm the session.'};

test('mobile review submits the edited date and shows publishing rather than claiming live delivery',async({page})=>{
 await page.setViewportSize({width:390,height:844});let saved:any;
 await page.route('**/api/save',async route=>{saved=route.request().postDataJSON();await route.fulfill({json:{ok:true,url:'https://mss.castalia.institute/2026/12',message:'Added to MSS. The public calendar is publishing.'}});});
 await importer(page,draft);await expect(page.getByText('Confirm the session.')).toBeVisible();
 await page.getByLabel('Date',{exact:true}).fill('2026-12-19');
 await page.getByRole('button',{name:'Add to MSS',exact:true}).click();
 await expect(page.getByRole('status')).toContainText('publishing');expect(saved.date).toBe('2026-12-19');expect(saved.base).toBe('snapshot');expect(saved.source).toBe(source);
 await expect(page.getByRole('link',{name:'Open the calendar'})).toHaveAttribute('href','https://mss.castalia.institute/2026/12');
});

test('a film can attach to St Catherine without a made-up screening date',async({page})=>{
 let saved:any;await page.route('**/api/save',async route=>{saved=route.request().postDataJSON();await route.fulfill({json:{ok:true,url:'https://mss.castalia.institute/agenda/st-catherines-day/',message:'Added to MSS. The public calendar is publishing.'}});});
 await importer(page,{...draft,kind:'film',title:'A Catherine film',date:'',time:'',timezone:'',target:"St. Catherine's Day"});
 await expect(page.getByLabel('Date',{exact:true})).toBeHidden();await expect(page.getByLabel('Add to',{exact:true})).toHaveValue("St. Catherine's Day");
 await page.getByRole('button',{name:'Add to MSS',exact:true}).click();await expect(page.getByRole('status')).toContainText('publishing');expect(saved.target).toBe("St. Catherine's Day");expect(saved.date).toBe('');
});
