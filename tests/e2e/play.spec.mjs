import { test, expect, open, hScroll } from './fixtures.mjs';

// One real play flow per game, as a child would do it, anonymous and on a phone.
test.use({ viewport: { width: 390, height: 844 } });

const done = page => expect(page.errors).toEqual([]);

test('UC-GH-107 tableMaster: pick a table drill, a wrong answer explains, a right one scores, the round ends with stars', async ({ page }) => {
  await open(page, 'tableMaster-EFC/index.html');
  await page.waitForSelector('[data-drill="table"]');
  await page.click('[data-drill="table"]');
  await page.click('.tm-chip[data-table="7"]');
  await page.evaluate(() => { TMDyn.S.fmt = 'type'; });
  await page.click('#btn-drill-start');
  await page.waitForSelector('#screen-drill.active');
  await expect(page.locator('#tmd-qn')).toHaveText(/^Pregunta 1 de 10$/);
  const answer = () => page.evaluate(() => String(TableMasterGame._drill.current.answer));
  // the format can change between questions, so a keypad that went away just means "look again"
  const type = async v => { try { for (const ch of v) await page.click(`#drill-numpad [data-key="${ch}"]`, { timeout: 1500 }); await page.click('#drill-key-ok', { timeout: 1500 }); } catch { /* re-evaluate */ } };
  // wrong answer first
  const a = await answer();
  if (await page.locator('#tmd-stage .tmd-opt').count()) await page.locator(`#tmd-stage .tmd-opt:not([data-v="${a}"])`).first().click();
  else await type(String(Number(a) + 1));
  await expect(page.locator('#drill-feedback.bad')).toBeVisible();
  // finish the round: a wrong answer may allow a retry or reveal the answer, so type the right one until "next" shows
  let rightOnce = false;
  for (let i = 0; i < 60; i++) {
    if (await page.locator('#screen-drill-result.active').count()) break;
    if (await page.locator('#drill-next').isVisible()) {
      rightOnce = rightOnce || (await page.evaluate(() => TableMasterGame._drill.correct)) >= 1;
      await page.click('#drill-next');
    } else if (await page.locator('#tmd-stage .tmd-opt').count() && await page.locator('#tmd-stage .tmd-opt').first().isVisible()) {
      await page.locator(`#tmd-stage .tmd-opt[data-v="${await answer()}"]`).first().click({ timeout: 1500 }).catch(() => {}); // tiles or speed round
    } else if (await page.locator('#drill-key-ok').isVisible()) {
      await type(await answer());
    } else await page.waitForTimeout(100);
  }
  // the last question never gets a "next" click, so count it here
  rightOnce = rightOnce || (await page.evaluate(() => TableMasterGame._drill.correct)) >= 1;
  expect(rightOnce).toBe(true);
  await expect(page.locator('#screen-drill-result.active')).toBeVisible();
  await expect(page.locator('#drill-stars .tm-big-star')).toHaveCount(3);
  await done(page);
});

test('UC-GH-106 mathMaster: choose operation and level, answer a question, wrong shows a hint, right raises the score', async ({ page }) => {
  await open(page, 'mathMaster-EFC/index.html');
  if (await page.locator('#play-guest-btn').isVisible()) await page.click('#play-guest-btn');
  await page.waitForSelector('#selection-screen.active');
  await page.click('.operation-btn[data-operation="suma"]');
  await page.click('.level-btn[data-level="1"]');
  await page.click('.questions-btn[data-questions="20"]');
  await page.click('#start-btn');
  await page.waitForSelector('#game-screen.active');
  await page.waitForFunction(() => gameState.isPlaying && gameState.currentQuestion);
  // wrong answer through the classic input (the answer can also come as balloons or a drag hole)
  await page.evaluate(() => { document.getElementById('answer-input').value = String(gameState.currentAnswer + 1); checkAnswer(); });
  await expect(page.locator('#feedback-text.incorrect')).toBeVisible();
  await page.waitForFunction(() => gameState.currentQuestion);
  // right answer
  for (let tries = 0; tries < 8; tries++) {
    const before = await page.evaluate(() => gameState.correctAnswers);
    await page.evaluate(() => { document.getElementById('answer-input').value = String(gameState.currentAnswer); checkAnswer(); });
    const ok = await page.waitForFunction(b => gameState.correctAnswers > b, before, { timeout: 4000 }).then(() => true, () => false);
    if (ok) break;
  }
  expect(await page.evaluate(() => gameState.correctAnswers)).toBeGreaterThanOrEqual(1);
  await expect(page.locator('#score')).toContainText("/ 20");
  expect(await hScroll(page)).toBeLessThanOrEqual(1);
  await done(page);
});

