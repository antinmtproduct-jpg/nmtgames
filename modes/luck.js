(function(){
  const root = document.getElementById("root");
  const stTotal   = document.getElementById("st-total");
  const stCorrect = document.getElementById("st-correct");
  const stPercent = document.getElementById("st-percent");

  // 5 варіантів: А, Б, В, Г, Д
  const OPTS = ["А", "Б", "В", "Г", "Д"];
  // 5 раундів
  const MAX = 5;

  // 10 лайфхаків — випадково оберемо один у фіналі
// 10 лайфхаків — випадковий обирається у фіналі
    const HACKS = [
    "Якщо зовсім не знаєш – обирай Б. Статистика каже, що цей варіант випадає найчастіше 😉",
    "Не витрачай більше хвилини на одне питання — рухайся далі й повернешся пізніше.",
    "Коли сумніваєшся між двома — довірся інтуїції та обери той варіант, який виглядає більш конкретним.",
    "Іноді правильна відповідь довша за інші — уважно глянь на формулювання.",
    "Не бійся двічі підряд вибрати той самий варіант — це абсолютно нормально.",
    "Коли всі варіанти виглядають дивно, прикинь який хоча б граматично звучить правильно.",
    "Зроби глибокий вдих: інколи інтуїція працює краще, ніж довгі вагання.",
    "Пам’ятай: навчання в АнтиШколі в середньому додає +37.5 балів до результату НМТ 🚀",
    "Перед тестом виспися і поїж — це найсильніший лайфхак для мозку."
    ];


  let total = 0, correct = 0, round = 0;

  function updateStats(){
    stTotal.textContent = total;
    stCorrect.textContent = correct;
    stPercent.textContent = total ? Math.round(100*correct/total) + "%" : "0%";
  }

  function playRound(){
    root.innerHTML = "";
    round++;
    if (round > MAX){
      showEnd();
      return;
    }

    const card = document.createElement("div");
    card.className = "card-task";
    card.innerHTML = `<h2>Вгадай правильну відповідь</h2>
                      <p class="b5 muted">Одна з п’яти (А–Д) вибирається навмання.</p>`;

    const answer = OPTS[Math.floor(Math.random()*OPTS.length)];

    const grid = document.createElement("div");
    grid.className = "options";

    OPTS.forEach(opt=>{
      const btn = document.createElement("button");
      btn.className = "btn";
      btn.textContent = `Відповідь ${opt}`;
      btn.onclick = () => {
        total++;
        const ok = (opt === answer);
        if (ok) correct++;
        updateStats();

        // Заблокувати інші кнопки
        [...grid.querySelectorAll("button")].forEach(b=>b.disabled=true);

        const res = document.createElement("div");
        res.className = "result";
        res.textContent = ok ? "✅ Вгадано!" : `❌ Ні, правильна була ${answer}`;
        card.appendChild(res);

        const next = document.createElement("button");
        next.className = "btn";
        next.style.marginTop = "12px";
        next.textContent = round < MAX ? "Далі" : "Завершити";
        next.onclick = playRound;
        card.appendChild(next);
      };
      grid.appendChild(btn);
    });

    card.appendChild(grid);
    root.appendChild(card);
  }

  function showEnd(){
    root.innerHTML = "";
    const box = document.createElement("div");
    box.className = "card-task";
    const p = Math.round(100*correct/total);
    box.innerHTML = `<h2>Гру завершено!</h2>
      <p>Правильних: <strong>${correct}</strong> з ${total} (${p}%).</p>`;

    // Випадковий лайфхак
    const hack = HACKS[Math.floor(Math.random()*HACKS.length)];
    const hacks = document.createElement("div");
    hacks.className = "hacks";
    hacks.innerHTML = `<h3>Лайфхак для НМТ:</h3><p>${hack}</p>`;
    box.appendChild(hacks);

    const again = document.createElement("button");
    again.className = "btn";
    again.style.marginTop = "12px";
    again.textContent = "Спробувати ще раз";
    again.onclick = ()=>{
      total = 0; correct = 0; round = 0;
      updateStats();
      playRound();
    };
    box.appendChild(again);

    root.appendChild(box);
  }

  updateStats();
  playRound();
})();
