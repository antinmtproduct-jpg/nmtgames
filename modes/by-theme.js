(async function(){
  const tabsEl   = document.getElementById("subject-tabs");
  const panelsEl = document.getElementById("subject-panels");
  const quizEl   = document.getElementById("quiz-root");

  // 1) Завантажуємо всі завдання
  const manifest = await nmt.fetchManifest();
  const tasks = await nmt.loadAllTasks(manifest);

  // 2) Підтримувані предмети й відображувані назви вкладок
  const SUBJECTS = [
    { key: "ukr",  label: "Українська" },
    { key: "math", label: "Математика" },
    { key: "history", label: "Історія" },
    { key: "eng",  label: "Англійська" }
  ];

  // 3) Групуємо теми всередині кожного предмета
  const bySubject = {};
  for (const {key} of SUBJECTS) bySubject[key] = new Map(); // theme -> count
  for (const t of tasks){
    const s = (t.subject||"").toLowerCase();
    const theme = t.theme || t.topic || null;
    if (!bySubject[s] || !theme) continue;
    bySubject[s].set(theme, (bySubject[s].get(theme)||0) + 1);
  }

  // 4) Малюємо вкладки
  SUBJECTS.forEach((s, idx)=>{
    const tab = document.createElement("button");
    tab.className = "tab" + (idx===0 ? " active":"");
    tab.textContent = s.label;
    tab.dataset.target = s.key;
    tab.onclick = () => activateTab(s.key);
    tabsEl.appendChild(tab);
  });

  // 5) Малюємо панелі з темами
  SUBJECTS.forEach((s, idx)=>{
    const panel = document.createElement("div");
    panel.className = "panel" + (idx===0 ? " active":"");
    panel.id = `panel-${s.key}`;

    const themes = Array.from(bySubject[s.key].keys()).sort();
    if (!themes.length){
      panel.innerHTML = `<div class="card-task"><p>Немає тем для предмета: ${s.label}</p></div>`;
    } else {
      const grid = document.createElement("div");
      grid.className = "themes-grid";
      themes.forEach(theme=>{
        const count = bySubject[s.key].get(theme);
        const btn = document.createElement("button");
        btn.className = "theme-btn";
        btn.innerHTML = `<strong>${theme}</strong><br><span class="badge">${count} завдань</span>`;
        btn.onclick = ()=> startThemeQuiz(s.key, theme);
        grid.appendChild(btn);
      });
      panel.appendChild(grid);
    }
    panelsEl.appendChild(panel);
  });

  // 6) Активація вкладок
  function activateTab(key){
    Array.from(tabsEl.children).forEach(x=>{
      x.classList.toggle("active", x.dataset.target===key);
    });
    Array.from(panelsEl.children).forEach(p=>{
      p.classList.toggle("active", p.id===`panel-${key}`);
    });
    quizEl.innerHTML = ""; // ховаємо квиз при перемиканні вкладки
  }

  // 7) Старт квизу на 20 випадкових завдань по темі
  function startThemeQuiz(subjectKey, theme){
    // сховаємо панелі, покажемо «крихти»
    Array.from(panelsEl.children).forEach(p=>p.classList.remove("active"));
    tabsEl.querySelectorAll(".tab").forEach(t=>t.classList.remove("active"));

    quizEl.innerHTML = "";
    const crumbs = document.createElement("div");
    crumbs.className = "crumbs";
    const backBtn = document.createElement("button");
    backBtn.className = "btn";
    backBtn.textContent = "← До списку тем";
    backBtn.onclick = ()=>{
      quizEl.innerHTML = "";
      activateTab(subjectKey);
    };
    const label = document.createElement("span");
    label.innerHTML = `Предмет: <strong>${
      SUBJECTS.find(s=>s.key===subjectKey).label
    }</strong> • Тема: <strong>${theme}</strong>`;
    crumbs.append(backBtn, label);
    quizEl.appendChild(crumbs);

    // вибір пулу
    const pool = tasks.filter(t => (t.subject||"").toLowerCase()===subjectKey && (t.theme===theme || t.topic===theme));
    if (!pool.length){
      quizEl.innerHTML += `<div class="card-task"><p>Немає завдань для теми: ${theme}</p></div>`;
      return;
    }

    nmt.shuffle(pool);
    const selected = pool.slice(0, Math.min(20, pool.length));

    // показ серії
    let idx = 0, correct = 0;
    const wants = ["multiple_choice","boolean","short_answer","match","sequence"];

    function showTask(){
      // контейнер під один таск
      const holder = document.createElement("div");
      quizEl.appendChild(holder);

      if (idx >= selected.length){
        const percent = Math.round((correct/selected.length)*100);
        const end = document.createElement("div");
        end.className = "card-task";
        end.innerHTML = `<h2>Готово!</h2><p>Правильних: <strong>${correct}</strong> з ${selected.length} (${percent}%)</p>`;
        quizEl.appendChild(end);
        nmt.typesetMath(quizEl);
        return;
      }

      const task = selected[idx++];
      const key = nmt.pickVariantKey(task, wants);
      if(!key){ showTask(); return; }

      // Рендер завдання
      nmt.renderers[key](task, task.variants[key], holder, (ok)=>{
        if (ok) correct += (task.scoring?.points || 1);
        // кнопка «Далі»
        const nextBtn = document.createElement("button");
        nextBtn.className = "btn";
        nextBtn.style.marginTop = "10px";
        nextBtn.textContent = "Далі";
        nextBtn.onclick = showTask;
        holder.appendChild(nextBtn);
      });

      nmt.typesetMath(holder);
    }

    showTask();
  }

  // Початково активуємо першу вкладку
  if (SUBJECTS.length) activateTab(SUBJECTS[0].key);
})();