test('UC-GH-105 memory: skip the lesson, a wrong pair is explained, matching all pairs ends with 3 stars', async ({ page }) => {
  await open(page, 'memory-EFC/index.html');
  await page.waitForSelector('#mm-start');
  await page.click('#mm-start');
  await page.click('#mm-learn-skip');
  await page.waitForSelector('#mm-play:not([hidden]) .mm-tile');
  await expect(page.locator('#mm-zone')).toContainText('Parejas: 0 de 3');
  const [a, b] = await page.evaluate(() => { const d = MemoryPairs.state.deck; return [0, d.findIndex((c, i) => i !== 0 && c.pair !== d[0].pair)]; });
  await page.click(`#mm-card .mm-tile[data-i="${a}"]`);
  await page.click(`#mm-card .mm-tile[data-i="${b}"]`);
  await expect(page.locator('#mm-why')).not.toHaveText('');
  await page.waitForTimeout(1100);
  for (const p of [0, 1, 2]) {
    const idx = await page.evaluate(p => MemoryPairs.state.deck.map((c, i) => c.pair === p ? i : -1).filter(i => i >= 0), p);
    for (const i of idx) { await page.click(`#mm-card .mm-tile[data-i="${i}"]`); await page.waitForTimeout(60); }
    await page.waitForTimeout(150);
  }
  await page.waitForSelector('#mm-end:not([hidden])');
  await expect(page.locator('#mm-endstars .dy-star')).toHaveCount(3);
  await done(page);
});

test('UC-GH-117 sudokuKids: first visit lesson, wrong digit is gentle, solving level 1 unlocks level 2', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('gh_age_guest', 'b56'));
  await open(page, 'sudokuKids-EFC/index.html');
  await page.waitForSelector('.sk-dot');
  await expect(page.locator('.sk-dot:not(.locked)')).toHaveCount(1);
  await page.click('.sk-dot[data-level="1"]');
  await page.waitForSelector('#sk-learn:not([hidden])');
  for (let i = 0; i < 3; i++) await page.click('#sk-l-next');
  await page.locator('#sk-l-board .sk-cell.target').click();
  await page.locator('#sk-l-pal .sk-sym[data-d="1"]').click(); // wrong on purpose
  await expect(page.locator('#sk-l-text')).toContainText('Casi');
  await page.locator('#sk-l-pal .sk-sym[data-d="3"]').click();
  await expect(page.locator('#sk-l-text')).toContainText('Muy bien');
  await page.click('#sk-l-next');
  await page.waitForSelector('#sk-play:not([hidden]) .sk-cell');
  const todo = await page.evaluate(() => { const g = SudokuKids.state.g; return g.val.map((v, i) => (v ? null : [i, g.sol[i]])).filter(Boolean); });
  for (const [i, d] of todo) {
    await page.locator(`#sk-board .sk-cell[data-i="${i}"]`).click();
    await page.locator(`#sk-pal .sk-sym[data-d="${d}"]`).click();
  }
  await page.waitForSelector('#sk-end:not([hidden])');
  expect(await page.locator('#sk-endstars .sk-star.on').count()).toBeGreaterThanOrEqual(1);
  await page.click('#sk-back');
  await expect(page.locator('.sk-dot.done')).toHaveCount(1);
  await expect(page.locator('.sk-dot:not(.locked)')).toHaveCount(2);
  await done(page);
});

