document.documentElement.classList.add('js');
const reveal = new IntersectionObserver((entries)=>{for(const entry of entries){if(entry.isIntersecting){entry.target.classList.add('visible');reveal.unobserve(entry.target)}}},{threshold:0.06});
document.querySelectorAll('.reveal').forEach(el=>reveal.observe(el));
const filters=document.querySelectorAll('.filter'); const cards=document.querySelectorAll('.project');
filters.forEach(btn=>btn.addEventListener('click',()=>{filters.forEach(b=>{b.classList.toggle('active',b===btn);b.setAttribute('aria-pressed',String(b===btn))});cards.forEach(c=>{c.hidden=btn.dataset.filter!=='all'&&btn.dataset.filter!==c.dataset.type;if(!c.hidden){c.classList.add('visible');}})}));
const projects={
  "insider": {
    "key": "insider",
    "title": "The Insider",
    "type": "series",
    "category": "Investigative series · Diyo Post",
    "video": "3IllCcSMUfc",
    "playlist": "PLByJF1_S8Xux6wrsrWujm1oiZdvIvgoO4",
    "episode": "SmartCell–Ncell investigation",
    "description": "An investigative documentary series examining public accountability, power and issues that deserve a closer look. Featured episode: an investigation into the SmartCell–Ncell story.",
    "badge": "Investigative series"
  },
  "podcast": {
    "key": "podcast",
    "title": "Yesai Bela",
    "type": "series",
    "category": "Podcast · Diyo Post",
    "video": "GocO8ZLArkw",
    "playlist": "PLByJF1_S8XuwtWvdfBFPHiGzuhP7yN6B7",
    "episode": "Birds, wetlands and four decades of conservation",
    "description": "Conversations with people whose lived experiences bring complex social and environmental questions into focus. The featured episode follows a four-decade journey of bird and wetland conservation.",
    "badge": "Podcast series"
  },
  "coldtruth": {
    "key": "coldtruth",
    "title": "Cold Truth",
    "type": "series",
    "category": "Investigative series · Diyo Post",
    "video": "r8pPfkSzHuI",
    "playlist": "PLByJF1_S8XuwC_1hCBwW9j0OyxpWZjsEl",
    "episode": "The disappearance of Dilnath",
    "description": "Investigative reporting exploring unresolved questions and overlooked stories. The featured episode examines the disappearance of Dilnath.",
    "badge": "Investigative series"
  },
  "betrawati": {
    "key": "betrawati",
    "title": "Betrawati in Ruins",
    "type": "video",
    "category": "Aerial documentary · Diyo Post",
    "video": "CSPFXimuYyE",
    "description": "Aerial footage documenting the devastation in Betrawati and its effects on history, community and human dignity.",
    "badge": "Documentary"
  },
  "karnali": {
    "key": "karnali",
    "title": "Karnali’s Unheard Voices",
    "type": "video",
    "category": "Community storytelling · Diyo Post",
    "video": "bEimhsEtYo4",
    "description": "A report bringing attention to voices from Karnali that struggle to reach the centres of decision-making.",
    "badge": "Field report"
  },
  "khampa": {
    "key": "khampa",
    "title": "The Khampa Rebellion in Nepal",
    "type": "video",
    "category": "Historical explainer · Thahayatra TV",
    "video": "2CHxM6YnlFA",
    "description": "A visual explainer exploring the history and context of the Khampa rebellion in Nepal.",
    "badge": "Historical explainer"
  },
  "tanakpur": {
    "key": "tanakpur",
    "title": "The Reality of Tanakpur Dam",
    "type": "video",
    "category": "Current affairs explainer · Thahayatra TV",
    "video": "y0_OPrzZH5o",
    "description": "An explainer examining the Tanakpur Dam and the questions surrounding it.",
    "badge": "Current affairs"
  },
  "ajit": {
    "key": "ajit",
    "title": "The Case of Ajit Mijar",
    "type": "video",
    "category": "Human rights reporting · Diyo Post",
    "video": "g6zMNbAZZkM",
    "description": "A Diyo Post report examining the case of Ajit Mijar and the unanswered questions surrounding his death.",
    "badge": "Human rights report"
  }
};
const dialog=document.querySelector('#project-dialog'),media=document.querySelector('#dialog-media'),link=document.querySelector('#video-link'),playlistLink=document.querySelector('#playlist-link');let trigger;
function openProject(id,element){
 const p=projects[id];if(!p)return;trigger=element;
 document.querySelector('#dialog-title').textContent=p.title;
 document.querySelector('#dialog-category').textContent=p.category;
 document.querySelector('#dialog-description').textContent=p.description;
 media.replaceChildren();
 const frame=document.createElement('iframe');
 const params=new URLSearchParams({autoplay:'1',rel:'0'});
 if(p.playlist)params.set('list',p.playlist);
 frame.src='https://www.youtube-nocookie.com/embed/'+p.video+'?'+params.toString();
 frame.title=p.episode||p.title;frame.allow='accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';frame.allowFullscreen=true;frame.referrerPolicy='strict-origin-when-cross-origin';media.appendChild(frame);
 link.href='https://www.youtube.com/watch?v='+p.video;link.textContent=p.playlist?'Watch featured episode':'Watch on YouTube';
 playlistLink.hidden=!p.playlist;
 if(p.playlist)playlistLink.href='https://www.youtube.com/playlist?list='+p.playlist;
 else playlistLink.removeAttribute('href');
 dialog.showModal();document.body.style.overflow='hidden';dialog.querySelector('.close').focus()
}
document.querySelectorAll('[data-project]').forEach(el=>el.addEventListener('click',()=>openProject(el.dataset.project,el)));
dialog.querySelector('.close').addEventListener('click',()=>dialog.close());dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()}});dialog.addEventListener('close',()=>{media.replaceChildren();document.body.style.overflow='';trigger?.focus()});
const status=document.querySelector('#status'); let timer;
document.querySelector('#copy-email').addEventListener('click',async()=>{try{await navigator.clipboard.writeText('bcprakash0234@gmail.com');status.textContent='Email copied'}catch{status.textContent='Email: bcprakash0234@gmail.com'}status.classList.add('show');clearTimeout(timer);timer=setTimeout(()=>status.classList.remove('show'),2200)});
document.querySelector('#year').textContent=new Date().getFullYear();
