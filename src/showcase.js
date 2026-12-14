const base = './assets/showcase/';
const galleries = {
  'horror-ui': {
    brief: 'A shared set of worn edges, dark panels and textured controls ties the player cards and menus to the horror setting.',
    title: 'Horror UI Kit', description: 'The Last Shift · Interface component design in Figma.',
    items: [['window','Textured window'],['button','Decorated button'],['back','Back button'],['close','Square button'],['profile','Profile strip'],['player','Match player card'],['gold','Gold button']]
  },
  'simulator-ui': {
    brief: 'Bright fills and bold outlines separate prices, currency and progress at a glance. The same shapes repeat across slots and buttons.',
    title: 'Simulator UI Kit', description: 'Hide the Mess · Stylized interface components in Figma.',
    items: [['price','Price button'],['square','Square button'],['progress','Progress fill'],['slot','Item slot'],['counter','Counter'],['currency','Currency panel'],['streak','Streak badge']]
  },
  'game-hud': {
    brief: 'The timer shows how much of the round is left. The player HUD keeps status information in view alongside the action.',
    title: 'In-game HUD', description: 'The Last Shift · Recorded Roblox Studio interface demonstrations.',
    previews: ['round-timer-1','status-hud-1','round-timer-2','status-hud-2','round-timer-3','status-hud-3'],
    videos: [['round-timer','Round timer','round-timer-1'],['status-hud','HUD component','status-hud-1']]
  },
  'ui-motion': {
    brief: 'The recordings show how menu transitions and settings controls respond to input, from opening a panel to changing an option.',
    title: 'UI Animations', description: 'The Last Shift · Main menu and interactive settings demonstrations.',
    previews: ['settings-1','main-menu-1','settings-2','main-menu-2','settings-3','main-menu-3','settings-4'],
    videos: [['main-menu','Main menu interactions','main-menu-1'],['settings','Settings interactions','settings-1']]
  },
  'title-effects': {
    brief: 'Thirteen variations pair player titles with animated effects. The reel shows how the lettering and effects move together in the game.',
    title: 'Title Effects', description: 'The Last Shift · Thirteen recorded animated title variants.',
    previews: ['title-06', 'title-01', 'title-02', 'title-03', 'title-04', 'title-05', 'title-07', 'title-08', 'title-09', 'title-10', 'title-11', 'title-12', 'title-13'],
    videos: [['title-reel','Animated title collection','title-06']]
  },
  'dynamic-doors': {
    brief: 'The two clips show player-operated doors and automatic swing motion. The linked Luau package covers door interactions.',
    title: 'Dynamic Doors', description: 'The Last Shift · Door interactions and in-game swing doors.',
    previews: ['swing-doors-1','manual-doors-1','swing-doors-2','manual-doors-2','swing-doors-3','manual-doors-3'],
    videos: [['swing-doors','In-game swing doors','swing-doors-1'],['manual-doors','Door interactions','manual-doors-1']]
  },
  'traversal-system': {
    brief: 'The clip shows how the player moves over an obstacle in The Last Shift. The linked Luau module covers movement helpers within that sequence.',
    title: 'Traversal System', description: 'The Last Shift · Obstacle vaulting during gameplay.',
    previews: ['vaulting-2','vaulting-1','vaulting-3'],
    videos: [['vaulting','Obstacle vaulting','vaulting-2']]
  },
  'arcade-system': {
    brief: 'The recording follows the player from the arcade menu into a minigame. The source package covers the underlying simulations.',
    title: 'Arcade System', description: 'The Last Shift · Arcade menu and gameplay.',
    previews: ['arcade-play-2','arcade-play-3','arcade-play-1'],
    videos: [['arcade-play','Arcade interaction and gameplay','arcade-play-2']]
  }
};
const path = (key, name) => `${base}${key}/${name}.webp`;
export function initShowcase() {
  const dialog = document.querySelector('#showcaseDialog');
  if (!dialog || typeof dialog.showModal !== 'function') return;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const states = [];
  let activeKey, activeIndex = 0, entries = [], opener;
  const picture = dialog.querySelector('#galleryImage');
  const video = dialog.querySelector('#galleryVideo');
  const thumbs = dialog.querySelector('.gallery-thumbs');
  function display(index) {
    activeIndex = (index + entries.length) % entries.length;
    const [name, label, poster] = entries[activeIndex];
    video.pause();
    if(poster){
      picture.hidden=true; picture.removeAttribute('src'); video.hidden=false;
      video.poster=path(activeKey,poster); video.src=`${base}${activeKey}/${name}.mp4`;
      video.setAttribute('aria-label',label);
    }else{
      video.hidden=true; video.removeAttribute('src'); video.load(); picture.hidden=false;
      picture.src=path(activeKey,name); picture.alt=label;
    }
    dialog.querySelector('#galleryLabel').textContent = label;
    dialog.querySelector('#galleryCount').textContent = `${activeIndex + 1} / ${entries.length}`;
    [...thumbs.children].forEach((b,i) => b.setAttribute('aria-current', String(i === activeIndex)));
    const selected = thumbs.children[activeIndex];
    if (dialog.open && selected) {
      thumbs.scrollLeft += selected.getBoundingClientRect().left - thumbs.getBoundingClientRect().left
        - (thumbs.clientWidth - selected.offsetWidth) / 2;
    }
  }
  function open(key, button) {
    activeKey = key; opener = button;
    const data = galleries[key];
    entries = data.videos || [['preview-1','Component overview'],['preview-2','Component collection'],['preview-3','Component details'],...data.items];
    dialog.querySelector('#galleryTitle').textContent = data.title;
    for (const arrow of dialog.querySelectorAll('.gallery-prev,.gallery-next')) arrow.disabled = entries.length < 2;
    dialog.querySelector('#galleryDescription').textContent = data.description;
    dialog.querySelector('#galleryBrief').textContent = data.brief;
    thumbs.hidden = entries.length === 1;
    thumbs.replaceChildren(...entries.map(([name,label,poster],i) => {
      const button = document.createElement('button'); button.type = 'button'; button.setAttribute('aria-label', label);
      const img = document.createElement('img'); img.src = path(key,poster||name); img.alt = ''; img.loading = 'lazy'; button.append(img);
      button.addEventListener('click',()=>display(i)); return button;
    }));
    display(0);
    dialog.showModal();
    dialog.scrollTop = thumbs.scrollLeft = 0;
    document.documentElement.classList.add('gallery-lock');
    refresh();
  }
  dialog.querySelector('.gallery-close').addEventListener('click',()=>dialog.close());
  dialog.querySelector('.gallery-prev').addEventListener('click',()=>display(activeIndex-1));
  dialog.querySelector('.gallery-next').addEventListener('click',()=>display(activeIndex+1));
  dialog.addEventListener('keydown',e=>{if(entries.length>1&&e.target!==video&&(e.key==='ArrowLeft'||e.key==='ArrowRight')){e.preventDefault();display(activeIndex+(e.key==='ArrowRight'?1:-1));}});
  dialog.addEventListener('click',event => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  });
  dialog.addEventListener('close',()=>{video.pause();video.removeAttribute('src');video.load();document.documentElement.classList.remove('gallery-lock');opener?.focus({preventScroll:true});refresh();});
  function refresh() { states.forEach(s=>s.sync()); }
  const observer = 'IntersectionObserver' in window ? new IntersectionObserver(items=>{items.forEach(item=>{const s=states.find(s=>s.card===item.target);if(s){s.visible=item.isIntersecting;s.sync();}});},{threshold:.1}) : null;
  document.querySelectorAll('[data-gallery]').forEach(card=>{
    const key=card.dataset.gallery, data=galleries[key]; if(!data)return;
    const slides=[...card.querySelectorAll('.gallery-slide')];
    const previews=data.previews||['preview-1','preview-2','preview-3'];
    const pause=card.querySelector('.preview-pause'), button=card.querySelector('.gallery-open');
    let front=0, index=0, timer=0, busy=false, paused=false;
    const state={card,visible:!observer,sync}; states.push(state);
    function shouldRun(){return state.visible&&!paused&&!motion.matches&&!document.hidden&&!dialog.open;}
    async function advance(){
      if(busy||!shouldRun())return;busy=true;
      try{
        const next=(index+1)%previews.length, back=1-front, img=slides[back];
        img.src=path(key,previews[next]); await img.decode();
        if(!shouldRun())return;
        img.classList.add('is-active');slides[front].classList.remove('is-active');front=back;index=next;
      }catch(error){console.warn('Preview could not be loaded',error);}finally{busy=false;}
    }
    function sync(){
      if(shouldRun()&&!timer)timer=window.setInterval(advance, 3800);
      else if(!shouldRun()&&timer){clearInterval(timer);timer=0;}
      pause.hidden=motion.matches;pause.textContent=paused?'▶':'Ⅱ';pause.setAttribute('aria-label',`${paused?'Play':'Pause'} ${data.title} slideshow`);
    }
    pause.addEventListener('click',e=>{e.stopPropagation();paused=!paused;sync();});
    button.setAttribute('aria-label', button.textContent.trim() + ' · ' + data.title);
    button.setAttribute('aria-haspopup', 'dialog');
    button.hidden=false;button.addEventListener('click',()=>open(key,button));
    card.addEventListener('click',e=>{if(!e.target.closest('button,a'))open(key,button);});
    observer?.observe(card);sync();
  });
  document.addEventListener('visibilitychange',refresh);motion.addEventListener('change',refresh);
}
