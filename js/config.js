/* Emotio – configurazione.
   Fase 1 (oggi): i dati vanno nel foglio Google tramite lo script.
   Fase 2 (lancio): si cambia "backend" in "supabase" e si compilano url e chiave.
   L'indirizzo dello script e il codice di accesso si possono anche inserire dall'app (Profilo › Collegamento):
   così questo file, che sta su GitHub pubblico, non deve contenere niente di riservato. */
window.EMOTIO_CONFIG = {
  versione: "1.0.2",
  backend: "google",
  google: {
    scriptUrl: ""            // facoltativo: incolla qui l'indirizzo che finisce con /exec
  },
  supabase: {
    url: "",
    anonKey: ""
  }
};
