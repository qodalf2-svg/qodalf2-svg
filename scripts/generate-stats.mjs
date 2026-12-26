import fs from "node:fs";
import path from "node:path";

const USERNAME = process.env.GITHUB_USERNAME || "qodalf2-svg";
const TOKEN = process.env.GITHUB_TOKEN;

if (!TOKEN) {
  throw new Error("GITHUB_TOKEN is required");
}

const QUERY = `
  query($login: String!) {
    user(login: $login) {
      contributionsCollection {
        totalCommitContributions
        totalPullRequestContributions
        totalIssueContributions
        contributionCalendar {
          totalContributions
        }
      }
      repositories(first: 100, ownerAffiliations: OWNER, isFork: false, privacy: PUBLIC) {
        totalCount
        nodes {
          name
          stargazerCount
          languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
            edges {
              size
              node {
                name
                color
              }
            }
          }
        }
      }
    }
  }
`;

const THEMES = {
  dark: {
    bg: "#0d1117",
    card: "#161b22",
    border: "#21262d",
    title: "#f0f6fc",
    text: "#c9d1d9",
    muted: "#8b949e",
    dot: "#3fb950",
    barBg: "#21262d",
  },
  light: {
    bg: "#ffffff",
    card: "#f6f8fa",
    border: "#d0d7de",
    title: "#1f2328",
    text: "#24292f",
    muted: "#57606a",
    dot: "#1a7f37",
    barBg: "#eaeef2",
  },
};

function escapeXml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderStatsSvg(stats, theme) {
  const barWidth = 368;
  let barOffset = 0;
  const barSegments = stats.languages
    .map((lang) => {
      const segW = Math.max(4, (lang.pct / 100) * barWidth);
      const rect = `<rect x="${barOffset.toFixed(1)}" y="0" width="${segW.toFixed(1)}" height="10" fill="${lang.color}"/>`;
      barOffset += segW;
      return rect;
    })
    .join("\n        ");

  const legendItems = stats.languages
    .map((lang, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const x = col * 188;
      const y = row * 24;
      const delay = (0.35 + idx * 0.08).toFixed(2);
      return `
      <g transform="translate(${x}, ${y})">
        <g class="fade" style="animation-delay:${delay}s">
          <circle cx="5" cy="5" r="4.5" fill="${lang.color}"/>
          <text x="16" y="9" fill="${theme.text}" font-size="12" class="body">${escapeXml(lang.name)}</text>
          <text x="168" y="9" text-anchor="end" fill="${theme.muted}" font-size="11.5" class="mono">${lang.pct.toFixed(1)}%</text>
        </g>
      </g>`;
    })
    .join("");

  const metrics = [
    { label: "Total Contributions", value: stats.contributions },
    { label: "Commits (Year)", value: stats.commits },
    { label: "Public Repositories", value: stats.repos },
    { label: "Pull Requests", value: stats.prs },
  ];

  const metricBoxes = metrics
    .map((m, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const x = col * 188;
      const y = row * 56;
      const delay = (0.15 + idx * 0.1).toFixed(2);
      return `
      <g transform="translate(${x}, ${y})">
        <g class="fade" style="animation-delay:${delay}s">
          <rect width="176" height="46" rx="8" fill="${theme.card}" stroke="${theme.border}" stroke-width="1"/>
          <text x="12" y="18" fill="${theme.muted}" font-size="10.5" class="mono">${escapeXml(m.label)}</text>
          <text x="12" y="37" fill="${theme.title}" font-size="16" class="num">${escapeXml(m.value)}</text>
        </g>
      </g>`;
    })
    .join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="850" height="190" viewBox="0 0 850 190" fill="none">
  <style>
    .heading { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif; font-weight: 600; }
    .body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif; font-weight: 500; }
    .num { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif; font-weight: 700; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; }
    @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.35; } }
    @keyframes fadeIn { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: translateY(0); } }
    @keyframes growBar { from { transform: scaleX(0); } to { transform: scaleX(1); } }
    .liveDot { animation: pulse 2.2s ease-in-out infinite; }
    .fade { animation: fadeIn 0.45s ease-out both; }
    .barGrow { transform-origin: 0 0; animation: growBar 0.9s cubic-bezier(0.22, 1, 0.36, 1) 0.2s both; }
  </style>
  <defs>
    <clipPath id="langBar">
      <rect width="${barWidth}" height="10" rx="5"/>
    </clipPath>
  </defs>

  <rect x="0.75" y="0.75" width="415.5" height="188.5" rx="12" fill="${theme.bg}" stroke="${theme.border}" stroke-width="1.5"/>
  <text x="24" y="34" fill="${theme.title}" font-size="14" class="heading">GitHub Activity</text>
  <circle cx="326" cy="30" r="3.5" fill="${theme.dot}" class="liveDot"/>
  <text x="392" y="34" text-anchor="end" fill="${theme.muted}" font-size="10.5" class="mono">LIVE SYNC</text>
  <g transform="translate(24, 52)">
    ${metricBoxes}
  </g>

  <rect x="433.75" y="0.75" width="415.5" height="188.5" rx="12" fill="${theme.bg}" stroke="${theme.border}" stroke-width="1.5"/>
  <text x="458" y="34" fill="${theme.title}" font-size="14" class="heading">Top Languages</text>
  <text x="826" y="34" text-anchor="end" fill="${theme.muted}" font-size="10.5" class="mono">BY CODE SIZE</text>

  <g transform="translate(458, 54)">
    <rect width="${barWidth}" height="10" rx="5" fill="${theme.barBg}"/>
    <g clip-path="url(#langBar)">
      <g class="barGrow">
        ${barSegments}
      </g>
    </g>
  </g>

  <g transform="translate(458, 86)">
    ${legendItems}
  </g>
</svg>
`;
}

async function main() {
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      "User-Agent": "fauzanxd-profile-stats",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ query: QUERY, variables: { login: USERNAME } }),
  });

  if (!res.ok) {
    throw new Error(`GitHub GraphQL failed: ${res.status}`);
  }

  const json = await res.json();
  if (json.errors) {
    throw new Error(JSON.stringify(json.errors));
  }

  const user = json.data.user;
  const cc = user.contributionsCollection;
  const repoNodes = user.repositories.nodes;

  const langTotals = new Map();
  let totalStars = 0;

  for (const repo of repoNodes) {
    totalStars += repo.stargazerCount || 0;
    for (const edge of repo.languages.edges) {
      const name = edge.node.name;
      const color = edge.node.color || "#8b949e";
      const prev = langTotals.get(name) || { name, color, size: 0 };
      prev.size += edge.size;
      langTotals.set(name, prev);
    }
  }

  const sorted = [...langTotals.values()].sort((a, b) => b.size - a.size);
  const top = sorted.slice(0, 6);
  const totalBytes = top.reduce((sum, item) => sum + item.size, 0) || 1;
  const languages = top.map((item) => ({
    name: item.name,
    color: item.color,
    pct: (item.size / totalBytes) * 100,
  }));

  const stats = {
    contributions: cc.contributionCalendar.totalContributions,
    commits: cc.totalCommitContributions,
    prs: cc.totalPullRequestContributions,
    repos: user.repositories.totalCount,
    stars: totalStars,
    languages,
  };

  const outDir = path.resolve(process.cwd(), "assets");
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, "stats-dark.svg"), renderStatsSvg(stats, THEMES.dark));
  fs.writeFileSync(path.join(outDir, "stats-light.svg"), renderStatsSvg(stats, THEMES.light));
  console.log("Generated stats SVGs:", JSON.stringify(stats));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
