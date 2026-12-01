# profile-cards

Draws the "GitHub Stats" and "Most Used Languages" cards for a GitHub profile **live**, as SVG, on
Cloudflare Workers (free plan). Each time the image is viewed, the Worker answers from a one-minute
cache, or asks GitHub and draws the card again. No GitHub Action, no schedule.

- `/stats.svg`: stars, commits this year, PRs, issues, repositories contributed to, and PRs merged
  into other people's projects.
- `/top-langs.svg`: the most used languages across the owner's public, non-fork repositories.
- `/activity.svg`: a four-corner radar of where this year's activity went: code review, commits,
  issues and pull requests, like the Activity overview on a GitHub profile. Each corner is that
  kind of work's share of the total, drawn relative to the biggest share, so one busy corner
  stretches far and the shape fills out as the others grow. The counts are public contributions
  from 1 January of the current year.

Only the account in `wrangler.toml` (`GITHUB_USER`) is ever drawn, so nobody can use the Worker to
use up the token's quota.

## Deploy (once)

1. **Cloudflare account** (free): https://dash.cloudflare.com/sign-up
2. **Log in from your terminal.** A browser tab opens; click Allow.
   ```bash
   npx wrangler login
   ```
3. **Make a read-only GitHub token.** GitHub → Settings → Developer settings → Personal access
   tokens → *Fine-grained tokens* → Generate new token.
   - Name: `profile-cards`
   - Expiration: 1 year
   - Repository access: **Public repositories (read-only)**
   - Permissions: **none** (leave everything unset)

   It can only read public data. Nothing it can do could change anything on your account.
4. **Give the Worker the token.** Wrangler asks you to paste it; it is stored encrypted at Cloudflare
   and never written to a file.
   ```bash
   npx wrangler secret put GITHUB_TOKEN
   ```
5. **Deploy.**
   ```bash
   npm run deploy
   ```
   It prints your address, like `https://bhavya-profile-cards.<your-name>.workers.dev`.

Use it in a README:

```html
<img src="https://bhavya-profile-cards.<your-name>.workers.dev/stats.svg" alt="GitHub Stats" width="49%" />
<img src="https://bhavya-profile-cards.<your-name>.workers.dev/top-langs.svg" alt="Top Languages" width="49%" />
<img src="https://bhavya-profile-cards.<your-name>.workers.dev/activity.svg" alt="Activity Overview" width="49%" />
```

## Try it on your own computer

```bash
npm install
echo "GITHUB_TOKEN=$(gh auth token)" > .dev.vars   # local only; the file is git-ignored
npm run dev                                         # then open http://localhost:8787/stats.svg, /top-langs.svg or /activity.svg
npm test
```

Delete `.dev.vars` when you are done.

## How fresh is it

The Worker asks GitHub at most once a minute. GitHub's own search and contribution numbers can lag a
few minutes behind real activity, so a new merged PR usually shows up within a couple of minutes.

GitHub's image proxy (`camo`) fetches the image on each view because the response says
`Cache-Control: no-cache`. If GitHub is down or the token has expired, the last good copy (up to a
day old) is served, and if there is none, a small "unavailable" card.

## When the token expires

A fine-grained token lasts at most a year. When it expires the cards stop updating. Make a new token
and run `npx wrangler secret put GITHUB_TOKEN` again.
