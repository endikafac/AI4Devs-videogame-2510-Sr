import { test, expect, open } from './fixtures.mjs';

// UC-GH-660: the child profile id arrives after the first auth state (event platformProfileReady). The game must then load the
// progress stored for that profile and must never write other owner's progress over it. See docs/use-cases/26-auth-race-compact-lesson.md.
const GAMES = [
  { name: 'robot', url: 'robot-EFC/index.html', key: 'robot_prog_', obj: 'RobotGame', seed: { solved: 7, levels: {}, lessons: {} }, field: 'solved', want: 7 },
  { name: 'calculoMental', url: 'calculoMental-EFC/index.html', key: 'calculoMental_prog_', obj: 'CalculoMentalGame', seed: { answered: 42 }, field: 'answered', want: 42 },
  { name: 'giraEncaja', url: 'giraEncaja-EFC/index.html', key: 'giraEncaja_prog_', obj: 'GiraEncajaGame', seed: { v: 2, m: {}, intro: {}, last: {}, answered: 33 }, field: 'answered', want: 33 },
];

for (const g of GAMES) {
  test(`UC-GH-660 ${g.name}: the profile progress is reloaded when platformProfileReady arrives and guest progress never overwrites it`, async ({ page }) => {
    await open(page, g.url);
    await page.evaluate(({ key, seed }) => {
      localStorage.setItem(key + 'u1_kid1', JSON.stringify(seed));
      PlatformFirestore._pid = () => null; // account known, child profile not yet
      PlatformAuth._notifyListeners({ uid: 'u1' });
    }, g);
    // the game now holds progress for the bare account key; a save must not touch the profile key
    const afterAuth = await page.evaluate(({ obj, key }) => {
      const s = (0, eval)(obj)._S;
      return { loaded: s.progKey, stored: localStorage.getItem(key + 'u1_kid1') };
    }, g);
    expect(afterAuth.loaded).toBe(g.key + 'u1');
    expect(JSON.parse(afterAuth.stored)).toEqual(g.seed);
    await page.evaluate(() => {
      PlatformFirestore._pid = () => 'kid1';
      document.dispatchEvent(new CustomEvent('platformProfileReady', { detail: { uid: 'u1' } }));
    });
    const after = await page.evaluate(({ obj, field }) => { const s = (0, eval)(obj)._S; return { key: s.progKey, value: s.prog[field] }; }, { obj: g.obj, field: g.field });
    expect(after.key).toBe(g.key + 'u1_kid1');
    expect(after.value).toBe(g.want);
    expect(page.errors).toEqual([]);
  });
}
