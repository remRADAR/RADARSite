# Staging CSP report-only verification

The site keeps the enforced `Content-Security-Policy` unchanged while optionally emitting a second `Content-Security-Policy-Report-Only` header for staging verification.

## Enable it only in staging

Set all three variables in the staging deployment:

```env
CSP_ENV=staging
CSP_REPORT_ONLY=true
CSP_REPORT_URI=https://<approved-report-collector>/csp-report
```

`CSP_REPORT_URI` must be an HTTPS URL. The report-only header is omitted unless `CSP_ENV` is exactly `staging`, `CSP_REPORT_ONLY` is `true`, and the URI validates.

The report-only policy includes the proposed Metricool origins:

- `https://tracker.metricool.com` in `script-src`
- `https://tracker.metricool.com` in `img-src` for the current `c3po.jpg` image beacon
- `https://tracker.metricool.com` in `connect-src` as forward-compatible coverage if the loader changes transport

It also retains the existing Google Analytics, Sentry, media, font, and frame allowlists. Production enforcement is not changed by this feature.

## Verification steps

1. Deploy a staging build with the three variables above.
2. Confirm the response contains both `Content-Security-Policy` and `Content-Security-Policy-Report-Only`.
3. Load the site and exercise pages that load analytics and Metricool.
4. Confirm reports arrive at the configured collector and that there are no unexpected violations for the proposed tracker policy.
5. If the report-only policy is clean, decide separately whether to add Metricool to the enforced production policy.
6. Remove or unset the staging variables after verification if ongoing reporting is not required.

The contract test is available through:

```bash
npm run test:csp
```
