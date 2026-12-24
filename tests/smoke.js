// Smoke-Test: node tests/smoke.js [url] [Suchwort,Suchwort]  (braucht Playwright)
// Die Prüfungen laufen in mehreren Fenstern gleichzeitig. Mit Suchwörtern laufen nur passende Prüfungen.
const { chromium } = require('playwright');
const URL = process.argv[2] || 'http://localhost:8765/';
const ONLY = process.argv[3] ? process.argv[3].split(',') : null;
const SHOTS = process.env.SHOTS || '';
const WINDOWS = +process.env.WINDOWS || 8;

(async () => {
  const browser = await chromium.launch();
  const jobs = [], errors = [];
  let failed = 0, done = 0;
  const job = (name, run) => { if (!ONLY || ONLY.some((o) => name.includes(o))) jobs.push({ name, run }); };
  function check(name, ok) { console.log((ok ? 'OK   ' : 'FAIL ') + name); done++; if (!ok) failed++; }
  const start = await browser.newPage();
  await start.goto(URL);
  const ids = await start.$$eval('.tile', (t) => t.map((x) => x.dataset.game));
  await start.close();
  console.log(ids.length + ' Spiele im Menü');

  // Rundenspiele: Computer gegen Computer bis zum Ende
  for (const [id, n] of [['vier-in-reihe', 2], ['ringe-duell', 4], ['kaestchen', 3], ['farbflut', 4]]) {
    job(id, async ({ page, setup, waitResult, W, activeSeat }) => {
      await setup(id, n, Array.from({ length: n }, (_, i) => i));
      await page.waitForTimeout(1200);
      if (SHOTS) await page.screenshot({ path: SHOTS + '/' + id + '.png' });
      check(id + ' (' + n + ' Computer) endet mit Ergebnis', await waitResult(120000));
      if (SHOTS) await page.screenshot({ path: SHOTS + '/' + id + '-ende.png' });
    });
  }
  // Menschlicher Zug in Vier in Reihe
  job('vier-in-reihe Bedienung', async ({ page, setup, waitResult, W, activeSeat }) => {
    await setup('vier-in-reihe', 2, []);
    await page.click('.c4-col[data-col="3"]');
    await page.click('.c4-col[data-col="3"]');
    check('Vier in Reihe: zwei Steine gesetzt', (await page.$$('.c4-disc')).length === 2);
  });
  // Menschlicher Zug in Kästchen
  job('kaestchen Bedienung', async ({ page, setup, waitResult, W, activeSeat }) => {
    await setup('kaestchen', 2, []);
    const box = await page.$eval('.db-board', (s) => { const r = s.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
    await page.mouse.click(box.x + box.w * (24 + 50) / 648, box.y + box.h * 24 / 548);
    check('Kästchen: Linie gezogen', (await page.$$('.db-line')).length === 1);
  });
  // Ringe-Duell: Größe wählen und setzen
  job('ringe-duell Bedienung', async ({ page, setup, waitResult, W, activeSeat }) => {
    await setup('ringe-duell', 2, []);
    const active = await page.$eval('.bar.active', (b) => b.dataset.seat);
    await page.click('.bar[data-seat="' + active + '"] .rd-pick[data-size="0"]');
    await page.click('.rd-cell[data-cell="4"]');
    check('Ringe-Duell: Ring gesetzt', (await page.$$('.rd-cell .rd-ring')).length === 1);
  });
  // Farbflut: Farbe wählen
  job('farbflut Bedienung', async ({ page, setup, waitResult, W, activeSeat }) => {
    await setup('farbflut', 2, []);
    const seat = await page.$eval('.bar.active', (b) => b.dataset.seat);
    const free = await page.$$('.bar[data-seat="' + seat + '"] .ff-pick:not(.blocked)');
    await free[0].click();
    check('Farbflut: Zug gewechselt', (await page.$eval('.bar.active', (b) => b.dataset.seat)) !== seat);
  });
  // Memory: gemeinsames Feld, Paar bringt Punkte und noch einen Zug
  job('memory-rennen Bedienung', async ({ page, setup, waitResult, W, activeSeat }) => {
    await setup('memory-rennen', 2, []);
    await W(900);
    const syms = await page.$$eval('.mem-card', (cs) => cs.map((c) => c.querySelector('.front').textContent));
    const pair = syms.indexOf(syms[0], 1), other = syms.findIndex((s, i) => i && i !== pair), wrong = syms.findIndex((s, i) => i > other && i !== pair && s !== syms[other]);
    await page.click('.mem-card[data-idx="0"]'); await page.click('.mem-card[data-idx="' + pair + '"]'); await W(1200);
    check('Memory: Paar zählt und man ist nochmal dran', (await page.$eval('.bar[data-seat="0"] .bar-score', (e) => e.textContent)) === '10' && (await activeSeat()) === '0');
    await page.click('.mem-card[data-idx="' + other + '"]'); await page.click('.mem-card[data-idx="' + wrong + '"]'); await W(1300);
    check('Memory: ohne Paar ist der Nächste dran', (await activeSeat()) === '1' && (await page.$$('.mem-card.up:not(.gone)')).length === 0);
  });
  job('memory-rennen', async ({ page, setup, waitResult }) => {
    await setup('memory-rennen', 4, [0, 1, 2, 3]);
    check('memory-rennen (4 Computer) endet mit Ergebnis', await waitResult(150000));
  });
  // Farbjagd: eigene Farbe auf dem gemeinsamen Feld treffen
  job('farbjagd Bedienung', async ({ page, setup, waitResult, W, activeSeat }) => {
    await setup('farbjagd', 2, []);
    const t = await page.waitForSelector('.fj-tile[data-who="1"]', { timeout: 8000 });
    await t.click({ force: true }); await W(200);
    check('Farbjagd: Treffer zählt für die Farbe des Steins', +(await page.$eval('.bar[data-seat="1"] .bar-score', (e) => e.textContent)) > 0);
  });
  job('farbjagd', async ({ page, setup, waitResult }) => {
    await setup('farbjagd', 4, [0, 1, 2, 3]);
    check('farbjagd (4 Computer) endet mit Ergebnis', await waitResult(50000));
  });
  // Flatterflug: 2 Spieler, einer flattert, beide stürzen irgendwann
  job('flatterflug Bedienung', async ({ page, setup, waitResult, W, activeSeat }) => {
    await setup('flatterflug', 2, []);
    await page.waitForTimeout(3600);
    const zb = await page.$eval('.zone[data-seat="0"] .zone-body', (e) => { const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
    for (let i = 0; i < 6; i++) { await page.mouse.click(zb.x, zb.y); await page.waitForTimeout(280); }
    if (SHOTS) await page.screenshot({ path: SHOTS + '/flatterflug.png' });
    const st = () => page.$$eval('.zone-status', (e) => e.map((x) => x.textContent));
    await page.waitForFunction(() => /Autsch|Weiter/.test(document.querySelector('.zone[data-seat="1"] .zone-status').textContent), null, { timeout: 9000 });
    check('Flatterflug: nach einem Absturz geht es weiter', (await st()).length === 2 && !(await page.$('.overlay .result-list')));
    check('Flatterflug endet nach 60 Sekunden', await waitResult(70000));
  });
  // Phase 2: Patiencen (alle gleichzeitig), zufällige Tipps und dann „Fertig“
  for (const id of ['solitaer', 'solitaer-tipp', 'teppich', 'golf', 'drei-tuerme', 'paare', 'elf']) {
    job(id, async ({ page, setup, waitResult, W, activeSeat }) => {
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
    });
  }
  // Phase 2: Kartenspiele gegeneinander, Computer gegen Computer
  for (const [id, n] of [['kartenkrieg', 4], ['kartenpiraten', 3], ['einunddreissig', 4], ['hawaii-31', 3], ['blackjack', 4], ['blackjack-duell', 4]]) {
    job(id, async ({ page, setup, waitResult, W, activeSeat }) => {
      await setup(id, n, Array.from({ length: n }, (_, i) => i));
      await page.waitForTimeout(1500);
      if (SHOTS) await page.screenshot({ path: SHOTS + '/' + id + '.png' });
      check(id + ' (' + n + ' Computer) endet mit Ergebnis', await waitResult(240000));
    });
  }
  // Phase 3: Würfelblock komplett mit 2 Spielern
  for (const id of ['wuerfelblock']) {
    job(id, async ({ page, setup, waitResult, W, activeSeat }) => {
      await setup(id, 2, []);
      await page.waitForTimeout(300);
      for (let t = 0; t < 13; t++) for (const z of [0, 1]) {
        await page.click('.zone[data-seat="' + z + '"] [data-action="roll"]', { force: true });
        await page.waitForTimeout(470);
        const can = await page.$('.zone[data-seat="' + z + '"] .wb-row.can');
        if (can) await can.click({ force: true });
      }
      check(id + ': 13 Züge eingetragen, Spiel endet', await waitResult(5000));
    });
  }
  job('wuerfelblock-turbo Bedienung', async ({ page, setup, waitResult, W, activeSeat }) => {
    await setup('wuerfelblock-turbo', 1, []);
    await page.waitForTimeout(26500);
    check('Würfelblock Turbo: Zeit um trägt automatisch ein', (await page.$$('.wb-row.used')).length === 1);
  });
  // Würfelflitzer: passende Plättchen antippen
  job('wuerfelflitzer Bedienung', async ({ page, setup, waitResult, W, activeSeat }) => {
    await setup('wuerfelflitzer', 2, []);
    await page.waitForTimeout(2000);
    const z = '.zone[data-seat="0"] ', tile = (v) => page.click(z + '.wf-tile[data-t="' + (v - 1) + '"]', { force: true });
    const [a, b] = await page.evaluate(() => Table.current().instance.dice());
    const score = () => page.$eval(z + '.zone-score', (e) => +e.textContent);
    const wrong = [1, 2, 3, 4, 5, 6, 7, 8, 9].find((v) => v !== a && v !== b && v !== a + b);
    await tile(wrong); await W(60);
    check('Würfelflitzer: falsche Zahl bleibt liegen', (await page.$$(z + '.wf-tile.done')).length === 0);
    await tile(a); await W(60);
    check('Würfelflitzer: Würfel klappt seine Zahl um', (await score()) === a);
    if (a + b <= 9 && a + b !== b) { await tile(a + b); await W(60); check('Würfelflitzer: Summe geht nicht mehr, wenn ein Würfel weg ist', !(await page.$(z + '.wf-tile[data-t="' + (a + b - 1) + '"].done'))); }
  });
  // Würfelspiele gegeneinander, Computer gegen Computer
  for (const [id, n] of [['bluffwuerfel', 2], ['gipfelsturm', 3], ['kippwuerfel', 2]]) {
    job(id, async ({ page, setup, waitResult, W, activeSeat }) => {
      await setup(id, n, Array.from({ length: n }, (_, i) => i));
      await page.waitForTimeout(2500);
      if (SHOTS) await page.screenshot({ path: SHOTS + '/' + id + '.png' });
      check(id + ' (' + n + ' Computer) endet mit Ergebnis', await waitResult(240000));
    });
  }
  job('kippwuerfel Bedienung', async ({ page, setup, waitResult, W, activeSeat }) => {
    await setup('kippwuerfel', 2, [1]);
    await page.click('.kw-cell[data-r="6"][data-c="3"]');
    await page.click('.kw-cell[data-r="5"][data-c="3"]');
    check('Kippwürfel: Würfel gekippt', !!(await page.$('.kw-cell[data-r="5"][data-c="3"] .die')));
  });
  // Phase 4: Puzzles, je 2 Spieler, zufällige Tipps und Wischer, dann „Fertig“
  const PUZZLES = ['verdoppler', 'wuerfelfusion', 'schiebebild', 'blockraster', 'symbolreihen', 'fruchtgruppen', 'wollknaeuel', 'kristallkette', 'murmelfall',
    'bonbongarten', 'dreierkette', 'auftragsmatch', 'schatzsuche', 'reihenschieber', 'steigflut', 'tempelbloecke', 'picknickkorb', 'mahjong'];
  for (const id of PUZZLES) {
    job(id, async ({ page, setup, waitResult, W, activeSeat }) => {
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
    });
  }
  // Verdoppler: Pfeiltaste schiebt die Steine
  job('verdoppler Bedienung', async ({ page, setup, waitResult, W, activeSeat }) => {
    await setup('verdoppler', 1, []);
    await page.waitForTimeout(300);
    const before = await page.$$eval('.gtile', (ts) => ts.map((t) => t.dataset.r + ',' + t.dataset.c).sort().join(' '));
    for (const key of ['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown']) await page.keyboard.press(key);
    await page.waitForTimeout(400);
    const after = await page.$$eval('.gtile:not(.leave)', (ts) => ts.map((t) => t.dataset.r + ',' + t.dataset.c).sort().join(' '));
    check('Verdoppler: Steine bewegen sich', before !== after && (await page.$$('.gtile:not(.leave)')).length >= 3);
  });
  // Phase 5: Brettspiele, Computer gegen Computer
  for (const [id, n] of [['muehle', 2], ['umdreher', 4], ['drehfuenf', 2], ['burgsturm', 3], ['geisterlabyrinth', 2]]) {
    job(id, async ({ page, setup, waitResult, W, activeSeat }) => {
      await setup(id, n, Array.from({ length: n }, (_, i) => i));
      check(id + ' (' + n + ' Computer) endet mit Ergebnis', await waitResult(180000));
    });
  }
  // Mühle
  job('muehle Bedienung', async ({ page, setup, waitResult, W, activeSeat }) => {
    await setup('muehle', 2);
    await page.click('.mu-spot[data-i="0"]'); await page.click('.mu-spot[data-i="9"]');
    check('Mühle: zwei Steine gesetzt', (await page.$$('.mu-stone')).length === 2);
  });
  // Backgammon
  job('backgammon Bedienung', async ({ page, setup, waitResult, W, activeSeat }) => {
    let a;
    await setup('backgammon', 2);
    a = await activeSeat();
    await page.click('.bar[data-seat="' + a + '"] .bar-btn.go:not([hidden])');
    await W(300);
    let src = await page.$('.bg-point.src');
    if (src) { await src.click(); await W(100); }
    const tgt = await page.$('.bg-point.tgt .bg-hit');
    if (tgt) { await tgt.click({ force: true }); await W(200); }
    check('Backgammon: Stein gezogen (Zurück-Knopf sichtbar)', !!(await page.$('.bar[data-seat="' + a + '"] .bar-btn:not([hidden])')) && (await page.$$eval('.bar[data-seat="' + a + '"] .bar-btn:not([hidden])', (bs) => bs.some((x) => x.textContent === '↶'))));
  });
  // Pharaonenschatz: Einschieben, Hand wird ersetzt, Punkte stimmen mit den Linien überein
  job('pharaonenschatz Bedienung', async ({ page, setup, waitResult, W, activeSeat }) => {
    await setup('pharaonenschatz', 2);
    await page.waitForSelector('.bar.active');
    await W(700);
    const best = await page.evaluate(() => {
      const G = Table.current().instance, g = G.grid(), k = G.hand[0].k;
      // einen sicheren Treffer vorbereiten: zwei gleiche unter der Einschubstelle
      g.forEach((row, r) => row.forEach((t, c) => { t.k = (r * 2 + c) % 5 === k ? 5 : (r * 2 + c) % 5; if (t.k === k) t.k = (k + 1) % 6; }));
      g[0][3].k = k; g[1][3].k = k;
      return [k, Grid.lines(g).length];
    });
    await page.click('.ph-arrow.down[data-i="3"]');
    await W(1100);
    const VAL = [10, 15, 20, 25, 30, 40];
    const sc = +(await page.textContent('.bar[data-seat="0"] .bar-score'));
    check('Pharaonenschatz: drei gleiche nach dem Einschieben zählen (' + sc + ')', best[1] === 0 && sc >= VAL[best[0]] * 3);
    await page.waitForFunction(() => document.querySelector('.bar.active')?.dataset.seat === '1', null, { timeout: 9000 }).catch(() => {});
    check('Pharaonenschatz: der Nächste ist dran', (await activeSeat()) === '1');
  });
  // Laufspiele
  for (const id of ['weltreise', 'parchis', 'sternenreise']) {
    job(id, async ({ page, setup, waitResult, W, activeSeat }) => {
      let a;
      await setup(id, 2);
      let moved = false;
      for (let k = 0; k < 40 && !moved; k++) {
        a = await activeSeat();
        const roll = await page.$('.bar[data-seat="' + a + '"] .bar-btn.go:not([hidden])');
        if (roll) { await roll.click(); await W(700); }
        const pawn = await page.$('.rc-pawn.movable, .sp-rocket.movable');
        if (pawn) { const before = await page.$eval('.bsvg', (s) => s.innerHTML.length); await pawn.click(); await W(500); moved = true; }
        else await W(900);
      }
      check(id + ': Figur gezogen', moved);
    });
  }
  // Burgsturm
  job('burgsturm Bedienung', async ({ page, setup, waitResult, W, activeSeat }) => {
    let a;
    await setup('burgsturm', 2);
    a = await activeSeat();
    await page.click('.bar[data-seat="' + a + '"] .bar-btn.go:not([hidden])'); await W(300);
    const kn = await page.$('.sg-knight.movable'); if (kn) await kn.click(); await W(150);
    const nd = await page.$('.sg-node.tgt'); if (nd) await nd.click(); await W(600);
    check('Burgsturm: Ritter zieht ins Brett', (await page.$$eval('.sg-knight', (ks) => ks.filter((k) => k.dataset.k).length)) >= 1);
  });
  // Seeschlacht
  job('seeschlacht Bedienung', async ({ page, setup, waitResult, W, activeSeat }) => {
    await setup('seeschlacht', 2);
    const az = await page.$eval('.zone.active', (z) => z.dataset.seat);
    const other = az === '0' ? '1' : '0';
    await page.click('.zone[data-seat="' + other + '"] .ss-cell[data-r="3"][data-c="3"]');
    await W(200);
    check('Seeschlacht: Schuss markiert', (await page.$$('.zone[data-seat="' + other + '"] .ss-cell.miss, .zone[data-seat="' + other + '"] .ss-cell.hit')).length >= 1);
  });
  // Umdreher
  job('umdreher Bedienung', async ({ page, setup, waitResult, W, activeSeat }) => {
    await setup('umdreher', 3);
    await page.click('.rv-cell.hint');
    check('Umdreher: Stein gesetzt', (await page.$$('.rv-disc')).length === 10);
  });
  // Drehfünf
  job('drehfuenf Bedienung', async ({ page, setup, waitResult, W, activeSeat }) => {
    let a;
    await setup('drehfuenf', 2);
    a = await activeSeat();
    await page.click('.pg-cell[data-i="7"]'); await W(100);
    await page.click('.pg-rot.cw[data-q="3"]'); await W(700);
    check('Drehfünf: gesetzt, gedreht, Zug gewechselt', (await activeSeat()) !== a && (await page.$$('.pg-ball')).length === 1);
  });
  // Kugelstoß
  job('kugelstoss Bedienung', async ({ page, setup, waitResult, W, activeSeat }) => {
    await setup('kugelstoss', 2);
    await page.click('.ab-ball[data-k="-1,2"]'); await W(100);
    const t2 = await page.$('.ab-tgt'); if (t2) await t2.click(); await W(200);
    check('Kugelstoß: Kugel gezogen', (await activeSeat()) === '1');
  });
  // Geisterlabyrinth
  job('geisterlabyrinth Bedienung', async ({ page, setup, waitResult, W, activeSeat }) => {
    let a;
    await setup('geisterlabyrinth', 2);
    a = await activeSeat();
    await page.click('.bar[data-seat="' + a + '"] .lb-spare'); await W(100);
    await page.click('.lb-arrow[data-slot="0"]'); await W(200);
    await page.click('.lb-reach', { force: true }); await W(300);
    check('Geisterlabyrinth: geschoben und gezogen', (await activeSeat()) !== a);
  });
  // Schafmarkt
  job('schafmarkt Bedienung', async ({ page, setup, waitResult, W, activeSeat }) => {
    await setup('schafmarkt', 2);
    check('Schafmarkt: Steine liegen verdeckt', (await page.$$('.sm-coin')).length === 0);
    await page.click('.bar[data-seat="0"] [data-peek]');
    check('Schafmarkt: nur die eigenen Steine werden sichtbar', (await page.$$('.bar[data-seat="0"] .sm-coin[data-c]')).length === 15 && (await page.$$('.bar[data-seat="1"] .sm-coin')).length === 0);
    await page.click('.bar[data-seat="0"] .sm-coin[data-c="5"]');
    check('Schafmarkt: nach dem Gebot wieder verdeckt', (await page.$$('.sm-coin')).length === 0);
    await page.click('.bar[data-seat="1"] [data-peek]');
    await page.click('.bar[data-seat="1"] .sm-coin[data-c="7"]');
    await W(1100);
    check('Schafmarkt: Gebote aufgedeckt', (await page.$$eval('.sm-bid b', (b) => b.map((x) => x.textContent).join())) === '5,7');
  });
  // Kolonien
  job('kolonien Bedienung', async ({ page, setup, waitResult, W, activeSeat }) => {
    let a;
    await setup('kolonien', 2);
    a = await activeSeat();
    const cells = await page.$$('.ko-cell[data-o="' + a + '"]:not(.dim)');
    let attacked = false;
    for (const c of cells) {
      await c.click({ force: true }); await W(80);
      const t = await page.$('.ko-cell.tgt');
      if (t) { await t.click({ force: true }); attacked = true; break; }
      await c.click({ force: true });
    }
    await W(300);
    check('Kolonien: Angriff ausgeführt', attacked);
    await page.click('.bar.active .bar-btn.go'); await W(300);
    check('Kolonien: Zug beendet', (await activeSeat()) !== a);
  });
  // Phase 6: Computer gegen Computer
  job('fruchtwalzen Bedienung', async ({ page, setup, waitResult, W, activeSeat }) => {
    await setup('fruchtwalzen', 3, [0, 1, 2]);
    check('fruchtwalzen (3 Computer) endet mit Ergebnis', await waitResult(120000));
  });
  job('symbolwuerfel', async ({ page, setup, waitResult, W }) => {
    await setup('symbolwuerfel', 3, [1, 2]);
    await page.click('.zone[data-seat="0"] .fw-spin'); await W(2300);
    for (let k = 0; k < 3; k++) await page.click('.zone[data-seat="0"] .reel[data-k="' + k + '"]');
    check('Symbolwalzen: höchstens zwei gehalten', (await page.$$('.zone[data-seat="0"] .reel.held')).length === 2);
    await W(26000);
    check('Symbolwalzen: Zeit um trägt automatisch ein', (await page.$$('.zone[data-seat="0"] .fw-row.used')).length === 1);
  });
  // Hold'em: Mensch gegen 1 Computer, Aktion ausführen
  job('holdem Bedienung', async ({ page, setup, waitResult, W, activeSeat }) => {
    await setup('holdem', 2, [1]);
    for (let k = 0; k < 10; k++) { if ((await page.$('.bar[data-seat="0"].active'))) break; await W(600); }
    await page.click('.bar[data-seat="0"] .pk-eye'); await W(100);
    check("Hold'em: eigene Karten aufgedeckt", (await page.$$('.bar[data-seat="0"] .card.up')).length === 2);
    const callB = await page.$('.bar[data-seat="0"] .bar-btn.go:not([hidden])');
    const snap = () => page.evaluate(() => document.querySelector('.pk-pot').textContent + '|' + document.querySelectorAll('.pk-board .card.up').length + '|' + (document.querySelector('.bar.active') || {}).dataset?.seat + '|' + document.querySelector('.bar[data-seat="0"] .bar-status').textContent);
    const pkBefore = await snap();
    await callB.click(); await W(300);
    check("Hold'em: Mitgehen/Schieben ausgeführt", (await snap()) !== pkBefore);
  });
  // Omaha: 4 Karten
  job('omaha Bedienung', async ({ page, setup, waitResult, W, activeSeat }) => {
    await setup('omaha', 2, []);
    check('Omaha: 4 Karten pro Spieler', (await page.$$('.bar[data-seat="0"] .card')).length === 4);
  });
  // Klopf-Poker
  job('klopfpoker Bedienung', async ({ page, setup, waitResult, W, activeSeat }) => {
    await setup('klopfpoker', 2, []);
    await W(900);
    const a = await activeSeat();
    check('Klopf-Poker: Handkarten liegen verdeckt', (await page.$$('.bar .card.up')).length === 0);
    await page.click('.bar[data-seat="' + a + '"] .pk-eye'); await W(100);
    check('Klopf-Poker: nur eigene Karten sichtbar', (await page.$$('.bar .card.up')).length === 3);
    await page.click('.bar[data-seat="' + a + '"] .card[data-i="0"]'); await W(100);
    const tip = await page.$('.kq-cards .card:has(.kq-tip)') || await page.$('.kq-cards .card');
    await tip.click(); await W(1500);
    check('Klopf-Poker: Karte getauscht, Zug gewechselt, Hand wieder verdeckt', (await activeSeat()) !== a && (await page.$$('.bar .card.up')).length === 0);
  });
  job('klopfpoker', async ({ page, setup, waitResult }) => {
    await setup('klopfpoker', 4, [0, 1, 2, 3]);
    check('klopfpoker (4 Computer) endet mit Ergebnis', await waitResult(100000));
  });
  // Quiz
  job('quiz Bedienung', async ({ page, setup, waitResult, W, activeSeat }) => {
    await setup('quiz', 2, []);
    await W(1800);
    await page.click('.zone[data-seat="0"] .qz-a[data-k="0"]');
    await page.click('.zone[data-seat="1"] .qz-a[data-k="1"]');
    await W(400);
    check('Quiz: Auflösung nach zwei Antworten', (await page.$$('.zone[data-seat="0"] .qz-a.right')).length === 1);
  });
  // Fehlersuche: richtige Stelle über die Spiellogik finden ist nicht möglich, also falscher Tipp und Zeitabzug
  job('fehlersuche Bedienung', async ({ page, setup, waitResult, W, activeSeat }) => {
    await setup('fehlersuche', 1, []);
    await W(500);
    const t1 = await page.$eval('.fs-time', (e) => parseInt(e.textContent));
    const fsBox = await page.$eval(".fs-img", (e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
    await page.mouse.click(fsBox.x + 18, fsBox.y + 18); await W(300);
    const t2 = await page.$eval('.fs-time', (e) => parseInt(e.textContent));
    check('Fehlersuche: falscher Tipp kostet Zeit', t1 - t2 >= 4);
    check('Fehlersuche: zwei Bilder sichtbar', (await page.$$('.fs-img')).length === 2);
  });
  // Suchbild: Fehltipp macht die Uhr schneller, Joker zeigt einen Unterschied
  job('suchbild Bedienung', async ({ page, setup, waitResult, W, activeSeat }) => {
    await setup('suchbild', 1, []);
    await W(500);
    const diff = await page.evaluate(() => { const [a, b] = [...document.querySelectorAll('.sb-img')].map((v) => [...v.querySelectorAll('[data-i]')].map((g) => g.innerHTML)); return a.filter((x, i) => x !== b[i]).length; });
    check('Suchbild: genau fünf Unterschiede', diff === 5);
    const box = await page.$eval('.sb-img', (e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y }; });
    await page.mouse.click(box.x + 14, box.y + 90); await W(300);
    check('Suchbild: Fehltipp verdoppelt das Tempo', (await page.$eval('.fs-time', (e) => e.textContent)).includes('×2'));
    await page.click('.sb-joker'); await W(200);
    check('Suchbild: Joker zeigt einen Unterschied', (await page.$$('.fs-found.joker')).length === 2 && (await page.$eval('.zone-score', (e) => e.textContent)) === '50');
  });
  // Dschungeltürme: Karte anlegen oder ziehen
  job('dschungeltuerme Bedienung', async ({ page, setup, waitResult, W, activeSeat }) => {
    await setup('dschungeltuerme', 1, []);
    await W(400);
    const badge = () => page.$eval('.dt-cards .badge', (e) => +e.textContent);
    const n0 = await badge(), c0 = (await page.$$('.dt-cards [data-loc^="l:"]')).length;
    await page.click('.dt-cards [data-loc="stock"]'); await W(400);
    check('Dschungeltürme: Karte vom Stapel', (await badge()) === n0 - 1);
    let played = false;
    for (let k = 0; k < 12 && !played; k++) {
      const loc = await page.evaluate(() => { const V = { A: 1, B: 11, D: 12, K: 13 }, val = (c) => { const t = c.querySelector('.ci b').textContent; return V[t] || +t; }, top = val(document.querySelector('.dt-top')); const c = [...document.querySelectorAll('.dt-cards .open')].find((q) => [1, 12].includes(Math.abs(val(q) - top))); return c && c.dataset.loc; });
      if (loc) { await page.click('.dt-cards [data-loc="' + loc + '"]', { force: true }); played = true; } else await page.click('.dt-cards [data-loc="stock"]');
      await W(500);
    }
    check('Dschungeltürme: passende Karte angelegt', played && (await page.$$('.dt-cards [data-loc^="l:"]')).length === c0 - 1 && +(await page.$eval('.zone-score', (e) => e.textContent)) >= 10);
  });
  // Inka-Pfad: leuchtende Kugel antippen
  job('inkapfad Bedienung', async ({ page, setup, waitResult, W, activeSeat }) => {
    await setup('inkapfad', 2, []);
    const seat = await activeSeat();
    check('Inka-Pfad: Ziele leuchten', (await page.$$('.ip-goal')).length >= 1);
    await page.locator('.ip-goal').first().click({ force: true }); await W(2600);
    check('Inka-Pfad: danach ist der Nächste dran', (await activeSeat()) !== seat);
  });
  job('inkapfad', async ({ page, setup, waitResult }) => {
    await setup('inkapfad', 2, [0, 1]);
    check('inkapfad (2 Computer) endet mit Ergebnis', await waitResult(170000));
  });
  // Einmaleins
  job('einmaleins Bedienung', async ({ page, setup, waitResult, W, activeSeat }) => {
    await setup('einmaleins', 1, []);
    const task = await page.$eval('.ee-task.cur', (e) => e.textContent);
    const [x, y] = task.split('×').map((v) => parseInt(v));
    for (const d of String(x * y)) await page.click('.ee-key[data-k="' + d + '"]');
    await W(200);
    check('Einmaleins: richtige Antwort zählt', (await page.$eval('.zone-score', (e) => e.textContent)) === '10');
  });
  // Bingo
  job('bingo Bedienung', async ({ page, setup, waitResult, W, activeSeat }) => {
    await setup('bingo', 1, []);
    await W(1600);
    const ball = await page.$eval('.bn-ball b', (e) => e.textContent);
    const c = '.bn-card[data-k="0"] ';
    const cellNums = await page.$$eval(c + '.bn-cell', (cs) => cs.map((c) => c.textContent));
    const idx = cellNums.indexOf(ball), wrong = cellNums.findIndex((v) => v !== '★' && v !== ball);
    await page.click(c + '.bn-cell[data-i="' + wrong + '"]'); await W(100); check('Bingo: nicht gezogene Zahl bleibt frei', (await page.$$(c + '.bn-cell.on')).length === 1);
    if (idx >= 0) { await page.click(c + '.bn-cell[data-i="' + idx + '"]'); await W(150); check('Bingo: gezogene Zahl markiert, 100 Punkte', (await page.$$(c + '.bn-cell.on')).length === 2 && (await page.textContent('.zone-score')) === '100'); }
    await page.click(c + '.bn-btn'); await W(100);
    check('Bingo: falsches Bingo sperrt nur diese Karte', (await page.$eval(c + '.bn-btn', (e) => e.disabled)) && !(await page.$eval('.bn-card[data-k="1"] .bn-btn', (e) => e.disabled)));
  });
  // Fruchtwalzen
  job('fruchtwalzen Bedienung', async ({ page, setup, waitResult, W, activeSeat }) => {
    await setup('fruchtwalzen', 1, []);
    // Full House nur bei drei gleichen und einem Paar
    const val = await page.evaluate(() => { const g = Table.games.find((x) => x.id === 'fruchtwalzen'), r = (id, v) => g.rowValue(g.ROWS.find((x) => x.id === id), v); return [r('full', [1, 1, 1, 2, 3]), r('full', [1, 1, 1, 2, 2]), r('full', [1, 1, 1, 1, 1]), r('full', [1, 1, 2, 2, 3]), r('pairs', [1, 1, 2, 2, 3]), r('pairs', [1, 1, 1, 1, 2])].join(); });
    check('Fruchtwalzen: Full House nur bei echtem Full House (' + val + ')', val === '0,50,0,0,20,0');
    await page.click('.fw-spin'); await W(2300);
    const r = await page.$eval('.reel[data-k="0"]', (e) => { const b = e.getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; });
    await page.mouse.click(...r); await W(100);
    check('Fruchtwalzen: Walze gehalten', (await page.$$('.reel.held')).length === 1);
    const no = await page.$('.fw-row:not(.can)');
    await no.click(); await W(200);
    check('Fruchtwalzen: nicht erfüllte Zeile bleibt gesperrt', (await page.$$('.fw-row.used')).length === 0);
    await (await page.$('.fw-row.can')).click(); await W(200);
    check('Fruchtwalzen: erfüllte Zeile eingetragen', (await page.$$('.fw-row.used')).length === 1);
  });
  // Phase 7: Echtzeit und Physik
  for (const [id, cnt] of [['schlangen', 4], ['reaktor', 3], ['doppelblick', 4], ['laserhockey', 4], ['billard', 2], ['kanonenboote', 4], ['sphero', 2], ['blasen2048', 3], ['bollwerk', 4], ['rennen', 4]]) {
    job(id, async ({ page, setup, waitResult, W, activeSeat }) => {
      await setup(id, cnt, [...Array(cnt).keys()]);
      await W(3000);
      check(id + ': läuft mit ' + cnt + ' Computern', (await page.$$('.arena-canvas, .rx, .db')).length > 0 && !(await page.$('[data-overlay="result"]')));
    });
  }
  job('reaktor Bedienung', async ({ page, setup, waitResult, W, activeSeat }) => {
    await setup('reaktor', 2, [1]);
    await W(300);
    await page.click('[data-seat="0"] .rx-btn'); await W(100);
    check('Reaktor: Drücken ohne Treffer kostet einen Punkt', (await page.$eval('[data-seat="0"] .bar-score', (e) => e.textContent)) === '-1');
  });
  job('doppelblick Bedienung', async ({ page, setup, waitResult, W, activeSeat }) => {
    await setup('doppelblick', 1, []);
    const dbIdx = await page.evaluate(() => {
      const mid = [...document.querySelectorAll('.db-card.mid .db-sym')].map((e) => e.textContent);
      return [...document.querySelectorAll('.db-card.own .db-sym')].findIndex((e) => mid.includes(e.textContent));
    });
    await page.locator('.db-card.own .db-sym').nth(dbIdx).click({ force: true }); await W(150);
    check('Doppelblick: gemeinsames Symbol holt die Karte und bringt Punkte', (await page.$eval('.zone-score', (e) => parseInt(e.textContent, 10))) >= 50);
  });
  job('bollwerk Bedienung', async ({ page, setup, waitResult, W, activeSeat }) => {
    await setup('bollwerk', 2, [1]);
    await W(400);
    const bwBefore = await page.$eval('[data-seat="0"] .bar-status', (e) => e.textContent);
    await page.click('[data-seat="0"] .bw-btn'); await W(200);
    check('Bollwerk: Krieger kostet Gold', bwBefore !== (await page.$eval('[data-seat="0"] .bar-status', (e) => e.textContent)));
  });
  job('rennen Bedienung', async ({ page, setup, waitResult, W, activeSeat }) => {
    await setup('rennen', 1, []);
    await page.click('.rn-card[data-track="2"]'); await W(200);
    check('Küstenrennen: Strecke gewählt', !(await page.$('.rn-pick')));
  });
  // Menschlicher Zug bei 31
  job('einunddreissig Bedienung', async ({ page, setup, waitResult, W, activeSeat }) => {
    await setup('einunddreissig', 2, [1]);
    await page.waitForTimeout(1500);
    const humanTurn = await page.$('.bar[data-seat="0"].active');
    if (humanTurn) {
      await page.click('.td-mid .card[data-i="0"]');
      check('31: eigene Karten liegen verdeckt', (await page.$$('.bar .card.up')).length === 0);
      await page.click('.bar[data-seat="0"] .hand .card[data-i="0"]'); await W(100);
      await page.click('.bar[data-seat="0"] .hand .card[data-i="0"]');
      await page.waitForTimeout(200);
      check('31: nach dem Zug wieder verdeckt', (await page.$$('.bar .card.up')).length === 0);
      check('31: Tausch wechselt den Zug', !(await page.$('.bar[data-seat="0"].active')));
    }
  });

  // Menü: Rückkehr nach einem Spiel, Kategorien, Spielerzahl, Blättern
  job('Menü Rückkehr', async ({ page, setup, waitResult }) => {
    await setup('golf', 1, []);
    await page.click('[data-action="done"]');
    await waitResult(16000);
    await page.click('.result-panel:not(.flip) [data-action="menu"]');
    check('Zurück im Menü', (await page.$$('.tile')).length === ids.length);
  });
  job('Menü Auswahl', async ({ page, W }) => {
    await page.goto(URL);
    const seen = () => page.$$eval('.menu-page .tile', (t) => t.length);
    check('Menü: alle Titelbilder geladen', await page.waitForFunction(() => [...document.querySelectorAll('.cover img')].every((i) => i.complete && i.naturalWidth > 0), null, { timeout: 10000 }).then(() => true, () => false) && !(await page.$('.tile .cover > b')));
    await page.click('.menu-arrow:last-child'); await W(900);
    check('Menü: Blättern zeigt die nächste Seite', (await page.$eval('.menu-grid', (g) => g.scrollLeft)) > 100);
    await page.click('.menu-tab:text-is("Karten")'); await W(200);
    const cards = await seen();
    check('Menü: Kategorie Karten filtert', cards > 0 && cards < ids.length);
    await page.click('.menu-tab:text-is("4")'); await W(200);
    check('Menü: Spielerzahl filtert zusätzlich', (await seen()) > 0 && (await seen()) <= cards);
    await page.click('.menu-page .tile'); await W(200);
    check('Menü: Titelbild öffnet die Spielerwahl', !!(await page.$('.setup .count-btn')));
  });

  async function window_() {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    let name = '';
    page.on('pageerror', (e) => errors.push(name + ': ' + e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(name + ': ' + m.text()); });
    const W = (ms) => page.waitForTimeout(ms);
    const kit = {
      page, W,
      activeSeat: () => page.$eval('.bar.active', (x) => x.dataset.seat),
      async setup(id, count, cpuSeats, rounds) {
        await page.goto(URL + '#' + id);
        await page.reload();
        await page.click('.count-btn[data-count="' + count + '"]');
        for (const s of cpuSeats || []) await page.click('.seat-chip[data-seat="' + s + '"]');
        await page.click('.round-btn[data-rounds="' + (rounds || 1) + '"]');
        await page.click('[data-action="start"]');
        await W(400);
      },
      async waitResult(ms) {
        try { await page.waitForSelector('[data-overlay="result"]', { timeout: ms }); return true; } catch (e) { return false; }
      },
    };
    while (jobs.length) {
      const j = jobs.shift(); name = j.name;
      try { await j.run(kit); } catch (e) { check(j.name + ': ' + e.message.split('\n')[0], false); }
    }
    await page.close();
  }
  // Ganze Partien zuerst, sie dauern am längsten
  jobs.sort((a, b) => (/Bedienung|Menü/.test(a.name) ? 1 : 0) - (/Bedienung|Menü/.test(b.name) ? 1 : 0));
  await Promise.all(Array.from({ length: WINDOWS }, window_));
  check('Keine JS-Fehler' + (errors.length ? ': ' + [...new Set(errors)].join(' | ') : ''), errors.length === 0);
  console.log(done - failed + ' von ' + done + ' Prüfungen bestanden');
  await browser.close();
  process.exit(failed ? 1 : 0);
})();
