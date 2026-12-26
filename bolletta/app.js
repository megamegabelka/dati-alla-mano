(function () {
  // Link al video 21: da compilare quando il video è pubblicato (config.js ha solo il video 20).
  var VIDEO_21_URL = "https://www.youtube.com/watch?v=YIpueVKzXC4";

  var $ = function (id) { return document.getElementById(id); };
  var fmt = function (n, d) { return n.toLocaleString("it-IT", { maximumFractionDigits: d == null ? 0 : d, minimumFractionDigits: d || 0 }); };
  var eur = function (n) { return fmt(n, 2) + " €"; };
  var DAY = 86400000;
  function dn(s) { if (!s) return null; var p = s.split("-"); return Date.UTC(+p[0], +p[1] - 1, +p[2]) / DAY; }
  function ds(n) { var d = new Date(n * DAY); return d.getUTCDate() + "/" + (d.getUTCMonth() + 1) + "/" + d.getUTCFullYear(); }
  function addYears(n, y) { // 29 febbraio -> 28 febbraio
    var d = new Date(n * DAY), m = d.getUTCMonth(), day = d.getUTCDate();
    var r = new Date(Date.UTC(d.getUTCFullYear() + y, m, day));
    if (r.getUTCMonth() !== m) r = new Date(Date.UTC(d.getUTCFullYear() + y, m, 28));
    return r.getTime() / DAY;
  }
  function todayN() { var t = new Date(); return Date.UTC(t.getFullYear(), t.getMonth(), t.getDate()) / DAY; }
  function iso(n) { return new Date(n * DAY).toISOString().slice(0, 10); }

  // ======================= 1. RATEIZZAZIONE (logica pura) =======================
  // st: 'si' | 'no' | 'nd'  (nd = non so)
  var RATE_WINDOW_DAYS = 10, RATE_MIN_EUR = 50;
  function rateizzazione(i) {
    var out = { verdict: "nd", why: [], crit: [], deadline: null, days: null };
    if (!(i.amount > 0)) return { error: "Inserisci l'importo della bolletta." };
    if (i.due == null || i.today == null) return { error: "Inserisci la scadenza di pagamento e la data di oggi." };
    out.days = i.today - i.due; out.deadline = i.due + RATE_WINDOW_DAYS;

    // criteri
    var c = [];
    c.push({ st: i.periodicity, yes: "il venditore non ha rispettato la periodicità di fatturazione (anche una sola volta)", no: "periodicità di fatturazione rispettata", nd: "non sai se la periodicità è stata rispettata" });
    c.push({ st: i.anomalous, yes: "l'importo è «anomalo» (delibera 17/2016/R/com)", no: "importo non anomalo", nd: "non sai se l'importo è «anomalo» (il limite sul mercato libero non è nei nostri dati: verifica sull'Atlante ARERA)" });
    if (i.market === "protetto") {
      var ratio = { st: "no", yes: "", no: "", nd: "" };
      if (i.recalc === "no") {
        ratio.no = "non è un conguaglio: il confronto con le bollette stimate non si applica";
      } else if (i.fuel === "luce") {
        if (!(i.prev > 0)) { ratio.st = "nd"; ratio.nd = "manca la media delle bollette stimate"; }
        else if (i.amount > i.prev * 2.5) { ratio.st = "si"; ratio.yes = "il conguaglio (" + eur(i.amount) + ") supera di oltre il 150% la media delle bollette stimate (" + eur(i.prev) + ")"; }
        else if (i.amount <= i.prev * 1.5) { ratio.st = "no"; ratio.no = "il conguaglio non arriva al 150% della media delle bollette stimate (" + eur(i.prev) + ")"; }
        else { ratio.st = "nd"; ratio.nd = "il conguaglio è tra 1,5 e 2,5 volte la media delle stimate (" + eur(i.prev) + "): il testo ARERA dice «150%» e non possiamo escludere nessuna delle due letture («è il 150% della media» o «supera la media del 150%»). Controlla l'Atlante o chiedi allo Sportello"; }
      } else { // gas
        if (!(i.prev > 0)) { ratio.st = "nd"; ratio.nd = "manca la più alta delle bollette stimate"; }
        else if (!(i.amount > i.prev * 2)) { ratio.st = "no"; ratio.no = "il conguaglio (" + eur(i.amount) + ") non supera il doppio della più alta bolletta stimata (" + eur(i.prev) + ")"; }
        else if (i.monthly === "si") { ratio.st = "no"; ratio.no = "le bollette sono mensili: per il gas questo caso è escluso"; }
        else if (i.seasonal === "si") { ratio.st = "no"; ratio.no = "l'aumento dipende solo dalla stagione (estate/inverno): escluso"; }
        else if (i.monthly === "nd" || i.seasonal === "nd") { ratio.st = "nd"; ratio.nd = "il conguaglio supera il doppio della più alta stimata (" + eur(i.prev) + "), ma non sai se le bollette sono mensili o se l'aumento è solo stagionale (casi esclusi)"; }
        else { ratio.st = "si"; ratio.yes = "il conguaglio (" + eur(i.amount) + ") supera più del doppio la più alta bolletta stimata (" + eur(i.prev) + "), senza bollette mensili né aumento solo stagionale"; }
      }
      c.push(ratio);
      c.push({ st: i.meter, yes: "contatore guasto con consumi non registrati inclusi nel conto", no: "nessun guasto del contatore", nd: "non sai se il contatore è risultato guasto" });
      if (i.fuel === "gas") c.push({ st: i.missed, yes: "contatore accessibile e ricalcolo dovuto a letture mancate", no: "nessun ricalcolo per letture mancate", nd: "non sai se il ricalcolo nasce da letture mancate" });
    }
    var anyYes = c.filter(function (x) { return x.st === "si" || x.st === "yes"; });
    var anyNd = c.filter(function (x) { return x.st === "nd"; });
    out.crit = c;
    var met = anyYes.length ? "si" : anyNd.length ? "nd" : "no";

    var okAmount = i.amount > RATE_MIN_EUR, okWindow = out.days <= RATE_WINDOW_DAYS;
    if (!okAmount) {
      out.verdict = "no";
      out.why.push("L'importo (" + eur(i.amount) + ") non supera 50 €: sotto questa soglia la rata non è un diritto (il venditore può comunque accettare).");
    } else if (met === "no") {
      out.verdict = "no";
      out.why.push("Nessuna delle condizioni previste dalle regole ARERA risulta soddisfatta: la rata dipende dal venditore.");
    } else if (!okWindow) {
      out.verdict = "no";
      out.why.push("Sono passati " + out.days + " giorni dalla scadenza: il diritto va esercitato entro 10 giorni (fino al " + ds(out.deadline) + "). Dopo, la rata è a discrezione del venditore: chiedila comunque.");
      if (met === "si") out.why.push("Le condizioni sembrano soddisfatte, ma la finestra è chiusa.");
    } else if (met === "si") {
      out.verdict = "si";
    } else {
      out.verdict = "nd";
    }
    out.met = met;
    return out;
  }

  // ======================= 2. PRESCRIZIONE =======================
  var RULE_START = { luce: "2018-03-01", gas: "2019-01-01" };
  function prescrizione(i) {
    var s = dn(i.start), e = dn(i.end), b = dn(i.bill);
    if (s == null || e == null || b == null) return { error: "Inserisci inizio e fine del periodo e la data della bolletta." };
    if (e < s) return { error: "La fine del periodo è prima dell'inizio." };
    if (b < e) return { error: "La data della bolletta è prima della fine del periodo di consumo." };
    var total = e - s + 1;
    var rs = dn(RULE_START[i.fuel]);
    if (b < rs) return { inForce: false, ruleStart: rs, total: total };
    var cutoff = addYears(b, -2);            // un giorno è prescrivibile se cade PRIMA di cutoff
    var past = Math.max(0, Math.min(e + 1, cutoff) - s);
    return { inForce: true, ruleStart: rs, cutoff: cutoff, total: total, past: past, share: past / total, lastPast: s + past - 1 };
  }

  // ======================= 3. GAS =======================
  function scomponi(m3, row) {
    if (!(m3 > 0)) return { error: "Inserisci i metri cubi." };
    var keys = [["materia", "Materia gas naturale", "acquisto del gas, parte commerciale del venditore"], ["trasporto", "Trasporto e contatore", "reti di trasporto e distribuzione, misura dei consumi"], ["oneri", "Oneri di sistema", "costi generali del sistema gas"], ["imposte", "Imposte", "accise, addizionale regionale e IVA"]];
    var parts = keys.map(function (k) { var v = m3 * row[k[0]] / 100; return { key: k[0], label: k[1], note: k[2], eur: v, pct: row[k[0]] / row.totale * 100 }; });
    return { total: m3 * row.totale / 100, perM3: row.totale / 100, parts: parts };
  }

  window.BOLL = { rateizzazione: rateizzazione, prescrizione: prescrizione, scomponi: scomponi, dn: dn, addYears: addYears };

  // ======================= UI =======================
  function info(t) { return '<details class="info"><summary aria-label="Fonte">i</summary><div>' + t + '</div></details>'; }
  function tri(id, name, def) {
    $(id).innerHTML = [["si", "Sì"], ["no", "No"], ["nd", "Non so"]].map(function (o) {
      return '<label><input type="radio" name="' + name + '" value="' + o[0] + '"' + (o[0] === def ? " checked" : "") + '><span>' + o[1] + '</span></label>';
    }).join("");
  }
  function val(name) { var r = document.querySelector('input[name="' + name + '"]:checked'); return r ? r.value : null; }
  function num(id) { var v = parseFloat($(id).value); return isNaN(v) ? null : v; }

  // --- 1
  tri("rMonthly", "rMonthly", "no"); tri("rSeas", "rSeas", "no"); tri("rMeter", "rMeter", "no"); tri("rMiss", "rMiss", "no");
  tri("rPer", "rPer", "si"); tri("rAnom", "rAnom", "nd");
  $("rToday").value = iso(todayN());
  var D_REASON = { si: "Sì", no: "No", nd: "Non so" };
  function renderR() {
    var fuel = val("rFuel"), mkt = val("rMkt"), prot = mkt === "protetto", gas = fuel === "gas";
    $("rProt").classList.toggle("hide", !prot);
    $("rLuceBox").classList.toggle("hide", gas); $("rGasBox").classList.toggle("hide", !gas);
    $("rMissBox").classList.toggle("hide", !gas);
    $("rRecalcBox").classList.toggle("hide", val("rRecalc") === "no");
    var r = rateizzazione({
      fuel: fuel, market: mkt, amount: num("rAmt"), due: dn($("rDue").value), today: dn($("rToday").value),
      prev: num(gas ? "rMax" : "rAvg"), recalc: val("rRecalc"), monthly: val("rMonthly"), seasonal: val("rSeas"),
      meter: val("rMeter"), missed: val("rMiss"), periodicity: val("rPer") === "si" ? "no" : val("rPer") === "no" ? "si" : "nd", anomalous: val("rAnom")
    });
    var el = $("rOut");
    if (r.error) { el.innerHTML = '<div class="warn">' + r.error + '</div>'; return; }
    var head = { si: ["Sì, è un tuo diritto", "yes"], no: ["No, o a discrezione del venditore", "no"], nd: ["Non possiamo dirlo", "nd"] }[r.verdict];
    var h = '<div class="verdict ' + head[1] + '"><div class="big">' + head[0] + '</div>';
    var lines = r.why.slice();
    r.crit.forEach(function (c) {
      if (c.st === "si") lines.push("✔ " + c.yes);
      else if (c.st === "nd") lines.push("? " + c.nd);
    });
    if (r.verdict === "no" && r.met === "no") r.crit.forEach(function (c) { if (c.st === "no" && c.no) lines.push("✘ " + c.no); });
    if (lines.length) h += '<ul>' + lines.map(function (l) { return '<li>' + l + '</li>'; }).join("") + '</ul>';
    h += '</div>';
    if (r.verdict === "nd") h += '<div class="warn">Controlla le risposte «Non so» sul tuo contratto o chiedi al venditore; puoi anche verificare sull\'<a href="https://www.arera.it/atlante-per-il-consumatore/' + (gas ? "gas" : "elettricita") + '/la-bolletta/invio-e-pagamento/in-quali-casi-la-bolletta-puo-essere-pagata-a-rate" target="_blank" rel="noopener">Atlante ARERA</a> o allo Sportello (800 166 654).</div>';
    h += '<div class="card"><b>Come si chiede</b><ul style="margin:6px 0 0;padding-left:20px">' +
      '<li>Scrivi al venditore <b>entro 10 giorni dalla scadenza</b> (qui: entro il ' + ds(r.deadline) + '). Dopo quel termine la rata è a discrezione del venditore.</li>' +
      '<li>La rata è in <b>almeno due pagamenti uguali</b>; in media tante rate quante erano le bollette stimate dopo l\'ultimo ricalcolo, con la stessa periodicità delle bollette normali.</li>' +
      '<li>Sull\'importo rateizzato si pagano <b>interessi al tasso BCE</b>. Le rateizzazioni non si sommano.</li>' +
      '<li>Se cambi venditore prima di finire il piano, il venditore può chiederti il saldo residuo.</li>' +
      '<li>La possibilità di chiedere la rata deve essere indicata in bolletta.</li></ul>' +
      '<div class="src">Fonte: ARERA, Atlante per il consumatore, «Come si può ottenere la rateizzazione» (luce e gas); delibere 463/2016/R/com, 555/2017/R/com. Se il venditore rifiuta: reclamo, poi Sportello per il consumatore 800 166 654 e Servizio Conciliazione.</div></div>';
    el.innerHTML = h;
  }
  $("fR").addEventListener("input", renderR); $("fR").addEventListener("change", renderR);

  // --- 2
  $("pBill").value = iso(todayN());
  function renderP() {
    var r = prescrizione({ fuel: val("pFuel"), start: $("pStart").value, end: $("pEnd").value, bill: $("pBill").value });
    var el = $("pOut");
    if (r.error) { el.innerHTML = '<div class="warn err">' + r.error + '</div>'; return; }
    var h = "";
    if (!r.inForce) {
      h = '<div class="verdict nd"><div class="big">Regola non ancora in vigore</div><ul><li>La data della bolletta precede l\'inizio della prescrizione biennale per ' + (val("pFuel") === "gas" ? "il gas (" : "la luce (") + ds(r.ruleStart) + '): non calcoliamo importi prescritti. Per queste bollette valeva un termine più lungo.</li></ul></div>';
    } else if (r.past === 0) {
      h = '<div class="verdict no"><div class="big">Nessun giorno prescrivibile</div><ul><li>Il limite dei due anni cade il ' + ds(r.cutoff) + ': tutto il periodo (' + ds(dn($("pStart").value)) + "–" + ds(dn($("pEnd").value)) + ') è dopo, o proprio su quella data. Un consumo di esattamente due anni prima non è «più vecchio di due anni».</li></ul></div>';
    } else {
      var all = r.past === r.total;
      h = '<div class="verdict yes"><div class="big">' + (all ? "Tutto il periodo è più vecchio di due anni" : fmt(r.past) + " giorni su " + fmt(r.total) + " sono più vecchi di due anni") + '</div><ul>' +
        '<li>Limite dei due anni: <b>' + ds(r.cutoff) + '</b> (data della bolletta meno due anni). Sono prescrivibili i consumi fino al <b>' + ds(r.lastPast) + '</b>, cioè il ' + fmt(r.share * 100, r.share === 1 ? 0 : 1) + '% dei giorni del periodo.</li>' +
        '<li>Non dividere l\'importo in proporzione ai giorni: i consumi non sono uguali ogni giorno (il gas, d\'inverno, pesa di più). La parte da escludere è quella che la bolletta indica per i consumi più vecchi di due anni.</li>' +
        '</ul></div>';
    }
    if (r.inForce && r.past > 0) {
      h += '<div class="warn err"><b>La prescrizione non è automatica.</b> Se non la fai valere, la bolletta resta dovuta. Vale anche per i ricalcoli di bollette già emesse e per le quote fisse e variabili. Non cancella i pagamenti normali dei consumi recenti.</div>' +
        '<div class="card"><b>Cosa fare</b><ol class="q">' +
        '<li>Cerca in bolletta l\'avviso sugli <b>importi prescrivibili</b>: il venditore deve indicare questa possibilità, allegare il <b>modulo</b> e dare un indirizzo e-mail o postale per inviarlo; le somme oltre due anni vanno in una bolletta separata o ben evidenziate.</li>' +
        '<li>Compila il modulo (o scrivi al venditore) e <b>invialo per iscritto</b>.</li>' +
        '<li><b>Conserva la prova dell\'invio</b> (ricevuta della PEC o della raccomandata).</li>' +
        '<li>Se il venditore non è d\'accordo: <b>reclamo</b> al venditore, poi <b>Sportello per il consumatore</b> ARERA (800 166 654) e <b>Servizio Conciliazione</b>.</li>' +
        '</ol><div class="hint">Eccezioni: la prescrizione si sospende solo in casi stretti del Codice civile, soprattutto se il debitore è stato ingannato (art. 2941 n. 8). Per i consumi più vecchi puoi invocarla dal 1.01.2020 anche se il ritardo dipende da una lettura sbagliata o mancata. Non esiste un nostro modello di lettera: usa il modulo del venditore e le pagine ARERA nelle fonti qui sopra.</div></div>';
    }
    h += '<div class="hint">Date di inizio della regola: luce 1.03.2018, gas 1.01.2019 (ARERA, delibera 569/2018/R/com).</div>';
    el.innerHTML = h;
  }
  $("fP").addEventListener("input", renderP); $("fP").addEventListener("change", renderP);

  // --- 3
  var MONTHS = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"];
  var gasRows = {};
  function renderG() {
    var el = $("gOut"), row = gasRows[$("gMonth").value];
    if (!row) { el.innerHTML = '<div class="warn err">Dati non caricati: apri la pagina da un server (per es. <code>python3 -m http.server</code>) o dal sito.</div>'; return; }
    var r = scomponi(num("gM3"), row);
    if (r.error) { el.innerHTML = '<div class="warn">' + r.error + '</div>'; return; }
    var h = '<div class="card"><div class="res real"><h3>Totale per ' + fmt(num("gM3")) + ' Smc, prezzo di ' + MONTHS[+$("gMonth").value.slice(5) - 1] + ' 2026</h3><div class="big">' + eur(r.total) + ' <small>(' + fmt(r.perM3, 4) + ' €/Smc)</small></div></div>' +
      '<table class="t" style="margin-top:12px"><thead><tr><th>Voce</th><th>€</th><th>%</th></tr></thead><tbody>' +
      r.parts.map(function (p) {
        return '<tr><td>' + p.label + '<div class="hint">' + p.note + '</div><div class="bar" style="width:' + fmt(p.pct, 1).replace(",", ".") + '%"></div></td><td><b>' + eur(p.eur) + '</b></td><td>' + fmt(p.pct, 1) + '%</td></tr>';
      }).join("") + '</tbody></table>' +
      '<div class="hint">Le cifre sono arrotondate al centesimo. Prezzi ARERA in c€/Smc per il mese: totale ' + fmt(row.totale, 2) + ', materia ' + fmt(row.materia, 2) + ', trasporto ' + fmt(row.trasporto, 2) + ', oneri ' + fmt(row.oneri, 2) + ', imposte ' + fmt(row.imposte, 2) + '.</div></div>';
    el.innerHTML = h;
  }
  fetch("../data/bolletta_gas_tutela_vulnerabilita_2026.csv").then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (t) {
    var lines = t.trim().split(/\r?\n/), head = lines[0].split(",");
    lines.slice(1).forEach(function (l) {
      var c = l.split(","), o = {}; head.forEach(function (k, j) { o[k] = k === "month" ? c[j] : parseFloat(c[j]); });
      o.totale = o.totale_c_mc; gasRows[o.month] = o;
    });
    var months = Object.keys(gasRows).sort();
    $("gMonth").innerHTML = months.map(function (m) { return '<option value="' + m + '"' + (m === "2026-11" ? " selected" : "") + '>' + MONTHS[+m.slice(5) - 1] + '</option>'; }).join("");
    renderG();
  }).catch(function () { renderG(); });
  $("fG").addEventListener("input", renderG); $("fG").addEventListener("change", renderG);

  // --- link
  var cfg = window.DAM_CONFIG || {};
  document.querySelectorAll("[data-link]").forEach(function (a) {
    var u = a.dataset.link === "video" ? VIDEO_21_URL : cfg.CHANNEL_URL;
    if (u) a.href = u; else a.removeAttribute("href");
  });

  $("rDue").value = iso(todayN() - 3);
  renderR(); renderP();
})();
