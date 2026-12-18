// Запуск: node test.js  (простые проверки чистых функций)
global.window = {}; global.document = { getElementById: function(){ return { addEventListener(){}, set innerHTML(v){}, get value(){return ""} }; }, querySelectorAll: function(){ return []; }, querySelector: function(){ return {value:"FT"}; } };
require("./app.js"); var S = window.STIP, bad = 0;
function eq(n, a, b) { var ok = (typeof a === "number" && typeof b === "number") ? Math.abs(a - b) < 1e-9 : a === b; if (!ok) { bad++; console.log("FAIL", n, a, b); } else console.log("ok  ", n); }
var L = S.locate;
eq("sotto D1 FT", L(1595, "FT").band, "sotto"); eq("sotto D1 pct null", L(1595, "FT").pct, null);
eq("esattamente D1 FT", L(1596, "FT").pct, 10); eq("D1 band", L(1596, "FT").band, "basso");
eq("a metà D1-med", L((1596 + 2259) / 2, "FT").pct, 30);
eq("esattamente mediana", L(2259, "FT").pct, 50); eq("mediana band", L(2259, "FT").band, "alto");
eq("esattamente D9", L(4206, "FT").pct, 90); eq("D9 band", L(4206, "FT").band, "alto");
eq("sopra D9", L(4207, "FT").band, "top"); eq("sopra D9 pct null", L(4207, "FT").pct, null);
eq("PT D1", L(612, "PT").pct, 10); eq("PT med", L(1143, "PT").pct, 50); eq("PT 2000 sopra D9", L(2000, "PT").band, "top");
eq("PT 1000 basso", L(1000, "PT").band, "basso");
eq("2259 FT è FT-mediana ma PT top", L(2259, "PT").band, "top");
eq("TOTAL D9", L(3878, "TOTAL").pct, 90);
eq("vsMed", L(2500, "FT").vsMed, 241); eq("vsMean", L(2500, "FT").vsMean, -220);
eq("pctRounded", L(2000, "FT").pctRounded, 35); // 10+40*404/663=34.4 -> 35
eq("zero errore", !!L(0, "FT").error, true); eq("negativo", !!L(-5, "FT").error, true); eq("NaN", !!L(NaN, "FT").error, true);
eq("wt non valido", !!L(2000, "XX").error, true);
eq("warn annuale", L(30000, "FT").warn, "alto"); eq("warn basso", L(100, "FT").warn, "basso"); eq("no warn", L(2000, "FT").warn, null);
var F = S.famiglia;
eq("fam mediana mensile", F(1, "tutte").medMonth, 31704 / 12);
eq("fam sopra", F(2700, "tutte").side, "sopra"); eq("fam sotto", F(2600, "tutte").side, "sotto");
eq("fam pari", F(31704 / 12, "tutte").side, "pari");
eq("fam coppie figli med", F(1, "coppiefigli").medAnnual, 49894); eq("fam monogen", F(1, "monogenitore").medAnnual, 33290);
eq("fam anziani", F(1, "anziani").medAnnual, 18614);
eq("fam media solo tutte", F(1, "coppiefigli").meanMonth, undefined); eq("fam media tutte", F(1, "tutte").meanAnnual, 39501);
eq("fam errore tipo", !!F(1000, "zzz").error, true); eq("fam errore 0", !!F(0, "tutte").error, true);
console.log(bad ? bad + " FALLITI" : "TUTTI OK"); process.exit(bad ? 1 : 0);
