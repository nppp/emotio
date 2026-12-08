# Emotio – istruzioni per Claude

App web installabile (PWA) pubblicata con GitHub Pages da questo repository (`main`, cartella root) su https://nppp.github.io/emotio/.

## Come lavorare
- Il proprietario vuole che ogni modifica richiesta venga **caricata direttamente su GitHub**: fai commit e push su `main` senza chiedere, a modifica finita e provata. Pages pubblica da solo in 1–2 minuti.
- A ogni modifica di file dell'app aumenta la versione in **due punti**: `CACHE` in `sw.js` (es. `emotio-v1.0.1`) e `versione` in `js/config.js`. Senza il cambio di `CACHE` i telefoni continuano a usare la versione vecchia.
- Se cambiano le icone, aumenta anche il numero `?v=` nei loro indirizzi in `manifest.webmanifest` e `index.html`: Chrome (dalla versione 144) aggiorna l'icona di un'app installata solo se cambia l'indirizzo.
- Messaggi di commit brevi, in italiano, che dicono cosa cambia per chi usa l'app.
- Tieni allineata anche la copia locale del proprietario (`APP_Emotio\github-pages` sul suo PC), quando il computer è collegato.
- Non mettere mai nel repository indirizzi dello script Google, codici di accesso o altri dati riservati: il repository è pubblico. Si inseriscono dall'app (Profilo › Collegamento).

## Struttura
- `index.html` pagina e stile (tema scuro del bundle, come Habits; colore Emotio #EF8B7A)
- `js/app.js` schermate · `js/corpo3d.js` corpo 3D (three.js r149) · `js/dati.js` salvataggio sul dispositivo + sincronizzazione · `js/backend-google.js` collegamento al foglio Google · `js/config.js` configurazione
- `avatar/` avatar Mixamo convertiti (uomo Ch23, donna Ch22) · `vendor/three.min.js`
- Lo script del foglio (`Code.gs`) non sta qui: è nella cartella locale `APP_Emotio\google-apps-script`. Se cambia, il proprietario deve incollarlo e creare una nuova versione del deployment.
- Fase 2 (lancio pubblico): aggiungere `js/backend-supabase.js` con le stesse funzioni `prova`, `invia`, `ricevi` e impostare `backend: "supabase"`.
