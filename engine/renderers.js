// engine/renderers.js
(function () {
  if (!window.nmt) window.nmt = {};
  const nmt = window.nmt;

  function el(tag, attrs = {}, ...kids) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === "class") e.className = v;
      else if (k === "html") e.innerHTML = v;
      else e.setAttribute(k, v);
    }
    for (const k of kids) {
      if (k == null) continue;
      if (typeof k === "string") e.appendChild(document.createTextNode(k));
      else e.appendChild(k);
    }
    return e;
  }

  function enableTypeset($root) {
    nmt.typesetMath($root);
    nmt.typesetOnMutation($root);
  }

  function renderBoolean(task, variant, $root, onAnswer) {
    const box = el("div", { class: "card-task" });
    box.appendChild(el("div", { class: "badge" }, "Так / Ні"));
    box.appendChild(el("h2", { html: variant.statement || task.body?.text || "" }));
    const actions = el("div", { class: "center actions" });
    const no = el("button", { class: "btn", "aria-label": "Ні" }, el("span", { class: "icon bad" }, "👎"));
    const yes = el("button", { class: "btn", "aria-label": "Так" }, el("span", { class: "icon ok" }, "👍"));
    no.onclick = () => onAnswer(false);
    yes.onclick = () => onAnswer(true);
    actions.append(no, yes);
    box.appendChild(actions);
    $root.appendChild(box);
    enableTypeset($root);
  }

  function renderMCQ(task, variant, $root, onAnswer) {
    const box = el("div", { class: "card-task" });
    box.appendChild(el("div", { class: "badge" }, "Вибір однієї/кількох"));
    box.appendChild(el("h2", { html: task.body?.text || "" }));

    const original = variant.options.slice();
    const options = variant.shuffle ? original.slice() : original;
    if (variant.shuffle) {
      for (let i = options.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [options[i], options[j]] = [options[j], options[i]];
      }
    }
    const correctNow = new Set(
      (variant.correct || []).map((idx) =>
        variant.shuffle ? options.indexOf(original[idx]) : idx
      )
    );

    const wrap = el("div", { class: "options" });
    options.forEach((txt, idx) => {
      const b = el("button", { class: "option", html: txt });
      b.onclick = () => {
        const ok = correctNow.has(idx);
        onAnswer(ok, { selected: idx, correctSet: correctNow });
        b.classList.add(ok ? "correct" : "wrong");
      };
      wrap.appendChild(b);
    });
    box.appendChild(wrap);
    $root.appendChild(box);
    enableTypeset($root);
  }

  function renderShort(task, variant, $root, onAnswer) {
    const box = el("div", { class: "card-task" });
    box.appendChild(el("div", { class: "badge" }, "Коротка відповідь"));
    box.appendChild(el("h2", { html: task.body?.text || "" }));
    const inp = el("input", { type: "text", class: "pill", placeholder: "Ваша відповідь", "aria-label": "Введіть відповідь" });
    const btn = el("button", { class: "btn primary" }, "Перевірити");
    btn.onclick = () => {
      const v = (inp.value || "").trim().toLowerCase();
      const ok = (variant.answers || []).some((a) => a.trim().toLowerCase() === v);
      onAnswer(ok, { value: v });
    };
    box.appendChild(el("div", { class: "actions" }, inp, btn));
    $root.appendChild(box);
    enableTypeset($root);
  }

  function renderMatch(task, variant, $root, onAnswer) {
    const box = el("div", { class: "card-task" });
    box.appendChild(el("div", { class: "badge" }, "Установіть відповідності"));
    box.appendChild(el("h2", { html: task.body?.text || "" }));

    const right = variant.right.slice();
    const grid = el("div", { class: "grid2" });
    const selects = [];

    variant.left.forEach((L) => {
      const wrap = el("div", { class: "pill" });
      const lbl = el("div", { style: "margin-bottom:6px;font-weight:600" }, L.text);
      const sel = el("select", { class: "pill", style: "width:100%" });
      sel.appendChild(el("option", { value: "" }, "— Оберіть —"));
      right.forEach((R) => sel.appendChild(el("option", { value: R.id }, R.text)));
      wrap.append(lbl, sel);
      grid.appendChild(wrap);
      selects.push({ L, sel });
    });

    const btn = el("button", { class: "btn primary", style: "margin-top:12px" }, "Перевірити");
    btn.onclick = () => {
      const key = new Set(variant.pairs.map((p) => p.join("|")));
      let correctCount = 0;
      selects.forEach(({ L, sel }) => {
        if (key.has(L.id + "|" + sel.value)) correctCount++;
      });
      onAnswer(correctCount === variant.left.length, { correctCount });
    };

    box.append(grid, btn);
    $root.appendChild(box);
    enableTypeset($root);
  }

  function renderSequence(task, variant, $root, onAnswer) {
    const box = el("div", { class: "card-task" });
    box.appendChild(el("div", { class: "badge" }, "Упорядкуйте кроки"));
    box.appendChild(el("h2", { html: task.body?.text || "" }));

    const list = el("div", {});
    const items = variant.items.map((x) => ({ id: x.id, text: x.text }));
    for (let i = items.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [items[i], items[j]] = [items[j], items[i]];
    }

    function makeDraggable(it) {
      const d = el("div", { class: "draggable", draggable: "true", "data-id": it.id, html: it.text });
      d.addEventListener("dragstart", (e) => e.dataTransfer.setData("text/plain", it.id));
      d.addEventListener("dragover", (e) => e.preventDefault());
      d.addEventListener("drop", (e) => {
        e.preventDefault();
        const draggedId = e.dataTransfer.getData("text/plain");
        const draggedEl = list.querySelector(`[data-id="${draggedId}"]`);
        list.insertBefore(draggedEl, d.nextSibling);
      });
      return d;
    }

    items.forEach((it) => list.appendChild(makeDraggable(it)));

    const btn = el("button", { class: "btn primary", style: "margin-top:12px" }, "Перевірити");
    btn.onclick = () => {
      const order = Array.from(list.children).map((ch) => ch.getAttribute("data-id"));
      const ok = JSON.stringify(order) === JSON.stringify(variant.correctOrder);
      onAnswer(ok, { order });
    };

    box.append(list, btn);
    $root.appendChild(box);
    enableTypeset($root);
  }

  nmt.renderers = {
    boolean: renderBoolean,
    multiple_choice: renderMCQ,
    short_answer: renderShort,
    match: renderMatch,
    sequence: renderSequence,
  };
})();
