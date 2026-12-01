import { activityCard, languagesCard, statsCard, summarise, unavailableCard } from "./cards.js";

const QUERY = `
query($login: String!, $from: DateTime!, $prs: String!, $merged: String!, $issues: String!) {
  user(login: $login) {
    login
    name
    contributionsCollection(from: $from) {
      totalCommitContributions
      totalIssueContributions
      totalPullRequestContributions
      totalPullRequestReviewContributions
    }
    repositories(first: 100, ownerAffiliations: OWNER, isFork: false, privacy: PUBLIC) {
      nodes {
        stargazerCount
        languages(first: 10, orderBy: {field: SIZE, direction: DESC}) {
          edges { size node { name color } }
        }
      }
    }
    repositoriesContributedTo(first: 1, includeUserRepositories: false,
        contributionTypes: [COMMIT, ISSUE, PULL_REQUEST, REPOSITORY]) { totalCount }
  }
  prs: search(query: $prs, type: ISSUE, first: 1) { issueCount }
  merged: search(query: $merged, type: ISSUE, first: 1) { issueCount }
  issues: search(query: $issues, type: ISSUE, first: 1) { issueCount }
}`;

// GitHub is asked at most once per minute; everything in between is served from this cache.
const FRESH_SECONDS = 60;
// If GitHub fails, a copy up to a day old is still better than a broken image.
const STALE_SECONDS = 86400;

const CARDS = {
  "/stats.svg": { name: "GitHub Stats", draw: statsCard },
  "/top-langs.svg": { name: "Most Used Languages", draw: languagesCard },
  "/activity.svg": { name: "Activity Overview", draw: activityCard },
};

async function fetchData(env) {
  const user = env.GITHUB_USER;
  const year = new Date().getUTCFullYear();
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: {
      Authorization: `bearer ${env.GITHUB_TOKEN}`,
      "Content-Type": "application/json",
      "User-Agent": "profile-cards",
    },
    body: JSON.stringify({
      query: QUERY,
      variables: {
        login: user,
        from: `${year}-01-01T00:00:00Z`,
        prs: `author:${user} is:pr is:public`,
        merged: `author:${user} is:pr is:merged is:public -user:${user}`,
        issues: `author:${user} is:issue is:public`,
      },
    }),
  });
  if (!res.ok) throw new Error(`GitHub answered ${res.status}`);
  const json = await res.json();
  if (json.errors || !json.data?.user) throw new Error(`GraphQL error: ${JSON.stringify(json.errors)}`);
  return json.data;
}

// The SVG goes to GitHub's image proxy, which keeps images as long as the headers allow. "no-cache"
// makes it ask again on each view; the cache above keeps that cheap.
const svgHeaders = (extra = {}) => ({
  "Content-Type": "image/svg+xml; charset=utf-8",
  "Cache-Control": "no-cache, max-age=0",
  "X-Content-Type-Options": "nosniff",
  ...extra,
});

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const card = CARDS[url.pathname];
    if (!card) {
      return new Response("Cards: /stats.svg, /top-langs.svg and /activity.svg\n", { status: 404 });
    }
    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response("Method not allowed", { status: 405 });
    }

    const cache = caches.default;
    const key = new Request(`${url.origin}${url.pathname}`);
    const cached = await cache.match(key);
    if (cached) {
      return new Response(cached.body, { headers: svgHeaders({ "X-Cache": "hit" }) });
    }

    try {
      const svg = card.draw(summarise(await fetchData(env)));
      // Two copies: a fresh one for a minute, and a long-lived one to fall back on.
      ctx.waitUntil(
        Promise.all([
          cache.put(key, new Response(svg, { headers: { "Cache-Control": `public, max-age=${FRESH_SECONDS}` } })),
          cache.put(
            new Request(`${url.origin}${url.pathname}?stale`),
            new Response(svg, { headers: { "Cache-Control": `public, max-age=${STALE_SECONDS}` } }),
          ),
        ]),
      );
      return new Response(svg, { headers: svgHeaders({ "X-Cache": "miss" }) });
    } catch (err) {
      console.error(String(err));
      const stale = await cache.match(new Request(`${url.origin}${url.pathname}?stale`));
      if (stale) return new Response(stale.body, { headers: svgHeaders({ "X-Cache": "stale" }) });
      return new Response(unavailableCard(card.name), { status: 503, headers: svgHeaders() });
    }
  },
};
