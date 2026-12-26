/* Site admin page: blog posts, projects, and the texts and photos of the home page. The server side is api/admin.mjs. */
const $ = (selector) => document.querySelector(selector);
const loginForm = $('#login');
const loginView = $('#login-view');
const listView = $('#list');
const editForm = $('#edit');
const projectList = $('#projects');
const projectForm = $('#project');
const textForm = $('#texts');
const body = $('#body');
const cover = $('#cover');
const message = $('#message');

const MAX_REQUEST = 4_300_000; // Vercel accepts 4.5 MB for one save
let posts = [];
let site = { text: {}, projects: [] };
let sections = [];
let current = null;  // the post or project being edited
let image = '';      // main photo: a path, or a data: address for a new one
let changed = false;

/* ---------- Small helpers ---------- */
function say(text, bad = false) {
  message.textContent = text;
  message.classList.toggle('bad', bad);
  message.hidden = !text;
}

function show(view) {
  for (const v of [loginView, listView, editForm, projectList, projectForm, textForm]) v.hidden = v !== view;
  $('#tabs').hidden = view === loginView;
  const tab = { list: 'posts', edit: 'posts', projects: 'projects', project: 'projects', texts: 'texts' }[view.id];
  document.querySelectorAll('[data-tab]').forEach((b) => b.setAttribute('aria-current', String(b.dataset.tab === tab)));
  $('.top').hidden = view === loginView;
  $('#logout').hidden = view === loginView;
  scrollTo(0, 0);
}

async function api(action, data = {}) {
  const payload = JSON.stringify({ action, ...data });
  if (new Blob([payload]).size > MAX_REQUEST) throw new Error('Too many photos for one save. Remove one or two photos, save, then add the rest.');
  let response;
  try {
    response = await fetch('/api/admin', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: payload });
  } catch {
    throw new Error('No connection. Check the internet and try again.');
  }
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(result.error || `The server did not answer correctly (${response.status}).`);
    error.status = response.status;
    throw error;
  }
  return result;
}

// Runs a task with the buttons switched off, and shows any error
async function busy(task) {
  const buttons = [...document.querySelectorAll('button')].filter((b) => !b.disabled);
  buttons.forEach((b) => { b.disabled = true; });
  try {
    await task();
  } catch (error) {
    if (error.status === 401 && (changed || !editForm.hidden)) {
      // Keep the text on the screen: logging in from another tab is enough
      say('Your login has ended. Open /admin in a new tab, log in there, then come back and save again.', true);
    } else {
      if (error.status === 401) show(loginView);
      say(error.message, true);
    }
  } finally {
    buttons.forEach((b) => { b.disabled = false; });
  }
}

/* ---------- Photos: made smaller before upload ---------- */
async function readPhoto(file) {
  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error('This photo cannot be opened. Use JPG, PNG or WebP (iPhone HEIC photos do not work in every browser).');
  }
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext('2d');
  context.fillStyle = '#fff'; // PNG transparency becomes white
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.82);
}

function setCover(source) {
  image = source || '';
  cover.hidden = !image;
  if (image) cover.src = image;
  else cover.removeAttribute('src');
  $('#cover-remove').hidden = !image;
}

/* ---------- Text: keep only simple formatting ---------- */
const KEEP = new Set(['P', 'H2', 'H3', 'STRONG', 'EM', 'BLOCKQUOTE', 'UL', 'OL', 'LI', 'A', 'BR', 'HR', 'IMG']);
const RENAME = { B: 'STRONG', I: 'EM', DIV: 'P', H1: 'H2' };
const BLOCK = /^(P|H2|H3|BLOCKQUOTE|UL|OL|HR)$/;

