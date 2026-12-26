/* =========================================================
   Site admin (server side). Runs on Vercel at /api/admin.
   The page the author sees is admin/index.html.

   Environment Variables in the Vercel project:
     ADMIN_PASSWORD   the login password, at least 12 characters
     ADMIN_USERNAME   optional, the login name. Without it: prakash
     GITHUB_TOKEN     fine-grained token, only for this repository,
                      permission: Contents = Read and write
   Never write either of them in a file: this repository is public.

   Every save is one commit to GitHub. Vercel then rebuilds the site.
   ========================================================= */
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { SECTIONS, TYPES } from './_fields.mjs';

const API = process.env.GITHUB_API_URL || 'https://api.github.com';
const OWNER = process.env.VERCEL_GIT_REPO_OWNER || 'prakashim54-design';
const REPO = process.env.VERCEL_GIT_REPO_SLUG || 'portfolio--website';
const BRANCH = 'master';
const COOKIE = '__Host-admin';
const DAYS = 14; // how long a login lasts with "Remember me" (without it: 1 day)

class Problem extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

const json = (data, status = 200, headers = {}) => Response.json(data, {
  status, headers: { 'Cache-Control': 'no-store', ...headers },
});

/* ---------- Login ---------- */
const hash = (text) => createHash('sha256').update(text).digest();
const same = (a, b) => timingSafeEqual(hash(a), hash(b));

function settings() {
  const password = process.env.ADMIN_PASSWORD ?? '';
  const token = process.env.GITHUB_TOKEN ?? '';
  if (!password || !token) throw new Problem(503, 'Setup is not finished: add ADMIN_PASSWORD and GITHUB_TOKEN in Vercel, then redeploy.');
  if (password.length < 12) throw new Problem(503, 'ADMIN_PASSWORD in Vercel is too short. Use at least 12 characters, then redeploy.');
  return { username: (process.env.ADMIN_USERNAME || 'prakash').trim().toLowerCase(), password, token };
}

// Changing the password or the token signs everyone out
const sign = (text, { password, token }) => createHmac('sha256', hash(`${password}\n${token}`)).update(text).digest('hex');

function newCookie(config, remember) {
  const until = String(Date.now() + (remember ? DAYS : 1) * 864e5);
  return `${COOKIE}=${until}.${sign(until, config)}; Path=/;${remember ? ` Max-Age=${DAYS * 86400};` : ''} HttpOnly; Secure; SameSite=Strict`;
}

function signedIn(request, config) {
  const value = (request.headers.get('cookie') ?? '').split(/;\s*/)
    .find((c) => c.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1) ?? '';
  const [until, signature = ''] = value.split('.');
  return Number(until) > Date.now() && same(signature, sign(until, config));
}

/* ---------- GitHub ---------- */
async function github(path, token, options = {}) {
  const response = await fetch(API + path, {
    ...options,
    body: options.body && JSON.stringify(options.body),
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'Content-Type': 'application/json',
      'User-Agent': 'portfolio-admin',
    },
  });
  if (response.ok) return response.json();
  console.error('GitHub', response.status, options.method ?? 'GET', path);
  if (response.status === 401) throw new Problem(502, 'GitHub refused the token. It may have expired: make a new one and put it in Vercel.');
  if (response.status === 403 || response.status === 404) throw new Problem(502, 'The GitHub token has no access. It needs this repository, with Contents: Read and write.');
  const error = new Problem(502, `GitHub did not accept this (${response.status}). Try again in a minute.`);
  error.github = response.status;
  throw error;
}

const repo = `/repos/${OWNER}/${REPO}`;

// The texts, photos and projects of the home page
async function readSite(token, version = BRANCH) {
  const { data, errors } = await github('/graphql', token, {
    method: 'POST',
    body: {
      query: `query($owner: String!, $name: String!, $path: String!) {
        repository(owner: $owner, name: $name) { object(expression: $path) { ... on Blob { text } } }
      }`,
      variables: { owner: OWNER, name: REPO, path: `${version}:content/site.json` },
    },
  });
  if (errors || !data?.repository) throw new Problem(502, 'The GitHub token cannot read this repository.');
  try {
    return JSON.parse(data.repository.object.text);
  } catch {
    throw new Problem(502, 'content/site.json is missing or damaged in the repository.');
  }
}

