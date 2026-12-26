/* =========================================================
   Blog builder. Vercel runs this by itself after every save.
   To run it on your computer:  node build-blog.mjs

   Reads   content/posts/*.json   (written by Pages CMS)
   Writes  blog/*.html            (one page for each post)
           index.html             (cards between BLOG:START and BLOG:END)
   Do not edit the files in blog/ by hand: they are made again each time.
   ========================================================= */
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const POSTS = path.join(ROOT, 'content', 'posts');
const BLOG = path.join(ROOT, 'blog');
const INDEX = path.join(ROOT, 'index.html');

// Full site address, needed for link previews. Vercel fills this in.
const SITE = `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL || 'portfolio-website-jet-sigma-61.vercel.app'}`;

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
  'August', 'September', 'October', 'November', 'December'];

const escapeHtml = (text) => String(text ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function showDate(value) {
  const [, y, m, d] = /^(\d{4})-(\d{2})-(\d{2})/.exec(value ?? '') ?? [];
  return y ? `${Number(d)} ${MONTHS[m - 1]} ${y}` : '';
}

// "/assets/x.jpg" -> "assets/x.jpg" (home page) or "../assets/x.jpg" (post page)
const localPath = (src, prefix) => (src?.startsWith('/') ? prefix + src.slice(1) : src ?? '');

async function readPosts() {
  let files = [];
  try {
    files = (await readdir(POSTS)).filter((f) => f.endsWith('.json'));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }

  const posts = [];
  for (const file of files) {
    let post;
    try {
      post = JSON.parse(await readFile(path.join(POSTS, file), 'utf8'));
    } catch (error) {
      throw new Error(`content/posts/${file} is not valid JSON: ${error.message}`);
    }
    if (post.draft || !post.title) continue;
    posts.push({ ...post, slug: path.basename(file, '.json').replace(/[^\w-]+/g, '-') });
  }

  // Newest first
  return posts.sort((a, b) => `${b.date ?? ''}${b.slug}`.localeCompare(`${a.date ?? ''}${a.slug}`));
}

function card(post, i) {
  const url = `blog/${post.slug}.html`;
  const title = escapeHtml(post.title);
  const tilt = [-1.2, 1, -0.7, 1.4][i % 4];
  const image = post.image
    ? `<img src="${escapeHtml(localPath(post.image, ''))}" alt="" loading="lazy">`
    : '';
  return `<article class="project reveal blog-card" data-type="blog" style="--r:${tilt}deg">
  <span class="pin" data-pin="blog-${i + 1}" aria-hidden="true"></span>
  <a class="poster photo-poster" href="${url}" aria-label="${title}">
    <div class="media-back">${image}</div>
    <span class="project-label">Blog${post.date ? ` / ${escapeHtml(post.date.slice(0, 4))}` : ''}</span>
  </a>
  <div class="project-info">
    <div><h3>${title}</h3>${post.summary ? `<p>${escapeHtml(post.summary)}</p>` : ''}</div>
    <a class="text-button" href="${url}" aria-label="Read: ${title}">Read</a>
  </div>
</article>`;
}

function page(post, cssVersion) {
  const title = escapeHtml(post.title);
  const summary = escapeHtml(post.summary);
  const cover = /^https?:/.test(post.image ?? '')
    ? post.image
    : SITE + encodeURI(post.image || '/assets/portrait-full.jpg');
  const body = String(post.body ?? '')
    .replace(/(\s(?:src|href)=")\/(?!\/)/g, '$1../')
    .replace(/ (?=[।?!])/g, '\u00a0'); // keep "।" on the same line as the word before it

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} — Prakash BC</title>
<meta name="description" content="${summary}">
<meta name="theme-color" content="#161616">
<meta property="og:type" content="article">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${summary}">
<meta property="og:image" content="${escapeHtml(cover)}">
<meta property="og:url" content="${SITE}/blog/${post.slug}.html">
<meta name="twitter:card" content="summary_large_image">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Caveat:wght@500;700&family=Montserrat:wght@600&family=Mukta:wght@400;700&family=Oswald:wght@700&family=Special+Elite&display=swap">
<link rel="stylesheet" href="../css/style.css${cssVersion}">
</head>
<body id="top">
<a class="skip" href="#post">Skip to post</a>
<nav class="filters" aria-label="Main menu">
  <a class="menu-item" href="../">Home</a>
  <a class="menu-item active" href="../#blog">Blog</a>
  <a class="menu-item" href="../#work">Work</a>
  <a class="menu-item" href="../#about">About me</a>
</nav>
<main class="post-wrap">
<article id="post" class="post-paper">
 <span class="pin" aria-hidden="true"></span>
 <header>
  <h1>${title}</h1>
  <p class="post-meta">Prakash BC${showDate(post.date) ? ` · ${showDate(post.date)}` : ''}</p>
${post.note ? `  <p class="post-note">${escapeHtml(post.note)}</p>\n` : ''} </header>
${post.image ? ` <img class="post-cover" src="${escapeHtml(localPath(post.image, '../'))}" alt="">\n` : ''} <div class="post-body">
${body}
 </div>
</article>
<p class="post-back"><a href="../#blog">← All posts</a></p>
</main>
</body></html>
`;
}

const posts = await readPosts();
const index = await readFile(INDEX, 'utf8');

const markers = /(<!-- BLOG:START[^>]*-->)[\s\S]*?(<!-- BLOG:END -->)/;
if (!markers.test(index)) throw new Error('index.html has no BLOG:START / BLOG:END markers');
const cards = posts.map(card).join('\n');
const newIndex = index.replace(markers, (_, start, end) => `${start}\n${cards}${cards ? '\n' : ''}${end}`);
const cssVersion = /css\/style\.css(\?v=\d+)/.exec(index)?.[1] ?? '';

// blog/ holds only generated pages, so start clean (removes deleted posts)
await rm(BLOG, { recursive: true, force: true });
if (posts.length) await mkdir(BLOG, { recursive: true });
for (const post of posts) {
  await writeFile(path.join(BLOG, `${post.slug}.html`), page(post, cssVersion));
}
if (newIndex !== index) await writeFile(INDEX, newIndex);

console.log(`Blog: ${posts.length} post(s) built.`);
