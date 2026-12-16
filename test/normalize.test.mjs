import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { normalize } from '../dist/normalize.js';
import { applyFilters, validateInput } from '../dist/filters.js';
import { boardUrl } from '../dist/fetchers.js';

const fixture = (name) => JSON.parse(readFileSync(new URL(`./fixtures/${name}.json`, import.meta.url), 'utf8'));
const at = '2026-12-16T00:00:00.000Z';

test('greenhouse: normalizes, detects remote, redacts emails in description', () => {
    const jobs = normalize(fixture('greenhouse'), { source: 'greenhouse', slug: 'acme' }, at, true);
    assert.equal(jobs.length, 2);
    assert.equal(jobs[0].id, 'greenhouse:acme:123');
    assert.equal(jobs[0].isRemote, true);
    assert.equal(jobs[0].department, 'Engineering');
    assert.match(jobs[0].descriptionText, /\[redacted\]/);
    assert.doesNotMatch(jobs[0].descriptionText, /recruiter@/);
});

test('lever: salary range, epoch date, locations', () => {
    const [job] = normalize(fixture('lever'), { source: 'lever', slug: 'acme' }, at, false);
    assert.equal(job.title, 'Product Designer');
    assert.equal(job.salary.min, 60000);
    assert.equal(job.salary.currency, 'EUR');
    assert.ok(job.publishedAt.startsWith('2026-'));
    assert.deepEqual(job.locations, ['Berlin', 'Remote - EU']);
    assert.equal(job.descriptionText, null);
});

test('ashby: compensation summary and remote flag', () => {
    const [job] = normalize(fixture('ashby'), { source: 'ashby', slug: 'acme' }, at, true);
    assert.equal(job.isRemote, true);
    assert.equal(job.salary.summary, '$150K - $190K');
    assert.equal(job.descriptionText, 'Build pipelines.');
});

test('filters: keyword, remoteOnly, postedAfter, dedupe, maxJobs', () => {
    const all = [
        ...normalize(fixture('greenhouse'), { source: 'greenhouse', slug: 'acme' }, at, false),
        ...normalize(fixture('ashby'), { source: 'ashby', slug: 'acme' }, at, false),
    ];
    const engineers = applyFilters(all, { keywords: ['engineer'], remoteOnly: true, postedAfter: '2026-12-01' });
    assert.equal(engineers.length, 2);
    assert.equal(engineers[0].title, 'Data Engineer');
    const dup = applyFilters([...all, all[0]], {});
    assert.equal(dup.length, all.length);
    assert.equal(applyFilters(all, { maxJobs: 1 }).length, 1);
    assert.equal(applyFilters(all, { excludeKeywords: ['manager', 'engineer'] }).length, 0);
});

test('validateInput rejects empty boards and bad slugs', () => {
    assert.throws(() => validateInput({ boards: [] }), /at least one/);
    assert.throws(() => validateInput({ boards: [{ source: 'lever', slug: '../etc' }] }), /Invalid board slug/);
    assert.equal(validateInput({ boards: [{ source: 'lever', slug: ' acme ' }] }).boards[0].slug, 'acme');
});

test('boardUrl builds public endpoints incl. Lever EU', () => {
    assert.equal(boardUrl({ source: 'greenhouse', slug: 'stripe' }, false), 'https://boards-api.greenhouse.io/v1/boards/stripe/jobs');
    assert.match(boardUrl({ source: 'lever', slug: 'acme', leverRegion: 'eu' }, false), /api\.eu\.lever\.co/);
    assert.match(boardUrl({ source: 'ashby', slug: 'linear' }, false), /includeCompensation=true/);
});
