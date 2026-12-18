import { readFile, mkdir, writeFile } from 'node:fs/promises';

const token = process.env.GITHUB_TOKEN;
if (!token) {
  console.log('No GITHUB_TOKEN. Keeping the last local snapshot.');
  process.exit(0);
}
const { username } = JSON.parse(await readFile('profile/config.json'));
const query = `query Profile($login: String!, $cursor: String) {
  user(login: $login) {
    followers { totalCount }
    contributionsCollection {
      totalCommitContributions totalIssueContributions totalPullRequestContributions
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date contributionCount } }
      }
    }
    repositories(first: 50, after: $cursor, privacy: PUBLIC, ownerAffiliations: [OWNER]) {
      totalCount
      pageInfo { hasNextPage endCursor }
      nodes {
        isFork stargazerCount
        languages(first: 100, orderBy: {field: SIZE, direction: DESC}) {
          edges { size node { name } }
        }
      }
    }
  }
}`;
let user, cursor = null, stars = 0;
const languages = {};
do {
  const response = await fetch('https://api.github.com/graphql', {
    method: 'POST', signal: AbortSignal.timeout(30000),
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables: { login: username, cursor } })
  });
  if (!response.ok) throw Error(`GitHub HTTP ${response.status}`);
  const { data, errors } = await response.json();
  if (errors?.length || !data?.user) throw Error(errors?.[0]?.message || 'Profile not found');
  user = data.user;
  for (const repo of user.repositories.nodes) {
    stars += repo.stargazerCount;
    if (repo.isFork) continue;
    for (const { size, node } of repo.languages.edges)
      languages[node.name] = (languages[node.name] ?? 0) + size;
  }
  const { hasNextPage, endCursor } = user.repositories.pageInfo;
  cursor = hasNextPage ? endCursor : null;
} while (cursor);
const c = user.contributionsCollection;
const days = c.contributionCalendar.weeks.flatMap(w => w.contributionDays)
  .map(d => [d.date, d.contributionCount]);
const snapshot = {
  commits: c.totalCommitContributions, prs: c.totalPullRequestContributions,
  issues: c.totalIssueContributions, stars, repos: user.repositories.totalCount,
  followers: user.followers.totalCount, languages, days
};
if (days.length < 360 || days.reduce((n,d) => n + d[1], 0) !== c.contributionCalendar.totalContributions)
  throw Error('Unexpected calendar data');
await mkdir('profile/data', { recursive: true });
await writeFile('profile/data/github.json', JSON.stringify(snapshot));
console.log('Fetched public GitHub data for', username);
