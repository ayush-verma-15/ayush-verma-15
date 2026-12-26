import test from 'node:test';
import assert from 'node:assert/strict';
import { period, city, activity, insert, stats } from './update.js';

test('IST boundaries, including midnight', () => {
  const hours = ['00:29','00:30','06:29','06:30','12:29','12:30','15:29','15:30','18:30'];
  const expected = ['night','morning','morning','afternoon','afternoon','evening','evening','night','night'];
  const actual = hours.map(time => period(new Date('2026-01-01T' + time + ':00Z')));
  assert.deepEqual(actual, expected);
});

test('Zero weeks, scaled heights, cap and incomplete data', () => {
  // Synthetic counts are isolated to this test. They never reach the profile.
  const weeks = Array.from({length:32}, () => ({
    contributionDays: Array.from({length:7}, () => ({ contributionCount:0 }))
  }));
  assert.equal(city(weeks).match(/height="12"/g).length, 32);
  weeks[0].contributionDays[0].contributionCount = 2;
  weeks[1].contributionDays[0].contributionCount = 200;
  assert.ok(city(weeks).includes('height="22"'));
  assert.ok(city(weeks).includes('height="150"'));
  weeks[1].contributionDays = [];
  assert.throws(() => city(weeks));
  assert.throws(() => city([]));
});

test('Public activity excludes unsafe input and keeps surrounding text', () => {
  const item = { public:true, type:'PushEvent', created_at:'2026-01-01T00:00:00Z', repo:{name:'ayush-verma-15/Portfolio'} };
  const log = activity([item,item,{...item,repo:{name:'demo/unlisted'}},{...item,public:false,repo:{name:'hidden/repo'}},{...item,repo:{name:'evil/](x)'}}]);
  assert.equal(log, '- 2026-01-01 · **PUSH** [ayush-verma-15/Portfolio](https://github.com/ayush-verma-15/Portfolio)');
  const template = 'before<!-- ACTIVITY_START -->old<!-- ACTIVITY_END -->after';
  const updated = insert(template, log);
  assert.equal(updated, template.replace('old','\n\n' + log + '\n\n'));
  assert.equal(insert(updated, log), updated);
  assert.throws(() => insert('no markers',log));
  assert.throws(() => activity([]));
});

test('Analytics escape markup and reject partial or private data', () => {
  const profile = { public_repos:1, followers:0 };
  const repo = { name:'demo', private:false, language:'A&B' };
  const chart = stats(profile,[repo]);
  assert.ok(chart.includes('A&amp;B'));
  assert.ok(chart.includes('AyushOS / Newsly / RailGaadi / Cafelytics'));
  assert.throws(() => stats(profile,[]));
  assert.throws(() => stats(profile,[{ ...repo, private:true }]));
});

test('Reject repeated pages and missing language fields, allow unclassified repos', () => {
  const repo = { name:'one', private:false, language:null };
  assert.throws(() => stats({ public_repos:2 }, [repo,repo]), /Duplicate/);
  assert.throws(() => stats({ public_repos:1 }, [{ name:'one', private:false }]), /Invalid/);
  assert.match(stats({ public_repos:1 }, [repo]), /0 primary languages/);
});
