/* =========================================================
   Site builder. Vercel runs this by itself after every save.
   To run it on your computer:  node build-blog.mjs

   Reads   content/site.json      (texts, photos and projects, edited at /admin)
           content/posts/*.json   (blog posts, edited at /admin)
   Writes  index.html             (elements with data-edit / data-photo, the
                                   project cards, and the blog cards)
           blog/*.html            (one page for each post)
   So: change those texts at /admin or in content/site.json, not in index.html.
   Everything else in index.html can be edited by hand as before.
   ========================================================= */
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const POSTS = path.join(ROOT, 'content', 'posts');
const BLOG = path.join(ROOT, 'blog');
const INDEX = path.join(ROOT, 'index.html');
const { text: TEXT, projects: PROJECTS } = JSON.parse(await readFile(path.join(ROOT, 'content', 'site.json'), 'utf8'));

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
    : SITE + encodeURI(post.image || TEXT.portrait);
  const body = String(post.body ?? '')
    .replace(/(\s(?:src|href)=")\/(?!\/)/g, '$1../')
    .replace(/ (?=[।?!])/g, '\u00a0'); // keep "।" on the same line as the word before it

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} — ${escapeHtml(TEXT.hero_name)}</title>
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
  <p class="post-meta">${escapeHtml(TEXT.hero_name)}${showDate(post.date) ? ` · ${showDate(post.date)}` : ''}</p>
 </header>
${post.image ? ` <img class="post-cover" src="${escapeHtml(localPath(post.image, '../'))}" alt="">\n` : ''} <div class="post-body">
${body}
 </div>
${post.note ? ` <p class="post-note">${escapeHtml(post.note)}</p>\n` : ''}</article>
<p class="post-back"><a href="../#blog">← All posts</a></p>
</main>
</body></html>
`;
}

/* ---------- Texts and photos of the home page ---------- */
const lines = (value) => String(value ?? '').split('\n').map((l) => l.trim()).filter(Boolean);
const pair = (line) => {
  const [first, ...rest] = line.split('|');
  return [escapeHtml(first.trim()), escapeHtml(rest.join('|').trim())];
};

// These are more than plain text
const SPECIAL = {
  hero_name_split: () => escapeHtml(TEXT.hero_name).replace(/ (\S+)$/, ' <span>$1</span>'),
  services: () => lines(TEXT.services).map(pair).map(([name, about], i) => `
      <details${i ? '' : ' open'}>
        <summary><span class="svc">${name}</span><span class="toggle"></span></summary>
        <p>${about}</p>
      </details>`).join('') + '\n     ',
  software: () => lines(TEXT.software).map(pair).map(([short, name]) => `
     <span><b class="sw ${short.toLowerCase().replace(/[^a-z]/g, '')}">${short}</b>${name}</span>`).join('') + '\n    ',
  // the last line is underlined
  side_note: () => lines(TEXT.side_note).map((l, i, all) => (i === all.length - 1 ? `<u>${escapeHtml(l)}</u>` : escapeHtml(l))).join('<br>'),
  training: () => lines(TEXT.training).map((l) => `
     <li>${escapeHtml(l)}</li>`).join('') + '\n    ',
};

function fillTexts(html) {
  return html
    .replace(/(<(\w+)\b[^>]*\bdata-edit="(\w+)"[^>]*>)[\s\S]*?(<\/\2>)/g, (whole, open, tag, key, close) => {
      if (SPECIAL[key]) return open + SPECIAL[key]() + close;
      if (TEXT[key] === undefined) return whole;
      const start = key === 'email' ? open.replace(/href="[^"]*"/, () => `href="mailto:${escapeHtml(TEXT.email)}"`) : open;
      return start + escapeHtml(TEXT[key]).replace(/\n/g, '<br>') + close;
    })
    .replace(/<img src="[^"]*" data-photo="(\w+)"/g, (whole, key) => (TEXT[key]
      ? `<img src="${escapeHtml(localPath(TEXT[key], ''))}" data-photo="${key}"` : whole))
    .replace(/<title>[^<]*<\/title>/, () => `<title>${escapeHtml(TEXT.site_title)}</title>`)
    .replace(/(<meta (?:name="description"|property="og:description") content=")[^"]*/g, (_, start) => start + escapeHtml(TEXT.share_text))
    .replace(/(<meta property="og:title" content=")[^"]*/, (_, start) => start + escapeHtml(TEXT.site_title))
    .replace(/(<meta property="og:image" content=")[^"]*/, (_, start) => start + escapeHtml(/^https?:/.test(TEXT.portrait) ? TEXT.portrait : SITE + encodeURI(TEXT.portrait)));
}

/* ---------- Projects ---------- */
const TILTS = [-1.6, 1.2, -0.8, 1.8, -1.2, 0.9, -1.8, 1.4, -0.6, 1.1];
const NEW_TAB = 'target="_blank" rel="noopener noreferrer"';

function projectCard(p, i) {
  const title = escapeHtml(p.title);
  const link = escapeHtml(p.link);
  const source = p.image ? localPath(p.image, '') : p.video && `https://i.ytimg.com/vi/${p.video}/hqdefault.jpg`;
  const [open, close] = p.video
    ? [`<button class="poster video-poster" data-project="${escapeHtml(p.id)}" aria-label="Watch ${p.playlist ? 'series' : 'film'}: ${title}">`, 'button']
    : p.link ? [`<a class="poster photo-poster" href="${link}" ${NEW_TAB} aria-label="${title}">`, 'a'] : ['<div class="poster photo-poster">', 'div'];
  return `<article class="project reveal${p.playlist ? ' series-project' : ''}" data-type="${escapeHtml(p.type)}" style="--r:${TILTS[i % 10]}deg">
  <span class="pin" data-pin="${i + 1}" aria-hidden="true"></span>
  ${open}
    <div class="media-back">${source ? `<img src="${escapeHtml(source)}" alt="" loading="lazy">` : ''}</div>${p.label ? `
    <span class="project-label">${escapeHtml(p.label)}</span>` : ''}${p.video ? `
    <span class="play-circle" aria-hidden="true">▶</span>` : ''}
  </${close}>
  <div class="project-info">
    <div><h3>${title}</h3>${p.subtitle ? `<p>${escapeHtml(p.subtitle)}</p>` : ''}</div>${!p.video && p.link ? `
    <a class="text-button" href="${link}" ${NEW_TAB} aria-label="Read story: ${title}">Read story</a>` : ''}
  </div>
</article>`;
}