function cleanNode(node, out) {
  for (const child of node.childNodes) {
    if (child.nodeType === Node.TEXT_NODE) { out.append(child.data.replace(/\u00a0/g, ' ')); continue; }
    if (child.nodeType !== Node.ELEMENT_NODE || /^(SCRIPT|STYLE)$/.test(child.tagName)) continue;
    let tag = RENAME[child.tagName] ?? child.tagName;
    // A <div> around other blocks is only a wrapper
    if (tag === 'P' && [...child.children].some((c) => BLOCK.test(RENAME[c.tagName] ?? c.tagName))) tag = '';
    if (!KEEP.has(tag)) { cleanNode(child, out); continue; }
    const copy = document.createElement(tag);
    if (tag === 'A') {
      const href = child.getAttribute('href') ?? '';
      if (/^(https?:|mailto:|\/)/i.test(href)) copy.setAttribute('href', href);
    }
    if (tag === 'IMG') {
      const src = child.getAttribute('src') ?? '';
      if (!/^(data:image\/jpeg|\/assets\/|https:)/.test(src)) continue;
      copy.setAttribute('src', src);
      copy.setAttribute('alt', child.getAttribute('alt') ?? '');
    }
    cleanNode(child, copy);
    out.append(copy);
  }
}

function cleanBody() {
  const clean = document.createElement('div');
  cleanNode(body, clean);
  // Loose text goes into paragraphs
  const result = document.createElement('div');
  let paragraph = null;
  for (const node of [...clean.childNodes]) {
    if (node.nodeType === Node.ELEMENT_NODE && BLOCK.test(node.tagName)) { paragraph = null; result.append(node); continue; }
    if (!paragraph) { paragraph = document.createElement('p'); result.append(paragraph); }
    paragraph.append(node);
  }
  return [...result.children]
    .filter((el) => el.tagName === 'HR' || el.textContent.trim() || el.querySelector('img'))
    .map((el) => el.outerHTML).join('\n');
}

const escapeHtml = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/* ---------- Screens ---------- */
function drawList() {
  const items = posts.map((post) => {
    const button = document.createElement('button');
    button.type = 'button';
    if (post.image) {
      const img = document.createElement('img');
      img.src = post.image;
      img.alt = '';
      img.onerror = () => img.remove(); // a new photo is on the site after 1-2 minutes
      button.append(img);
    }
    const text = document.createElement('span');
    const info = document.createElement('small');
    info.textContent = post.date + (post.draft ? ' · Draft' : '');
    text.append(post.title, info);
    button.append(text);
    button.addEventListener('click', () => openPost(post));
    const li = document.createElement('li');
    li.append(button);
    return li;
  });
  if (!items.length) {
    const li = document.createElement('li');
    li.textContent = 'No posts yet.';
    items.push(li);
  }
  $('#posts').replaceChildren(...items);
}

async function loadList() {
  const data = await api('list');
  ({ posts, site, sections } = data);
  projectForm.type.replaceChildren(...Object.entries(data.types).map(([value, name]) => new Option(name, value)));
  drawList();
  drawProjects();
  show(listView);
}

function openPost(post) {
  current = post;
  const today = new Date();
  today.setMinutes(today.getMinutes() - today.getTimezoneOffset());
  editForm.reset();
  editForm.title.value = post?.title ?? '';
  editForm.date.value = post?.date ?? today.toISOString().slice(0, 10);
  editForm.summary.value = post?.summary ?? '';
  editForm.note.value = post?.note ?? '';
  setCover(post?.image);
  // Parsed without running anything, then only simple formatting is kept
  const parsed = new DOMParser().parseFromString(post?.body || '<p><br></p>', 'text/html').body;
  body.replaceChildren();
  cleanNode(parsed, body);
  $('#delete').hidden = !post;
  changed = false;
  say('');
  show(editForm);
}

/* ---------- Events ---------- */
function showPassword(on) {
  loginForm.password.type = on ? 'text' : 'password';
  $('#eye').setAttribute('aria-pressed', String(on));
  $('#eye').setAttribute('aria-label', on ? 'Hide password' : 'Show password');
}
$('#eye').addEventListener('click', () => showPassword(loginForm.password.type === 'password'));

loginForm.addEventListener('submit', (event) => {
  event.preventDefault();
  busy(async () => {
    await api('login', {
      username: loginForm.username.value,
      password: loginForm.password.value,
      remember: loginForm.remember.checked,
    });
    loginForm.reset();
    showPassword(false);
    say('');
    await loadList();
  });
});

$('#logout').addEventListener('click', () => {
  if (changed && !confirm('Leave without saving?')) return;
  changed = false;
  busy(async () => { await api('logout'); posts = []; site = { text: {}, projects: [] }; drawList(); drawProjects(); $('#fields').replaceChildren(); say(''); show(loginView); });
});

