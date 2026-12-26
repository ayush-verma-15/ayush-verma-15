import { existsSync, readFileSync, writeFileSync, renameSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const user = 'ayush-verma-15';
const api = 'https://api.github.com';
const read = file => readFileSync(file, 'utf8');

// Finish the new file before replacing a known-good snapshot.
function save(file, text) {
  if (!text || (existsSync(file) && read(file) === text)) return;
  writeFileSync(file + '.tmp', text);
  renameSync(file + '.tmp', file);
}

export function period(date) {
  const format = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', hourCycle: 'h23' });
  const hour = Number(format.format(date));
  if (hour < 6) return 'night';
  if (hour < 12) return 'morning';
  if (hour < 18) return 'afternoon';
  if (hour < 21) return 'evening';
  return 'night';
}

function banner() {
  const scene = read(`assets/banners/${period(new Date())}.svg`);
  if (!scene.trim().endsWith('</svg>')) throw Error('Incomplete banner');
  save('assets/banner.svg', scene);
}

async function github(path, query) {
  const headers = { Accept: 'application/vnd.github+json' };
  if (query && process.env.GITHUB_TOKEN) headers.Authorization = 'Bearer ' + process.env.GITHUB_TOKEN;
  const options = { headers, signal: AbortSignal.timeout(20000) };
  if (query) {
    options.method = 'POST';
    headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify({ query });
  }
  const response = await fetch(api + path, options);
  if (!response.ok) throw Error('GitHub HTTP ' + response.status);
  const result = await response.json();
  if (result.errors?.length) throw Error('GraphQL returned errors');
  return result;
}

function count(n) {
  if (!Number.isSafeInteger(n) || n < 0) throw Error('Missing or invalid count');
  return n;
}

function xml(text) {
  return String(text).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
}

function panel(title, height, art) {
  return `<svg${art.includes("@keyframes") ? ' id="play"' : ""} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 840 ${height}" role="img">
<title>${xml(title)}</title>
<defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="#080d19"/><stop offset="1" stop-color="#28204d"/></linearGradient></defs>
<rect width="840" height="${height}" rx="18" fill="url(#sky)"/>
<g font-family="monospace" fill="#e6edf3">${art}</g></svg>\n`;
}

export function city(weeks) {
  if (!Array.isArray(weeks) || weeks.length < 32) throw Error('Incomplete calendar');
  let art = '<style>.glint{animation:glow 4s infinite alternate}@media(prefers-reduced-motion:reduce){svg:not(:target) *{animation:none!important}}@keyframes glow{to{opacity:.5}}</style>';
  for (let i = 0; i < 52; i++) {
    art += `<circle cx="${i*133%810+15}" cy="${i*37%90+14}" r="1.2" fill="#afbbed"/>`;
  }
  art += '<circle cx="756" cy="44" r="24" fill="#e1d7ff"/><circle cx="766" cy="35" r="22" fill="#10132a"/>';
  const recent = weeks.slice(-32);
  for (const [i, week] of recent.entries()) {
    const days = week.contributionDays;
    if (!days?.length || days.length > 7 || (i < 31 && days.length !== 7)) throw Error('Missing calendar days');
    let total = 0;
    for (const day of days) total += count(day.contributionCount);
    const height = Math.min(150, 12 + total * 5);
    const x = 21 + i * 25;
    const y = 218 - height;
    const color = ['#34477a','#51418c','#254270'][i % 3];
    art += `<g><title>${total} contributions</title><rect x="${x}" y="${y}" width="22" height="${height}" fill="${color}"/><path d="M${x} ${y}h22" stroke="#a78bfa" stroke-width="3"/>`;
    for (let row = y + 6; total > 0 && row < 213; row += 10) {
      const light = (i + row) % 3 ? '#7dd3fc' : '#ffd390';
      art += `<path d="M${x+4} ${row}h5m4 0h5" stroke="${light}" stroke-width="5" opacity="${Math.min(1,.22+total*.07)}"/>`;
    }
    art += '</g>\n';
  }
  art += '<path d="M19 219H821" stroke="#a371f7" stroke-width="3"/><text x="22" y="37" font-size="19">DEVELOPER CITY / 32 WEEKS</text><text x="22" y="250" font-size="16">OLDER</text><text x="815" y="250" text-anchor="end" font-size="16" fill="#5eead4" class="glint">LATEST</text>';
  return panel('Weekly GitHub contributions, oldest to newest', 266, art);
}

async function calendar() {
  const result = await github('/graphql', `query {
    user(login:"${user}") { contributionsCollection {
      contributionCalendar { weeks { contributionDays { contributionCount } } }
    } }
  }`);
  save('assets/city.svg', city(result.data.user.contributionsCollection.contributionCalendar.weeks));
}

const projects = JSON.parse(read('data/projects.json'));
const featured = new Set(projects.map(project => new URL(project.source).pathname.slice(1).toLowerCase()));

// Use only public repository identifiers and our own labels. Never render payload messages.
export function activity(events) {
  const labels = { PushEvent:'PUSH', CreateEvent:'CREATE', PullRequestEvent:'PR', IssuesEvent:'ISSUE', ReleaseEvent:'RELEASE' };
  const lines = [];
  const recent = [...events].sort((a,b) => Date.parse(b.created_at) - Date.parse(a.created_at));
  for (const event of recent) {
    const name = event.repo?.name;
    if (typeof name !== "string" || !Number.isFinite(Date.parse(event.created_at))) continue;
    if (event.public !== true || !Object.hasOwn(labels, event.type)) continue;
    if (!/^[A-Za-z0-9-]+\/[A-Za-z0-9_.-]+$/.test(name)) continue;
    if (!featured.has(name.toLowerCase())) continue;
    const date = new Date(event.created_at).toISOString().slice(0,10);
    const line = `- ${date} · **${labels[event.type]}** [${name}](https://github.com/${name})`;
    if (!lines.includes(line)) lines.push(line);
    if (lines.length === 5) break;
  }
  if (!lines.length) throw Error('No usable public events');
  return lines.join('\n');
}

export function insert(text, lines) {
  const start = '<!-- ACTIVITY_START -->';
  const end = '<!-- ACTIVITY_END -->';
  if (text.split(start).length !== 2 || text.split(end).length !== 2 || text.indexOf(start) > text.indexOf(end)) throw Error('Check activity markers');
  return text.slice(0,text.indexOf(start)+start.length) + '\n\n' + lines + '\n\n' + text.slice(text.indexOf(end));
}

async function logs() {
  const events = await github(`/users/${user}/events/public?per_page=100`);
  save('README.md', insert(read('README.md'), activity(events)));
}

export function stats(profile, repos) {
  const total = count(profile.public_repos);
  if (new Set(repos.map(repo => repo.name)).size !== repos.length) throw Error('Duplicate repository');
  if (!repos.length || repos.length !== total) throw Error('Incomplete repository list');
  const languages = new Map();
  for (const repo of repos) {
    if (repo.private !== false || !repo.name || repo.language === undefined) throw Error('Invalid public repository');
    if (repo.language) languages.set(repo.language, (languages.get(repo.language) || 0) + 1);
  }
  const top = [...languages].sort((a,b) => b[1]-a[1]).slice(0,3);
  const names = projects.map(project => project.name).join(' / ');
  const summary = top.map(([lang,n]) => lang.slice(0,16) + ' ' + n).join(' · ');
  return panel('Public GitHub overview', 172, `
    <text x="26" y="39" font-size="23" fill="#93c5fd">${total} public repos · ${languages.size} primary languages</text>
    <text x="26" y="80" font-size="22" fill="#5eead4">${xml(summary)}</text>
    <text x="26" y="116" font-size="15" fill="#c4b5fd">FEATURED PROJECTS</text>
    <text x="26" y="146" font-size="18">${xml(names)}</text>`);
}

async function analytics() {
  const profile = await github('/users/' + user);
  const repos = [];
  for (let page = 1; page <= Math.ceil(profile.public_repos / 100); page++) {
    const batch = await github(`/users/${user}/repos?sort=pushed&per_page=100&page=${page}`);
    repos.push(...batch);
  }
  save('assets/stats.svg', stats(profile, repos));
}

export async function run(mode) {
  const tasks = mode === 'banner' ? [banner] : [banner, calendar, logs, analytics];
  for (const task of tasks) {
    try {
      await task();
      console.log(task.name, 'OK');
    } catch (error) {
      console.error(task.name, 'kept previous output.', error.message);
      process.exitCode = 1;
    }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  await run(process.argv[2]);
}
