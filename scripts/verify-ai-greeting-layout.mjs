import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {launch,mockProviders} from './lib/harness.mjs';
const base=process.env.BASE||'http://127.0.0.1:3000';
const actual=await fetch('http://127.0.0.1:4000/api/ai/greeting',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({question:'Assalamualikum kia hal hai bhai',language:'auto'})});
assert.equal(actual.status,200);const answer=(await actual.json()).data;assert.equal(answer.mode,'greeting');assert.match(answer.text,/Wa alaikum assalam/);
const browser=await launch(),context=await browser.newContext({viewport:{width:1440,height:900},reducedMotion:'reduce'}),page=await context.newPage();
const errors=[];page.on('pageerror',error=>errors.push(error.message));await mockProviders(context);
try{
 await page.goto(base+'/#/ai');
 const question=page.getByLabel('Your question',{exact:true});await question.fill('Assalamualikum kia hal hai bhai');await page.getByRole('button',{name:'Send',exact:true}).click();
 await page.getByText(answer.text,{exact:true}).waitFor();assert.equal(await page.getByText('Insufficient reviewed evidence',{exact:true}).count(),0);
 let layouts=0;
 for(const language of ['en','ur','roman-ur'])for(const height of [700,900])for(const width of [320,390,768,1440,1920]){
  await page.setViewportSize({width,height});await page.getByLabel('Response language',{exact:true}).selectOption(language);await question.fill('Test composer placement');
  await page.waitForFunction(()=>{
   const field=document.getElementById('cloud-question'),form=field.closest('form'),send=form.querySelector('button.btn');
   const r=send.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
   return hit && send.contains(hit);
  });
  const bounds=await page.evaluate(()=>{
   const form=document.querySelector('.assistant-composer'),field=form.querySelector('textarea'),controls=form.querySelector(':scope>div');
   const f=form.getBoundingClientRect(),q=field.getBoundingClientRect(),c=controls.getBoundingClientRect();
   return {overflow:document.documentElement.scrollWidth>innerWidth+1,overlap:q.bottom>c.top+1,outline:getComputedStyle(field).outlineStyle,escaped:[...controls.querySelectorAll('select,button')].some(el=>{const r=el.getBoundingClientRect();return r.left<f.left-1||r.right>f.right+1||r.bottom>f.bottom+1;})};
  });
  assert.equal(bounds.overflow,false,`${language} ${width}x${height} horizontal overflow`);assert.equal(bounds.overlap,false,'textarea/control overlap');assert.equal(bounds.escaped,false,'controls escape composer');assert.equal(bounds.outline,'none','double focus border');layouts++;
 }
 // Synthetic long-answer fixture tests layout only; the greeting above used the real local backend.
 await page.route('**/api/ai/greeting',route=>route.fulfill({json:{data:{mode:'education',verification:'not-source-verified',text:'**Background**\n\n'+Array.from({length:70},(_,i)=>`Layout fixture paragraph ${i+1}: ${'Long content wraps safely. '.repeat(8)}`).join('\n'),citations:[]}}}));
 await question.fill('Long answer layout fixture');await page.getByRole('button',{name:'Send',exact:true}).click();await page.getByText(/Layout fixture paragraph 70/).waitFor();await page.getByText('Not checked against reviewed sources.',{exact:true}).waitFor();assert.equal(await page.getByRole('heading',{name:'Background',exact:true}).count(),1);
 const thread=page.locator('.assistant-thread');assert.ok(await thread.evaluate(el=>el.scrollHeight>el.clientHeight));
 await thread.evaluate(el=>{el.scrollTop=0;el.dispatchEvent(new Event('scroll'));});await page.getByRole('button',{name:'Jump to latest',exact:true}).waitFor();
 await page.getByRole('button',{name:'Jump to latest',exact:true}).click();assert.ok(await thread.evaluate(el=>el.scrollHeight-el.scrollTop-el.clientHeight<5));
 await mkdir('.openai/ai-greeting-fix',{recursive:true});
 for(const width of [390,1440]){await page.setViewportSize({width,height:900});await question.focus();await page.screenshot({path:`.openai/ai-greeting-fix/${width}.png`,fullPage:true});}
 assert.deepEqual(errors,[]);console.log(`PASS real screenshot greeting, ${layouts} responsive layouts, single focus frame, non-overlapping controls, unobstructed Send and long-answer scrolling. Long-answer content is a layout fixture; no model calls were used.`);
}catch(error){await mkdir('.openai/ai-greeting-fix',{recursive:true});await page.screenshot({path:'.openai/ai-greeting-fix/failure.png',fullPage:true});throw error;}finally{await browser.close();}
