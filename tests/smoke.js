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

  // Phase 5: Brettspiele, Computer gegen Computer
  for (const [id, n] of [['muehle', 2], ['umdreher', 4], ['drehfuenf', 2], ['burgsturm', 3], ['geisterlabyrinth', 2]]) {
    await setup(id, n, Array.from({ length: n }, (_, i) => i));
    check(id + ' (' + n + ' Computer) endet mit Ergebnis', await waitResult(180000));
  }
  // Phase 5: Brettspiele, Bedienung
  async function setup5(id, count, cpu) { await setup(id, count, cpu); await page.waitForTimeout(300); }
  const activeSeat = () => page.$eval('.bar.active', (x) => x.dataset.seat);
  const W = (ms) => page.waitForTimeout(ms);
  let a;
  // Mühle
  await setup5('muehle', 2);
  await page.click('.mu-spot[data-i="0"]'); await page.click('.mu-spot[data-i="9"]');
  check('Mühle: zwei Steine gesetzt', (await page.$$('.mu-stone')).length === 2);

  // Backgammon
  await setup5('backgammon', 2);
  a = await activeSeat();
  await page.click('.bar[data-seat="' + a + '"] .bar-btn.go:not([hidden])');
  await W(300);
  let src = await page.$('.bg-point.src');
  if (src) { await src.click(); await W(100); }
  const tgt = await page.$('.bg-point.tgt .bg-hit');
  if (tgt) { await tgt.click({ force: true }); await W(200); }
  check('Backgammon: Stein gezogen (Zurück-Knopf sichtbar)', !!(await page.$('.bar[data-seat="' + a + '"] .bar-btn:not([hidden])')) && (await page.$$eval('.bar[data-seat="' + a + '"] .bar-btn:not([hidden])', (bs) => bs.some((x) => x.textContent === '↶'))));

  // Laufspiele
  for (const id of ['weltreise', 'parchis', 'sternenreise']) {
    await setup5(id, 2);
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
  }
  // Burgsturm
  await setup5('burgsturm', 2);
  a = await activeSeat();
  await page.click('.bar[data-seat="' + a + '"] .bar-btn.go:not([hidden])'); await W(300);
  const kn = await page.$('.sg-knight.movable'); if (kn) await kn.click(); await W(150);
  const nd = await page.$('.sg-node.tgt'); if (nd) await nd.click(); await W(600);
  check('Burgsturm: Ritter zieht ins Brett', (await page.$$eval('.sg-knight', (ks) => ks.filter((k) => k.dataset.k).length)) >= 1);

  // Seeschlacht
  await setup5('seeschlacht', 2);
  const az = await page.$eval('.zone.active', (z) => z.dataset.seat);
  const other = az === '0' ? '1' : '0';
  await page.click('.zone[data-seat="' + other + '"] .ss-cell[data-r="3"][data-c="3"]');
  await W(200);
  check('Seeschlacht: Schuss markiert', (await page.$$('.zone[data-seat="' + other + '"] .ss-cell.miss, .zone[data-seat="' + other + '"] .ss-cell.hit')).length >= 1);

  // Umdreher
  await setup5('umdreher', 3);
  await page.click('.rv-cell.hint');
  check('Umdreher: Stein gesetzt', (await page.$$('.rv-disc')).length === 10);

  // Drehfünf
  await setup5('drehfuenf', 2);
  a = await activeSeat();
  await page.click('.pg-cell[data-i="7"]'); await W(100);
  await page.click('.pg-rot.cw[data-q="3"]'); await W(700);
  check('Drehfünf: gesetzt, gedreht, Zug gewechselt', (await activeSeat()) !== a && (await page.$$('.pg-ball')).length === 1);

  // Kugelstoß
  await setup5('kugelstoss', 2);
  await page.click('.ab-ball[data-k="-1,2"]'); await W(100);
  const t2 = await page.$('.ab-tgt'); if (t2) await t2.click(); await W(200);
  check('Kugelstoß: Kugel gezogen', (await activeSeat()) === '1');

  // Geisterlabyrinth
  await setup5('geisterlabyrinth', 2);
  a = await activeSeat();
  await page.click('.bar[data-seat="' + a + '"] .lb-spare'); await W(100);
  await page.click('.lb-arrow[data-slot="0"]'); await W(200);
  await page.click('.lb-reach', { force: true }); await W(300);
  check('Geisterlabyrinth: geschoben und gezogen', (await activeSeat()) !== a);

  // Schafmarkt
  await setup5('schafmarkt', 2);
  await page.click('.bar[data-seat="0"] .sm-coin[data-c="5"]');
  await page.click('.bar[data-seat="1"] .sm-coin[data-c="7"]');
  await W(800);
  check('Schafmarkt: Gebote aufgedeckt', (await page.$$('.sm-bid')).length === 2);

  // Kolonien
  await setup5('kolonien', 2);
  a = await activeSeat();
  const color = await page.$eval('.bar.active', (b) => getComputedStyle(b).getPropertyValue('--pc').trim());
  const cells = await page.$$('.ko-cell:not(.dim)');
  let attacked = false;
  for (const c of cells) {
    const fill = await c.evaluate((e) => e.style.fill);
    const rgb = await page.evaluate((hex) => { const d = document.createElement('div'); d.style.color = hex; document.body.appendChild(d); const v = getComputedStyle(d).color; d.remove(); return v; }, color);
    if (fill !== rgb) continue;
    await c.click({ force: true }); await W(80);
    const t = await page.$('.ko-cell.tgt');
    if (t) { await t.click({ force: true }); attacked = true; break; }
    await c.click({ force: true });
  }
  await W(300);
  check('Kolonien: Angriff ausgeführt', attacked);
  await page.click('.bar.active .bar-btn.go'); await W(300);
  check('Kolonien: Zug beendet', (await activeSeat()) !== a);


  // Phase 6: Computer gegen Computer
  await setup('fruchtwalzen', 3, [0, 1, 2]);
  check('fruchtwalzen (3 Computer) endet mit Ergebnis', await waitResult(120000));
  // Phase 6: Bedienung
  {
  async function setup6(id, count, cpu) { await setup(id, count, cpu); await page.waitForTimeout(400); }
  // Hold'em: Mensch gegen 1 Computer, Aktion ausführen
  await setup6('holdem', 2, [1]);
  for (let k = 0; k < 10; k++) { if ((await page.$('.bar[data-seat="0"].active'))) break; await W(600); }
  await page.click('.bar[data-seat="0"] .pk-eye'); await W(100);
  check("Hold'em: eigene Karten aufgedeckt", (await page.$$('.bar[data-seat="0"] .card.up')).length === 2);
  const callB = await page.$('.bar[data-seat="0"] .bar-btn.go:not([hidden])');
  const snap = () => page.evaluate(() => document.querySelector('.pk-pot').textContent + '|' + document.querySelectorAll('.pk-board .card.up').length + '|' + (document.querySelector('.bar.active') || {}).dataset?.seat + '|' + document.querySelector('.bar[data-seat="0"] .bar-status').textContent);
  const pkBefore = await snap();
  await callB.click(); await W(300);
  check("Hold'em: Mitgehen/Schieben ausgeführt", (await snap()) !== pkBefore);

  // Omaha: 4 Karten
  await setup6('omaha', 2, []);
  check('Omaha: 4 Karten pro Spieler', (await page.$$('.bar[data-seat="0"] .card')).length === 4);

  // Klopf-Poker
  await setup6('klopfpoker', 2, []);
  a = await activeSeat();
  await page.click('.kp-stack[data-src="deck"]'); await W(150);
  check('Klopf-Poker: 6 Karten nach dem Ziehen', (await page.$$('.bar[data-seat="' + a + '"] .card')).length === 6);
  await page.click('.bar[data-seat="' + a + '"] .card[data-i="0"]'); await W(200);
  check('Klopf-Poker: abgelegt, Zug gewechselt', (await activeSeat()) !== a);

  // Quiz
  await setup6('quiz', 2, []);
  await W(1800);
  await page.click('.zone[data-seat="0"] .qz-a[data-k="0"]');
  await page.click('.zone[data-seat="1"] .qz-a[data-k="1"]');
  await W(400);
  check('Quiz: Auflösung nach zwei Antworten', (await page.$$('.zone[data-seat="0"] .qz-a.right')).length === 1);

  // Fehlersuche: richtige Stelle über die Spiellogik finden ist nicht möglich, also falscher Tipp und Zeitabzug
  await setup6('fehlersuche', 1, []);
  await W(500);
  const t1 = await page.$eval('.fs-time', (e) => parseInt(e.textContent));
  const fsBox = await page.$eval(".fs-img", (e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
  await page.mouse.click(fsBox.x + 3, fsBox.y + 3); await W(300);
  const t2 = await page.$eval('.fs-time', (e) => parseInt(e.textContent));
  check('Fehlersuche: falscher Tipp kostet Zeit', t1 - t2 >= 4);
  check('Fehlersuche: zwei Bilder sichtbar', (await page.$$('.fs-img')).length === 2);

  // Einmaleins
  await setup6('einmaleins', 1, []);
  const task = await page.$eval('.ee-task.cur', (e) => e.textContent);
  const [x, y] = task.split('×').map((v) => parseInt(v));
  for (const d of String(x * y)) await page.click('.ee-key[data-k="' + d + '"]');
  await W(200);
  check('Einmaleins: richtige Antwort zählt', (await page.$eval('.zone-score', (e) => e.textContent)) === '10');

  // Bingo
  await setup6('bingo', 1, []);
  await W(1600);
  const ball = await page.$eval('.bn-ball', (e) => e.textContent.split(' ')[1]);
  const cellNums = await page.$$eval('.bn-cell', (cs) => cs.map((c) => c.textContent));
  const idx = cellNums.indexOf(ball);
  if (idx >= 0) { await page.click('.bn-cell[data-i="' + idx + '"]'); await W(100); check('Bingo: gezogene Zahl markiert', (await page.$$('.bn-cell.on')).length === 2); }
  else { const wrong = cellNums.findIndex((v) => v !== '★'); await page.click('.bn-cell[data-i="' + wrong + '"]'); await W(100); check('Bingo: nicht gezogene Zahl bleibt frei', (await page.$$('.bn-cell.on')).length === 1); }
  await page.click('.bn-btn'); await W(100);
  check('Bingo: falsches Bingo sperrt', await page.$eval('.bn-btn', (e) => e.disabled));

  // Fruchtwalzen
  await setup6('fruchtwalzen', 1, []);
  await page.click('.fw-spin'); await W(800);
  await page.click('.fw-reel[data-k="0"]'); await W(100);
  check('Fruchtwalzen: Walze gehalten', (await page.$$('.fw-reel.held')).length === 1);
  await page.click('.fw-row[data-r="8"]'); await W(200);
  check('Fruchtwalzen: Zeile eingetragen', (await page.$$('.fw-row.used')).length === 1);

  // Phase 7: Echtzeit und Physik
  for (const [id, cnt] of [['schlangen', 4], ['reaktor', 3], ['doppelblick', 4], ['laserhockey', 4], ['billard', 2], ['kanonenboote', 4], ['sphero', 2], ['blasen2048', 3], ['bollwerk', 4], ['rennen', 4]]) {
    await setup6(id, cnt, [...Array(cnt).keys()]);
    await W(3000);
    check(id + ': läuft mit ' + cnt + ' Computern', (await page.$$('.arena-canvas, .rx, .db')).length > 0 && !(await page.$('[data-overlay="result"]')));
  }
  await setup6('reaktor', 2, [1]);
  await W(300);
  await page.click('[data-seat="0"] .rx-btn'); await W(100);
  check('Reaktor: Drücken ohne Treffer kostet einen Punkt', (await page.$eval('[data-seat="0"] .bar-score', (e) => e.textContent)) === '-1');
  await setup6('doppelblick', 1, []);
  const dbIdx = await page.evaluate(() => {
    const mid = [...document.querySelectorAll('.db-card.mid .db-sym')].map((e) => e.textContent);
    return [...document.querySelectorAll('.db-card.own .db-sym')].findIndex((e) => mid.includes(e.textContent));
  });
  await page.locator('.db-card.own .db-sym').nth(dbIdx).click({ force: true }); await W(150);
  check('Doppelblick: gemeinsames Symbol holt die Karte', (await page.$eval('.zone-score', (e) => e.textContent)) === '1');
  await setup6('bollwerk', 2, [1]);
  await W(400);
  const bwBefore = await page.$eval('[data-seat="0"] .bar-status', (e) => e.textContent);
  await page.click('[data-seat="0"] .bw-btn'); await W(200);
  check('Bollwerk: Krieger kostet Gold', bwBefore !== (await page.$eval('[data-seat="0"] .bar-status', (e) => e.textContent)));
  await setup6('rennen', 1, []);
  await page.click('.rn-card[data-track="2"]'); await W(200);
  check('Küstenrennen: Strecke gewählt', !(await page.$('.rn-pick')));


  }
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
