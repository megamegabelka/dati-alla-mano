// Modulo di iscrizione (checklist + newsletter) senza script di terzi.
// Invia i dati a SendPulse solo quando si preme il pulsante; nessun cookie, nessun salvataggio nel browser.
// data-hash = modulo SendPulse 257020 «Dati alla Mano — checklist bolletta (sito)» (doppia conferma, lingua IT, rubrica «Dati alla Mano — sito»).
(function () {
  var f = document.getElementById('fIscr');
  if (!f) return;
  var msg = document.getElementById('iMsg');
  var btn = f.querySelector('button');
  function say(text, cls) { msg.textContent = text; msg.className = 'imsg ' + (cls || ''); }
  f.addEventListener('submit', function (e) {
    e.preventDefault();
    var em = f.querySelector('input[type=email]');
    var ok = f.querySelector('input[type=checkbox]');
    var addr = em.value.trim();
    if (!addr || !em.checkValidity()) { say("Controlla l'indirizzo e-mail.", 'bad'); em.focus(); return; }
    if (!ok.checked) { say('Per iscriverti spunta la casella del consenso.', 'bad'); ok.focus(); return; }
    var d = new URLSearchParams();
    d.append('sform[hash]', f.getAttribute('data-hash'));
    d.append('sform[email]', addr);
    d.append('sform[' + f.getAttribute('data-consent') + ']', 'yes');
    d.append('sform[YXV0b1NpdGU=]', location.hostname); // btoa("autoSite")
    btn.disabled = true; say('Invio in corso…');
    fetch('https://web.webformscr.com/members/forms/jsonp-submit', { method: 'POST', body: d, credentials: 'omit' })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (j && j.status === 'success') {
          f.innerHTML = '';
          var h = document.createElement('p'); h.className = 'big'; h.textContent = 'Controlla la posta';
          var p = document.createElement('p');
          p.textContent = 'Ti abbiamo scritto a ' + addr + '. Apri l\u2019e-mail «Conferma la tua iscrizione» e clicca sul pulsante: si apre la pagina da cui scaricare la checklist. Non la trovi? Guarda nello spam o tra le promozioni.';
          f.appendChild(h); f.appendChild(p);
        } else { throw new Error('ko'); }
      })
      .catch(function () {
        btn.disabled = false;
        say('Non siamo riusciti a iscriverti. Riprova tra poco o scrivici a info@datialamano.com.', 'bad');
      });
  });
})();
