// Logs every test that failed first and passed on retry, so a flaky pass is never silent.
import fs from 'node:fs';
import path from 'node:path';

export default class FlakyReporter {
  flaky = [];
  onTestEnd(test, result) {
    if (result.status === 'passed' && result.retry > 0) this.flaky.push({ title: test.titlePath().slice(1).join(' > '), retry: result.retry });
  }
  onEnd() {
    const dir = path.join(import.meta.dirname, '.out');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'flaky.json'), JSON.stringify(this.flaky, null, 2));
    if (this.flaky.length) {
      console.log('\nFLAKY (failed, then passed on retry):');
      for (const f of this.flaky) console.log('  - ' + f.title);
    }
  }
}
