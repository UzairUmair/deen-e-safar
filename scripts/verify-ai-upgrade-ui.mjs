import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {launch,mockProviders} from './lib/harness.mjs';
const browser=await launch(),context=await browser.newContext({viewport:{width:390,height:900},reducedMotion:'reduce'});
const page=await context.newPage(),errors=[];
page.on('pageerror',error=>errors.push(error.message));
await mockProviders(context);
await context.route('**/api/ai/greeting',route=>route.fulfill({json:{data:{mode:'greeting',generated:false,text:'Assalamu Alaikum! What would you like to learn today?',citations:[]}}}));
try{
 await page.goto((process.env.BASE||'http://127.0.0.1:3312')+'/#/ai');
 await page.getByLabel('Answer style',{exact:true}).waitFor();
 for(const mode of ['auto','quick','detailed','guided']){await page.getByLabel('Answer style',{exact:true}).selectOption(mode);assert.equal(await page.getByLabel('Answer style',{exact:true}).inputValue(),mode);}
 let layouts=0;
 for(const language of ['en','ur','roman-ur']){
  await page.getByLabel('Response language',{exact:true}).selectOption(language);
  for(const width of [320,360,390,430,768,1024,1440]){
   await page.setViewportSize({width,height:900});
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),`${language}:${width}`);
   assert.ok(await page.getByRole('button',{name:'Send',exact:true}).isVisible());layouts++;
  }
 }
 await page.getByLabel('Your question',{exact:true}).fill('Hello');await page.getByRole('button',{name:'Send',exact:true}).click();
 await page.getByText('Assalamu Alaikum! What would you like to learn today?',{exact:true}).waitFor();
 await mkdir('.openai/ai-upgrade',{recursive:true});
 await page.screenshot({path:'.openai/ai-upgrade/desktop.png',fullPage:true});
 await page.setViewportSize({width:390,height:900});await page.screenshot({path:'.openai/ai-upgrade/mobile.png',fullPage:true});
 assert.deepEqual(errors,[]);console.log(`PASS ${layouts} layouts, four modes, three languages and guest greeting. Authenticated stream behavior is covered by component, parser and backend tests; browser API fixtures are mocked.`);
}finally{await browser.close();}
