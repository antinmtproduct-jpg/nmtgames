window.nmt = window.nmt || {};
(function(){
  nmt.showResult = function(root, task, ok, extra){
    const res = document.createElement("div");
    res.className = "result";
    res.innerHTML = (ok? "✅ Правильно" : "❌ Неправильно") +
      (task.explanation ? "<br><em>"+task.explanation+"</em>" : "");
    root.appendChild(res);
  };
})();
