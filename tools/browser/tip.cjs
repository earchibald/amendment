const { chromium } = require('playwright');
const S = require('os').tmpdir();
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1100, height: 700 } });
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto((process.env.AMENDMENT_URL || 'http://localhost:8787/'));
  await p.fill('#login-user', 'earchibald'); await p.fill('#login-pass', process.env.AMENDMENT_PASSWORD); await p.click('#login-form button');
  await p.waitForSelector('#btn-new'); await p.waitForTimeout(1000);
  await p.click('#btn-new'); await p.waitForTimeout(300); if (/Confirm/.test(await p.innerText('#btn-new'))) await p.click('#btn-new');
  await p.waitForSelector('#hand button.card'); await p.waitForTimeout(1500);
  const sels = ['#hand .card >> nth=0', '#hand .card[data-tag] >> nth=0', '#hand .card >> nth=-1', '#gems-you span >> nth=0', '#gems-you span >> nth=1', '#pts-you', '#wins-claude', '#count-claude', '#pill-you', '#fan', '#deck', '#pile', '#pile-count', '#status', '#btn-force', '#btn-build', '#btn-sound', '#btn-four', '#btn-new', '#record', '#t-rules', '#who'];
  let i = 0;
  for (const s of sels) {
    const [sel, nth] = s.split(' >> nth=');
    const box = await p.evaluate(([sel, nth]) => { const all = [...document.querySelectorAll(sel)]; const e = all.at(nth ? +nth : 0); if (!e || !e.getClientRects().length) return null; const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + Math.min(r.height / 2, 20) }; }, [sel, nth]);
    if (!box) { console.log(s, '-> not visible'); continue; }
    await p.mouse.move(2, 2); await p.mouse.move(box.x, box.y, { steps: 3 }); await p.waitForTimeout(650);
    const t = await p.evaluate(() => { const t = document.getElementById('tip'); return t.hidden ? null : t.innerText.replace(/\n+/g, ' | '); });
    console.log(s, '->', t ? t.slice(0, 230) : 'NO TIP');
    if ([1, 4, 10, 14].includes(i)) await p.screenshot({ path: `${S}/tip-${i}.png` });
    i++;
  }
  // keyboard focus shows a tip
  await p.mouse.move(2, 2); await p.evaluate(() => document.querySelector('#hand .card').focus()); await p.keyboard.press('ArrowRight'); await p.waitForTimeout(800);
  console.log('keyboard:', await p.evaluate(() => !document.getElementById('tip').hidden));
  console.log('fit', await p.evaluate(() => document.documentElement.scrollHeight - innerHeight), 'errors', errs);
  await b.close();
})();