$('#new').addEventListener('click', () => openPost(null));

// Goes to another screen, but asks first when something is not saved
function leaveTo(open) {
  if (changed && !confirm('Leave without saving?')) return;
  changed = false;
  say('');
  open();
}
$('#back').addEventListener('click', () => leaveTo(() => show(listView)));
$('[data-back]').addEventListener('click', () => leaveTo(() => show(projectList)));

const TABS = { posts: () => show(listView), projects: () => { drawProjects(); show(projectList); }, texts: () => openTexts() };
document.querySelectorAll('[data-tab]').forEach((button) => {
  button.addEventListener('click', () => leaveTo(TABS[button.dataset.tab]));
});

for (const form of [editForm, projectForm, textForm]) form.addEventListener('input', () => { changed = true; });
window.addEventListener('beforeunload', (event) => { if (changed) event.preventDefault(); });

editForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const draft = event.submitter?.value === 'draft';
  busy(async () => {
    say('Saving…');
    const { post } = await api('save', {
      post: {
        id: current?.id,
        title: editForm.title.value,
        date: editForm.date.value,
        summary: editForm.summary.value,
        note: editForm.note.value,
        image,
        body: cleanBody(),
        draft,
      },
    });
    changed = false;
    posts = [post, ...posts.filter((p) => p.id !== post.id)]
      .sort((a, b) => `${b.date}${b.id}`.localeCompare(`${a.date}${a.id}`));
    drawList();
    show(listView);
    say(draft ? 'Draft saved. It is not shown on the site.' : 'Published. It will be on the site in 1–2 minutes.');
  });
});

$('#delete').addEventListener('click', () => {
  if (!confirm(`Delete “${current.title}” from the site?`)) return;
  busy(async () => {
    await api('delete', { id: current.id });
    changed = false;
    posts = posts.filter((p) => p.id !== current.id);
    drawList();
    show(listView);
    say('Deleted. It will leave the site in 1–2 minutes.');
  });
});

$('#cover-file').addEventListener('change', (event) => {
  const [file] = event.target.files;
  event.target.value = '';
  if (file) busy(async () => { setCover(await readPhoto(file)); changed = true; say(''); });
});
$('#cover-remove').addEventListener('click', () => { setCover(''); changed = true; });

/* Writing area */
document.execCommand('defaultParagraphSeparator', false, 'p');

document.querySelectorAll('.tools button').forEach((button) => {
  button.addEventListener('mousedown', (event) => event.preventDefault()); // keep the selected text
  button.addEventListener('click', () => {
    body.focus();
    if (button.dataset.do) document.execCommand(button.dataset.do);
    if (button.dataset.block) document.execCommand('formatBlock', false, button.dataset.block);
  });
});

$('#link').addEventListener('click', () => {
  if (getSelection().isCollapsed) { say('Select the words first, then press Link.', true); return; }
  const url = prompt('Link address', 'https://');
  if (/^(https?:\/\/|mailto:)./i.test(url ?? '')) document.execCommand('createLink', false, url);
});

// Where the cursor was, so that a photo goes to the right place
let cursor = null;
document.addEventListener('selectionchange', () => {
  const selection = getSelection();
  if (selection.rangeCount && body.contains(selection.anchorNode)) cursor = selection.getRangeAt(0).cloneRange();
});

function insertPhoto(source) {
  const img = document.createElement('img');
  img.src = source;
  img.alt = '';
  const holder = document.createElement('p');
  holder.append(img);
  let block = cursor && body.contains(cursor.startContainer) ? cursor.startContainer : null;
  while (block && block !== body && block.parentNode !== body) block = block.parentNode;
  if (block && block !== body) block.after(holder);
  else body.append(holder);
  if (!holder.nextSibling) {
    const next = document.createElement('p');
    next.append(document.createElement('br'));
    holder.after(next);
  }
  changed = true;
}

$('#body-file').addEventListener('change', (event) => {
  const [file] = event.target.files;
  event.target.value = '';
  if (file) busy(async () => { insertPhoto(await readPhoto(file)); say(''); });
});

