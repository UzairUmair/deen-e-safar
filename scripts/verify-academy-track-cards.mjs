import assert from 'node:assert/strict';
import { launch, mockProviders, preferences } from './lib/harness.mjs';
import { readFile } from 'node:fs/promises';
const catalog = JSON.parse(await readFile('app/features/academy/catalog.json', 'utf8'));
const quran = catalog.lessons.filter(lesson => lesson.trackId === 'quran');
const completedLesson = quran.find(lesson => lesson.id !== 'academy:patience');
const browser = await launch();
const base = (process.env.BASE || 'http://127.0.0.1:3000').replace(/\/$/, '') + '/';
try {
  for (const language of ['en', 'ur']) {
    const context = await browser.newContext({viewport:{width:390,height:900}, reducedMotion:'reduce'});
    await mockProviders(context);
    await context.addInitScript(({language, initialPreferences, completedId}) => {
      for (const [key, value] of Object.entries(initialPreferences)) localStorage.setItem(key, value);
      const seed = (lessonId, status) => ({
        id: 'guest', lessonId, currentStep: 1, version: 0, status, note: '',
        selectedLanguage: language, selectedDifficulty: 'beginner', mode: 'guided',
        lastAccessedAt: '2026-11-26T09:00:00Z',
      });
      localStorage.setItem('deen-academy-guest-v1', JSON.stringify({
        'academy:patience': seed('academy:patience', 'in_progress'),
        [completedId]: seed(completedId, 'completed'),
      }));
    }, {
      language,
      initialPreferences: preferences({language, learning: {language, difficulty: 'beginner', reading: 'standard', showSources: true}}),
      completedId: completedLesson.id,
    });
    const page = await context.newPage();
    await page.goto(base+'#learn');
    await page.locator('.academy-track').last().waitFor();
    const card = page.locator('.academy-track').filter({has:page.locator('.academy-track-action a[href="#learn?lesson=academy%3Apatience"]')});
    const action = card.locator('.academy-track-action a');
    assert.equal(await card.locator('.academy-track-progress bdi').textContent(), '1 / '+quran.length);
    assert.equal(await page.locator('.academy-track-progress').count(), 1);
    assert.equal(await page.locator('.academy-track-action a[href*="preview=1"]').count(), 6);
    for (const width of [320,360,390,430,768,1024,1440]) {
      await page.setViewportSize({width,height:900});
      const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
      assert.ok(scrollWidth <= width + 1, `${language}: document width ${scrollWidth} at viewport ${width}`);
      assert.equal(await page.locator('.academy').getAttribute('dir'),language==='ur'?'rtl':'ltr');
    }
    await page.locator('.academy-search input').fill(completedLesson.title);
    await page.locator('.academy-track-action a[href*="preview=1"]').waitFor();
    await page.locator('.academy-search input').clear();
    await action.click();
    await page.locator('.academy-workspace [aria-current="step"]').filter({visible:true}).waitFor();
    assert.match(await page.locator('.academy-workspace [aria-current="step"]').filter({visible:true}).textContent(), /^2/);
    for (const [lesson, image] of [['patience','quran-038'],['wellbeing-hadith','hadith-050'],['seerah-review-5','seerah-006']]) {
      await page.goto(base+'#learn?preview=1&lesson=academy:'+lesson);
      const artwork = page.locator('.academy-preview img[src*="'+image+'"]');
      await artwork.waitFor();
      await page.waitForFunction(id => [...document.images].some(i=>i.src.includes(id)&&i.complete&&i.naturalWidth>0),image);
      assert.ok(await artwork.getAttribute('alt'));
    }
    await context.close();
  }
  console.log('PASS: guest resume step, fresh previews, authentic completion counts, filtered navigation, 14 EN/UR layouts, and three distinct lesson illustrations.');
} finally { await browser.close(); }