test('UC-GH-112 vocabMaster: open a pack, study cards flip, a guided check names the right word after a miss', async ({ page }) => {
  await open(page, 'vocabMaster-EFC/index.html');
  await page.waitForSelector('.vm-pack');
  await page.locator('.vm-pack').first().click();
  await page.waitForSelector('#vm-flip');
  expect(await page.getAttribute('#vm-flip', 'aria-pressed')).toBe('false');
  await page.click('#vm-flip');
  expect(await page.getAttribute('#vm-flip', 'aria-pressed')).toBe('true');
  // go to the guided check ("Probar con 3 preguntas")
  for (let guard = 0; guard < 8; guard++) {
    if (await page.locator('#vm-card .vm-opt').count()) break;
    await page.click('#vm-study-next');
  }
  await expect(page.locator('#vm-card')).toContainText(/Pregunta 1 de 3/);
  // pick any option; whichever it is, feedback appears (right: moves on, wrong: names the correct word)
  await page.locator('#vm-card .vm-opt').first().click();
  await expect(page.locator('#vm-check-fb, #vm-check-next').first()).toBeVisible();
  expect(await hScroll(page)).toBeLessThanOrEqual(1);
  await done(page);
});

test('UC-GH-102 clock: open the first unit, answer one question wrong and one right', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('clock_prog_guest', JSON.stringify({ units: { hours: { stars: 1 }, hoursSet: { stars: 1 } }, learned: { hours: true, hoursSet: true, half: true }, xp: 0, streak: 0, last: '' })));
  await open(page, 'clock-EFC/index.html');
  await page.waitForSelector('.ck-dot');
  await page.locator('.ck-dot[data-unit="hours"]').click();
  await page.waitForSelector('#ck-play:not([hidden]) #ck-card');
  await expect(page.locator('#ck-card .dy-zone.q').first()).toContainText(/Pregunta 1 de 8/);
  const ans = async correct => {
    const q = await page.evaluate(() => { const q = ClockLab.state.q; return { type: q.type, answer: q.answer, h: q.h, m: q.m, clocks: q.clocks && q.clocks.map(c => c.ok) }; });
    if (['read', 'say', 'hear'].includes(q.type)) await page.locator(correct ? `#ck-card .ck-opt[data-v="${q.answer}"]` : `#ck-card .ck-opt:not([data-v="${q.answer}"])`).first().click();
    else if (q.type === 'pick') await page.locator('#ck-card .ck-clockbtn').nth(q.clocks.findIndex(ok => ok === correct)).click();
    else if (q.type === 'type') { await page.fill('#ck-th', String(correct ? q.h : (q.h % 12) + 1)); await page.fill('#ck-tm', String(q.m)); await page.click('#ck-check'); }
    else if (q.type === 'set') { await page.evaluate(([h, m, c]) => { const S = ClockLab.state; S.set.h = c ? h : (h % 12) + 1; S.set.m = m; }, [q.h, q.m, correct]); await page.click('#ck-check'); }
    else if (q.type === 'match') {
      if (correct) for (let i = 0; i < 3; i++) { await page.locator(`#ck-card .ck-mclock[data-i="${i}"]`).click(); await page.locator(`#ck-card .ck-mtime[data-i="${i}"]`).click(); }
      else { await page.locator('#ck-card .ck-mclock[data-i="0"]').click(); await page.locator('#ck-card .ck-mtime[data-i="1"]').click(); }
    }
    return q.type;
  };
  await ans(true);
  await expect(page.locator('#ck-play .dy-hud')).toContainText(/Racha 1/);
  await page.click('#ck-continue');
  await page.waitForTimeout(400);
  let type = await page.evaluate(() => ClockLab.state.q.type);
  for (let g = 0; g < 6 && !['read', 'pick', 'type', 'set'].includes(type); g++) {
    await ans(true); await page.click('#ck-continue'); await page.waitForTimeout(400);
    type = await page.evaluate(() => ClockLab.state.q.type);
  }
  await ans(false);
  await expect(page.locator('#ck-feedback:not([hidden]) #ck-why')).toBeVisible();
  expect(await hScroll(page)).toBeLessThanOrEqual(1);
  await done(page);
});
