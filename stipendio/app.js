(function () {
  // Link al video 22: da compilare quando il video è pubblicato. Senza, il pulsante «Guarda il video» resta spento.
  var VIDEO_22_URL = "";

  var $ = function (id) { return document.getElementById(id); };
  var fmt = function (n, d) { return n.toLocaleString("it-IT", { maximumFractionDigits: d == null ? 0 : d, minimumFractionDigits: d || 0 }); };
  var eur = function (n) { return fmt(n, 0) + " €"; };

  // ===== DATI (dossier video 22, §2.1, §2.5) =====
  // Eurostat SES 2022, ottobre 2022, retribuzione LORDA mensile (senza tredicesima e premi), € —
  // file eurostat_earn_ses_monthly_IT_all (D1_E_EUR, MED_E_EUR, MEAN_E_EUR, D9_E_EUR; nace B-S_X_O, tutte le età, M+F).
  // NB: NON la serie «equivalente a tempo pieno» di earn_ses22_mdeci (lì il part-time è riportato a tempo pieno).
  var SES = {
    FT:    { d1: 1596, med: 2259, mean: 2720, d9: 4206 },
    PT:    { d1: 612,  med: 1143, mean: 1228, d9: 1892 },
    TOTAL: { d1: 1150, med: 2073, mean: 2440, d9: 3878 }
  };
  // ISTAT, «Condizioni di vita e reddito delle famiglie, anni 2024–2025»: reddito NETTO annuo di famiglia, anno di reddito 2024.
  var FAM = {
    tutte:    { label: "tutte le famiglie", med: 31704, mean: 39501 },
    coppiefigli: { label: "coppie con figli", med: 49894 },
    monogenitore: { label: "famiglie con un solo genitore", med: 33290 },
    anziani:  { label: "anziani che vivono soli", med: 18614 }
  };
  var AGE = [ // SES 2022, retribuzione ORARIA lorda, tutti i lavoratori: media, mediana
    ["20–29 anni", 11.77, 10.39], ["30–39 anni", 14.36, 12.18], ["40–49 anni", 16.28, 13.52],
    ["50–59 anni", 17.89, 14.50], ["60 anni e più", 20.02, 15.17]
  ];

  // ===== 1. DOVE MI TROVO (logica pura) =====
  // band: 'sotto' (< D1), 'basso' (D1..mediana, esclusa), 'alto' (mediana..D9 inclusi), 'top' (> D9)
  // pct: stima grossolana (interpolazione lineare tra D1=10, mediana=50, D9=90), null sotto D1 e sopra D9.
  function locate(gross, wt) {
    var s = SES[wt];
    if (!s) return { error: "Tipo di orario non valido." };
    if (!(gross > 0)) return { error: "Inserisci un importo maggiore di zero." };
    var band, pct = null;
    if (gross < s.d1) band = "sotto";
    else if (gross < s.med) { band = "basso"; pct = 10 + 40 * (gross - s.d1) / (s.med - s.d1); }
    else if (gross <= s.d9) { band = "alto"; pct = 50 + 40 * (gross - s.med) / (s.d9 - s.med); }
    else band = "top";
    return {
      band: band, pct: pct, pctRounded: pct == null ? null : Math.round(pct / 5) * 5,
      vsMed: gross - s.med, vsMean: gross - s.mean, s: s,
      warn: gross > 20000 ? "alto" : (gross < 200 ? "basso" : null)
    };
  }

  // ===== 2. FAMIGLIA (logica pura) =====
  function famiglia(netMonth, type) {
    var f = FAM[type];
    if (!f) return { error: "Tipo di famiglia non valido." };
    if (!(netMonth > 0)) return { error: "Inserisci un importo maggiore di zero." };
    var medM = f.med / 12, d = netMonth - medM;
    var out = { medAnnual: f.med, medMonth: medM, diff: d, pct: d / medM * 100, side: d > 0 ? "sopra" : (d < 0 ? "sotto" : "pari"), label: f.label };
    if (f.mean) { out.meanAnnual = f.mean; out.meanMonth = f.mean / 12; out.vsMean = netMonth - f.mean / 12; }
    return out;
  }

  window.STIP = { SES: SES, FAM: FAM, AGE: AGE, locate: locate, famiglia: famiglia };

  // ===== UI =====
  var BANDTXT = {
    sotto: "Sei nel <b>10% più basso</b>: meno di 10 lavoratori su 100 guadagnano meno di te.",
    top: "Sei nel <b>10% più alto</b>: più di 90 lavoratori su 100 guadagnano meno di te."
  };
  function renderLoc() {
    var el = $("locOut"), g = parseFloat($("gross").value), wt = document.querySelector('input[name="wt"]:checked').value;
    if (!$("gross").value) { el.innerHTML = ""; return; }
    var r = locate(g, wt);
    if (r.error) { el.innerHTML = '<div class="warn err">' + r.error + '</div>'; return; }
    var s = r.s, h = '';
    h += '<div class="card"><div class="res real"><h3>LORDO, non netto — dove ti trovi</h3>';
    if (r.pctRounded != null) h += '<div class="big">circa ' + r.pctRounded + ' su 100 <small>guadagnano meno di te (stima)</small></div>' +
      '<div class="sub">' + (r.band === "basso" ? "Sei sotto la mediana, ma sopra il 10% più basso." : "Sei sopra la mediana (e fino al 10% più alto).") + '</div>';
    else h += '<div class="big">' + (r.band === "sotto" ? "sotto il 10% più basso" : "nel 10% più alto") + '</div><div class="sub">' + BANDTXT[r.band] + '</div>';
    h += '</div>';
    // scala
    var max = Math.max(s.d9 * 1.25, +g * 1.05), pos = function (v) { return Math.min(100, v / max * 100).toFixed(1) + "%"; };
    h += '<div class="scale" aria-hidden="true"><div class="track"></div>' +
      mark(pos(s.d1), "D1", eur(s.d1)) + mark(pos(s.med), "mediana", eur(s.med)) + mark(pos(s.mean), "media", eur(s.mean), "mean") + mark(pos(s.d9), "D9", eur(s.d9)) +
      '<div class="you" style="left:' + pos(+g) + '"><span>tu<br>' + eur(+g) + '</span></div></div>';
    h += '<table class="t"><tbody>' +
      '<tr><td>Mediana (metà guadagna meno, metà di più)</td><td><b>' + eur(s.med) + '</b></td></tr>' +
      '<tr><td>Media</td><td><b>' + eur(s.mean) + '</b></td></tr>' +
      '<tr><td>D1: il 10% guadagna meno di</td><td>' + eur(s.d1) + '</td></tr>' +
      '<tr><td>D9: il 10% guadagna più di</td><td>' + eur(s.d9) + '</td></tr>' +
      '<tr><td>Tu rispetto alla mediana</td><td>' + signed(r.vsMed) + '</td></tr>' +
      '<tr><td>Tu rispetto alla media</td><td>' + signed(r.vsMean) + '</td></tr></tbody></table>';
    h += '<div class="hint">Media sopra la mediana di ' + fmt((s.mean / s.med - 1) * 100, 1) + '%: pochi stipendi molto alti tirano la media verso l\'alto. Nel video spieghiamo perché.</div>';
    if (r.pctRounded != null) h += '<div class="hint"><b>Stima:</b> di ogni gruppo conosciamo solo tre punti (D1, mediana, D9); in mezzo abbiamo tracciato una linea retta e arrotondato a 5. Non è la posizione esatta.</div>';
    if (r.warn === "alto") h += '<div class="warn">Hai inserito più di 20 000 € in un mese: forse è un importo annuo? Qui serve il lordo di un <b>mese normale</b>.</div>';
    if (r.warn === "basso") h += '<div class="warn">Meno di 200 € al mese è molto poco: controlla l\'importo.</div>';
    h += '<div class="warn">I dati sono di <b>ottobre 2022</b> (l\'indagine si fa ogni quattro anni). Da allora le retribuzioni sono un po\' cresciute (INPS, settore privato: retribuzioni medie annue +3,4% nel 2024), quindi oggi i confini sono un po\' più alti.</div>';
    h += '<div class="src">Fonte: Eurostat, Structure of earnings survey 2022 (earn_ses_monthly), imprese con almeno 10 dipendenti, esclusi agricoltura e pubblica amministrazione; retribuzione lorda mensile di ottobre 2022 senza tredicesima e premi. Il «tempo parziale» è l\'importo realmente percepito, non rapportato al tempo pieno.</div></div>';
    el.innerHTML = h;
  }
  function mark(left, name, val, cls) { return '<div class="mk ' + (cls || "") + '" style="left:' + left + '"><i></i><span>' + name + '<br>' + val + '</span></div>'; }
  function signed(n) { return '<b>' + (n >= 0 ? "+" : "−") + fmt(Math.abs(n), 0) + ' €</b>'; }

  function renderFam() {
    var el = $("famOut"), v = parseFloat($("net").value), t = $("ftype").value;
    if (!$("net").value) { el.innerHTML = ""; return; }
    var r = famiglia(v, t);
    if (r.error) { el.innerHTML = '<div class="warn err">' + r.error + '</div>'; return; }
    var word = r.side === "sopra" ? "sopra" : (r.side === "sotto" ? "sotto" : "esattamente sulla");
    var h = '<div class="card"><div class="res real"><h3>Rispetto alle ' + r.label + '</h3><div class="big">' + (r.side === "pari" ? "sulla mediana" : word + " la mediana") +
      ' <small>' + (r.side === "pari" ? "" : fmt(Math.abs(r.diff), 0) + ' € al mese (' + fmt(Math.abs(r.pct), 0) + '%)') + '</small></div>' +
      '<div class="sub">Reddito mediano netto: ' + eur(r.medAnnual) + ' l\'anno, circa ' + eur(r.medMonth) + ' al mese. Metà delle famiglie di questo tipo sta sotto.</div></div>';
    if (r.meanMonth) h += '<div class="hint">Il reddito <b>medio</b> di tutte le famiglie è ' + eur(r.meanAnnual) + ' l\'anno (circa ' + eur(r.meanMonth) + ' al mese): ISTAT scrive che la maggioranza delle famiglie sta sotto la media.</div>';
    if (t === "anziani") h += '<div class="hint">Per gli anziani soli ISTAT indica che in metà dei casi il reddito non supera ' + eur(r.medAnnual) + '.</div>';
    if (t === "coppiefigli") h += '<div class="hint">Nelle coppie con figli di solito entrano due o più redditi.</div>';
    h += '<div class="warn">Non diamo un «percentile» della famiglia: i dati ISTAT che usiamo danno la mediana per tipo di famiglia, non i decili. Il confronto vale per il <b>reddito netto di tutta la famiglia</b> (lavoro, pensioni, altri redditi), non per il singolo stipendio.</div>';
    h += '<div class="src">Fonte: ISTAT, «Condizioni di vita e reddito delle famiglie, anni 2024–2025» (2 aprile 2026), indagine EU-SILC; i redditi sono del 2024.</div></div>';
    el.innerHTML = h;
  }

  function renderAge() {
    $("ageOut").innerHTML = '<table class="t"><thead><tr><th>Età</th><th>Media €/ora</th><th>Mediana €/ora</th><th>Media sopra la mediana</th></tr></thead><tbody>' +
      AGE.map(function (a) { return '<tr><td>' + a[0] + '</td><td>' + fmt(a[1], 2) + '</td><td>' + fmt(a[2], 2) + '</td><td><b>+' + fmt((a[1] / a[2] - 1) * 100, 0) + '%</b></td></tr>'; }).join("") +
      '</tbody></table><div class="hint">Più si va avanti con l\'età, più la media si stacca dalla mediana: i giovani stanno «tutti vicini», tra i più anziani si allunga la coda degli stipendi alti. Dato di riferimento, non un calcolo sulla tua posizione.</div>' +
      '<div class="src">Fonte: Eurostat, SES 2022, retribuzione oraria lorda, tutti i lavoratori (earn_ses_hourly).</div>';
  }

  ["gross", "wt"].forEach(function () {});
  $("fL").addEventListener("input", renderLoc); $("fL").addEventListener("change", renderLoc);
  $("fF").addEventListener("input", renderFam); $("fF").addEventListener("change", renderFam);
  renderAge();

  var cfg = window.DAM_CONFIG || {};
  document.querySelectorAll("[data-link]").forEach(function (a) {
    var u = a.dataset.link === "video" ? VIDEO_22_URL : cfg.CHANNEL_URL;
    if (u) a.href = u; else a.removeAttribute("href");
  });
})();
