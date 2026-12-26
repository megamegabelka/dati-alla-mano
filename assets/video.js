// Video YouTube «al clic»: finché non si preme, nessuna connessione con YouTube (Google).
document.querySelectorAll("[data-yt]").forEach(function (box) {
  var id = box.dataset.yt;
  var b = document.createElement("button");
  b.type = "button";
  b.setAttribute("aria-label", "Riproduci il video (si carica da YouTube)");
  b.style.cssText = "display:block;position:relative;width:100%;aspect-ratio:16/9;padding:0;border:0;cursor:pointer;background:#000 url('" +
    box.dataset.poster + "') center/cover no-repeat";
  b.innerHTML = '<span aria-hidden="true" style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:76px;height:54px;border-radius:12px;background:rgba(0,0,0,.75);color:#fff;font-size:26px;line-height:54px">▶</span>';
  var note = document.createElement("p");
  note.className = "hint";
  note.innerHTML = 'Cliccando carichi il video da YouTube (Google), che riceve il tuo indirizzo IP e può usare cookie. <a href="../privacy/#video">Privacy</a>';
  b.addEventListener("click", function () {
    var f = document.createElement("iframe");
    f.src = "https://www.youtube-nocookie.com/embed/" + id + "?autoplay=1&rel=0";
    f.title = "Video Dati alla Mano";
    f.allow = "autoplay; encrypted-media; picture-in-picture";
    f.allowFullscreen = true;
    f.referrerPolicy = "strict-origin-when-cross-origin";
    f.style.cssText = "display:block;width:100%;aspect-ratio:16/9;border:0";
    b.replaceWith(f);
  });
  box.textContent = "";
  box.append(b, note);
});