// Pasted text comes in clean; an empty line, or a new line, starts a new paragraph
body.addEventListener('paste', (event) => {
  event.preventDefault();
  const text = event.clipboardData.getData('text/plain').replace(/\r/g, '');
  const lines = text.split(/\n+/).map((l) => l.trim()).filter(Boolean);
  if (lines.length > 1) document.execCommand('insertHTML', false, lines.map((l) => `<p>${escapeHtml(l)}</p>`).join(''));
  else document.execCommand('insertText', false, text.trim() ? text.replace(/\n/g, ' ') : '');
  changed = true;
});
body.addEventListener('drop', (event) => event.preventDefault());

/* ---------- Projects ---------- */
let order = []; // project ids as shown on the screen

function drawProjects(ids = site.projects.map((p) => p.id)) {
  order = ids;
  const saved = site.projects.map((p) => p.id);
  $('#save-order').hidden = order.join() === saved.join();
  $('#project-list').replaceChildren(...order.map((id, i) => {
    const project = site.projects.find((p) => p.id === id);
    const li = document.createElement('li');
    li.className = 'movable';
    const open = document.createElement('button');
    open.type = 'button';
    const img = document.createElement('img');
    img.alt = '';
    img.onerror = () => img.remove();
    img.src = project.image || `https://i.ytimg.com/vi/${project.video}/hqdefault.jpg`;
    const text = document.createElement('span');
    const info = document.createElement('small');
    const type = [...projectForm.type.options].find((o) => o.value === project.type)?.text ?? project.type;
    info.textContent = type + (project.hidden ? ' · Hidden' : '');
    text.append(project.title, info);
    open.append(img, text);
    open.addEventListener('click', () => leaveTo(() => openProject(project)));
    li.append(open);
    for (const [step, sign, name] of [[-1, '↑', 'up'], [1, '↓', 'down']]) {
      const move = document.createElement('button');
      move.type = 'button';
      move.className = 'move';
      move.textContent = sign;
      move.setAttribute('aria-label', `Move ${project.title} ${name}`);
      move.disabled = !order[i + step];
      move.addEventListener('click', () => {
        const next = [...order];
        [next[i], next[i + step]] = [next[i + step], next[i]];
        changed = true;
        drawProjects(next);
        const row = $('#project-list').children[i + step];
        (row.querySelectorAll('.move')[step < 0 ? 0 : 1].disabled ? row.firstChild : row.querySelectorAll('.move')[step < 0 ? 0 : 1]).focus();
      });
      li.append(move);
    }
    return li;
  }));
  if (order.join() === saved.join() && !projectList.hidden) changed = false;
}

$('#save-order').addEventListener('click', () => {
  busy(async () => {
    say('Saving…');
    await api('orderProjects', { ids: order });
    site.projects.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
    changed = false;
    say('Order saved. It will be on the site in 1–2 minutes.');
  }).then(() => drawProjects(order));
});

// A photo with a "Choose photo" button. value() is a path, or a data: address for a new photo
function photoField(source, removable) {
  const box = document.createElement('div');
  box.className = 'photo';
  const img = document.createElement('img');
  img.alt = '';
  img.onerror = () => { img.hidden = true; };
  img.onload = () => { img.hidden = false; };
  const choose = document.createElement('label');
  choose.className = 'button';
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'image/*';
  choose.append('Choose photo', input);
  const remove = document.createElement('button');
  remove.type = 'button';
  remove.className = 'link';
  remove.textContent = 'Remove';
  const row = document.createElement('div');
  row.className = 'row left';
  row.append(choose, remove);
  box.append(img, row);
  let value;
  const set = (next) => {
    value = next || '';
    img.hidden = !value;
    if (value) img.src = value; else img.removeAttribute('src');
    remove.hidden = !removable || !value;
  };
  set(source);
  input.addEventListener('change', () => {
    const [file] = input.files;
    input.value = '';
    if (file) busy(async () => { set(await readPhoto(file)); changed = true; say(''); });
  });
  remove.addEventListener('click', () => { set(''); changed = true; });
  return { box, value: () => value };
}

