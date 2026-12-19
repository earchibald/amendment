const { chromium } = require('playwright');
const S = require('os').tmpdir();
const sizes = (process.argv[2] || '970x590,1280x720,1440x900,1920x1080,1100x650,800x600,2560x1300').split(',').map(s => s.split('x').map(Number));
(async () => {
  const b = await chromium.launch();
  for (const [w, h] of sizes) {
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    const p = await ctx.newPage();
    await p.goto((process.env.AMENDMENT_URL || 'http://localhost:8787/'));
    await p.fill('#login-user', 'earchibald'); await p.fill('#login-pass', process.env.AMENDMENT_PASSWORD); await p.click('#login-form button');
    await p.waitForSelector('#btn-new'); await p.waitForTimeout(1200);
    const m = await p.evaluate(() => { const r = id => { const e = document.getElementById(id) || document.querySelector(id); return e ? Math.round(e.getBoundingClientRect().bottom) : null; }; const cs = getComputedStyle(document.documentElement); return { doc: document.documentElement.scrollHeight, hand: r('hand'), table: r('.table'), tableTop: Math.round(document.querySelector('.table').getBoundingClientRect().top), fit: document.documentElement.style.getPropertyValue('--fit'), n: document.querySelectorAll('#hand .card').length }; });
    console.log(w + 'x' + h, JSON.stringify(m), m.doc <= h ? 'FITS' : 'OVER ' + (m.doc - h));
    await p.screenshot({ path: `${S}/fit-${w}x${h}.png`, fullPage: !!process.env.FULL });
    await ctx.close();
  }
  await b.close();
})();
