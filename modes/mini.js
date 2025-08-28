(async function(){
  const root = document.getElementById("root");
  const bar  = document.getElementById("bar");

  const manifest = await nmt.fetchManifest();
  const tasks = await nmt.loadAllTasks(manifest);
  nmt.shuffle(tasks);

  const wantsOrder = ["multiple_choice","short_answer","match","sequence","boolean"];
  const total = Math.min(10, tasks.length);
  let i = 0, score = 0;

  function renderOne(task){
    const key = nmt.pickVariantKey(task, wantsOrder);
    if(!key) return false; // якщо завдання не має жодного з бажаних варіантів
    const variant = task.variants[key];

    const holder = document.createElement("div");
    root.appendChild(holder);

    nmt.renderers[key](task, variant, holder, (ok)=> {
      if(ok) score += (task.scoring?.points || 1);
      nmt.showResult(holder, task, ok);
      const nextBtn = document.createElement("button");
      nextBtn.className = "btn";
      nextBtn.style.marginTop = "10px";
      nextBtn.textContent = "Далі";
      nextBtn.onclick = ()=> step();
      holder.appendChild(nextBtn);
    });
    return true;
  }

  function step(){
    root.innerHTML = "";
    if(i>=total){
      const end = document.createElement("div");
      end.className = "card-task";
      end.innerHTML = `<h2>Міні-НМТ завершено</h2><p>Рахунок: <strong>${score}</strong></p>`;
      root.appendChild(end);
      return;
    }
    bar.style.width = ((i/total)*100) + "%";
    // шукаємо наступне завдання, що має хоча б один потрібний варіант
    while(i<tasks.length){
      const ok = renderOne(tasks[i]);
      i++;
      if(ok) break;
    }
  }

  step();
})();
