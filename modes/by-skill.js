// Тренажер: список скілів за предметами (UKR/MATH/HISTORY/ENG).
// Підтримка старого й нового формату задач. Сам створює DOM, якщо його немає.
(async function () {
  const SUBJECT_LABEL = { ukr: "Українська", math: "Математика", history: "Історія", eng: "Англійська" };
  const SUBJECT_KEYS  = Object.keys(SUBJECT_LABEL);

  // ---------- DOM bootstrap (створюємо, якщо відсутній) ----------
  const host =
    document.getElementById("skills-root") ||
    document.querySelector(".container") ||
    document.body;

  let elTabs   = document.getElementById("subject-tabs");
  let elTitle  = document.getElementById("skills-title");
  let elList   = document.getElementById("skills-list");

  if (!elTabs || !elTitle || !elList) {
    const wrap = document.createElement("div");
    wrap.className = "vstack";
    wrap.style.gap = "10px";
    wrap.innerHTML = `
      <div id="subject-tabs" class="hstack" style="gap:8px;flex-wrap:wrap"></div>
      <h2 id="skills-title" class="page-title" style="margin-top:6px"></h2>
      <div id="skills-list" class="tiles"></div>
    `;
    host.appendChild(wrap);
    // re-query
    elTabs  = wrap.querySelector("#subject-tabs");
    elTitle = wrap.querySelector("#skills-title");
    elList  = wrap.querySelector("#skills-list");
  }

  // ---------- Load tasks ----------
  const manifest = await nmt.fetchManifest();
  const allTasks = await nmt.loadAllTasks(manifest);

  // ---------- Helpers ----------
  function getSkills(task) {
    if (Array.isArray(task.skills) && task.skills.length) return task.skills;
    if (typeof task.skill === "string" && task.skill.trim()) return [task.skill.trim()];
    if (Array.isArray(task.meta?.skills) && task.meta.skills.length) return task.meta.skills;
    return [];
  }

  function skillsBySubject(subjectKey) {
    const subject = subjectKey.toLowerCase();
    const set = new Set();
    allTasks
      .filter(t => (t.subject || "").toLowerCase() === subject)
      .forEach(t => {
        getSkills(t).forEach(s => {
          if (s && typeof s === "string") set.add(s.trim());
        });
      });
    return Array.from(set).sort((a, b) => a.localeCompare(b, "uk"));
  }

  // ---------- Render ----------
  let current = SUBJECT_KEYS[0];

  function renderTabs() {
    elTabs.innerHTML = "";
    SUBJECT_KEYS.forEach(key => {
      const btn = document.createElement("button");
      btn.className = "btn btn-ghost";
      if (key === current) btn.classList.add("btn-outline");
      btn.textContent = SUBJECT_LABEL[key];
      btn.addEventListener("click", () => {
        current = key;
        renderTabs();
        renderSkills();
      });
      elTabs.appendChild(btn);
    });
  }

  function renderSkills() {
    const list = skillsBySubject(current);
    elTitle.textContent = `Тренажер за скілами — ${SUBJECT_LABEL[current]}`;

    if (!list.length) {
      elList.innerHTML = `
        <div class="card" style="padding:18px">
          Немає скілів для предмета: ${SUBJECT_LABEL[current]}
        </div>`;
      return;
    }

    elList.innerHTML = "";
    list.forEach(skill => {
      const a = document.createElement("a");
      a.className = "tile";
      // можна вести в будь-який режим, що вміє фільтрувати за skill і subject
      a.href = `switch.html?skill=${encodeURIComponent(skill)}&subject=${current}`;
      a.innerHTML = `
        <div class="tile-title">${skill}</div>
        <div class="b5 muted">Натисни, щоб тренувати</div>
      `;
      elList.appendChild(a);
    });
  }

  renderTabs();
  renderSkills();
})();
