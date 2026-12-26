PRAKASH BC — PORTFOLIO WEBSITE
==============================

Folder structure
----------------
  index.html        All page content (text, sections, links, images)
  css/style.css     The whole design (colours, fonts, paper, pins, layout)
  js/script.js      Interactions (work filters, video popup, red strings,
                    copy email)
  assets/           Images (portrait, video thumbnails, photo essays)
  .vscode/          VS Code settings (recommends the Live Server extension)


Open in VS Code
---------------
  1. Unzip the folder.
  2. VS Code → File → Open Folder… → choose this folder.
  3. VS Code will suggest the "Live Server" extension. Install it.
  4. Right-click index.html → "Open with Live Server".
     The site opens in your browser and reloads every time you save.

  No Live Server? Open a terminal in this folder and run
      python -m http.server 8000
  then open http://localhost:8000


How to change common things
---------------------------
  Text / headings ........ index.html  (search for the text and edit it)
  About me bio ........... index.html  → section id="about"
  Trainings .............. index.html  → <ul class="training-list">
  Software skills ........ index.html  → <div class="sw-grid">
  Add a photo ............ put the image in assets/, then use
                           <img src="assets/your-photo.jpg" alt="...">
  Add a YouTube project .. 1) js/script.js → copy one block inside "projects"
                              and give it a new key + YouTube video ID
                           2) index.html → copy one <article class="project">,
                              set data-project="new-key" and data-type
  Colours / fonts ........ css/style.css → the ":root" block at the top
  Email address .......... index.html (2 places) and js/script.js (EMAIL)


Work filters
------------
  Top menu: Home, Blog, Work, About me. Click Work to open the categories.
  Each project card in index.html has a data-type. The menu shows:
    data-type="podcast"    → Podcasts
    data-type="video"      → Videography
    data-type="photo"      → Photography
    data-type="drone"      → Drone shoot
    data-type="blog"       → Blog
    data-type="explainer"  → Explainer video
  With no button pressed, the page shows the first card of each type.
  A button with no cards shows "Coming soon."


Blog
----
  Write posts at  <site address>/admin  (or /login, or "Log in" at the bottom
  of the site) with the username and password.
  The site updates 1-2 minutes after Publish.
    admin/ ............... the admin page
    api/admin.mjs ........ its server part (login, saving to GitHub)
  Vercel > Settings > Environment Variables must have:
    ADMIN_USERNAME ....... login name (without it: prakash)
    ADMIN_PASSWORD ....... at least 12 characters
    GITHUB_TOKEN ......... fine-grained token, only this repository,
                           Contents: Read and write
  After changing one of them, redeploy. Never write them in a file here.
  Another way to write posts: https://app.pagescms.org (sign in with GitHub).
    .pages.yml ........... the form shown in Pages CMS
    content/posts/ ....... the saved posts
    assets/blog/ ......... photos used in posts
    build-blog.mjs ....... makes the post pages and cards (Vercel runs it)
  To see posts on your computer, run:  node build-blog.mjs


Website sections (in index.html, in order)
------------------------------------------
  1. Case board      — name, photo, red strings, clues (top of page)
  2. Featured photo  — Mustang
  3. Work (#work)    — projects (choose a category in the top menu)
  4. About (#about)  — ID card, bio, work experience
  5. Services        — what I do, software skills, training
  6. Closing         — My approach + Get in touch (old paper)


Hosting
-------
Upload everything in this folder (index.html, css/, js/, assets/) to any
static host (Netlify, GitHub Pages, Vercel, cPanel…). The blog needs
"node build-blog.mjs" to run first (Vercel does it). No database. Keep the folders together exactly as they are.
Easiest: drag this folder onto app.netlify.com/drop.

After hosting, change og:image in index.html to the full address,
e.g. https://your-site.com/assets/portrait-full.jpg, so link previews
on WhatsApp / Facebook show your photo.

Notes
-----
* Fonts load from Google Fonts, so an internet connection is needed for
  the hand-written / typewriter fonts. Without it, normal fonts are used.
* YouTube videos also need internet.
* When you change css/style.css or js/script.js, increase the "?v=31"
  number in index.html (e.g. ?v=32) so browsers load the new version.
