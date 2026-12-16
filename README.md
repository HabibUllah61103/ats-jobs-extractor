# ATS Jobs Extractor: Greenhouse, Lever & Ashby

Monitor open jobs across **Greenhouse, Lever and Ashby** company boards in one clean, normalized dataset. No login, no API key, no proxies: it reads the same public job-board APIs that power each company's careers page.

Built for recruiters, job-alert products, market-intelligence dashboards, and anyone tracking hiring at a watchlist of companies.

## What you get

One row per open job, same schema across all three ATS platforms:

| Field | Description |
|---|---|
| `id` | Stable ID, e.g. `greenhouse:stripe:1234567`. Use it to diff runs and detect new/closed jobs. |
| `source`, `boardSlug`, `company` | Which ATS and company board the job came from |
| `title`, `department`, `team` | Role and org placement |
| `location`, `locations`, `workplaceType`, `isRemote` | Where the job is, remote detection included |
| `employmentType` | Full-time, part-time, contract, where published |
| `publishedAt`, `updatedAt` | ISO timestamps |
| `jobUrl`, `applyUrl` | Direct links to the posting and application |
| `salary` | `{ currency, min, max, interval, summary }` where the company publishes pay (common on Lever/Ashby) |
| `descriptionText` | Optional plain-text description (emails redacted) |
| `scrapedAt` | Run timestamp |

## Input

Give it a watchlist of company boards. The `slug` is the token in the public careers URL:

- Greenhouse: `job-boards.greenhouse.io/{slug}`
- Lever: `jobs.lever.co/{slug}` (EU boards: set `leverRegion: "eu"`)
- Ashby: `jobs.ashbyhq.com/{slug}`

```json
{
  "boards": [
    { "source": "greenhouse", "slug": "stripe" },
    { "source": "lever", "slug": "palantir" },
    { "source": "ashby", "slug": "linear" }
  ],
  "keywords": ["engineer", "data"],
  "locations": ["Remote"],
  "remoteOnly": true,
  "postedAfter": "2026-12-01",
  "maxJobs": 500
}
```

Filters (all optional): `keywords`, `excludeKeywords`, `locations`, `departments`, `remoteOnly`, `postedAfter` (perfect for daily "new jobs only" runs on a schedule), `includeDescription`, `maxJobsPerBoard`, `maxJobs`. Up to 100 boards per run. Duplicates across boards are removed.

## Pricing

Pay per event: **$0.0015 per job delivered** ($1.50 per 1,000 jobs) plus a negligible actor-start fee. Filtered-out jobs, duplicates, and failed boards are free. A daily watchlist of 20 companies returning 200 matching jobs costs about $0.30/day.

## Use cases

- **New-job alerts:** schedule daily with `postedAfter` set to yesterday, pipe results to Slack/email/Sheets.
- **Hiring intelligence:** track headcount growth, new departments, and remote policy changes at competitors.
- **Job boards & aggregators:** normalized feed with stable IDs for dedupe and expiry detection.
- **Recruiting outreach:** spot companies actively hiring in a role/location.

## Notes and limits

- Only publicly listed jobs are returned. Unlisted/internal postings never appear in public board APIs.
- Salary appears only when the company publishes it.
- A board that fails (wrong slug, source mismatch) is logged and skipped; the run only fails if every board fails.
- Respect each company's terms and applicable law when using job data. This Actor collects public postings only, no personal data.

## Support

Found a board that returns wrong data, or want another ATS (Workable, SmartRecruiters, Recruitee)? Open an issue on the Actor page.
