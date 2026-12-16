import type { ActorInput, NormalizedJob } from './types.js';

const lower = (s: string | null | undefined) => (s ?? '').toLowerCase();
const anyMatch = (haystack: string, needles: string[]) => needles.some((n) => n && haystack.includes(n.toLowerCase()));

export function applyFilters(jobs: NormalizedJob[], input: ActorInput): NormalizedJob[] {
    const keywords = input.keywords ?? [];
    const exclude = input.excludeKeywords ?? [];
    const locations = input.locations ?? [];
    const departments = input.departments ?? [];
    const postedAfter = input.postedAfter ? new Date(input.postedAfter).getTime() : null;

    const filtered = jobs.filter((job) => {
        const titleDept = `${lower(job.title)} ${lower(job.department)} ${lower(job.team)}`;
        if (keywords.length && !anyMatch(titleDept, keywords)) return false;
        if (exclude.length && anyMatch(titleDept, exclude)) return false;
        if (departments.length && !anyMatch(`${lower(job.department)} ${lower(job.team)}`, departments)) return false;
        if (locations.length && !anyMatch(job.locations.join(' | ').toLowerCase(), locations)) return false;
        if (input.remoteOnly && !job.isRemote) return false;
        if (postedAfter !== null && !Number.isNaN(postedAfter)) {
            const when = new Date(job.publishedAt ?? job.updatedAt ?? 0).getTime();
            if (!when || when < postedAfter) return false;
        }
        return true;
    });

    // Dedupe cross-board duplicates of the same posting, keep first.
    const seen = new Set<string>();
    const deduped = filtered.filter((job) => {
        const key = job.applyUrl ?? job.id;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
    });

    deduped.sort((a, b) => (b.publishedAt ?? '').localeCompare(a.publishedAt ?? ''));
    const max = input.maxJobs && input.maxJobs > 0 ? input.maxJobs : deduped.length;
    return deduped.slice(0, max);
}

export function validateInput(input: ActorInput): Required<Pick<ActorInput, 'boards'>> & ActorInput {
    const boards = (input.boards ?? []).filter((b) => b && b.source && typeof b.slug === 'string' && b.slug.trim());
    if (!boards.length) throw new Error('Input "boards" must contain at least one { source, slug } entry.');
    for (const b of boards) {
        if (!['greenhouse', 'lever', 'ashby'].includes(b.source)) throw new Error(`Unsupported source "${b.source}". Use greenhouse, lever or ashby.`);
        if (!/^[A-Za-z0-9._-]+$/.test(b.slug.trim())) throw new Error(`Invalid board slug "${b.slug}". Use the token from the public careers URL only.`);
        b.slug = b.slug.trim();
    }
    if (boards.length > 100) throw new Error('Maximum 100 boards per run. Split larger watchlists across runs.');
    return { ...input, boards };
}
