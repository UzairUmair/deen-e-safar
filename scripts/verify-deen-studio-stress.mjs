import assert from 'node:assert/strict';
import {launch} from './lib/harness.mjs';
const b=await launch(),ctx=await b.newContext({viewport:{width:390,height:844},permissions:['clipboard-read','clipboard-write'],reducedMotion:'reduce'}),p=await ctx.newPage();
const out='.openai/deen-studio';
try{
 await p.goto('http://127.0.0.1:3000/#/ai',{waitUntil:'domcontentloaded'});const field=p.getByLabel('Your question',{exact:true});
 let fail=true;const rows='لفظ '.repeat(120)+' explanation '+'a'.repeat(250);
 const text='**QA fixture**\n\n'+rows+'\n\n| English | اردو |\n| --- | --- |\n| '+rows+' | متن |';
 await p.route('**/api/ai/greeting',async r=>{if(fail){fail=false;return r.fulfill({status:503,json:{error:{code:'AI_UNAVAILABLE',message:'QA retry fixture'}}});}return r.fulfill({json:{data:{mode:'education',text,citations:[{id:'fixture',kind:'quran',reference:'QA source fixture',href:'https://quranenc.com',excerpt:'Fixture excerpt'}]}}});});
 await field.fill('QA failure');await field.press('Enter');await p.getByRole('alert').waitFor();await p.screenshot({path:out+'/error.png'});await p.getByRole('button',{name:'Retry request'}).click();
 await p.locator('.deen-table').first().waitFor();
 for(let turn=1;turn<50;turn++){await field.fill('Layout test '+turn);await field.press('Enter');await p.waitForFunction(n=>document.querySelectorAll('.assistant-message.assistant').length===n,turn+1);}
 await p.getByLabel('Response language',{exact:true}).selectOption('ur');assert.equal(await p.locator('.deen-studio').getAttribute('dir'),'rtl');
 await p.getByRole('button',{name:'Toggle dark mode'}).first().click();assert.equal(await p.locator('.assistant-thread article').count(),100);
 await p.getByRole('button',{name:'Copy answer'}).last().click();assert.ok((await p.evaluate(()=>navigator.clipboard.readText())).includes('QA fixture'));
 await p.locator('.assistant-evidence summary').last().click();
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 await p.screenshot({path:out+'/urdu-long-dark.png'});console.log('PASS 100 messages, 50 bilingual tables, copy, retry, citation disclosure, RTL, theme change during conversation.');
}finally{await b.close();}
