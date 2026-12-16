export type AtsSource = 'greenhouse' | 'lever' | 'ashby';

export interface BoardInput {
    source: AtsSource;
    /** Board token/slug from the public careers URL, e.g. "stripe", "palantir", "linear". */
    slug: string;
    /** Optional display name. Defaults to a title-cased slug. */
    companyName?: string;
    /** Lever only: EU boards live on api.eu.lever.co. */
    leverRegion?: 'us' | 'eu';
}

export interface ActorInput {
    boards?: BoardInput[];
    keywords?: string[];
    excludeKeywords?: string[];
    locations?: string[];
    departments?: string[];
    remoteOnly?: boolean;
    /** ISO date/datetime. Only jobs published or updated at/after this are returned. */
    postedAfter?: string;
    includeDescription?: boolean;
    maxJobsPerBoard?: number;
    maxJobs?: number;
}

export interface Salary {
    currency: string | null;
    min: number | null;
    max: number | null;
    interval: string | null;
    summary: string | null;
}

export interface NormalizedJob {
    id: string;
    source: AtsSource;
    boardSlug: string;
    company: string;
    title: string;
    department: string | null;
    team: string | null;
    location: string | null;
    locations: string[];
    workplaceType: string | null;
    isRemote: boolean;
    employmentType: string | null;
    publishedAt: string | null;
    updatedAt: string | null;
    applyUrl: string | null;
    jobUrl: string | null;
    salary: Salary | null;
    descriptionText: string | null;
    scrapedAt: string;
}

export interface BoardResult {
    board: BoardInput;
    jobs: NormalizedJob[];
    error: string | null;
}
