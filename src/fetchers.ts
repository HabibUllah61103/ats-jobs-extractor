import { normalize } from './normalize.js';
import type { BoardInput, BoardResult } from './types.js';

export function boardUrl(board: BoardInput, includeDescription: boolean): string {
    const slug = encodeURIComponent(board.slug);
    if (board.source === 'greenhouse') {
        return `https://boards-api.greenhouse.io/v1/boards/${slug}/jobs${includeDescription ? '?content=true' : ''}`;
    }
    if (board.source === 'lever') {
        const host = board.leverRegion === 'eu' ? 'api.eu.lever.co' : 'api.lever.co';
        return `https://${host}/v0/postings/${slug}?mode=json`;
    }
    return `https://api.ashbyhq.com/posting-api/job-board/${slug}?includeCompensation=true`;
}

async function fetchJson(url: string, timeoutMs = 30_000): Promise<unknown> {
    let lastError: Error | null = null;
    for (let attempt = 0; attempt < 3; attempt += 1) {
        try {
            const res = await fetch(url, {
                headers: { accept: 'application/json', 'user-agent': 'ATS-Jobs-Extractor/0.1 (+https://apify.com)' },
                signal: AbortSignal.timeout(timeoutMs),
            });
            if (res.status === 404) throw new Error(`Board not found (404). Check the slug and source: ${url}`);
            if (!res.ok) throw new Error(`HTTP ${res.status} from ${url}`);
            return await res.json();
        } catch (err) {
            lastError = err instanceof Error ? err : new Error(String(err));
            if (lastError.message.includes('(404)')) break;
            if (attempt < 2) await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
        }
    }
    throw lastError ?? new Error(`Failed to fetch ${url}`);
}

export async function fetchBoard(board: BoardInput, includeDescription: boolean, maxJobsPerBoard?: number): Promise<BoardResult> {
    try {
        const payload = await fetchJson(boardUrl(board, includeDescription));
        let jobs = normalize(payload, board, new Date().toISOString(), includeDescription);
        jobs.sort((a, b) => (b.publishedAt ?? '').localeCompare(a.publishedAt ?? ''));
        if (maxJobsPerBoard && maxJobsPerBoard > 0) jobs = jobs.slice(0, maxJobsPerBoard);
        return { board, jobs, error: null };
    } catch (err) {
        return { board, jobs: [], error: err instanceof Error ? err.message : String(err) };
    }
}

export async function fetchBoards(boards: BoardInput[], includeDescription: boolean, maxJobsPerBoard?: number, concurrency = 4): Promise<BoardResult[]> {
    const results: BoardResult[] = new Array(boards.length);
    let next = 0;
    async function worker() {
        while (next < boards.length) {
            const i = next;
            next += 1;
            results[i] = await fetchBoard(boards[i], includeDescription, maxJobsPerBoard);
        }
    }
    await Promise.all(Array.from({ length: Math.min(concurrency, boards.length) }, worker));
    return results;
}
