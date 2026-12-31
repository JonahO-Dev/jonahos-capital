# Local measurements

These are the RC1 baseline timings. Later candidates were not rebenchmarked. Measured on December 30, 2026 Pacific time, in a shared Linux development environment. Node 24.24.0, Miniflare 5.20261217.1 and local D1 ran the packaged Worker. The input was a fresh restore of the 49-contact, 21-application fictional sample, with an authenticated session and schema 5.

| Request | Measured | Median | 95th percentile |
|---|---:|---:|---:|
| Full load, HTTP 200 | 30 | 72.33 ms | 158.67 ms |
| Same data with a matching ETag, HTTP 304 | 30 | 12.13 ms | 20.47 ms |

The last full response body measured 59,185 bytes. The ETag path returned no body. These are elapsed times for local dispatch through the Worker and consuming the response. They exclude initial setup, sign-in, restore, browser layout and internet transit. They do not measure Worker CPU, cold starts, concurrent traffic, a Cloudflare plan limit or real-world latency. Sample dates and competing processes can affect results.

## Reproduce

From a fresh install at the repository root, use

```bash
npm ci
npm run build
CLOUDFLARE_CF_FETCH_ENABLED=false RELEASE=1 node scripts/measure.mjs
```

The last line is JSON. The script creates a disposable runtime, seeds D1 through the application restore API, then issues 33 sequential requests per path against `/api/load?v=5`. It discards the first three of each set. It averages the middle pair for the median and takes the 29th fastest of 30 for the 95th percentile. Each response must have the expected status. The database is discarded at exit.

Run `RELEASE=1 npm run test:size` to exercise the separate large synthetic fixture. Its four checks passed locally. That functional result does not establish a production capacity limit.

