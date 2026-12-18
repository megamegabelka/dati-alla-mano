# Dati alla Mano — sito dei calcolatori (prototipo)

Statico: HTML/CSS/JS, senza cookie, contatori o salvataggi. Anteprima locale: `python3 -m http.server 8765` in questa cartella, poi http://localhost:8765/ (serve il server, per leggere `data/comuni_zone.csv`).

- `index.html` — scaffale dei calcolatori; `cappotto/` — calcolatore del video 20.
- `assets/calc.js` — formula e tabella ENEA (dossier video 20, §4.3, §4.5): anni = spesa·(1−detrazione) ÷ (spesa ÷ (costo_kWh·1,05) · prezzo_gas).
- `assets/config.js` — da compilare: URL del video e del canale.
- `data/comuni_zone.csv` — comune,provincia,zona,gg (da Allegato A DPR 412/1993); senza file resta la scelta manuale della zona.

## Prima della pubblicazione
1. Compilare `assets/config.js` (URL video 20 e canale).
2. `data/comuni_zone.csv` ricostruito il 10.12.2026 (8 105 comuni, testo dell'Allegato A su Normattiva con correzioni OCR, verificato con edizionieuropee e Wikipedia; vedi `comuni_zone_README.md`). Mancano 199 comuni nati da fusioni (`comuni_zone_nuovi_comuni.csv`, zona manuale). Controllo a campione da fare con Katya.
3. Con il via libera di Katya: repository pubblico dedicato (NON quello del canale: contiene chiavi), GitHub Pages, dominio (.com, se Katya non è residente UE), DNS (record CNAME/A, file CNAME).

## `bolletta/` — calcolatori del video 21 (bollette di gas e luce)
Tre strumenti in una pagina (`bolletta/index.html`, logica in `bolletta/app.js`, funzioni pure esposte in `window.BOLL` per i test): «La rateizzazione mi spetta?», «Ci sono importi prescritti?», «Scomponi la bolletta del gas». Fonti: dossier del video 21 (§2.4, 3.4, 3.5, 3.6, 9, 12), tutte ARERA.
- `data/bolletta_gas_tutela_vulnerabilita_2026.csv` — prezzi ARERA in c€/Smc per la tutela della vulnerabilità, mesi 2026 disponibili (marzo, aprile, giugno, luglio, settembre, ottobre, novembre); copia ridotta di `dati/bollette/arera_газ_…_по_месяцам.csv` del canale. Per gli altri mesi non c'è il dato.
- Regole usate: rata solo se importo > 50 € e richiesta entro 10 giorni dalla scadenza (giorno 10 sì, giorno 11 no); gas «più del doppio» della più alta stimata (esattamente il doppio = no), con esclusioni mensile/stagionale; luce: «150%» ha due letture possibili (supera di 150% = oltre 2,5× la media; oppure supera il 150% = oltre 1,5×): tra 1,5× e 2,5× il calcolatore risponde «non possiamo dirlo». Soglia dell'«importo anomalo» (delibera 17/2016) non nei dati: domanda sì/no/non so + link all'Atlante. Prescrizione: un consumo è prescrivibile se cade prima di (data bolletta − 2 anni); esattamente due anni = non prescrivibile; luce dal 1.03.2018, gas dal 1.01.2019 (prima: nessun calcolo). Nessun importo prescritto calcolato in proporzione ai giorni.
- `VIDEO_21_URL` in `bolletta/app.js` è vuoto (`config.js` ha solo il video 20): da compilare alla pubblicazione del video 21; senza, il link «Guarda il video» resta spento. Il video non va pubblicato senza link funzionante.
- Da fare prima di pubblicare: URL dell'Atlante gas e della nota di novembre verificati solo come risposta HTTP 200 (09–12.12.2026), non nel contenuto; revisione del testo italiano con Katya; scelta sulla lettura «150%» (luce) dopo il dossier/ARERA.

## `stipendio/` — calcolatore del video 22 («Media o mediana: dove ti trovi?»)
Pagina `stipendio/index.html`, logica in `stipendio/app.js` (funzioni pure in `window.STIP`), test: `node stipendio/test.js` (controlli su: sotto D1, esattamente D1/mediana/D9, sopra D9, tempo parziale, input non validi). Quattro blocchi: (1) «Dove mi trovo?» con retribuzione LORDA mensile; (2) reddito NETTO mensile della famiglia contro la mediana ISTAT per tipo di famiglia; (3) tabella per età (solo riferimento); (4) «Detector delle medie» (tre domande). Fonti: dossier del video 22 (§2.1, 2.2, 2.5, 5.4, 6); ogni cifra ha fonte e anno nella pagina.
- **Scelta dei dati (differisce dall'incarico):** i decili sono presi da `eurostat_earn_ses_monthly_IT_all.csv` (D1, mediana, media, D9; coincidono con la tabella del dossier §2.1), NON da `earn_ses22_mdeci`: quest'ultimo contiene per il «tempo parziale» la serie riportata a tempo pieno (PT_FTE: mediana 1 782 € invece di 1 143 €), non adatta a chi legge il proprio cedolino.
- **Limiti dichiarati nella pagina:** per il lordo mensile ci sono solo D1, mediana e D9 (non tutti i decili). Sotto D1 e sopra D9 non si stima nulla («nel 10% più basso/alto»); tra i tre punti c'è un'interpolazione lineare arrotondata a 5, etichettata «stima». Per le famiglie ISTAT dà solo la mediana per tipo (nessun decile): si dice sopra/sotto la mediana, senza percentile. Tipi di famiglia: tutte, coppie con figli, un solo genitore, anziani soli; altri non sono nel dossier e non sono stati aggiunti.
- Dati di ottobre 2022 (indagine ogni quattro anni); la nota sull'aumento cita INPS (+3,4% retribuzioni medie annue 2024, settore privato: è una media, non si applica ai decili).
- **Prima di pubblicare:** `VIDEO_22_URL` in `stipendio/app.js` è vuoto (il pulsante «Guarda il video» resta spento): da compilare a video pubblicato; il video non va pubblicato senza link funzionante. Testo italiano non ancora passato da humanizer-it. Pubblicazione/dominio: decisione generale del sito (Katya).
