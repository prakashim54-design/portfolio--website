/* =========================================================
   Prakash BC — Portfolio scripts
   ---------------------------------------------------------
   1. Scroll reveal animation
   2. Project data (titles, YouTube IDs, descriptions)
   3. Work filters (Podcasts / Videography / Photography / Drone / Blog / Explainer)
   4. "Case notes" under each project card
   5. Board clues → jump to a filter in the Work section
   6. Video popup (dialog)
   7. Copy email button + footer year
   8. Red strings between the pins on each board
   ========================================================= */

document.documentElement.classList.add('js');


/* ---------- 1. Scroll reveal ---------- */
const reveal = new IntersectionObserver((entries) => {
  for (const entry of entries) {
    if (entry.isIntersecting) {
      entry.target.classList.add('visible');
      reveal.unobserve(entry.target);
    }
  }
}, { threshold: 0.06 });

document.querySelectorAll('.reveal').forEach((el) => reveal.observe(el));


/* ---------- 2. Project data ----------
   To add a new video project: copy one block below, give it a
   new key, and use the same key in index.html (data-project="..."). */
const projects = {
  insider: {
    title: 'The Insider',
    type: 'series',
    category: 'Investigative series · Diyo Post',
    video: '3IllCcSMUfc',
    playlist: 'PLByJF1_S8Xux6wrsrWujm1oiZdvIvgoO4',
    episode: 'SmartCell–Ncell investigation',
    description: 'An investigative documentary series examining public accountability, power and issues that deserve a closer look. Featured episode: an investigation into the SmartCell–Ncell story.'
  },
  podcast: {
    title: 'Yesai Bela',
    type: 'series',
    category: 'Podcast · Diyo Post',
    video: 'GocO8ZLArkw',
    playlist: 'PLByJF1_S8XuwtWvdfBFPHiGzuhP7yN6B7',
    episode: 'Birds, wetlands and four decades of conservation',
    description: 'Conversations with people whose lived experiences bring complex social and environmental questions into focus. The featured episode follows a four-decade journey of bird and wetland conservation.'
  },
  coldtruth: {
    title: 'Cold Truth',
    type: 'series',
    category: 'Investigative series · Diyo Post',
    video: 'r8pPfkSzHuI',
    playlist: 'PLByJF1_S8XuwC_1hCBwW9j0OyxpWZjsEl',
    episode: 'The disappearance of Dilnath',
    description: 'Investigative reporting exploring unresolved questions and overlooked stories. The featured episode examines the disappearance of Dilnath.'
  },
  betrawati: {
    title: 'Betrawati in Ruins',
    type: 'video',
    category: 'Aerial documentary · Diyo Post',
    video: 'CSPFXimuYyE',
    description: 'Aerial footage documenting the devastation in Betrawati and its effects on history, community and human dignity.'
  },
  karnali: {
    title: 'Karnali’s Unheard Voices',
    type: 'video',
    category: 'Community storytelling · Diyo Post',
    video: 'bEimhsEtYo4',
    description: 'A report bringing attention to voices from Karnali that struggle to reach the centres of decision-making.'
  },
  khampa: {
    title: 'The Khampa Rebellion in Nepal',
    type: 'video',
    category: 'Historical explainer · Thahayatra TV',
    video: '2CHxM6YnlFA',
    description: 'A visual explainer exploring the history and context of the Khampa rebellion in Nepal.'
  },
  tanakpur: {
    title: 'The Reality of Tanakpur Dam',
    type: 'video',
    category: 'Current affairs explainer · Thahayatra TV',
    video: 'y0_OPrzZH5o',
    description: 'An explainer examining the Tanakpur Dam and the questions surrounding it.'
  },
  ajit: {
    title: 'The Case of Ajit Mijar',
    type: 'video',
    category: 'Human rights reporting · Diyo Post',
    video: 'g6zMNbAZZkM',
    description: 'A Diyo Post report examining the case of Ajit Mijar and the unanswered questions surrounding his death.'
  }
};


/* ---------- 3. Work filters ---------- */
const filters = document.querySelectorAll('.filter');
const cards = document.querySelectorAll('.project');
const blogEmpty = document.querySelector('#blog-empty');
const workToggle = document.querySelector('#work-toggle');
const workMenu = document.querySelector('#work-menu');

