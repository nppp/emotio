/* Emotio – collegamento al foglio Google (fase 1).
   Ogni "backend" offre le stesse tre funzioni: prova, invia, ricevi.
   Al lancio si aggiunge backend-supabase.js con le stesse funzioni e lo stesso formato dei dati
   (righe con le colonne di emozioni, punti, profili): il resto dell'app non cambia. */
(function () {
  window.EmotioBackends = window.EmotioBackends || {};

  async function chiama(cfg, corpo) {
    if (!cfg.scriptUrl) throw new Error("Manca l'indirizzo dello script");
    const r = await fetch(cfg.scriptUrl, {
      method: "POST",
      redirect: "follow",
      headers: { "Content-Type": "text/plain;charset=utf-8" },   // evita il controllo CORS preliminare
      body: JSON.stringify(Object.assign({ codice: cfg.codice || "" }, corpo))
    });
    let j;
    try { j = await r.json(); } catch (e) { throw new Error("Risposta non valida dallo script"); }
    if (!j.ok) throw new Error(j.errore || "Errore dello script");
    return j;
  }

  window.EmotioBackends.google = {
    nome: "Foglio Google",
    configurato: (cfg) => !!(cfg.scriptUrl && cfg.codice),
    // → { utente, versione, ora }
    prova: (cfg) => chiama(cfg, { azione: "ping" }),
    // pacchetto: { emozioni:[riga], punti:[riga], profilo:riga|null } → { ora }
    invia: (cfg, pacchetto) => chiama(cfg, Object.assign({ azione: "invia" }, pacchetto)),
    // dal: data ISO dell'ultima sincronizzazione ("" = tutto) → { emozioni, punti, profilo, ora }
    ricevi: (cfg, dal) => chiama(cfg, { azione: "ricevi", dal: dal || "" })
  };
})();
