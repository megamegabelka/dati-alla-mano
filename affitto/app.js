(function () {
  // Link al video 28: da compilare quando il video è pubblicato. Senza, il riquadro resta spento.
  // (Se in assets/config.js c'è VIDEO_28_URL, vince quello.)
  var VIDEO_28_URL = "";

  // ===== MODELLO =====
  // Stesso modello di tools/fetch_affitto_28.py del canale (dossier del video 28, §1 e §2.7.4).
  // Due famiglie con lo stesso budget nella stessa casa: chi compra e chi affitta e investe la differenza.
  var ORIZZONTE = 40;
  // Valori fissi (dossier §1.4)
  var F = {
    catasto: 0.38, registro: 0.02, registroMin: 1000, ipocat: 100, iva: 1.22, banca: 1000, sostitutiva: 0.0025,
    tettoDetrazione: 4000, deposito: 3, agenziaAffitto: 1.22, trasloco: 1500, ogniAnni: 8
  };
  // Valori modificabili
  var BASE = {
    prezzo: 207000, affitto: 834, anni: 10, anticipo: 20, tasso: 3.72,
    durata: 25, mq: 70, crescita: 0, inflazione: 2, rendimento: 3.14, lavori: 20, assicurazione: 200,
    notaio: 3000, agenzia: 3
  };

  // Mutuo a rata mensile costante: per anno [rate pagate, interessi, debito a fine anno].
  function piano(mutuo, tasso, durata, n) {
    var i = tasso / 12, m = durata * 12;
    var rata = i === 0 ? mutuo / m : mutuo * i / (1 - Math.pow(1 + i, -m));
    var debito = mutuo, k = 0, out = [];
    for (var t = 0; t < n; t++) {
      var pagato = 0, interessi = 0;
      for (var j = 0; j < 12; j++) {
        if (k >= m || debito <= 1e-9) break;
        var q = debito * i, cap = Math.min(rata - q, debito);
        debito -= cap; pagato += q + cap; interessi += q; k++;
      }
      out.push([pagato, interessi, debito]);
    }
    return { rata: mutuo > 0 ? rata : 0, anni: out };
  }

  // v: i campi della pagina (percentuali in punti). g: crescita reale dei prezzi (frazione), se diversa dal campo.
  function simula(v, g) {
    if (g === undefined) g = v.crescita / 100;
    var C = v.prezzo, Q = v.affitto, pi = v.inflazione / 100, y = v.rendimento / 100, ag = v.agenzia / 100 * F.iva;
    var anticipo = C * v.anticipo / 100, mutuo = C - anticipo;
    var spese = {
      registro: Math.max(F.registro * F.catasto * C, F.registroMin), ipocat: F.ipocat, notaio: v.notaio,
      agenzia: ag * C, banca: mutuo > 0 ? F.banca + F.sostitutiva * mutuo : 0
    };
    var totSpese = spese.registro + spese.ipocat + spese.notaio + spese.agenzia + spese.banca;
    var p = piano(mutuo, v.tasso / 100, v.durata, ORIZZONTE);
    var affittoAnno = 12 * Q, deposito = Q * F.deposito;
    var conto = anticipo + totSpese - deposito - Q * F.agenziaAffitto;   // ciò che resta a chi affitta al giorno 0
    var anni = [];
    for (var t = 1; t <= ORIZZONTE; t++) {
      var pagato = p.anni[t - 1][0], interessi = p.anni[t - 1][1], debito = p.anni[t - 1][2];
      var infl = Math.pow(1 + pi, t - 1);
      var lavori = v.lavori * v.mq * infl, assic = v.assicurazione * infl;
      var extra = (t === 1 && mutuo > 0) ? v.notaio / 2 + F.banca + F.sostitutiva * mutuo : 0;
      var detrazione = interessi + extra > 0 ? 0.19 * Math.min(interessi + extra, F.tettoDetrazione) : 0;
      if (t === 1) detrazione += 0.19 * Math.min(spese.agenzia, 1000);
      var affitto = affittoAnno * infl;
      var trasloco = (t > 1 && (t - 1) % F.ogniAnni === 0) ? F.trasloco * infl + affitto / 12 * F.agenziaAffitto : 0;
      conto = conto * (1 + y) + (pagato + lavori + assic - detrazione) - (affitto + trasloco);
      var valore = C * Math.pow((1 + pi) * (1 + g), t);
      var penale = t < 5 ? 1.3 * Math.max((0.09 - F.registro) * F.catasto * C, 0) : 0;
      var proprietario = valore - ag * valore - debito - penale;
      var inquilino = conto + deposito;
      anni.push({ t: t, proprietario: proprietario, inquilino: inquilino, diff: (proprietario - inquilino) / Math.pow(1 + pi, t) });
    }
    return { anni: anni, spese: totSpese, anticipo: anticipo, mutuo: mutuo, rata: p.rata };
  }

  // Primo anno da cui chi compra resta avanti fino al 40º; null = mai.
  function pareggio(res) {
    var be = null;
    res.anni.forEach(function (a) { if (a.diff >= 0) be = be || a.t; else be = null; });
    return be;
  }

  // Variazione reale dei prezzi, all'anno, che porta alla parità al termine di T anni.
  // {g} oppure {sempre:true} (avanti anche a −30% l'anno) / {mai:true} (indietro anche a +30%).
  function soglia(v, T) {
    var f = function (g) { return simula(v, g).anni[T - 1].diff; };
    var lo = -0.30, hi = 0.30;
    if (f(lo) > 0) return { sempre: true };
    if (f(hi) < 0) return { mai: true };
    for (var k = 0; k < 45; k++) { var m = (lo + hi) / 2; if (f(m) > 0) hi = m; else lo = m; }
    return { g: lo, totale: Math.pow(1 + lo, T) - 1 };
  }

  function calcola(v) {
    var res = simula(v);
    return {
      pareggio: pareggio(res), diff: res.anni[v.anni - 1].diff, soglia: soglia(v, v.anni),
      rapporto: v.prezzo / (12 * v.affitto), spese: res.spese, anticipo: res.anticipo,
      subito: res.anticipo + res.spese, rata: res.rata
    };
  }

  // Numero scritto all'italiana: «207.000», «207 000», «3,72», «3.72». Vuoto = null, non valido = NaN.
  function parseNum(s) {
    if (s == null) return null;
    s = String(s).replace(/[\s€%]/g, "").replace("−", "-");
    if (s === "") return null;
    if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) return Number(s.replace(/\./g, "").replace(",", "."));
    if (/^-?\d+([.,]\d{1,3})?$/.test(s)) return Number(s.replace(",", "."));
    return NaN;
  }

  // Limiti dei campi: [min, max, intero, nome]
  var LIMITI = {
    prezzo: [10000, 20000000, false, "Prezzo della casa"], affitto: [50, 50000, false, "Affitto al mese"],
    anni: [1, ORIZZONTE, true, "Anni in questa casa"], anticipo: [0, 100, false, "Anticipo"], tasso: [0, 20, false, "Tasso"],
    durata: [1, 40, true, "Durata del mutuo"], mq: [10, 1000, false, "Superficie"], crescita: [-10, 10, false, "Prezzi"],
    inflazione: [0, 15, false, "Inflazione"], rendimento: [0, 15, false, "Rendimento"], lavori: [0, 500, false, "Lavori"],
    assicurazione: [0, 10000, false, "Assicurazione"], notaio: [0, 50000, false, "Notaio"], agenzia: [0, 10, false, "Agenzia"]
  };
  function leggi(grezzi) {
    var v = {}, errori = [];
    Object.keys(LIMITI).forEach(function (k) {
      var l = LIMITI[k], n = parseNum(grezzi[k]);
      if (n === null || isNaN(n) || n < l[0] || n > l[1] || (l[2] && n % 1 !== 0))
        errori.push({ campo: k, nome: l[3], min: l[0], max: l[1], intero: l[2] });
      v[k] = n;
    });
    return errori.length ? { errori: errori } : { v: v };
  }

  var API = { BASE: BASE, F: F, ORIZZONTE: ORIZZONTE, piano: piano, simula: simula, pareggio: pareggio, soglia: soglia, calcola: calcola, parseNum: parseNum, leggi: leggi };
  if (typeof window !== "undefined") window.AFFITTO = API;
  if (typeof document === "undefined" || !document) return;

  // ===== PAGINA =====
  var $ = function (id) { return document.getElementById(id); };
  var fmt = function (n, d) { return n.toLocaleString("it-IT", { maximumFractionDigits: d || 0, useGrouping: true }).replace("-", "−"); };
  var eur = function (n) { return fmt(n) + "\u00a0€"; };
  var tondo = function (n) { return Math.round(n / 100) * 100; };
  var anniTxt = function (n) { return n === 1 ? "1 anno" : n + " anni"; };

  var cfg = window.DAM_CONFIG || {};
  document.querySelectorAll("[data-link]").forEach(function (a) {
    var u = a.dataset.link === "video" ? (cfg.VIDEO_28_URL || VIDEO_28_URL) : cfg.CHANNEL_URL;
    if (u) a.href = u; else a.removeAttribute("href");
    if (u && a.dataset.link === "video") $("videoBox").hidden = false;
  });

  function esito(v, r) {
    var T = v.anni, be = r.pareggio, s = r.soglia, riga1, sub1, riga2, sub2;
    var prezzi = v.crescita === 0 ? "se i prezzi delle case tengono il passo con l'inflazione" :
      "con prezzi " + (v.crescita > 0 ? "in salita" : "in calo") + " del " + fmt(Math.abs(v.crescita), 1) + "% l'anno oltre l'inflazione";

    if (be === null) {
      riga1 = "In " + ORIZZONTE + " anni l'acquisto non passa avanti";
      sub1 = "Con questi numeri, " + prezzi + ", chi è in affitto e investe la differenza resta avanti.";
    } else {
      riga1 = "Conviene comprare dal " + be + "º\u00a0anno";
      sub1 = "Vale " + prezzi + ".";
      if (T < be && r.diff < 0) sub1 += " Hai scritto " + anniTxt(T) + ": è presto, per ora è avanti chi è in affitto.";
    }

    if (s.sempre) {
      riga2 = "Margine: regge anche un crollo";
      sub2 = "In " + anniTxt(T) + " chi compra resta avanti anche se i prezzi scendono del 30% l'anno.";
    } else if (s.mai) {
      riga2 = "Nessun margine";
      sub2 = "In " + anniTxt(T) + " chi compra resta indietro anche se i prezzi salgono del 30% l'anno.";
    } else if (s.totale >= 0) {
      riga2 = "Nessun margine in " + anniTxt(T);
      sub2 = "Per andare in pari, in " + anniTxt(T) + " i prezzi dovrebbero salire di circa il " + fmt(s.totale * 100) + "% oltre l'inflazione.";
    } else if (Math.round(-s.totale * 100) === 0) {
      riga2 = "Margine quasi zero in " + anniTxt(T);
      sub2 = "Basta un piccolo calo dei prezzi, oltre l'inflazione, e passa avanti chi è in affitto.";
    } else {
      riga2 = "Margine: −" + fmt(-s.totale * 100) + "% in " + anniTxt(T);
      sub2 = "La casa può perdere anche tanto valore, oltre l'inflazione (circa " + fmt(-s.g * 100, 1) + "% l'anno), e chi compra non ci rimette.";
    }

    var d = tondo(Math.abs(r.diff)), diff;
    if (d === 0) diff = "Dopo " + anniTxt(T) + " le due strade sono in pari.";
    else diff = "Dopo " + anniTxt(T) + " è avanti <b>chi " + (r.diff > 0 ? "compra" : "è in affitto") + "</b>: circa <b>" + eur(d) + "</b> in più, in euro di oggi.";

    return '<div class="card res real verdetto"><h3>La risposta</h3><div class="big">' + riga1 + '</div><div class="sub">' + sub1 + "</div>" +
      '<div class="big riga2">' + riga2 + '</div><div class="sub">' + sub2 + "</div>" +
      '<div class="diff">' + diff + "</div></div>";
  }

  function rapporto(r) {
    var x = r.rapporto, t;
    if (x <= 21.5) t = x < 18 ? "Sotto Roma (circa 20): il prezzo è basso rispetto all'affitto." : "Come a Roma (circa 20): di solito il margine è buono.";
    else if (x < 23.5) t = "Una via di mezzo tra Roma (circa 20) e Milano (circa 25).";
    else t = "Come a Milano (circa 25) o più: di solito il margine è sottile, e gli anni che resti contano di più.";
    return '<div class="card res"><h3>Quanti anni di affitto ci sono nel prezzo</h3><div class="big">' + fmt(x, 1) + ' <small>anni</small></div><div class="sub">' + t + "</div></div>";
  }

  function domande(v, r) {
    var s = r.soglia, m;
    if (!v) return;
    if (s.sempre) m = "anche un crollo";
    else if (s.mai || s.totale >= 0 || Math.round(-s.totale * 100) === 0) m = "nessuno";
    else m = "circa −" + fmt(-s.totale * 100) + "%";
    $("q1").textContent = anniTxt(v.anni);
    $("q2").textContent = fmt(r.rapporto, 1) + " anni";
    $("q3").textContent = m + " in " + anniTxt(v.anni);
    $("q4").textContent = "per cominciare servono circa " + eur(tondo(r.subito));
  }

  var campi = Object.keys(BASE);
  function render() {
    var grezzi = {};
    campi.forEach(function (k) { grezzi[k] = $(k).value; });
    $("crescitaOut").textContent = (parseNum(grezzi.crescita) > 0 ? "+" : "") + fmt(parseNum(grezzi.crescita), 1) + "%";
    var x = leggi(grezzi);
    campi.forEach(function (k) { $(k).removeAttribute("aria-invalid"); });
    if (x.errori) {
      x.errori.forEach(function (e) { $(e.campo).setAttribute("aria-invalid", "true"); });
      $("out").innerHTML = '<div class="warn err">' + x.errori.map(function (e) {
        return "<b>" + e.nome + "</b>: scrivi un numero " + (e.intero ? "intero " : "") + "tra " + fmt(e.min) + " e " + fmt(e.max) + ".";
      }).join("<br>") + "</div>";
      ["q1", "q2", "q3", "q4"].forEach(function (id) { $(id).textContent = ""; });
      return;
    }
    var v = x.v, r = calcola(v), aff = "";
    if (r.rapporto < 5 || r.rapporto > 60) aff = '<div class="warn">Controlla: l\'affitto è quello di <b>un mese</b> e il prezzo è quello della casa intera?</div>';
    $("out").innerHTML = aff + esito(v, r) + rapporto(r);
    domande(v, r);
  }

  function esempio() {
    campi.forEach(function (k) { $(k).value = k === "prezzo" ? fmt(BASE[k]) : String(BASE[k]).replace(".", ","); });
    render();
  }
  campi.forEach(function (k) {
    $(k).addEventListener("input", render);
    $(k).addEventListener("change", render);
  });
  $("reset").addEventListener("click", esempio);
  esempio();
})();
