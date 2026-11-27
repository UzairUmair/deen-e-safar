import {launch} from './lib/harness.mjs';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const out='.openai/deen-studio';await mkdir(out,{recursive:true});
const browser=await launch();
try {
 const page=await browser.newPage({viewport:{width:1366,height:900},reducedMotion:'reduce'});
 await page.goto('http://127.0.0.1:3000/#/ai',{waitUntil:'domcontentloaded'});
 const studio=page.locator('.deen-studio');await studio.waitFor();
 await page.screenshot({path:out+'/desktop-light.png'});
 await page.getByRole('button',{name:'Toggle dark mode'}).first().click();
 await page.waitForFunction(()=>document.documentElement.dataset.theme==='dark');
 await page.screenshot({path:out+'/desktop-dark.png'});
 await page.getByRole('button',{name:'Explore Seerah',exact:true}).click();
 const input=page.getByLabel('Your question',{exact:true});
 assert.match(await input.inputValue(),/Muhammad/);
 await input.fill('Assalamualikum kia hal hai bhai');await input.press('Enter');
 await page.getByText(/Wa alaikum assalam/i).first().waitFor();await page.screenshot({path:out+'/conversation.png'});
 for(const width of [320,390,768,1366]){
   await page.setViewportSize({width,height:840});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 }
 await page.setViewportSize({width:390,height:844});
 await page.getByRole('button',{name:'Chat history',exact:true}).click();
 await page.getByRole('dialog').waitFor();await page.screenshot({path:out+'/drawer.png'});await page.keyboard.press('Escape');
 await page.getByRole('button',{name:'New Chat',exact:true}).click();await page.screenshot({path:out+'/mobile.png'});
 console.log('PASS light/dark, real guest greeting, topic composer, widths, mobile drawer and New Chat.');
}finally{await browser.close();}