// No button pressed: show one card from each category.
// A button shows all of its category; pressing it again goes back.
function showSampler() {
  const seen = new Set();
  cards.forEach((card) => {
    const type = card.dataset.type;
    card.hidden = seen.has(type);
    seen.add(type);
    if (!card.hidden) card.classList.add('visible');
  });
  if (blogEmpty) blogEmpty.hidden = true;
}

function applyFilter(filter) {
  filters.forEach((b) => {
    const on = b.dataset.filter === filter;
    b.classList.toggle('active', on);
    b.setAttribute('aria-pressed', String(on));
  });
  // Underline "Work" while one of its categories is chosen
  workToggle.classList.toggle('active', Boolean(workMenu.querySelector('.filter.active')));

  if (!filter) { showSampler(); return; }

  cards.forEach((card) => {
    card.hidden = filter !== card.dataset.type;
    if (!card.hidden) card.classList.add('visible');
  });

  // Show "Coming soon." when a filter has no cards
  if (blogEmpty) blogEmpty.hidden = [...cards].some((c) => !c.hidden);
}

function scrollToWork() {
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.querySelector('#work').scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' });
}

filters.forEach((btn) => {
  btn.addEventListener('click', () => {
    const filter = btn.dataset.filter;
    applyFilter(btn.classList.contains('active') ? null : filter);
    scrollToWork(); // the buttons sit at the top of the page
  });
});

applyFilter(null);

// "Home" goes to the top and clears the chosen category
document.querySelector('#menu-home').addEventListener('click', () => applyFilter(null));

// "Work" in the top menu opens the list of categories
function setWorkMenu(open) {
  workMenu.hidden = !open;
  workToggle.setAttribute('aria-expanded', String(open));
}

workToggle.addEventListener('click', () => setWorkMenu(workMenu.hidden));
workMenu.addEventListener('click', () => setWorkMenu(false));

document.addEventListener('click', (event) => {
  if (!event.target.closest('.menu-work')) setWorkMenu(false);
});

document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape' || workMenu.hidden) return;
  setWorkMenu(false);
  workToggle.focus();
});


/* ---------- 4. Case notes under each project ----------
   Turned off: the cards show only the title. The descriptions are
   still used in the video popup. */


/* ---------- 5. Board clues jump to a filter ---------- */
document.querySelectorAll('[data-goto]').forEach((clue) => {
  clue.addEventListener('click', (event) => {
    const filterButton = document.querySelector(`.filter[data-filter="${clue.dataset.goto}"]`);
    if (!filterButton) return;
    event.preventDefault();
    applyFilter(clue.dataset.goto);
    scrollToWork();
  });
});


// Links from a blog post back to the blog list: index.html#blog
function openBlogFromHash() {
  if (location.hash !== '#blog') return;
  applyFilter('blog');
  document.querySelector('#work').scrollIntoView();
}
window.addEventListener('load', openBlogFromHash);
window.addEventListener('hashchange', openBlogFromHash);


/* ---------- 6. Video popup ---------- */
const dialog = document.querySelector('#project-dialog');
const media = document.querySelector('#dialog-media');
const videoLink = document.querySelector('#video-link');
const playlistLink = document.querySelector('#playlist-link');
let lastTrigger;

function openProject(id, trigger) {
  const p = projects[id];
  if (!p) return;
  lastTrigger = trigger;

  document.querySelector('#dialog-title').textContent = p.title;
  document.querySelector('#dialog-category').textContent = p.category;
  document.querySelector('#dialog-description').textContent = p.description;

  // YouTube player
  const params = new URLSearchParams({ autoplay: '1', rel: '0' });
  if (p.playlist) params.set('list', p.playlist);

  const frame = document.createElement('iframe');
  frame.src = `https://www.youtube-nocookie.com/embed/${p.video}?${params}`;
  frame.title = p.episode || p.title;
  frame.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
  frame.allowFullscreen = true;
  frame.referrerPolicy = 'strict-origin-when-cross-origin';
  media.replaceChildren(frame);

  // Buttons under the video
  videoLink.href = `https://www.youtube.com/watch?v=${p.video}`;
  videoLink.textContent = p.playlist ? 'Watch featured episode' : 'Watch on YouTube';
  playlistLink.hidden = !p.playlist;
  if (p.playlist) playlistLink.href = `https://www.youtube.com/playlist?list=${p.playlist}`;
  else playlistLink.removeAttribute('href');

  dialog.showModal();
  document.body.style.overflow = 'hidden';
  dialog.querySelector('.close').focus();
}