async function readPosts(token) {
  const { data, errors } = await github('/graphql', token, {
    method: 'POST',
    body: {
      query: `query($owner: String!, $name: String!, $path: String!) {
        repository(owner: $owner, name: $name) {
          object(expression: $path) { ... on Tree { entries { name object { ... on Blob { text } } } } }
        }
      }`,
      variables: { owner: OWNER, name: REPO, path: `${BRANCH}:content/posts` },
    },
  });
  if (errors || !data?.repository) throw new Problem(502, 'The GitHub token cannot read this repository.');
  return (data.repository.object?.entries ?? [])
    .filter((file) => file.name.endsWith('.json'))
    .flatMap((file) => {
      try {
        return [{ ...JSON.parse(file.object.text), id: file.name.slice(0, -5) }];
      } catch {
        return []; // not a post
      }
    })
    .sort((a, b) => `${b.date ?? ''}${b.id}`.localeCompare(`${a.date ?? ''}${a.id}`));
}

// files: [{ path, text | base64 | remove }]. All of them go into one commit.
// change(site), if given, edits content/site.json in that same commit.
async function commit(files, message, token, change) {
  const tree = await Promise.all(files.map(async (file) => {
    const entry = { path: file.path, mode: '100644', type: 'blob' };
    if (file.remove) return { ...entry, sha: null };
    if (file.text !== undefined) return { ...entry, content: file.text };
    const blob = await github(`${repo}/git/blobs`, token, { method: 'POST', body: { content: file.base64, encoding: 'base64' } });
    return { ...entry, sha: blob.sha };
  }));

  for (let attempt = 1; ; attempt++) {
    const head = (await github(`${repo}/git/ref/heads/${BRANCH}`, token)).object.sha;
    const base = (await github(`${repo}/git/commits/${head}`, token)).tree.sha;
    const entries = [...tree];
    if (change) {
      const site = await readSite(token, head); // always the newest version, so nothing is lost
      change(site);
      entries.push({ path: 'content/site.json', mode: '100644', type: 'blob', content: `${JSON.stringify(site, null, 2)}\n` });
    }
    const newTree = await github(`${repo}/git/trees`, token, { method: 'POST', body: { base_tree: base, tree: entries } });
    const made = await github(`${repo}/git/commits`, token, { method: 'POST', body: { message, tree: newTree.sha, parents: [head] } });
    try {
      await github(`${repo}/git/refs/heads/${BRANCH}`, token, { method: 'PATCH', body: { sha: made.sha, force: false } });
      return;
    } catch (error) {
      // Someone else pushed at the same moment: build on top of their commit
      if (error.github !== 422 || attempt === 3) throw error;
    }
  }
}

/* ---------- Checks ---------- */
const line = (value, max) => String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const paragraph = (value, max) => String(value ?? '').replace(/\r/g, '').trim().slice(0, max);