let projectPhoto;
function openProject(project) {
  current = project;
  projectForm.reset();
  for (const name of ['title', 'link', 'label', 'subtitle', 'category', 'description']) projectForm.elements[name].value = project?.[name] ?? '';
  if (project) projectForm.type.value = project.type;
  projectForm.youtube.value = project?.video
    ? `https://www.youtube.com/watch?v=${project.video}${project.playlist ? `&list=${project.playlist}` : ''}` : '';
  projectForm.elements.hide.checked = Boolean(project?.hidden);
  projectPhoto = photoField(project?.image, true);
  $('#project-photo').replaceChildren(projectPhoto.box);
  $('#delete-project').hidden = !project;
  changed = false;
  show(projectForm);
}
$('#new-project').addEventListener('click', () => leaveTo(() => openProject(null)));

projectForm.addEventListener('submit', (event) => {
  event.preventDefault();
  busy(async () => {
    say('Saving…');
    const value = Object.fromEntries(['title', 'type', 'youtube', 'link', 'label', 'subtitle', 'category', 'description'].map((n) => [n, projectForm.elements[n].value]));
    const { project } = await api('saveProject', { project: { ...value, id: current?.id, image: projectPhoto.value(), hidden: projectForm.elements.hide.checked } });
    changed = false;
    const at = site.projects.findIndex((p) => p.id === project.id);
    if (at >= 0) site.projects[at] = project; else site.projects.unshift(project);
    show(projectList);
    say(project.hidden ? 'Saved. This project is hidden from the site.' : 'Saved. It will be on the site in 1–2 minutes.');
  }).then(() => { if (!projectList.hidden) drawProjects(); });
});

$('#delete-project').addEventListener('click', () => {
  if (!confirm(`Delete “${current.title}” from the site?`)) return;
  busy(async () => {
    await api('deleteProject', { id: current.id });
    changed = false;
    site.projects = site.projects.filter((p) => p.id !== current.id);
    show(projectList);
    say('Deleted. It will leave the site in 1–2 minutes.');
  }).then(() => { if (!projectList.hidden) drawProjects(); });
});

/* ---------- Texts and photos ---------- */
let fields = {}; // key: () => value now

function openTexts() {
  fields = {};
  $('#fields').replaceChildren(...sections.map(([title, list], i) => {
    const group = document.createElement('details');
    group.className = 'card';
    group.open = i === 0;
    const heading = document.createElement('summary');
    heading.textContent = title;
    group.append(heading, ...list.map(([key, label, kind]) => {
      const value = site.text[key] ?? '';
      const holder = document.createElement(kind === 'photo' ? 'div' : 'label');
      holder.className = 'field';
      holder.append(label);
      if (kind === 'photo') {
        const photo = photoField(value, false);
        holder.append(photo.box);
        fields[key] = photo.value;
        return holder;
      }
      const input = document.createElement(kind === 'film' ? 'select' : kind === 'text' ? 'input' : 'textarea');
      if (kind === 'film') input.append(...site.projects.filter((p) => p.video && !p.hidden).map((p) => new Option(p.title, p.id)));
      if (kind === 'area' || kind === 'list') input.rows = Math.min(12, Math.max(2, value.split('\n').length + Math.ceil(value.length / 90)));
      if (kind !== 'film') input.maxLength = kind === 'text' ? 200 : 5000;
      input.name = `text-${key}`;
      input.value = value;
      holder.append(input);
      fields[key] = () => input.value;
      return holder;
    }));
    return group;
  }));
  changed = false;
  show(textForm);
}

textForm.addEventListener('submit', (event) => {
  event.preventDefault();
  busy(async () => {
    // Only what was changed is sent
    const text = {};
    for (const [key, value] of Object.entries(fields)) if (value() && value() !== site.text[key] || (!value() && site.text[key] && key !== 'film')) text[key] = value();
    if (!Object.keys(text).length) { changed = false; say('Nothing was changed.'); return; }
    say('Saving…');
    Object.assign(site.text, (await api('saveTexts', { text })).text);
    changed = false;
    say('Saved. It will be on the site in 1–2 minutes.');
  });
});

/* ---------- Start ---------- */
busy(async () => {
  try {
    await loadList();
  } catch (error) {
    show(loginView);
    if (error.status !== 401) throw error;
  }
});
