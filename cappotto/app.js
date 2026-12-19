(function () {
  var D = window.DAM, $ = function (id) { return document.getElementById(id); };
  var fmt = function (n, d) { return n.toLocaleString("it-IT", { maximumFractionDigits: d == null ? 0 : d, minimumFractionDigits: d || 0 }); };
  var WORK = { finestre: "le finestre", cappotto: "il cappotto", tetto: "il tetto" };
  function info(t) { return '<details class="info"><summary aria-label="Fonte">i</summary><div>' + t + '</div></details>'; }
  var I = {
    price: "Costo per kWh risparmiato in un anno = investimento ÷ risparmio annuo dichiarato, lavori Ecobonus conclusi nel 2025 (ENEA, Rapporto detrazioni 2026, tab. 2.16–2.17; calcolo del canale). In energia primaria: ×1,05 per il gas (DM 26.06.2015 e DM 28.10.2025).",
    gas: "0,114 €/kWh: Eurostat nrg_pc_202, Italia, 1° semestre 2026 (0,1137). 0,167 €/kWh: ARERA, novembre 2026, ≈179 cent/Smc ÷ 10,70 kWh/Smc (tutela vulnerabili: non è il prezzo medio di mercato).",
    real: "Uno studio su 3.400 case tedesche: si consuma in media il 30% di calore in meno di quanto calcolato; il risparmio reale è quindi più basso (Sunikka-Blank &amp; Galvin 2012, Building Research &amp; Information 40(3), DOI 10.1080/09613218.2012.690952). È un valore medio, non una previsione per la tua casa.",
    ppm: "Spesa dichiarata ÷ superficie, Ecobonus 2025 (ENEA, Rapporto detrazioni 2026, tab. 2.12): finestre ≈883 €/m², cappotto ≈182 €/m², tetto ≈143 €/m². Medie nazionali, includono lavoro, ponteggi e IVA.",
    ded: "Detrazione IRPEF in 10 quote annuali; 50% abitazione principale, 36% altre, anni 2025–2026 (Agenzia delle Entrate, guida «Riqualificazione energetica», 2026). Qui togliamo la detrazione dal costo, senza tener conto del valore del denaro."
  };
  var DEFAULT_PPM = D.AVG_EUR_M2;

  // ---- vita utile
  $("life").innerHTML =
    '<table style="width:100%;border-collapse:collapse"><tbody>' +
    [["Cappotto (isolamento a cappotto)", "25–45 anni", "media 30"],
     ["Telaio della finestra", "40–60 anni", "media 50"],
     ["Vetrocamera e guarnizioni", "10–20 anni", "media 15"]].map(function (r) {
      return '<tr><td style="padding:6px 0">' + r[0] + '</td><td style="text-align:right"><b>' + r[1] + '</b> <span class="hint">(' + r[2] + ')</span></td></tr>';
    }).join("") + '</tbody></table>' +
    '<div class="hint">Tabelle tedesche BBSR (Nutzungsdauertabelle, 13.03.2026), riprese da una fonte secondaria; non sono valori certificati per l’Italia. Per il tetto/sottotetto non abbiamo una durata documentata. Il calcolo UE per gli edifici residenziali usa un periodo di almeno 30 anni (Reg. delegato UE 2025/2273).' + info("Fertighaus.de «Lebensdauer von Bauteilen» che cita la tabella BBSR (BNB), stato 13.03.2026; originale BBSR non consultato. Periodo di calcolo: Reg. delegato (UE) 2025/2273, Allegato I.") + '</div>' +
    '<div id="lifeNote"></div>';

  // ---- zone / comuni
  var comuni = [], zoneSel = $("zone");
  var QUICK = [["Palermo", "B"], ["Napoli", "C"], ["Bari", "C"], ["Roma", "D"], ["Bologna", "E"], ["Milano", "E"], ["Torino", "E"], ["Belluno", "F"], ["Cuneo", "F"]];
  function norm(s) { return s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim(); }
  fetch("../data/comuni_zone.csv").then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (t) {
    t.split(/\r?\n/).slice(1).forEach(function (l) {
      var c = l.split(","); if (c.length >= 3 && c[0]) comuni.push({ n: c[0], p: c[1], z: c[2].trim().toUpperCase(), gg: c[3], k: norm(c[0]) });
    });
  }).catch(function () { comuni = QUICK.map(function (x) { return { n: x[0], p: "", z: x[1], k: norm(x[0]) }; }); $("zhint").insertAdjacentHTML("beforeend", " <i>(elenco completo dei comuni non ancora caricato: scegli a mano la zona.)</i>"); });
  var q = $("q"), sg = $("sugg");
  q.addEventListener("input", function () {
    var k = norm(q.value); sg.innerHTML = "";
    if (k.length < 2) { sg.hidden = true; return; }
    var m = comuni.filter(function (c) { return c.k.indexOf(k) === 0; }).concat(comuni.filter(function (c) { return c.k.indexOf(k) > 0; })).slice(0, 12);
    m.forEach(function (c) {
      var b = document.createElement("button"); b.type = "button";
      b.innerHTML = c.n + (c.p ? ' (' + c.p + ')' : '') + ' <small>zona ' + c.z + (c.gg ? ' · ' + c.gg + ' GG' : '') + '</small>';
      b.onclick = function () { zoneSel.value = c.z; $("comune").textContent = c.n + (c.p ? " (" + c.p + ")" : "") + " · zona " + c.z; q.value = c.n; sg.hidden = true; run(); };
      sg.appendChild(b);
    });
    sg.hidden = !m.length;
  });
  zoneSel.addEventListener("change", function () { $("comune").textContent = "scelta manuale"; });

  // ---- input
  function val(name) { return document.querySelector('input[name="' + name + '"]:checked').value; }
  function setPpm() { var w = val("work"); $("ppm").value = DEFAULT_PPM[w]; $("ppmInfo").innerHTML = info(I.ppm); }
  function gasList() {
    if (val("gasmode") === "def") return [D.GAS_LOW, D.GAS_HIGH];
    var smc = parseFloat($("gasSmc").value); return [smc / D.KWH_PER_SMC];
  }
  function run() {
    var work = val("work"), zone = zoneSel.value, ded = parseFloat($("ded").value);
    var spend = val("mode") === "eur" ? parseFloat($("spend").value) : parseFloat($("area").value) * parseFloat($("ppm").value);
    $("boxEur").hidden = val("mode") !== "eur"; $("boxM2").hidden = val("mode") === "eur";
    $("boxGas").hidden = val("gasmode") === "def";
    var gl = gasList();
    $("gasKwh").innerHTML = gl[0] ? fmt(gl[0], 3) + " <small>€/kWh</small>" : "";
    var out = $("out");
    if (zone === "A") { out.innerHTML = '<div class="warn err"><b>Dati insufficienti.</b> Nella zona A i lavori dichiarati a ENEA sono troppo pochi per una stima affidabile.' + info("ENEA, Rapporto 2026: in zona A, finestre 0,11 mln € per 0,01 GWh/anno: campione troppo piccolo.") + '</div>'; return; }
    if (!(spend > 0) || gl.some(function (g) { return !(g > 0); })) { out.innerHTML = '<div class="warn">Inserisci spesa e prezzo del gas.</div>'; return; }
    var r = D.calc({ work: work, zone: zone, spend: spend, deduction: ded, gas: gl });
    var lo = r.gas[0], hi = r.gas[r.gas.length - 1], multi = r.gas.length > 1;
    function range(f, d) { var a = f(lo), b = f(hi); var x = Math.min(a, b), y = Math.max(a, b); return multi ? fmt(x, d) + "–" + fmt(y, d) : fmt(x, d); }
    var dedTxt = ded ? " (con detrazione " + Math.round(ded * 100) + "%)" : " (senza detrazione)";
    function card(cls, title, k) {
      var sv = k ? "saveReal" : "save", pb = k ? "paybackReal" : "payback";
      return '<div class="card res ' + cls + '"><h3>' + title + '</h3>' +
        '<div class="big">' + range(function (g) { return g[sv]; }) + ' <small>€ all\'anno</small></div>' +
        '<div class="big" style="margin-top:6px">' + range(function (g) { return g[pb]; }, 0) + ' <small>anni per ripagarsi' + (cls === "paper" ? info(I.price + " Formula: anni = spesa × (1 − detrazione) ÷ (spesa ÷ (costo per kWh × 1,05) × prezzo gas).") : info(I.real)) + '</small></div></div>';
    }
    out.innerHTML =
      '<div class="results">' + card("paper", "Sulla carta", 0) + card("real", "Se il risparmio reale è −30%", 1) + '</div>' +
      '<div class="sub">Spesa ' + fmt(spend) + ' € per ' + WORK[work] + ', zona ' + zone + dedTxt + '. Gas ' + (multi ? "0,114–0,167" : fmt(gl[0], 3)) + ' €/kWh' + info(I.gas) + '. Risparmio stimato ≈ ' + fmt(r.kwh) + ' kWh di gas all\'anno (' + fmt(r.perKwh, 2) + ' € per kWh risparmiato' + info(I.price) + ').</div>' +
      (ded ? '<div class="warn">La detrazione riduce l\'IRPEF in 10 quote da ' + fmt(spend * ded / 10) + ' € l\'anno: serve un\'imposta almeno pari alla quota, altrimenti la parte non capiente non viene rimborsata. Qui è sottratta per intero dal costo.' + info(I.ded) + '</div>' : '');
    // vita utile
    var life = { finestre: [10, 20, 40, 60], cappotto: [25, 45], tetto: null }[work];
    var worst = Math.max(r.gas[0].payback, r.gas[r.gas.length - 1].payback);
    var best = Math.min(r.gas[0].payback, r.gas[r.gas.length - 1].payback);
    var note = "";
    if (work === "cappotto" && worst) note = best > 45 ? "Anche nel caso migliore gli anni per ripagarsi superano la durata massima indicata (45 anni)." : best > 25 ? "Gli anni per ripagarsi sono dello stesso ordine della vita utile del cappotto (25–45 anni)." : "";
    if (work === "finestre") note = best > 20 ? "Il vetrocamera di solito dura 10–20 anni: potrebbe servire sostituirlo prima che si ripaghi." : "";
    $("lifeNote").innerHTML = note ? '<div class="warn">' + note + '</div>' : "";
  }
  document.getElementById("f").addEventListener("input", run);
  document.getElementById("f").addEventListener("change", function (e) { if (e.target.name === "work") setPpm(); run(); });
  setPpm(); run();
})();
