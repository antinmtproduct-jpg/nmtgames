// НМТ Switch: нескінченні картки з міксу предметів, drag-свайп + кнопки
(async function () {
  const deck       = document.getElementById("deck");
  const btnNo      = document.getElementById("btn-no");
  const btnYes     = document.getElementById("btn-yes");
  const stTotal    = document.getElementById("st-total");
  const stCorrect  = document.getElementById("st-correct");
  const stPercent  = document.getElementById("st-percent");
  const stBar      = document.getElementById("st-bar");

  // 1) Дані
  const manifest = await nmt.fetchManifest();
  const tasks    = await nmt.loadAllTasks(manifest);

  const ALLOWED = new Set(["math", "eng", "ukr", "history"]);
  const pool = tasks.filter(t =>
    ALLOWED.has((t.subject || "").toLowerCase()) && t.variants?.boolean
  );

  if (!pool.length) {
    deck.innerHTML = `<div class="card"><div class="question"><h2>Немає запитань типу Так/Ні</h2></div></div>`;
    return;
  }

  const SUBJECT_LABEL = {
    math: "Математика",
    eng: "Англійська",
    ukr: "Українська",
    history: "Історія",
  };

  // 2) Статистика
  let total = 0, correct = 0;
  function updateStats() {
    stTotal.textContent   = total;
    stCorrect.textContent = correct;
    const p = total ? Math.round((100 * correct) / total) : 0;
    stPercent.textContent = p + "%";
    stBar.style.width     = p + "%";
  }
  updateStats();

  const rnd = () => pool[Math.floor(Math.random() * pool.length)];

  // 3) Черга current/next/next2
  const queue = [rnd(), rnd(), rnd()];

  // 4) DOM трійки карток
  let $top    = makeCard(queue[0]); $top.classList.add("top");
  let $under  = makeCard(queue[1]); $under.classList.add("under");
  let $under2 = makeCard(queue[2]); $under2.classList.add("under2");
  deck.append($under2, $under, $top);
  nmt.typesetMath(deck);

  // блокування під час анімації
  let animating = false;

  // 5) Кнопки
  btnNo.onclick  = () => !animating && finalize("left");
  btnYes.onclick = () => !animating && finalize("right");

  // 6) Завершення свайпу (виліт + підсвітка картки)
  function finalize(dir) {
    if (animating) return;
    animating = true;

    const task    = queue[0];
    const isRight = (dir === "right");
    const ok      = (isRight === !!task.variants.boolean.value);

    total++;
    if (ok) correct++;
    updateStats();

    // прибрати інлайн-трансформацію після drag (щоб .fly-* спрацювали)
    $top.style.transition = "";
    $top.style.transform  = "";
    void $top.offsetWidth; // reflow

    // підсвітка саме картки (анімація на keyframes у CSS) + виліт
    $top.classList.add("fly", isRight ? "fly-right" : "fly-left", ok ? "result-ok" : "result-bad");

    // підняття підкладки
    $under.classList.add("promote");

    let done = false;
    const CLEANUP_DELAY = 480; // трішки більше за CSS-тривалість .36s

    const onGone = () => {
      if (done) return;
      done = true;

      // зняти службові класи з колишньої top
      $top.classList.remove("fly", "fly-right", "fly-left", "result-ok", "result-bad", "dragging");

      // зсунути чергу
      queue.shift();
      queue.push(rnd());

      // стара top → на дно з новим контентом
      $top.className = "card under2";
      setCardContent($top, queue[2]);

      // стара under → top (контент вже є)
      $under.className = "card top";

      // стара under2 → under
      $under2.className = "card under";

      // переставити посилання
      const tmp = $top;
      $top      = $under;
      $under    = $under2;
      $under2   = tmp;

      attachDrag($top);
      nmt.typesetMath(deck);

      animating = false;
    };

    // слухач закінчення transition
    $top.addEventListener("transitionend", onGone, { once: true });
    // фолбек
    setTimeout(onGone, CLEANUP_DELAY);
  }

  // 7) Створення та наповнення карток
  function makeCard(task) {
    const el = document.createElement("div");
    el.className = "card";
    setCardContent(el, task);
    attachDrag(el);
    return el;
  }

  function setCardContent(el, task) {
    const subjKey = (task.subject || "").toLowerCase();
    const subject = SUBJECT_LABEL[subjKey] || task.subject || "Предмет";
    const theme   = task.theme || task.topic || "Тема";
    const skill   = task.skills || "Скіл";
    const text    = task.variants?.boolean?.statement || task.body?.text || "";

    el.innerHTML = `
      <div class="cap">
        <div class="subject">${subject}</div>
        <div class="theme">${theme}</div>
      </div>
      <div class="question"><h2>${text}</h2></div>
      <div class="skill">Скіл: <strong>${skill} </strong></div>
      <div class="float-badge like">ТАК</div>
      <div class="float-badge nope">НІ</div>
    `;
  }

  // 8) Drag-свайп (з порогом старту і межами)
  function attachDrag(card) {
    // зняти попередні слухачі
    card.onpointerdown = null;

    let pressed = false, dragging = false;
    let startX = 0, startY = 0, dx = 0, dy = 0;
    let tx = 0, ty = 0, rot = 0, raf = 0;

    const like = card.querySelector(".like");
    const nope = card.querySelector(".nope");

    const START_DRAG = 10;   // до цього вважаємо просто тап
    const MAX_X      = 150;  // обмеження горизонтального зсуву
    const MAX_Y      = 34;   // легка вертикальна амплітуда
    const THRESH     = 110;  // поріг прийняття рішення
    const ROT_K      = 16;   // коеф. обертання

    card.addEventListener("pointerdown", (e) => {
      if (animating) return;
      if (!card.classList.contains("top")) return;

      pressed = true;
      dragging = false;
      startX = e.clientX;
      startY = e.clientY;
      dx = dy = tx = ty = rot = 0;

      card.setPointerCapture(e.pointerId);
      card.style.transition = "none";
      loop();
    });

    card.addEventListener("pointermove", (e) => {
      if (!pressed || animating) return;

      dx = e.clientX - startX;
      dy = e.clientY - startY;

      if (!dragging) {
        if (Math.hypot(dx, dy) < START_DRAG) return; // ще тап
        dragging = true;
        card.classList.add("dragging");
      }

      tx = clamp(dx, -MAX_X, MAX_X);
      ty = clamp(dy, -MAX_Y, MAX_Y);
      rot = tx / ROT_K;

      const op = Math.min(1, Math.abs(tx) / THRESH);
      like.style.opacity = tx > 0 ? op : 0;
      nope.style.opacity = tx < 0 ? op : 0;

      e.preventDefault();
    }, { passive: false });

    const end = () => {
      if (!pressed) return;
      pressed = false;
      cancelAnimationFrame(raf);
      card.classList.remove("dragging");
      like.style.opacity = 0;
      nope.style.opacity = 0;

      if (dragging && Math.abs(dx) > THRESH) {
        // приймаємо рішення — виліт без відкату
        finalize(dx > 0 ? "right" : "left");
      } else {
        // м'який відкат у нуль
        card.style.transition = "transform .32s cubic-bezier(.22,.61,.36,1)";
        card.style.transform  = "translate3d(0,0,0) rotate(0deg)";
      }
      dragging = false;
    };

    card.addEventListener("pointerup", end);
    card.addEventListener("pointercancel", end);
    card.addEventListener("lostpointercapture", end);

    function loop() {
      if (dragging) {
        card.style.transform = `translate3d(${tx}px,${ty}px,0) rotate(${rot}deg)`;
      }
      if (pressed) raf = requestAnimationFrame(loop);
    }
  }

  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
})();
