// Draws the "GitHub Stats", "Most Used Languages" and "Activity Overview" cards. Pure functions: data in, SVG text out.

// Night Owl, the same theme as the streak card.
const BG = "#011627";
const TITLE = "#c792ea";
const TEXT = "#7fdbca";
const ICON = "#ffeb95";
const MUTED = "#5f7e97";
const GRID = "#0e2a47";
const AXIS = "#1d4568";
const FONT = "'Segoe UI', Ubuntu, 'Helvetica Neue', Sans-Serif";

export function escapeXml(value) {
  return String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

const number = (n) => Number(n).toLocaleString("en-US");

/** Turns the GraphQL answer into the plain numbers the cards show. */
export function summarise(data, now = new Date()) {
  const user = data.user;
  const repos = user.repositories.nodes;
  const sizes = new Map();
  const colors = new Map();
  for (const repo of repos) {
    for (const edge of repo.languages.edges) {
      const name = edge.node.name;
      sizes.set(name, (sizes.get(name) || 0) + edge.size);
      colors.set(name, edge.node.color || "#8b949e");
    }
  }
  return {
    name: (user.name || "").trim() || user.login,
    stars: repos.reduce((sum, r) => sum + r.stargazerCount, 0),
    commits: user.contributionsCollection.totalCommitContributions,
    activity: {
      commits: user.contributionsCollection.totalCommitContributions,
      issues: user.contributionsCollection.totalIssueContributions ?? 0,
      prs: user.contributionsCollection.totalPullRequestContributions ?? 0,
      reviews: user.contributionsCollection.totalPullRequestReviewContributions ?? 0,
    },
    prs: data.prs.issueCount,
    merged: data.merged.issueCount,
    issues: data.issues.issueCount,
    contributed: user.repositoriesContributedTo.totalCount,
    year: now.getUTCFullYear(),
    languages: [...sizes.entries()].sort((a, b) => b[1] - a[1]),
    colors,
  };
}

function frame(width, height, title, desc, body) {
  return (
    `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" fill="none" ` +
    `xmlns="http://www.w3.org/2000/svg" role="img" aria-labelledby="t d">\n` +
    `  <title id="t">${escapeXml(title)}</title>\n  <desc id="d">${escapeXml(desc)}</desc>\n` +
    `  <rect x="0.5" y="0.5" rx="4.5" width="${width - 1}" height="${height - 1}" fill="${BG}"/>\n` +
    `${body}</svg>\n`
  );
}

/** Small 16px icons drawn with basic shapes, so no icon font or image is needed. */
function icon(kind, x, y) {
  const c = ICON;
  let shape;
  if (kind === "star") {
    const pts = "8,1.2 10,5.8 15,6.3 11.3,9.6 12.4,14.5 8,12 3.6,14.5 4.7,9.6 1,6.3 6,5.8";
    shape = `<polygon points="${pts}" fill="${c}"/>`;
  } else if (kind === "commit") {
    shape =
      `<line x1="0.5" y1="8" x2="5" y2="8" stroke="${c}" stroke-width="1.6"/>` +
      `<line x1="11" y1="8" x2="15.5" y2="8" stroke="${c}" stroke-width="1.6"/>` +
      `<circle cx="8" cy="8" r="3.2" stroke="${c}" stroke-width="1.6"/>`;
  } else if (kind === "pr") {
    shape =
      `<circle cx="3.5" cy="3.2" r="1.9" stroke="${c}" stroke-width="1.5"/>` +
      `<circle cx="3.5" cy="12.8" r="1.9" stroke="${c}" stroke-width="1.5"/>` +
      `<circle cx="12.5" cy="12.8" r="1.9" stroke="${c}" stroke-width="1.5"/>` +
      `<line x1="3.5" y1="5.1" x2="3.5" y2="10.9" stroke="${c}" stroke-width="1.5"/>` +
      `<path d="M12.5 10.9 V6 C12.5 4.6 11.7 3.8 10.3 3.8 H8" stroke="${c}" stroke-width="1.5"/>`;
  } else if (kind === "issue") {
    shape =
      `<circle cx="8" cy="8" r="6.4" stroke="${c}" stroke-width="1.6"/>` +
      `<circle cx="8" cy="8" r="1.6" fill="${c}"/>`;
  } else if (kind === "review") {
    shape =
      `<rect x="1.5" y="1.8" width="13" height="9.4" rx="2" stroke="${c}" stroke-width="1.6"/>` +
      `<path d="M5 11.2 V14.6 L8.4 11.2" stroke="${c}" stroke-width="1.6" stroke-linejoin="round"/>` +
      `<path d="M5.2 6.6 L7.2 8.4 L10.8 4.8" stroke="${c}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>`;
  } else {
    shape =
      `<rect x="2.2" y="1.5" width="11.6" height="13" rx="1.6" stroke="${c}" stroke-width="1.6"/>` +
      `<line x1="5" y1="11" x2="11" y2="11" stroke="${c}" stroke-width="1.6"/>`;
  }
  return `  <g transform="translate(${x} ${y})">${shape}</g>\n`;
}

export function statsCard(s) {
  const rows = [
    ["star", "Total Stars Earned", s.stars],
    ["commit", `Total Commits (${s.year})`, s.commits],
    ["pr", "Total PRs", s.prs],
    ["issue", "Total Issues", s.issues],
    ["repo", "Contributed to (last year)", s.contributed],
  ];
  let body =
    `  <text x="25" y="35" font-family="${FONT}" font-size="18" font-weight="600" fill="${TITLE}">` +
    `${escapeXml(s.name)}'s GitHub Stats</text>\n`;
  let y = 62;
  for (const [kind, label, value] of rows) {
    body += icon(kind, 25, y - 12);
    body += `  <text x="52" y="${y}" font-family="${FONT}" font-size="14" font-weight="600" fill="${TEXT}">${escapeXml(label)}:</text>\n`;
    body += `  <text x="250" y="${y}" font-family="${FONT}" font-size="14" font-weight="700" fill="${TEXT}">${number(value)}</text>\n`;
    y += 26;
  }
  // A ring with the number of PRs merged into other people's projects.
  const cx = 400;
  const cy = 108;
  const r = 42;
  body +=
    `  <circle cx="${cx}" cy="${cy}" r="${r}" stroke="#0e2a47" stroke-width="7"/>\n` +
    `  <circle cx="${cx}" cy="${cy}" r="${r}" stroke="${TITLE}" stroke-width="7" opacity="0.85"/>\n` +
    `  <text x="${cx}" y="${cy + 10}" text-anchor="middle" font-family="${FONT}" font-size="30" font-weight="800" fill="${ICON}">${number(s.merged)}</text>\n` +
    `  <text x="${cx}" y="${cy + 64}" text-anchor="middle" font-family="${FONT}" font-size="12" font-weight="600" fill="${TEXT}">PRs merged into</text>\n` +
    `  <text x="${cx}" y="${cy + 79}" text-anchor="middle" font-family="${FONT}" font-size="12" font-weight="600" fill="${TEXT}">other projects</text>\n`;
  const desc =
    rows.map(([, label, value]) => `${label}: ${value}`).join(", ") +
    `, PRs merged into other projects: ${s.merged}`;
  return frame(495, 195, `${s.name}'s GitHub Stats`, desc, body);
}

export function languagesCard(s, count = 8) {
  const langs = s.languages.slice(0, count);
  const total = langs.reduce((sum, [, size]) => sum + size, 0) || 1;
  const width = 495;
  const pad = 25;
  let body = `  <text x="${pad}" y="35" font-family="${FONT}" font-size="18" font-weight="600" fill="${TITLE}">Most Used Languages</text>\n`;
  const barX = pad;
  const barW = width - 2 * pad;
  const barY = 52;
  body +=
    `  <clipPath id="bar"><rect x="${barX}" y="${barY}" width="${barW}" height="10" rx="5"/></clipPath>\n` +
    `  <g clip-path="url(#bar)">\n`;
  let x = barX;
  for (const [name, size] of langs) {
    const w = (barW * size) / total;
    body += `    <rect x="${x.toFixed(2)}" y="${barY}" width="${(w + 0.5).toFixed(2)}" height="10" fill="${s.colors.get(name)}"/>\n`;
    x += w;
  }
  body += "  </g>\n";
  const colW = (width - 2 * pad) / 2;
  const rowH = 24;
  const startY = 90;
  langs.forEach(([name, size], i) => {
    const cx = pad + (i % 2) * colW;
    const cy = startY + Math.floor(i / 2) * rowH;
    const pct = (100 * size) / total;
    body +=
      `  <circle cx="${(cx + 5).toFixed(1)}" cy="${cy - 4}" r="5" fill="${s.colors.get(name)}"/>\n` +
      `  <text x="${(cx + 17).toFixed(1)}" y="${cy}" font-family="${FONT}" font-size="13" font-weight="600" fill="${TEXT}">${escapeXml(name)}</text>\n` +
      `  <text x="${(cx + colW - 20).toFixed(1)}" y="${cy}" text-anchor="end" font-family="${FONT}" font-size="13" fill="${MUTED}">${pct.toFixed(1)}%</text>\n`;
  });
  const rows = Math.ceil(langs.length / 2);
  const height = startY + rows * rowH + 6;
  const desc = langs.map(([name, size]) => `${name} ${((100 * size) / total).toFixed(1)}%`).join(", ");
  return frame(width, height, "Most Used Languages", desc, body);
}


/** "12%", or "<1%" for a share that is real but rounds to nothing. */
function share(value, total) {
  if (!total || !value) return "0%";
  const pct = (100 * value) / total;
  return pct < 0.5 ? "<1%" : `${Math.round(pct)}%`;
}

/**
 * A four-corner radar of where this year's activity went, like the one on a GitHub profile. Each
 * corner is that kind of work's share of the total, drawn relative to the biggest share.
 */
export function activityCard(s) {
  const a = s.activity;
  const total = a.commits + a.issues + a.prs + a.reviews;
  const biggest = Math.max(a.commits, a.issues, a.prs, a.reviews);
  const width = 495;
  const height = 192;
  const cx = 375;
  const cy = 108;
  const R = 44;
  const reach = (value) => (biggest ? (R * value) / biggest : 0);

  let body = `  <text x="25" y="35" font-family="${FONT}" font-size="18" font-weight="600" fill="${TITLE}">Activity Overview</text>\n`;

  // Left: the numbers behind the graph.
  const rows = [
    ["commit", "Commits", a.commits],
    ["pr", "Pull requests", a.prs],
    ["issue", "Issues", a.issues],
    ["review", "Code review", a.reviews],
  ];
  let y = 66;
  for (const [kind, label, value] of rows) {
    body += icon(kind, 25, y - 12);
    body += `  <text x="52" y="${y}" font-family="${FONT}" font-size="14" font-weight="600" fill="${TEXT}">${escapeXml(label)}:</text>\n`;
    body += `  <text x="170" y="${y}" font-family="${FONT}" font-size="14" font-weight="700" fill="${TEXT}">${number(value)}</text>\n`;
    y += 26;
  }
  body += `  <text x="25" y="176" font-family="${FONT}" font-size="11" fill="${MUTED}">${total ? `Public activity in ${s.year}` : "No public activity yet"}</text>\n`;

  // Right: the radar. Faint diamonds at half and full reach, then the cross, then the shape.
  const diamond = (r) => `${cx},${cy - r} ${cx + r},${cy} ${cx},${cy + r} ${cx - r},${cy}`;
  body +=
    `  <g data-cx="${cx}" data-cy="${cy}" data-radius="${R}">\n` +
    `    <polygon points="${diamond(R)}" stroke="${GRID}" stroke-width="1"/>\n` +
    `    <polygon points="${diamond(R / 2)}" stroke="${GRID}" stroke-width="1"/>\n` +
    `    <line x1="${cx - R}" y1="${cy}" x2="${cx + R}" y2="${cy}" stroke="${AXIS}" stroke-width="1.5"/>\n` +
    `    <line x1="${cx}" y1="${cy - R}" x2="${cx}" y2="${cy + R}" stroke="${AXIS}" stroke-width="1.5"/>\n` +
    `  </g>\n`;

  // top: code review, right: issues, bottom: pull requests, left: commits
  const top = [cx, cy - reach(a.reviews)];
  const right = [cx + reach(a.issues), cy];
  const bottom = [cx, cy + reach(a.prs)];
  const left = [cx - reach(a.commits), cy];
  const points = [top, right, bottom, left].map(([x, y2]) => `${+x.toFixed(2)},${+y2.toFixed(2)}`).join(" ");
  body +=
    `  <polygon id="shape" points="${points}" fill="${TITLE}" fill-opacity="0.28" stroke="${TITLE}" stroke-width="2" stroke-linejoin="round"/>\n`;
  for (const [x, y2] of [top, right, bottom, left]) {
    body += `  <circle cx="${+x.toFixed(2)}" cy="${+y2.toFixed(2)}" r="4" fill="${ICON}" stroke="${BG}" stroke-width="1.5"/>\n`;
  }

  const label = (pct, name, x, yPct, anchor) =>
    `  <text x="${x}" y="${yPct}" text-anchor="${anchor}" font-family="${FONT}" font-size="13" font-weight="700" fill="${ICON}">${pct}</text>\n` +
    `  <text x="${x}" y="${yPct + 13}" text-anchor="${anchor}" font-family="${FONT}" font-size="12" font-weight="600" fill="${TEXT}">${escapeXml(name)}</text>\n`;
  body +=
    label(share(a.reviews, total), "Code review", cx, cy - R - 24, "middle") +
    label(share(a.issues, total), "Issues", cx + R + 10, cy - 1, "start") +
    label(share(a.prs, total), "Pull requests", cx, cy + R + 19, "middle") +
    label(share(a.commits, total), "Commits", cx - R - 10, cy - 1, "end");

  const desc = [
    ["Commits", a.commits],
    ["Pull requests", a.prs],
    ["Issues", a.issues],
    ["Code review", a.reviews],
  ]
    .map(([name, value]) => `${name} ${share(value, total)}`)
    .join(", ");
  return frame(width, height, `${s.name}'s activity overview for ${s.year}`, desc, body);
}

/** A small card shown when GitHub can't be reached and nothing is cached yet. */
export function unavailableCard(what) {
  const body =
    `  <text x="25" y="38" font-family="${FONT}" font-size="16" font-weight="600" fill="${TITLE}">${escapeXml(what)}</text>\n` +
    `  <text x="25" y="68" font-family="${FONT}" font-size="13" fill="${TEXT}">GitHub did not answer. This refreshes by itself in a minute.</text>\n`;
  return frame(495, 100, what, "The card is temporarily unavailable", body);
}
