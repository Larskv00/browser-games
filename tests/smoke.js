// Smoke-Test: node tests/smoke.js [url]  (braucht Playwright)
const { chromium } = require('playwright');
const URL = process.argv[2] || 'http://localhost:8765/';
const SHOTS = process.env.SHOTS || '';

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(URL);
  const ids = await page.$$eval('.tile', (t) => t.map((x) => x.dataset.game));
  console.log('Spiele im Menü:', ids.join(', '));
  if (SHOTS) await page.screenshot({ path: SHOTS + '/menu.png' });
  let failed = 0;

  async function setup(id, count, cpuSeats) {
    await page.goto(URL + '#' + id);
    await page.reload();
    await page.click('.count-btn[data-count="' + count + '"]');
    for (const s of cpuSeats || []) await page.click('.seat-chip[data-seat="' + s + '"]');
    await page.click('[data-action="start"]');
  }
  async function waitResult(ms) {
    try { await page.waitForSelector('[data-overlay="result"]', { timeout: ms }); return true; } catch (e) { return false; }
  }
  function check(name, ok) { console.log((ok ? 'OK   ' : 'FAIL ') + name); if (!ok) failed++; }

  // Rundenspiele: Computer gegen Computer bis zum Ende
  for (const [id, n] of [['vier-in-reihe', 2], ['ringe-duell', 4], ['kaestchen', 3], ['farbflut', 4]]) {
    await setup(id, n, Array.from({ length: n }, (_, i) => i));
    await page.waitForTimeout(1200);
    if (SHOTS) await page.screenshot({ path: SHOTS + '/' + id + '.png' });
    check(id + ' (' + n + ' Computer) endet mit Ergebnis', await waitResult(120000));
    if (SHOTS) await page.screenshot({ path: SHOTS + '/' + id + '-ende.png' });
  }

  // Menschlicher Zug in Vier in Reihe
  await setup('vier-in-reihe', 2, []);
  await page.click('.c4-col[data-col="3"]');
  await page.click('.c4-col[data-col="3"]');
  check('Vier in Reihe: zwei Steine gesetzt', (await page.$$('.c4-disc')).length === 2);

  // Menschlicher Zug in Kästchen
  await setup('kaestchen', 2, []);
  const box = await page.$eval('.db-board', (s) => { const r = s.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
  await page.mouse.click(box.x + box.w * (24 + 50) / 648, box.y + box.h * 24 / 548);
  check('Kästchen: Linie gezogen', (await page.$$('.db-line')).length === 1);

  // Ringe-Duell: Größe wählen und setzen
  await setup('ringe-duell', 2, []);
  const active = await page.$eval('.bar.active', (b) => b.dataset.seat);
  await page.click('.bar[data-seat="' + active + '"] .rd-pick[data-size="0"]');
  await page.click('.rd-cell[data-cell="4"]');
  check('Ringe-Duell: Ring gesetzt', (await page.$$('.rd-cell circle')).length === 1);

  // Farbflut: Farbe wählen
  await setup('farbflut', 2, []);
  const seat = await page.$eval('.bar.active', (b) => b.dataset.seat);
  const free = await page.$$('.bar[data-seat="' + seat + '"] .ff-pick:not(.blocked)');
  await free[0].click();
  check('Farbflut: Zug gewechselt', (await page.$eval('.bar.active', (b) => b.dataset.seat)) !== seat);

  // Memory: 4 Spieler, Karten antippen
  await setup('memory-rennen', 4, []);
  await page.waitForTimeout(300);
  if (SHOTS) await page.screenshot({ path: SHOTS + '/memory-rennen.png' });
  const syms = await page.$$eval('.zone[data-seat="0"] .mem-card', (cs) => cs.map((c) => c.querySelector('.front').textContent));
  const first = syms[0]; const pair = syms.indexOf(first, 1);
  await page.click('.zone[data-seat="0"] .mem-card[data-idx="0"]');
  await page.click('.zone[data-seat="0"] .mem-card[data-idx="' + pair + '"]');
  check('Memory: Paar zählt', (await page.$eval('.zone[data-seat="0"] .zone-score', (e) => e.textContent)) === '1');
  // obere Zone (gedreht) antippen
  await page.click('.zone[data-seat="2"] .mem-card[data-idx="0"]');
  check('Memory: gedrehte Zone reagiert', (await page.$$('.zone[data-seat="2"] .mem-card.up')).length === 1);

  // Farbjagd: 2 Spieler, eigene Farbe treffen
  await setup('farbjagd', 2, []);
  await page.waitForTimeout(2500);
  if (SHOTS) await page.screenshot({ path: SHOTS + '/farbjagd.png' });
  const hitOk = await page.evaluate(() => {
    const z = document.querySelector('.zone[data-seat="0"]');
    const col = getComputedStyle(z).getPropertyValue('--pc').trim();
    return col;
  });
  const lit = await page.$$('.zone[data-seat="0"] .fj-cell[style*="background"]');
  check('Farbjagd: Felder leuchten auf (' + hitOk + ')', lit.length > 0);

  // Flatterflug: 2 Spieler, einer flattert, beide stürzen irgendwann
  await setup('flatterflug', 2, []);
  await page.waitForTimeout(3600);
  const zb = await page.$eval('.zone[data-seat="0"] .zone-body', (e) => { const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
  for (let i = 0; i < 6; i++) { await page.mouse.click(zb.x, zb.y); await page.waitForTimeout(280); }
  if (SHOTS) await page.screenshot({ path: SHOTS + '/flatterflug.png' });
  check('Flatterflug endet, wenn alle abgestürzt sind', await waitResult(15000));

  // Phase 2: Patiencen (alle gleichzeitig), zufällige Tipps und dann „Fertig“
  for (const id of ['solitaer', 'solitaer-tipp', 'teppich', 'golf', 'drei-tuerme', 'paare', 'elf']) {
    await setup(id, 2, []);
    await page.waitForTimeout(400);
    for (let k = 0; k < 25; k++) {
      const cs = await page.$$('.zone[data-seat="0"] [data-loc]');
      if (!cs.length) break;
      try { await cs[Math.floor(Math.random() * cs.length)].click({ timeout: 500, force: true }); } catch (e) { /* Karte schon weg */ }
    }
    if (SHOTS) await page.screenshot({ path: SHOTS + '/' + id + '.png' });
    for (const btn of await page.$$('[data-action="done"]')) await btn.click({ force: true });
    check(id + ': Karten liegen aus und Spiel endet mit „Fertig“', await waitResult(4000));
  }
  // Phase 2: Kartenspiele gegeneinander, Computer gegen Computer
  for (const [id, n] of [['kartenkrieg', 4], ['kartenpiraten', 3], ['einunddreissig', 4], ['hawaii-31', 3], ['blackjack', 4], ['blackjack-duell', 4]]) {
    await setup(id, n, Array.from({ length: n }, (_, i) => i));
    await page.waitForTimeout(1500);
    if (SHOTS) await page.screenshot({ path: SHOTS + '/' + id + '.png' });
    check(id + ' (' + n + ' Computer) endet mit Ergebnis', await waitResult(240000));
  }
  // Phase 3: Würfelblock komplett mit 2 Spielern
  for (const id of ['wuerfelblock', 'symbolwuerfel']) {
    await setup(id, 2, []);
    await page.waitForTimeout(300);
    for (let t = 0; t < 13; t++) for (const z of [0, 1]) {
      await page.click('.zone[data-seat="' + z + '"] [data-action="roll"]', { force: true });
      await page.waitForTimeout(470);
      const can = await page.$('.zone[data-seat="' + z + '"] .wb-row.can');
      if (can) await can.click({ force: true });
    }
    check(id + ': 13 Züge eingetragen, Spiel endet', await waitResult(5000));
  }
  await setup('wuerfelblock-turbo', 1, []);
  await page.waitForTimeout(26500);
  check('Würfelblock Turbo: Zeit um trägt automatisch ein', (await page.$$('.wb-row.used')).length === 1);
  // Würfelflitzer: passende Plättchen antippen
  await setup('wuerfelflitzer', 2, []);
  await page.waitForTimeout(2000);
  const fdice = await page.$$eval('.zone[data-seat="0"] .wf-dice .die', (ds) => ds.map((d) => d.querySelectorAll('.pip').length));
  let flips = 0;
  for (const v of fdice) {
    const t = await page.$('.zone[data-seat="0"] .wf-tile:not(.done):text-is("' + v + '")') || await page.$('.zone[data-seat="0"] .wf-tile.star:not(.done)');
    if (t) { await t.click({ force: true }); flips++; }
  }
  check('Würfelflitzer: passende Plättchen drehen sich um', (await page.$eval('.zone[data-seat="0"] .zone-score', (e) => +e.textContent)) === flips);
  // Würfelspiele gegeneinander, Computer gegen Computer
  for (const [id, n] of [['bluffwuerfel', 2], ['gipfelsturm', 3], ['kippwuerfel', 2]]) {
    await setup(id, n, Array.from({ length: n }, (_, i) => i));
    await page.waitForTimeout(2500);
    if (SHOTS) await page.screenshot({ path: SHOTS + '/' + id + '.png' });
    check(id + ' (' + n + ' Computer) endet mit Ergebnis', await waitResult(240000));
  }
  await setup('kippwuerfel', 2, [1]);
  await page.click('.kw-cell[data-r="6"][data-c="3"]');
  await page.click('.kw-cell[data-r="5"][data-c="3"]');
  check('Kippwürfel: Würfel gekippt', !!(await page.$('.kw-cell[data-r="5"][data-c="3"] .die')));

  // Phase 4: Puzzles, je 2 Spieler, zufällige Tipps und Wischer, dann „Fertig“
  const PUZZLES = ['verdoppler', 'wuerfelfusion', 'schiebebild', 'blockraster', 'symbolreihen', 'fruchtgruppen', 'wollknaeuel', 'kristallkette', 'murmelfall',
    'bonbongarten', 'dreierkette', 'auftragsmatch', 'pharaonenschatz', 'schatzsuche', 'reihenschieber', 'steigflut', 'tempelbloecke', 'picknickkorb', 'mahjong'];
  for (const id of PUZZLES) {
    await setup(id, 2, []);
    await page.waitForTimeout(400);
    const z = '.zone[data-seat="0"]';
    for (let k = 0; k < 20; k++) {
      const cells = await page.$$(z + ' [data-r], ' + z + ' [data-t], ' + z + ' [data-p]');
      if (!cells.length) break;
      const bb = await cells[Math.floor(Math.random() * cells.length)].boundingBox().catch(() => null);
      if (!bb) continue;
      const x = bb.x + bb.width / 2, y = bb.y + bb.height / 2;
      await page.mouse.move(x, y); await page.mouse.down();
      if (k % 3 === 0) await page.mouse.move(x + bb.width, y, { steps: 4 });
      await page.mouse.up();
      await page.waitForTimeout(100);
    }
    if (SHOTS) await page.screenshot({ path: SHOTS + '/' + id + '.png' });
    for (const btn of await page.$$('[data-action="done"]')) await btn.click({ force: true }).catch(() => {});
    check(id + ': spielbar und endet mit „Fertig“', await waitResult(5000));
  }
  // Verdoppler: Pfeiltaste schiebt die Steine
  await setup('verdoppler', 1, []);
  await page.waitForTimeout(300);
  const before = await page.$$eval('.gtile', (ts) => ts.map((t) => t.dataset.r + ',' + t.dataset.c).sort().join(' '));
  for (const key of ['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown']) await page.keyboard.press(key);
  await page.waitForTimeout(400);
  const after = await page.$$eval('.gtile:not(.leave)', (ts) => ts.map((t) => t.dataset.r + ',' + t.dataset.c).sort().join(' '));
  check('Verdoppler: Steine bewegen sich', before !== after && (await page.$$('.gtile:not(.leave)')).length >= 3);

  // Menschlicher Zug bei 31
  await setup('einunddreissig', 2, [1]);
  await page.waitForTimeout(1500);
  const humanTurn = await page.$('.bar[data-seat="0"].active');
  if (humanTurn) {
    await page.click('.td-mid .card[data-i="0"]');
    await page.click('.bar[data-seat="0"] .hand .card[data-i="0"]');
    await page.waitForTimeout(200);
    check('31: Tausch wechselt den Zug', !(await page.$('.bar[data-seat="0"].active')));
  }

  // Menü-Rückkehr
  await setup('flatterflug', 1, []);
  await page.waitForTimeout(6000);
  await waitResult(10000);
  await page.click('.result-panel:not(.flip) [data-action="menu"]');
  check('Zurück im Menü', (await page.$$('.tile')).length === ids.length);

  check('Keine JS-Fehler' + (errors.length ? ': ' + errors.join(' | ') : ''), errors.length === 0);
  await browser.close();
  process.exit(failed ? 1 : 0);
})();