document.querySelectorAll('[data-project]').forEach((el) => {
  el.addEventListener('click', () => openProject(el.dataset.project, el));
});

dialog.querySelector('.close').addEventListener('click', () => dialog.close());

// Close when clicking outside the popup
dialog.addEventListener('click', (e) => {
  if (e.target !== dialog) return;
  const r = dialog.getBoundingClientRect();
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
});

dialog.addEventListener('close', () => {
  media.replaceChildren(); // stops the video
  document.body.style.overflow = '';
  lastTrigger?.focus();
});


/* ---------- 7. Copy email + footer year ---------- */
const EMAIL = 'bcprakash0234@gmail.com';
const statusBox = document.querySelector('#status');
let statusTimer;

document.querySelector('#copy-email').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(EMAIL);
    statusBox.textContent = 'Email copied';
  } catch {
    statusBox.textContent = `Email: ${EMAIL}`;
  }
  statusBox.classList.add('show');
  clearTimeout(statusTimer);
  statusTimer = setTimeout(() => statusBox.classList.remove('show'), 2200);
});

document.querySelector('#year').textContent = new Date().getFullYear();


/* ---------- 8. Red strings between pins ----------
   Every element with class "board" gets an <svg class="strings">.
   Pins are marked with data-pin="...".
   - If the board has data-links="a-b c-d", those pins are joined.
   - Otherwise pins are joined one after another. */
(function drawStrings() {
  const SVG_NS = 'http://www.w3.org/2000/svg';

  // Centre of an element, measured from the board's top-left corner
  function position(el, board) {
    let x = el.offsetWidth / 2;
    let y = el.offsetHeight / 2;
    while (el && el !== board) {
      x += el.offsetLeft;
      y += el.offsetTop;
      el = el.offsetParent;
    }
    return el === board ? { x, y } : null;
  }

  function makePath(d, attrs) {
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', d);
    path.setAttribute('fill', 'none');
    for (const [k, v] of Object.entries(attrs)) path.setAttribute(k, v);
    return path;
  }

  function draw(board) {
    const svg = board.querySelector(':scope > .strings');
    if (!svg) return;

    const pins = [...board.querySelectorAll('[data-pin]')]
      .filter((p) => p.offsetParent !== null && !p.closest('[hidden]'));
    const byId = Object.fromEntries(pins.map((p) => [p.dataset.pin, p]));

    let pairs = [];
    if (board.dataset.links) {
      pairs = board.dataset.links.split(/\s+/)
        .map((pair) => pair.split('-').map((id) => byId[id]))
        .filter(([a, b]) => a && b);
    } else {
      for (let i = 0; i < pins.length - 1; i++) pairs.push([pins[i], pins[i + 1]]);
    }

    svg.setAttribute('viewBox', `0 0 ${board.offsetWidth} ${board.offsetHeight}`);
    svg.replaceChildren();

    for (const [a, b] of pairs) {
      const p = position(a, board);
      const q = position(b, board);
      if (!p || !q) continue;

      const sag = Math.min(60, Math.hypot(q.x - p.x, q.y - p.y) * 0.12); // string hangs a little
      const d = `M${p.x} ${p.y} Q${(p.x + q.x) / 2} ${(p.y + q.y) / 2 + sag} ${q.x} ${q.y}`;

      svg.append(
        makePath(d, { stroke: 'rgba(0,0,0,.45)', 'stroke-width': '3', transform: 'translate(3 6)' }),
        makePath(d, { stroke: '#c8322a', 'stroke-width': '2.4', 'stroke-linecap': 'round' })
      );
    }
  }

  const boards = [...document.querySelectorAll('.board')];
  let frame;
  const redraw = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => boards.forEach(draw));
  };

  window.addEventListener('resize', redraw);
  window.addEventListener('load', redraw);
  filters.forEach((b) => b.addEventListener('click', redraw));
  if ('ResizeObserver' in window) {
    const observer = new ResizeObserver(redraw);
    boards.forEach((b) => observer.observe(b));
  }
  if (document.fonts) document.fonts.ready.then(redraw);
  redraw();
})();
