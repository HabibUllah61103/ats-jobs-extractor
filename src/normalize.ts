import type { BoardInput, NormalizedJob, Salary } from './types.js';

type Rec = Record<string, unknown>;

const asRec = (v: unknown): Rec => (v && typeof v === 'object' ? (v as Rec) : {});
const asArr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const str = (v: unknown): string | null => {
    if (typeof v === 'string' && v.trim()) return v.trim();
    if (typeof v === 'number') return String(v);
    return null;
};
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);

export function titleCaseSlug(slug: string): string {
    return slug.split(/[-_]+/).filter(Boolean).map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
}

export function stripHtml(html: string | null): string | null {
    if (!html) return null;
    // Greenhouse content is double entity-encoded; decode twice before stripping tags.
    let text = html;
    for (let i = 0; i < 2; i += 1) {
        text = text
            .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
            .replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
    }
    text = text.replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|li|div|h[1-6])>/gi, '\n')
        .replace(/<[^>]+>/g, ' ').replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n\n').trim();
    // Never emit personal contact data that happens to sit in a job description.
    text = text.replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[redacted]');
    return text || null;
}

function isoDate(v: unknown): string | null {
    if (typeof v === 'number' && v > 0) return new Date(v).toISOString();
    const s = str(v);
    if (!s) return null;
    const d = new Date(s);
    return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

function base(board: BoardInput, scrapedAt: string): Omit<NormalizedJob, 'id' | 'title'> {
    return {
        source: board.source,
        boardSlug: board.slug,
        company: board.companyName?.trim() || titleCaseSlug(board.slug),
        department: null, team: null, location: null, locations: [],
        workplaceType: null, isRemote: false, employmentType: null,
        publishedAt: null, updatedAt: null, applyUrl: null, jobUrl: null,
        salary: null, descriptionText: null, scrapedAt,
    };
}

export function normalizeGreenhouse(payload: unknown, board: BoardInput, scrapedAt: string, includeDescription: boolean): NormalizedJob[] {
    return asArr(asRec(payload).jobs).map((raw) => {
        const j = asRec(raw);
        const location = str(asRec(j.location).name);
        const departments = asArr(j.departments).map((d) => str(asRec(d).name)).filter(Boolean) as string[];
        const offices = asArr(j.offices).map((o) => str(asRec(o).name)).filter(Boolean) as string[];
        const locations = [...new Set([location, ...offices].filter(Boolean) as string[])];
        return {
            ...base(board, scrapedAt),
            id: `greenhouse:${board.slug}:${str(j.id) ?? str(j.absolute_url) ?? ''}`,
            title: str(j.title) ?? 'Untitled',
            department: departments[0] ?? null,
            location, locations,
            isRemote: locations.some((l) => /remote/i.test(l)),
            workplaceType: locations.some((l) => /remote/i.test(l)) ? 'remote' : null,
            publishedAt: isoDate(j.first_published),
            updatedAt: isoDate(j.updated_at),
            jobUrl: str(j.absolute_url),
            applyUrl: str(j.absolute_url),
            descriptionText: includeDescription ? stripHtml(str(j.content)) : null,
        };
    });
}

export function normalizeLever(payload: unknown, board: BoardInput, scrapedAt: string, includeDescription: boolean): NormalizedJob[] {
    return asArr(payload).map((raw) => {
        const j = asRec(raw);
        const cat = asRec(j.categories);
        const locations = [...new Set([...asArr(cat.allLocations).map(str), str(cat.location)].filter(Boolean) as string[])];
        const workplace = str(j.workplaceType);
        const range = asRec(j.salaryRange);
        const salary: Salary | null = (num(range.min) !== null || num(range.max) !== null)
            ? { currency: str(range.currency), min: num(range.min), max: num(range.max), interval: str(range.interval), summary: null }
            : null;
        return {
            ...base(board, scrapedAt),
            id: `lever:${board.slug}:${str(j.id) ?? str(j.hostedUrl) ?? ''}`,
            title: str(j.text) ?? 'Untitled',
            department: str(cat.department), team: str(cat.team),
            location: str(cat.location) ?? locations[0] ?? null, locations,
            workplaceType: workplace,
            isRemote: workplace === 'remote' || locations.some((l) => /remote/i.test(l)),
            employmentType: str(cat.commitment),
            publishedAt: isoDate(j.createdAt),
            updatedAt: isoDate(j.createdAt),
            jobUrl: str(j.hostedUrl), applyUrl: str(j.applyUrl),
            salary,
            descriptionText: includeDescription ? stripHtml(str(j.descriptionPlain) ?? str(j.description)) : null,
        };
    });
}

export function normalizeAshby(payload: unknown, board: BoardInput, scrapedAt: string, includeDescription: boolean): NormalizedJob[] {
    return asArr(asRec(payload).jobs).map((raw) => {
        const j = asRec(raw);
        const secondary = asArr(j.secondaryLocations).map((l) => str(asRec(l).location) ?? str(l)).filter(Boolean) as string[];
        const locations = [...new Set([str(j.location), ...secondary].filter(Boolean) as string[])];
        const comp = asRec(j.compensation);
        const summary = str(comp.compensationTierSummary) ?? str(comp.scrapeableCompensationSalarySummary);
        const salary: Salary | null = summary
            ? { currency: null, min: null, max: null, interval: null, summary }
            : null;
        const workplace = str(j.workplaceType);
        return {
            ...base(board, scrapedAt),
            id: `ashby:${board.slug}:${str(j.id) ?? str(j.jobUrl) ?? ''}`,
            title: str(j.title) ?? 'Untitled',
            department: str(j.department), team: str(j.team),
            location: str(j.location), locations,
            workplaceType: workplace,
            isRemote: j.isRemote === true || workplace === 'Remote' || locations.some((l) => /remote/i.test(l)),
            employmentType: str(j.employmentType),
            publishedAt: isoDate(j.publishedAt),
            updatedAt: isoDate(j.publishedAt),
            jobUrl: str(j.jobUrl), applyUrl: str(j.applyUrl),
            salary,
            descriptionText: includeDescription ? stripHtml(str(j.descriptionPlain) ?? str(j.descriptionHtml)) : null,
        };
    });
}

export function normalize(payload: unknown, board: BoardInput, scrapedAt: string, includeDescription: boolean): NormalizedJob[] {
    if (board.source === 'greenhouse') return normalizeGreenhouse(payload, board, scrapedAt, includeDescription);
    if (board.source === 'lever') return normalizeLever(payload, board, scrapedAt, includeDescription);
    return normalizeAshby(payload, board, scrapedAt, includeDescription);
}
