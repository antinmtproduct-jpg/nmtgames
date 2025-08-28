// TikTok-подібна стрічка НМТ: відео 9:16, оверлеї питання/опції/пояснення.
// v*.mp4 -> контент + відео; l*.mp4 -> тільки відео (без тексту).
(async function(){
  const deck = document.getElementById('deck');
  const btnPrev = document.getElementById('btn-prev');
  const btnNext = document.getElementById('btn-next');

  const clamp = (v,a,b)=>Math.max(a,Math.min(b,v));
  const onEnd = (el,ms=460)=>new Promise(r=>{
    let done=false; const f=()=>{ if(done) return; done=true; el.removeEventListener('transitionend',f); r(); };
    el.addEventListener('transitionend',f,{once:true}); setTimeout(f,ms);
  });
  const escapeHTML = s=>String(s).replace(/[&<>"']/g,m=>({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[m]));

  // звук: за замовчуванням вимкнено; вмикаємо після взаємодії
  let soundOn = (localStorage.getItem('nmt_sound_on') === '1');

  // відео-пул
  const VIDEO_FILES = ["v1.mp4","v2.mp4", "l1.mp4"];
  const pickVideo = ()=> VIDEO_FILES[Math.floor(Math.random()*VIDEO_FILES.length)];
  const isLecture = f => /^l\d+\.mp4$/i.test(f);
  const vidPath = name => `../assets/videos/${name}`;

  const manifest = await nmt.fetchManifest();
  const tasks = await nmt.loadAllTasks(manifest);
  if(!tasks.length){ deck.innerHTML = '<div class="frame top"></div>'; return; }
  const rndTask = ()=> tasks[Math.floor(Math.random()*tasks.length)];

  // історія
  let prevTask=null, cur=rndTask(), nxt=rndTask();

  // три рамки
  let $top   = makeFrame(cur); $top.classList.add('top');
  let $under = makeFrame(nxt); $under.classList.add('under');
  let $under2= makeFrame(rndTask()); $under2.classList.add('under2');
  deck.append($under2,$under,$top);

  let anim=false;
  btnNext && (btnNext.onclick=()=>!anim&&go(1));
  btnPrev && (btnPrev.onclick=()=>!anim&&go(-1));

  async function go(dir){
    if(anim) return; anim=true;

    // зупиняємо відео на картці, що злітає — менше навантаження на декодер
    pauseVideo($top);

    $top.classList.add(dir>0?'fly-up':'fly-down');
    await onEnd($top);

    if(dir>0){          // вперед
      prevTask = cur; cur = nxt; nxt = rndTask();
    }else if(prevTask){ // назад (1 крок)
      nxt = cur; cur = prevTask; prevTask = null;
    }else{
      $top.classList.remove('fly-up','fly-down');
      anim=false; return;
    }

    // ролі + контент
    $top.className='frame under2';      setFrameContent($top, nxt);
    $under.className='frame top';
    $under2.className='frame under';

    const tmp = $top; $top=$under; $under=$under2; $under2=tmp;

    // підготуємо програвання: верхня картка має звучати/крутитись
    primeVideo($top);
    anim=false;
  }

  function makeFrame(task){
    const el=document.createElement('div');
    el.className='frame';
    setFrameContent(el, task);
    primeVideo(el); // одразу підготувати відео
    attachDrag(el);
    return el;
  }

  function setFrameContent(el, task){
    const file=pickVideo(); const lecture=isLecture(file);

    // відео-елемент
    const video = document.createElement('video');
    video.src = vidPath(file);
    video.loop = true;
    video.autoplay = true;
    video.playsInline = true;
    video.setAttribute('playsinline','');
    video.preload = 'auto';
    video.muted = !soundOn;      // автоплей спрацює; звук користувач увімкне натисканням
    video.disablePictureInPicture = true;

    // оверлей зі звуком
    const soundBtn = document.createElement('button');
    soundBtn.className = 'sound';
    soundBtn.innerHTML = soundOn ? '🔊' : '🔇';
    soundBtn.addEventListener('click', (e)=>{
      e.stopPropagation();
      soundOn = !soundOn;
      localStorage.setItem('nmt_sound_on', soundOn ? '1' : '0');
      // увімкнути/вимкнути звук на усіх видимих кадрах
      [ $top, $under, $under2 ].forEach(fr=>{
        const v = fr?.querySelector('video'); if(!v) return;
        v.muted = !soundOn;
        // для iOS/Chrome інколи треба викликати play() після зміни muted
        v.play().catch(()=>{});
      });
      soundBtn.innerHTML = soundOn ? '🔊' : '🔇';
    });

    el.innerHTML = ''; // очистити
    el.append(video);

    if(!lecture){
      // контент поверх
      const overlay = document.createElement('div');
      overlay.className = 'overlay';
      overlay.innerHTML = `
        ${renderQuestion(task)}
        ${renderOptions(task)}
        ${renderExplain(task)}
      `;
      el.append(overlay);
      el.append(soundBtn);
    } else {
      el.append(soundBtn);
    }
  }

  // коротке питання (≤20 слів)
  function renderQuestion(task){
    const text = task.body?.text || '';
    const words = text.trim().split(/\s+/).filter(Boolean);
    if(!text || words.length>20) return `<div class="q-wrap"></div>`;
    return `<div class="q-wrap"><h2 class="q">${text}</h2></div>`;
  }

  // Опції: ≤3 слова у питанні -> 2×2; інакше — на всю ширину
  function renderOptions(task){
    const mc = task.variants?.multiple_choice;
    if(!mc || !Array.isArray(mc.options) || !mc.options.length) return "";
    const correctSet = new Set(mc.correct || []);

    const text = task.body?.text || '';
    const words = text.trim().split(/\s+/).filter(Boolean);
    const narrow = words.length <= 3;
    const wrapClass = narrow ? "opts grid2" : "opts";

    const ops = mc.options.map((opt,i)=>{
      const cls = correctSet.has(i) ? "opt correct" : "opt";
      return `<div class="${cls}">${opt}</div>`;
    }).join("");

    return `<div class="${wrapClass}">${ops}</div>`;
  }

  function renderExplain(task){
    const ex = task.explanation ? escapeHTML(task.explanation) : '';
    return `<div class="explain"><div class="box">${ex}</div></div>`;
  }

  // Drag (vertical, лише transform для плавності)
  function attachDrag(card){
    card.onpointerdown=null;
    let pressed=false,drag=false,startY=0,dy=0,ty=0,raf=0;
    const START=10,MAX=160,THR=120;

    card.addEventListener('pointerdown',e=>{
      if(anim) return;
      if(!card.classList.contains('top')) return;
      pressed=true; drag=false; startY=e.clientY; dy=ty=0;
      card.setPointerCapture(e.pointerId);
      card.style.transition='none';
      loop();
    });

    card.addEventListener('pointermove',e=>{
      if(!pressed||anim) return;
      dy=e.clientY-startY;
      if(!drag){ if(Math.abs(dy)<START) return; drag=true; }
      ty=clamp(dy,-MAX,MAX);
      card.style.transform=`translate3d(-50%, calc(-50% + ${ty}px), 0)`;
      e.preventDefault();
    },{passive:false});

    const end=()=>{
      if(!pressed) return;
      pressed=false; cancelAnimationFrame(raf);
      if(drag && Math.abs(dy)>THR){ go(dy<0?1:-1); }
      else{
        card.style.transition='transform .32s cubic-bezier(.22,.61,.36,1)';
        card.style.transform='translate3d(-50%,-50%,0)';
      }
      drag=false;
    };
    card.addEventListener('pointerup',end);
    card.addEventListener('pointercancel',end);
    card.addEventListener('lostpointercapture',end);
    function loop(){ if(pressed) raf=requestAnimationFrame(loop); }
  }

  /* допоміжні: підготовити/поставити на паузу відео */
  function primeVideo(frame){
    const v = frame.querySelector('video'); if(!v) return;
    v.muted = !soundOn;
    // заздалегідь завантажити та запустити
    const playSafe = ()=> v.play().catch(()=>{ /* ігноруємо блокування до взаємодії */ });
    if (v.readyState >= 2) playSafe();
    else v.addEventListener('loadeddata', playSafe, {once:true});
  }
  function pauseVideo(frame){
    const v = frame.querySelector('video'); if(!v) return;
    try{ v.pause(); }catch{}
  }
})();
