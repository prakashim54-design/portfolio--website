/* =========================================================
   Blog admin (server side). Runs on Vercel at /api/admin.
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
async function commit(files, message, token) {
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
    const newTree = await github(`${repo}/git/trees`, token, { method: 'POST', body: { base_tree: base, tree } });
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

/* ---------- Posts ---------- */
const line = (value, max) => String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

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

  // A new photo arrives as a data: address. Store it as a file and return its path.
  const store = (source) => {
    const base64 = /^data:image\/jpeg;base64,([A-Za-z0-9+/]+=*)$/.exec(source)?.[1];
    if (!base64?.startsWith('/9j/')) throw new Problem(400, 'A photo could not be read. Use a JPG, PNG or WebP photo.');
    const path = `assets/blog/${id}-${randomBytes(4).toString('hex')}.jpg`;
    files.push({ path, base64 });
    return `/${path}`;
  };

  let image = String(input.image ?? '');
  if (image.startsWith('data:')) image = store(image);
  else if (image && !/^(\/assets\/[\w./-]+|https:\/\/[^\s"<>]+)$/.test(image)) throw new Problem(400, 'The main photo is not valid.');

  const body = String(input.body ?? '').replace(/src="(data:[^"]*)"/g, (_, source) => `src="${store(source)}"`);
  if (!input.draft && !body.replace(/<(?!img)[^>]*>|&nbsp;|\s/g, '')) throw new Problem(400, 'Write the post first.');

  const post = { title, date: input.date, note: line(input.note, 200), image, summary: line(input.summary, 400), body, draft: Boolean(input.draft) };
  files.push({ path: `content/posts/${id}.json`, text: `${JSON.stringify(post, null, 2)}\n` });
  await commit(files, `${input.id ? 'Update' : 'Add'} blog post: ${title}`, token);
  return { ...post, id };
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

  if (input.action === 'list') return json({ posts: await readPosts(config.token) });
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
