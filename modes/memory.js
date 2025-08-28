// Memory Cards: 4 пари (8 карт) з variants.match, підтримка MathJax
(async function () {
  const board = document.getElementById('board');
  const triesEl = document.getElementById('st-tries');
  const foundEl = document.getElementById('st-found');
  const btnNew = document.getElementById('btn-new');
  const lblLeft = document.getElementById('lbl-left');
  const lblRight = document.getElementById('lbl-right');
  const context = document.getElementById('context');

  // ===== helpers
  const shuffle = (a)=>{ for(let i=a.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]] } return a; };
  const sampleN = (arr, n)=> shuffle(arr.slice()).slice(0, n);
  const SUBJECT_LABEL = { math:"Математика", ukr:"Українська", eng:"Англійська", history:"Історія" };

  // ===== load tasks
  const manifest = await nmt.fetchManifest();
  const allTasks = await nmt.loadAllTasks(manifest);
  const matchTasks = allTasks.filter(t => t.variants && t.variants.match && Array.isArray(t.variants.match.pairs));

  if (!matchTasks.length) {
    board.innerHTML = `<div class="card" style="grid-column:1/-1;height:auto">
      <div class="face"><h2>Немає завдань типу «match» у наявних JSON.</h2></div>
    </div>`;
    return;
  }

  // Витягуємо усі пари зі всіх match-завдань в єдиний пул
  function extractPairs(task){
    const m = task.variants.match;
    const labels = m.labels || { left: "термін", right: "визначення" };
    const leftMap = new Map(m.left.map(x=>[x.id, x.text]));
    const rightMap = new Map(m.right.map(x=>[x.id, x.text]));
    return m.pairs.map(([L,R]) => ({
      pairId: `${task.id}:${L}-${R}`,
      subject: (task.subject||'').toLowerCase(),
      subjectLabel: SUBJECT_LABEL[(task.subject||'').toLowerCase()] || task.subject || "Предмет",
      theme: task.theme || task.topic || "",
      skills: task.skills || [],
      labels,
      leftText: leftMap.get(L) || "",
      rightText: rightMap.get(R) || "",
      explanation: task.explanation || ""
    }));
  }
  const PAIRS_POOL = matchTasks.flatMap(extractPairs);

  // ===== раунд
  let tries = 0, found = 0, lock = false;
  let opened = []; // [{el, data} x 2]

  async function newRound(){
    tries = 0; found = 0; lock = false; opened = [];
    triesEl.textContent = '0'; foundEl.textContent = '0';

    // вибираємо 4 випадкові пари
    const pairs = sampleN(PAIRS_POOL, 4);

    // контекст для підказки
    const subjSet = new Set(pairs.map(p=>p.subjectLabel));
    const singleSubject = subjSet.size === 1 ? [...subjSet][0] : "Мікс предметів";
    context.textContent = singleSubject + (pairs[0].theme ? ` • ${pairs[0].theme}` : "");

    // підпис ліво/право
    lblLeft.textContent = pairs[0].labels.left || "термін";
    lblRight.textContent = pairs[0].labels.right || "визначення";

    // з пари робимо дві картки
    const cards = pairs.flatMap(p => ([
      {pairId:p.pairId, side:'left',  text:p.leftText,  subject:p.subject, subjectLabel:p.subjectLabel, label:p.labels.left,  explanation:p.explanation},
      {pairId:p.pairId, side:'right', text:p.rightText, subject:p.subject, subjectLabel:p.subjectLabel, label:p.labels.right, explanation:p.explanation}
    ]));
    shuffle(cards);

    // малюємо поле
    board.innerHTML = "";
    for(const c of cards){
      const el = document.createElement('div');
      el.className = 'card';
      el.dataset.pair = c.pairId;
      el.dataset.side = c.side;
      el.dataset.subject = c.subject;

      el.innerHTML = `
        <div class="face">
          <span class="subject-pill">${c.subjectLabel}</span>
          <span class="label-pill">${c.label}</span>
          <div class="content">${c.text}</div>
        </div>
        <div class="back ${c.subject}">
          <span>${c.subjectLabel}</span>
        </div>
      `;
      board.appendChild(el);

      // клік по картці
      el.addEventListener('click', async ()=>{
        if (lock) return;
        if (el.classList.contains('flipped') || el.classList.contains('locked')) return;

        el.classList.add('flipped');
        // типсетимо нову відкриту карту (можуть бути формули)
        await nmt.typesetMath(el);

        opened.push({el, data:c});
        if (opened.length === 2){
          lock = true;
          tries++; triesEl.textContent = String(tries);

          const [a,b] = opened;
          if (a.data.pairId === b.data.pairId){
            // correct pair
            a.el.classList.add('good','locked');
            b.el.classList.add('good','locked');
            found++; foundEl.textContent = String(found);
            opened = [];
            lock = false;

            if (found === 4){
              // невелика пауза і пропонуємо новий раунд
              setTimeout(()=> btnNew.focus(), 300);
            }
          } else {
            // wrong — закриваємо обидві
            a.el.classList.add('bad');
            b.el.classList.add('bad');
            setTimeout(()=>{
              a.el.classList.remove('flipped','bad');
              b.el.classList.remove('flipped','bad');
              opened = [];
              lock = false;
            }, 650);
          }
        }
      });
    }

    // типсет у всіх картках
    nmt.typesetMath(board);
  }

  btnNew.addEventListener('click', newRound);

  // перший запуск
  newRound();
})();
