// Optional browser smoke test. Requires Playwright and Chrome on the test host.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
const fs = require('node:fs/promises');

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    for (const width of [1440, 768, 390]) {
      const page = await browser.newPage({ viewport: { width, height: 900 }, offline: true });
      const failures = [];
      page.on('pageerror', (e) => failures.push(e.message));
      page.on('request', (r) => {
        if (/^https?:/.test(r.url())) failures.push(r.url());
      });
      page.setDefaultTimeout(4000);
      const el = (s) => page.locator(s);
      const click = (s) => el(s).click();
      const select = (s, v) => el(s).selectOption(v);
      const checkWidth = async () =>
        assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await page.goto(pathToFileURL(path.resolve(__dirname, '../dashboard.html')).href);
      await checkWidth();
      for (const [rate, jitter, misses] of [
        ['500000', 'zero', 10],
        ['500000', 'spread', 21],
        ['1000000', 'spread', 11],
        ['1000000', 'zero', 3],
      ]) {
        await select('#rate', rate);
        await select('#jitter', jitter);
        await select('#metric', 'ratio');
        assert.equal(await el('#plot rect').count(), 105);
        assert.equal(await el('#plot rect[fill="var(--bad)"]').count(), misses);
        assert(
          await el('#plot rect').evaluateAll((b) => b.every((r) => +r.getAttribute('height') > 0)),
        );
        await select('#metric', 'time');
        await checkWidth();
      }
      await select('#rate', '500000');
      await click('#plot rect[data-i="97"]');
      assert.match(await el('dialog').innerText(), /0x671/);
      await page.keyboard.press('Escape');
      await click('#next');
      await click('#prev');
      await click('[data-sort="priority"]');
      await select('#status', 'miss');
      await el('#search').fill('zzz');
      assert(await el('#export').isDisabled());
      await click('#clear');
      await el('#search').fill('0x671');
      await click('tbody td button');
      assert.match(await el('dialog').innerText(), /37,800,000 ns/);
      await click('dialog button');
      const save = page.waitForEvent('download');
      await click('#export');
      const csv = await fs.readFile(await (await save).path(), 'utf8');
      assert.equal(csv.split('\r\n').length, 2);
      assert.match(csv, /0x671/);
      await click('nav a[href="#lab"]');
      await el('#sweep').press('End');
      assert.equal(await el('#load').innerText(), '95.00%');
      assert.match(await el('#compare').innerText(), /18 fewer/);
      await click('#reset');
      await select('#assume671', 'p05_ns');
      assert.match(await el('#comparison').innerText(), /0x6E0/);
      await select('#assume30A', 'median_ns');
      await click('#defaults');
      await checkWidth();
      await click('nav a[href="#replay"]');
      await click('#play');
      await click('#play');
      await click('#forward');
      await click('#back');
      await click('#worst');
      assert.match(await el('#times').innerText(), /-250,000 ns/);
      await select('#example', '2');
      await click('#worst');
      assert.match(await el('#times').innerText(), /450,998 ns/);
      await checkWidth();
      await click('nav a[href="#tests"]');
      await checkWidth();
      await click('#jump');
      await click('#worst');
      assert.match(await el('#times').innerText(), /888,469 ns/);
      assert.deepEqual(failures, []);
      console.log(width, 'px offline dashboard passed');
      await page.close();
    }
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