function fillProjects(html) {
  const shown = PROJECTS.filter((p) => !p.hidden);
  const videos = shown.filter((p) => p.video);
  const film = videos.find((p) => p.id === TEXT.film) ?? videos[0];
  const popup = Object.fromEntries(videos.map(({ id, title, category, video, playlist, description }) => [id, { title, category, video, playlist, description }]));
  const area = /(<!-- PROJECTS:START[^>]*-->)[\s\S]*?(<!-- PROJECTS:END -->)/;
  if (!area.test(html)) throw new Error('index.html has no PROJECTS:START / PROJECTS:END markers');
  return html
    .replace(area, (_, start, end) => `${start}\n${shown.map(projectCard).join('\n')}\n${end}`)
    .replace(/(<button class="hero-media" data-film )[^>]*>/, (_, start) => `${start}data-project="${escapeHtml(film?.id)}" aria-label="Watch ${escapeHtml(film?.title)}">`)
    .replace(/(<script type="application\/json" id="project-data">)[\s\S]*?(<\/script>)/, (_, start, end) => start + JSON.stringify(popup).replace(/</g, '\\u003c') + end);
}

const posts = await readPosts();
const index = await readFile(INDEX, 'utf8');

const markers = /(<!-- BLOG:START[^>]*-->)[\s\S]*?(<!-- BLOG:END -->)/;
if (!markers.test(index)) throw new Error('index.html has no BLOG:START / BLOG:END markers');
const cards = posts.map(card).join('\n');
const newIndex = fillProjects(fillTexts(index)).replace(markers, (_, start, end) => `${start}\n${cards}${cards ? '\n' : ''}${end}`);
const cssVersion = /css\/style\.css(\?v=\d+)/.exec(index)?.[1] ?? '';

// blog/ holds only generated pages, so start clean (removes deleted posts)
await rm(BLOG, { recursive: true, force: true });
if (posts.length) await mkdir(BLOG, { recursive: true });
for (const post of posts) {
  await writeFile(path.join(BLOG, `${post.slug}.html`), page(post, cssVersion));
}
if (newIndex !== index) await writeFile(INDEX, newIndex);

console.log(`Built: ${PROJECTS.length} project(s), ${posts.length} post(s).`);
