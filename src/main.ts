import { Actor, log } from 'apify';
import { fetchBoards } from './fetchers.js';
import { applyFilters, validateInput } from './filters.js';
import type { ActorInput } from './types.js';

await Actor.init();

try {
    const rawInput = (await Actor.getInput<ActorInput>()) ?? {};
    const input = validateInput(rawInput);
    const includeDescription = input.includeDescription === true;

    log.info(`Fetching ${input.boards.length} public ATS board(s), descriptions ${includeDescription ? 'on' : 'off'}.`);
    const results = await fetchBoards(input.boards, includeDescription, input.maxJobsPerBoard);

    for (const r of results) {
        if (r.error) log.warning(`Board ${r.board.source}/${r.board.slug} failed: ${r.error}`);
        else log.info(`Board ${r.board.source}/${r.board.slug}: ${r.jobs.length} open job(s).`);
    }
    if (results.every((r) => r.error)) {
        throw new Error(`All ${results.length} board(s) failed. First error: ${results[0]?.error}`);
    }

    const jobs = applyFilters(results.flatMap((r) => r.jobs), input);
    log.info(`Delivering ${jobs.length} job(s) after filters and dedupe.`);

    // Atomic save + charge: one 'job-delivered' event per saved job.
    // Users never pay for filtered-out jobs, duplicates, or failed boards.
    const CHUNK = 100;
    for (let i = 0; i < jobs.length; i += CHUNK) {
        const chunk = jobs.slice(i, i + CHUNK);
        const charge = await Actor.pushData(chunk, 'job-delivered');
        if (charge.eventChargeLimitReached) {
            log.warning('Charge limit reached for this run. Stopping delivery; raise maxTotalChargeUsd to receive more jobs.');
            break;
        }
    }
} finally {
    await Actor.exit();
}
