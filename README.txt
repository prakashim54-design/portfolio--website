PRAKASH LUHAR — STORIES IN MOTION
Static website hosting package

1. Extract this ZIP into a folder.
2. Keep index.html, style.css, script.js and the assets/ folder together.
3. Upload all extracted files to your static hosting provider's public website directory.
   For Netlify manual deployment, upload the extracted folder.
   For Git-based static hosting, commit the extracted files to the repository root
   and configure the publish directory as the repository root, with no build command.
4. Open the resulting website URL.

Local preview: run python3 -m http.server 8000 in the extracted folder and
open http://localhost:8000 in your browser.

The website requires no backend, database, API keys, or build dependencies.
An internet connection is needed for embedded YouTube videos and external
reporting links. Images used in the gallery are included locally.

Files:
  index.html — page content and structure
  style.css — visual design and responsive styles
  script.js — animation, filters, and embedded video/playlist viewer
  assets/ — thumbnails, portrait and reporting images

This is a copy of the final published website, with both requested footer
elements removed. Before public hosting outside ChatGPT, ensure you have
permission to use the included publication imagery.