// Returns a function that accepts a photo: a path or address stays as it is,
// a new one (a data: address) becomes a file in the same commit.
function photoStore(files, name) {
  return (value) => {
    const source = String(value ?? '');
    if (!source.startsWith('data:')) {
      if (source && !/^(\/assets\/[\w./-]+|https:\/\/[^\s"<>]+)$/.test(source)) throw new Problem(400, 'The photo is not valid.');
      return source;
    }
    const base64 = /^data:image\/jpeg;base64,([A-Za-z0-9+/]+=*)$/.exec(source)?.[1];
    if (!base64?.startsWith('/9j/')) throw new Problem(400, 'A photo could not be read. Use a JPG, PNG or WebP photo.');
    const path = `assets/${name}-${randomBytes(4).toString('hex')}.jpg`;
    files.push({ path, base64 });
    return `/${path}`;
  };
}

/* ---------- Posts ---------- */

function checkId(id) {
  if (!/^[\w-]{1,80}$/.test(id ?? '')) throw new Problem(400, 'Unknown post.');
  return id;
}

async function save(input, token) {
  const title = line(input.title, 200);
  if (!title) throw new Problem(400, 'Write a title.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date ?? '')) throw new Problem(400, 'Choose a date.');

  const nepal = new Date(Date.now() + 345 * 60e3).toISOString(); // Nepal time, UTC+5:45
  const id = input.id ? checkId(input.id)
    : `${input.date}-${nepal.slice(11, 19).replace(/:/g, '')}-${randomBytes(2).toString('hex')}`;
  const files = [];

  const store = photoStore(files, `blog/${id}`);
  const image = store(input.image);

  const body = String(input.body ?? '').replace(/src="(data:[^"]*)"/g, (_, source) => `src="${store(source)}"`);
  if (!input.draft && !body.replace(/<(?!img)[^>]*>|&nbsp;|\s/g, '')) throw new Problem(400, 'Write the post first.');

  const post = { title, date: input.date, note: line(input.note, 200), image, summary: line(input.summary, 400), body, draft: Boolean(input.draft) };
  files.push({ path: `content/posts/${id}.json`, text: `${JSON.stringify(post, null, 2)}\n` });
  await commit(files, `${input.id ? 'Update' : 'Add'} blog post: ${title}`, token);
  return { ...post, id };
}

/* ---------- Texts and photos ---------- */
const FIELDS = new Map(SECTIONS.flatMap(([, fields]) => fields.map(([key, label, kind]) => [key, { label, kind }])));
const REQUIRED = ['hero_name', 'email', 'site_title', 'portrait'];

// input holds only the fields that were changed
async function saveTexts(input, token) {
  const files = [];
  const text = {};
  for (const [key, value] of Object.entries(input)) {
    const field = FIELDS.get(key);
    if (!field) throw new Problem(400, 'Unknown field.');
    if (field.kind === 'photo') text[key] = photoStore(files, `site/${key}`)(value);
    else if (field.kind === 'text' || field.kind === 'film') text[key] = line(value, 200);
    else text[key] = paragraph(value, 5000);
    if (REQUIRED.includes(key) && !text[key]) throw new Problem(400, `“${field.label}” cannot be empty.`);
  }
  if (text.email !== undefined && !/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(text.email)) throw new Problem(400, 'The email address is not correct.');
  if (!Object.keys(text).length) throw new Problem(400, 'Nothing was changed.');
  await commit(files, 'Update site texts and photos', token, (site) => Object.assign(site.text, text));
  return text;
}

/* ---------- Projects ---------- */
function youtube(value) {
  const link = line(value, 500);
  if (!link) return { video: '', playlist: '' };
  let url;
  try { url = new URL(/^https?:/i.test(link) ? link : `https://${link}`); } catch { /* handled below */ }
  const host = url?.hostname.replace(/^(www|m|music)\./, '');
  let video = '';
  if (host === 'youtu.be') video = url.pathname.slice(1).split('/')[0];
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') video = url.searchParams.get('v') ?? /^\/(?:shorts|embed|live)\/([^/]+)/.exec(url.pathname)?.[1] ?? '';
  if (!/^[\w-]{11}$/.test(video)) throw new Problem(400, 'This is not a YouTube video link. Open the video on YouTube and copy its link.');
  const playlist = url.searchParams.get('list') ?? '';
  return { video, playlist: /^PL[\w-]{10,60}$/.test(playlist) ? playlist : '' };
}

async function saveProject(input, token) {
  const title = line(input.title, 200);
  if (!title) throw new Problem(400, 'Write a title.');
  if (!Object.hasOwn(TYPES, input.type ?? '')) throw new Problem(400, 'Choose a category.');
  const link = line(input.link, 500);
  if (link && !/^https?:\/\/[^\s"<>]+$/i.test(link)) throw new Problem(400, 'The story link must start with https://');
  const { video, playlist } = youtube(input.youtube);
  if (!video && !link) throw new Problem(400, 'Add a YouTube link or a story link.');

  const id = input.id ? checkId(input.id) : `p-${randomBytes(4).toString('hex')}`;
  const files = [];
  const image = photoStore(files, `site/${id}`)(input.image);
  if (!image && !video) throw new Problem(400, 'Choose a photo.');
  const project = {
    id, title, type: input.type, label: line(input.label, 60), image, video, playlist, link,
    subtitle: line(input.subtitle, 200), category: line(input.category, 200),
    description: paragraph(input.description, 3000), hidden: Boolean(input.hidden),
  };
  await commit(files, `${input.id ? 'Update' : 'Add'} project: ${title}`, token, ({ projects }) => {
    const at = projects.findIndex((p) => p.id === id);
    if (at >= 0) projects[at] = project;
    else if (input.id) throw new Problem(404, 'This project was already deleted.');
    else projects.unshift(project); // a new one comes first
  });
  return project;
}

/* ---------- Requests ---------- */
async function handle(request) {
  if (request.method !== 'POST') throw new Problem(405, 'Not allowed.');
  // Only this site's own page may call this
  const origin = request.headers.get('origin');
  if (!origin || new URL(origin).host !== request.headers.get('host')
    || !request.headers.get('content-type')?.startsWith('application/json')) throw new Problem(403, 'Not allowed.');

  const config = settings();
  const input = await request.json().catch(() => null);
  if (!input || typeof input !== 'object') throw new Problem(400, 'Not a valid request.');

  if (input.action === 'login') {
    const nameOk = same(String(input.username ?? '').trim().toLowerCase(), config.username);
    const passwordOk = same(String(input.password ?? ''), config.password);
    if (!nameOk || !passwordOk) {
      await new Promise((resolve) => setTimeout(resolve, 1500)); // slows down guessing
      throw new Problem(401, 'The username or password is not correct.');
    }
    return json({ ok: true }, 200, { 'Set-Cookie': newCookie(config, input.remember === true) });
  }
  if (input.action === 'logout') {
    return json({ ok: true }, 200, { 'Set-Cookie': `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict` });
  }

  if (!signedIn(request, config)) throw new Problem(401, 'Please log in.');

  if (input.action === 'list') {
    const [posts, site] = await Promise.all([readPosts(config.token), readSite(config.token)]);
    return json({ posts, site, sections: SECTIONS, types: TYPES });
  }
  if (input.action === 'saveTexts') return json({ text: await saveTexts(input.text ?? {}, config.token) });
  if (input.action === 'saveProject') return json({ project: await saveProject(input.project ?? {}, config.token) });
  if (input.action === 'deleteProject') {
    const id = checkId(input.id);
    await commit([], `Delete project ${id}`, config.token, (site) => { site.projects = site.projects.filter((p) => p.id !== id); });
    return json({ ok: true });
  }
  if (input.action === 'orderProjects') {
    const ids = Array.isArray(input.ids) ? input.ids : [];
    const place = (p) => (ids.includes(p.id) ? ids.indexOf(p.id) : -1);
    await commit([], 'Change the order of projects', config.token, (site) => { site.projects.sort((a, b) => place(a) - place(b)); });
    return json({ ok: true });
  }
  if (input.action === 'save') return json({ post: await save(input.post ?? {}, config.token) });
  if (input.action === 'delete') {
    await commit([{ path: `content/posts/${checkId(input.id)}.json`, remove: true }], `Delete blog post ${input.id}`, config.token);
    return json({ ok: true });
  }
  throw new Problem(400, 'Unknown action.');
}

export default {
  async fetch(request) {
    try {
      return await handle(request);
    } catch (error) {
      if (error instanceof Problem) return json({ error: error.message }, error.status);
      console.error(error);
      return json({ error: 'Something went wrong. Try again.' }, 500);
    }
  },
};
