import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

test('legacy entry points redirect only to the canonical scheduler, preserving query and fragment', () => {
  for (const file of ['index.html', '404.html']) {
    const html = fs.readFileSync(new URL('../legacy-redirect/' + file, import.meta.url), 'utf8');
    const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
    for (const [search, hash] of [['', ''], ['?availabilityTransfer=nonce&calendarOrigin=https%3A%2F%2Fjrcc-team-calendar.web.app', '#month=2027-01'], ['?redirect=https://example.invalid', '']]) {
      let target;
      vm.runInNewContext(script, { window: { location: { search, hash, replace: value => { target = value; } } } });
      assert.equal(target, 'https://workflow-arangement.web.app/' + search + hash);
      assert.equal(new URL(target).origin, 'https://workflow-arangement.web.app');
    }
    assert.match(html, /<noscript>[\s\S]*http-equiv="refresh"/);
  }
});
