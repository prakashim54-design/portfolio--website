/* What can be edited on /admin under "Text & photos" and "Projects".
   Used by api/admin.mjs. The values themselves are in content/site.json.
   kind: text (one line), area (many lines), list (one item per line), photo, film */
export const SECTIONS = [
  ['Top of the page', [
    ['hero_name', 'Name', 'text'],
    ['hero_tag', 'Red label under the name', 'area'],
    ['portrait', 'Portrait', 'photo'],
    ['clue_services', 'Note 1 (opens services)', 'text'],
    ['clue_video', 'Note 2 (opens videography)', 'text'],
    ['clue_photo', 'Note 3 (opens photography)', 'text'],
    ['clue_blog', 'Note 4 (opens the blog)', 'text'],
    ['clue_about', 'Note 5 (opens About me)', 'area'],
  ]],
  ['Big photo with the featured video', [
    ['film_photo', 'Photo', 'photo'],
    ['film', 'Video that it opens', 'film'],
    ['film_left', 'Small text, left', 'text'],
    ['film_right', 'Small text, right', 'text'],
  ]],
  ['About me', [
    ['heading_about', 'Heading', 'text'],
    ['about', 'About me', 'area'],
    ['heading_experience', 'Second heading', 'text'],
    ['experience', 'Work experience', 'area'],
    ['number_1', 'Number 1', 'text'], ['number_1_label', 'Number 1, text', 'text'],
    ['number_2', 'Number 2', 'text'], ['number_2_label', 'Number 2, text', 'text'],
    ['number_3', 'Number 3', 'text'], ['number_3_label', 'Number 3, text', 'text'],
    ['id_tape', 'Tape on the photo', 'text'],
    ['location', 'Place', 'text'],
    ['role', 'Role', 'text'],
    ['field_photo', 'Small photo', 'photo'],
    ['photo_caption', 'Text under the small photo', 'text'],
  ]],
  ['Services and skills', [
    ['quote', 'Quote', 'area'],
    ['heading_services', 'Heading', 'text'],
    ['services_title', 'Big title', 'area'],
    ['services', 'Services, one per line: Name | Description', 'list'],
    ['side_note', 'Red note', 'area'],
    ['heading_software', 'Software heading', 'text'],
    ['software', 'Software, one per line: Short name | Name', 'list'],
    ['heading_training', 'Training heading', 'text'],
    ['training', 'Training, one per line', 'list'],
  ]],
  ['Approach and contact', [
    ['heading_approach', 'Heading', 'text'],
    ['approach_title', 'Big title', 'text'],
    ['approach_title_red', 'Big title, red line', 'text'],
    ['approach', 'My approach', 'area'],
    ['heading_contact', 'Contact heading', 'text'],
    ['contact', 'Contact text', 'area'],
    ['email', 'Email', 'text'],
  ]],
  ['Google and link previews', [
    ['site_title', 'Site title', 'text'],
    ['share_text', 'Description', 'area'],
  ]],
];

export const TYPES = {
  podcast: 'Podcasts', photo: 'Photography', video: 'Videography', drone: 'Drone shoot', explainer: 'Explainer video',
};
