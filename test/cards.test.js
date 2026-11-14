import assert from "node:assert/strict";
import test from "node:test";
import { escapeXml, languagesCard, statsCard, summarise, unavailableCard } from "../src/cards.js";

const sample = {
  user: {
    login: "someone",
    name: "Some One ",
    contributionsCollection: { totalCommitContributions: 1234 },
    repositories: {
      nodes: [
        { stargazerCount: 3, languages: { edges: [{ size: 700, node: { name: "Python", color: "#3572A5" } }, { size: 100, node: { name: "C++", color: "#f34b7d" } }] } },
        { stargazerCount: 4, languages: { edges: [{ size: 200, node: { name: "Python", color: "#3572A5" } }, { size: 300, node: { name: "TypeScript", color: null } }] } },
      ],
    },
    repositoriesContributedTo: { totalCount: 5 },
  },
  prs: { issueCount: 13 },
  merged: { issueCount: 5 },
  issues: { issueCount: 2 },
};

// A light well-formedness check: every opening tag is closed, nothing is left dangling.
function assertBalanced(svg) {
  const stack = [];
  for (const m of svg.matchAll(/<(\/?)([a-zA-Z][\w:-]*)([^>]*?)(\/?)>/g)) {
    const [, closing, name, , selfClosing] = m;
    if (selfClosing) continue;
    if (closing) assert.equal(stack.pop(), name, `unexpected </${name}>`);
    else stack.push(name);
  }
  assert.deepEqual(stack, []);
}

test("summarise adds up stars and merges languages across repositories", () => {
  const s = summarise(sample, new Date("2026-11-14T10:00:00Z"));
  assert.equal(s.stars, 7);
  assert.equal(s.commits, 1234);
  assert.equal(s.year, 2026);
  assert.deepEqual(s.languages, [["Python", 900], ["TypeScript", 300], ["C++", 100]]);
  assert.equal(s.colors.get("TypeScript"), "#8b949e", "a language without a colour gets a neutral one");
});

test("a name with a trailing space is trimmed, and an empty name falls back to the login", () => {
  assert.equal(summarise(sample).name, "Some One");
  const noName = structuredClone(sample);
  noName.user.name = null;
  assert.equal(summarise(noName).name, "someone");
});

test("the stats card shows every number, with thousands separators", () => {
  const svg = statsCard(summarise(sample, new Date("2026-11-14T10:00:00Z")));
  for (const text of ["Some One's GitHub Stats", "Total Stars Earned", "Total Commits (2026)", "1,234", ">13<", ">2<", ">5<"]) {
    assert.ok(svg.includes(text), `missing ${text}`);
  }
  assertBalanced(svg);
});

test("the languages card shows percentages that add up to 100", () => {
  const svg = languagesCard(summarise(sample));
  const pcts = [...svg.matchAll(/>(\d+\.\d)%</g)].map((m) => Number(m[1]));
  assert.equal(pcts.length, 3);
  assert.ok(Math.abs(pcts.reduce((a, b) => a + b, 0) - 100) < 0.2);
  assert.ok(svg.indexOf("Python") < svg.indexOf("TypeScript"), "most used first");
  assertBalanced(svg);
});

test("only the top languages are listed", () => {
  const many = structuredClone(sample);
  many.user.repositories.nodes[0].languages.edges = Array.from({ length: 10 }, (_, i) => ({ size: 100 - i, node: { name: `Lang${i}`, color: "#111111" } }));
  const svg = languagesCard(summarise(many), 8);
  assert.equal([...svg.matchAll(/>(\d+\.\d)%</g)].length, 8);
});

test("text from GitHub is escaped so it can't break the image", () => {
  assert.equal(escapeXml(`<a & b>`), "&lt;a &amp; b&gt;");
  const evil = structuredClone(sample);
  evil.user.name = "<script>x</script> & Co";
  const svg = statsCard(summarise(evil));
  assert.ok(!svg.includes("<script>"));
  assert.ok(svg.includes("&lt;script&gt;"));
  assertBalanced(svg);
});

test("the fallback card is valid and says what is unavailable", () => {
  const svg = unavailableCard("GitHub Stats");
  assert.ok(svg.includes("GitHub did not answer"));
  assertBalanced(svg);
});

test("a language list with no data still draws a card", () => {
  const empty = structuredClone(sample);
  empty.user.repositories.nodes = [];
  assertBalanced(languagesCard(summarise(empty)));
});
