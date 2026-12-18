/* Calcolatore: formula dal dossier del video 20 (ENEA Ecobonus 2025, tab. 2.16-2.17).
   Costo per kWh/anno risparmiato (€, energia primaria ENEA) per lavoro e zona. */
(function (root) {
  var PRICE = { // §4.3 dossier
    finestre: { B: 9.49, C: 7.13, D: 5.25, E: 4.33, F: 4.39 },
    cappotto: { B: 6.03, C: 6.01, D: 4.08, E: 3.21, F: 3.36 },
    tetto:    { B: 4.88, C: 5.03, D: 3.82, E: 1.93, F: 3.89 }
  };
  var AVG_EUR_M2 = { finestre: 883, cappotto: 182, tetto: 143 };
  var FP_GAS = 1.05;       // DM 26.06.2015 / DM 28.10.2025, fP,nren gas naturale
  var KWH_PER_SMC = 10.70; // ARERA/Selectra
  var GAS_LOW = 0.114, GAS_HIGH = 0.167;
  var REAL_K = 0.7;        // Sunikka-Blank & Galvin 2012

  function calc(o) {
    var p = PRICE[o.work] && PRICE[o.work][o.zone];
    if (!p) return { insufficient: true };
    var spend = o.spend, ded = o.deduction || 0;
    var kwh = spend / (p * FP_GAS); // kWh di gas risparmiati all'anno
    function one(gas) {
      var save = kwh * gas;
      var net = spend * (1 - ded);
      return { save: save, payback: net / save, saveReal: save * REAL_K, paybackReal: net / (save * REAL_K) };
    }
    return { insufficient: false, kwh: kwh, perKwh: p * FP_GAS, gas: o.gas.map(one) };
  }
  var api = { PRICE: PRICE, AVG_EUR_M2: AVG_EUR_M2, FP_GAS: FP_GAS, KWH_PER_SMC: KWH_PER_SMC, GAS_LOW: GAS_LOW, GAS_HIGH: GAS_HIGH, REAL_K: REAL_K, calc: calc };
  if (typeof module !== 'undefined') module.exports = api; else root.DAM = api;
})(this);
