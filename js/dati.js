/* Emotio – dati.
   È l'unico punto dell'app che sa dove stanno i dati:
   1. ogni emozione si salva subito sul telefono (IndexedDB), così l'app funziona anche senza rete;
   2. quando c'è rete, le modifiche vengono inviate al "backend" (oggi il foglio Google, domani Supabase)
      e da lì si ricevono quelle fatte su altri dispositivi.
   Le schermate usano solo: Dati.avvia, tutte, salva, elimina, profilo, salvaProfilo, sincronizza, stato, collegamento, esportaCSV. */
(function () {
  const CFG = window.EMOTIO_CONFIG || {};
  const ascoltatori = [];
  let emozioni = {};             // id → emozione (con i suoi punti)
  let meta = {};                 // profilo, utente, ultimaSync, collegamento
  let occupato = false;
  let stato = { fase: "locale", messaggio: "", ultima: "" };

  // ---------- archivio sul telefono ----------
  const Archivio = {
    db: null,
    async apri() {
      try {
        this.db = await new Promise((ok, ko) => {
          const r = indexedDB.open("emotio", 1);
          r.onupgradeneeded = () => { const d = r.result; d.createObjectStore("emozioni", { keyPath: "id" }); d.createObjectStore("meta"); };
          r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error);
        });
      } catch (e) { this.db = null; }
    },
    _tx(store, modo, fn) {
      return new Promise((ok, ko) => {
        const t = this.db.transaction(store, modo); const req = fn(t.objectStore(store));
        t.oncomplete = () => ok(req && "result" in req ? req.result : undefined); t.onerror = () => ko(t.error);
      });
    },
    async carica() {
      if (!this.db) { try { const j = JSON.parse(localStorage.getItem("emotio-dati") || "{}"); return { emozioni: j.emozioni || [], meta: j.meta || {} }; } catch (e) { return { emozioni: [], meta: {} }; } }
      const lista = await this._tx("emozioni", "readonly", s => s.getAll());
      const chiavi = await this._tx("meta", "readonly", s => s.getAllKeys());
      const valori = await this._tx("meta", "readonly", s => s.getAll());
      const m = {}; (chiavi || []).forEach((k, i) => { m[k] = valori[i]; });
      return { emozioni: lista || [], meta: m };
    },
    async metti(e) { if (this.db) return this._tx("emozioni", "readwrite", s => s.put(e)); this._salvaTutto(); },
    async metaMetti(k, v) { if (this.db) return this._tx("meta", "readwrite", s => s.put(v, k)); this._salvaTutto(); },
    _salvaTutto() { try { localStorage.setItem("emotio-dati", JSON.stringify({ emozioni: Object.values(emozioni), meta })); } catch (e) {} }
  };

  // ---------- utilità ----------
  const ora = () => new Date().toISOString();
  const nuovoId = () => (crypto.randomUUID ? crypto.randomUUID() : "id-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 10));
  const avvisa = () => ascoltatori.forEach(f => { try { f(); } catch (e) {} });
  const num = (v) => (v === "" || v === null || v === undefined || isNaN(+v)) ? null : +v;
  const f4 = (v) => (v === null || v === undefined) ? "" : (+v).toFixed(4);

  function collegamento() {
    const c = meta.collegamento || {};
    return { scriptUrl: c.scriptUrl || (CFG.google && CFG.google.scriptUrl) || "", codice: c.codice || "" };
  }
  function backend() { return (window.EmotioBackends || {})[CFG.backend || "google"]; }

  // ---------- conversione app ↔ righe (stesse colonne nel foglio e in Supabase) ----------
  function rigaEmozione(e) {
    return { id: e.id, utente: meta.utente || "", data: e.data, ora: e.ora, nome: e.nome, descrizione: e.descrizione || "",
      intensita: String(e.intensita), scatenante: e.scatenante || "", reazione: e.reazione || "",
      zone: (e.punti || []).map(p => p.nome_punto).join(", "), creato_il: e.creato_il, modificato_il: e.modificato_il, eliminato: e.eliminato ? "sì" : "" };
  }
  function rigaPunto(e, p) {
    return { id: p.id, emozione_id: e.id, utente: meta.utente || "", nome_punto: p.nome_punto, zona: p.zona || "", descrizione: p.descrizione || "",
      lato: p.lato || "", x: f4(p.x), y: f4(p.y), z: f4(p.z), nx: f4(p.nx), ny: f4(p.ny), nz: f4(p.nz), creato_il: p.creato_il || e.creato_il, modificato_il: e.modificato_il };
  }
  function rigaProfilo(p) {
    return { utente: meta.utente || "", soprannome: p.soprannome || "", genere: p.genere || "", eta: p.eta ? String(p.eta) : "", creato_il: p.creato_il || ora(), modificato_il: p.modificato_il || ora() };
  }
  function daRighe(r, punti) {
    return { id: r.id, data: r.data, ora: r.ora, nome: r.nome, descrizione: r.descrizione, intensita: num(r.intensita) || 3,
      scatenante: r.scatenante, reazione: r.reazione, creato_il: r.creato_il, modificato_il: r.modificato_il, eliminato: r.eliminato === "sì",
      punti: (punti || []).map(p => ({ id: p.id, nome_punto: p.nome_punto, zona: p.zona, descrizione: p.descrizione, lato: p.lato,
        x: num(p.x), y: num(p.y), z: num(p.z), nx: num(p.nx), ny: num(p.ny), nz: num(p.nz), creato_il: p.creato_il })) };
  }

  // ---------- sincronizzazione ----------
  async function sincronizza() {
    const be = backend(), cfg = collegamento();
    if (!be || !be.configurato(cfg)) { stato = { fase: "locale", messaggio: "Dati solo su questo dispositivo", ultima: meta.ultimaSync || "" }; avvisa(); return; }
    if (occupato) return;
    if (!navigator.onLine) { stato = { fase: "offline", messaggio: "Senza rete: invio appena torna", ultima: meta.ultimaSync || "" }; avvisa(); return; }
    occupato = true; stato = Object.assign({}, stato, { fase: "sync", messaggio: "Sincronizzo…" }); avvisa();
    try {
      if (!meta.utente) { const p = await be.prova(cfg); meta.utente = p.utente || "io"; await Archivio.metaMetti("utente", meta.utente); }
      const sporche = Object.values(emozioni).filter(e => e._sporca);
      const prof = meta.profilo && meta.profilo._sporco ? meta.profilo : null;
      if (sporche.length || prof) {
        const fotografia = sporche.map(e => [e.id, e.modificato_il]);
        await be.invia(cfg, {
          emozioni: sporche.map(rigaEmozione),
          punti: sporche.flatMap(e => e.eliminato ? [] : (e.punti || []).map(p => rigaPunto(e, p))),
          profilo: prof ? rigaProfilo(prof) : null
        });
        for (const [id, mod] of fotografia) { const e = emozioni[id]; if (e && e.modificato_il === mod) { delete e._sporca; await Archivio.metti(e); } }
        if (prof && meta.profilo === prof) { delete meta.profilo._sporco; await Archivio.metaMetti("profilo", meta.profilo); }
      }
      const r = await be.ricevi(cfg, meta.ultimaSync || "");
      const perEmozione = {};
      (r.punti || []).forEach(p => { (perEmozione[p.emozione_id] = perEmozione[p.emozione_id] || []).push(p); });
      for (const riga of (r.emozioni || [])) {
        const loc = emozioni[riga.id];
        if (!loc || (!loc._sporca && (riga.modificato_il || "") >= (loc.modificato_il || ""))) {
          const e = daRighe(riga, perEmozione[riga.id]); emozioni[e.id] = e; await Archivio.metti(e);
        }
      }
      if (r.profilo && (!meta.profilo || (!meta.profilo._sporco && (r.profilo.modificato_il || "") > (meta.profilo.modificato_il || "")))) {
        meta.profilo = { soprannome: r.profilo.soprannome, genere: r.profilo.genere || "m", eta: r.profilo.eta, creato_il: r.profilo.creato_il, modificato_il: r.profilo.modificato_il };
        await Archivio.metaMetti("profilo", meta.profilo);
      }
      meta.ultimaSync = r.ora || ora(); await Archivio.metaMetti("ultimaSync", meta.ultimaSync);
      stato = { fase: "ok", messaggio: "Sincronizzato", ultima: meta.ultimaSync };
    } catch (err) {
      stato = { fase: "errore", messaggio: err && err.message ? err.message : "Errore di collegamento", ultima: meta.ultimaSync || "" };
    } finally { occupato = false; avvisa(); }
  }

  // ---------- funzioni per le schermate ----------
  window.Dati = {
    async avvia() {
      await Archivio.apri();
      const d = await Archivio.carica();
      emozioni = {}; d.emozioni.forEach(e => { emozioni[e.id] = e; }); meta = d.meta || {};
      stato.ultima = meta.ultimaSync || "";
      window.addEventListener("online", () => sincronizza());
      setInterval(() => { if (document.visibilityState === "visible") sincronizza(); }, 90000);
      document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") sincronizza(); });
      sincronizza();
    },
    alCambio(f) { ascoltatori.push(f); },
    tutte() { return Object.values(emozioni).filter(e => !e.eliminato); },
    nuovoId,
    async salva(bozza) {
      const adesso = ora(); const prima = bozza.id && emozioni[bozza.id];
      const e = Object.assign({}, bozza, { id: bozza.id || nuovoId(), creato_il: (prima && prima.creato_il) || adesso, modificato_il: adesso, eliminato: false, _sporca: true });
      e.punti = (e.punti || []).map(p => Object.assign({}, p, { id: p.id || nuovoId(), creato_il: p.creato_il || adesso }));
      emozioni[e.id] = e; await Archivio.metti(e); avvisa(); sincronizza(); return e;
    },
    async elimina(id) {
      const e = emozioni[id]; if (!e) return;
      e.eliminato = true; e.modificato_il = ora(); e._sporca = true; await Archivio.metti(e); avvisa(); sincronizza();
    },
    profilo() { return meta.profilo || null; },
    async salvaProfilo(p) {
      meta.profilo = Object.assign({}, meta.profilo || {}, p, { creato_il: (meta.profilo && meta.profilo.creato_il) || ora(), modificato_il: ora(), _sporco: true });
      await Archivio.metaMetti("profilo", meta.profilo); avvisa(); sincronizza();
    },
    collegamento,
    async impostaCollegamento(c) {
      meta.collegamento = { scriptUrl: (c.scriptUrl || "").trim(), codice: (c.codice || "").trim() };
      await Archivio.metaMetti("collegamento", meta.collegamento);
      const be = backend(); const r = await be.prova(meta.collegamento);   // lancia un errore se non va
      meta.utente = r.utente || "io"; await Archivio.metaMetti("utente", meta.utente);
      // primo collegamento: tutto ciò che è sul telefono va inviato
      for (const e of Object.values(emozioni)) { e._sporca = true; await Archivio.metti(e); }
      if (meta.profilo) { meta.profilo._sporco = true; await Archivio.metaMetti("profilo", meta.profilo); }
      meta.ultimaSync = ""; await Archivio.metaMetti("ultimaSync", "");
      await sincronizza();
      return r;
    },
    sincronizza,
    stato() { return Object.assign({ inAttesa: Object.values(emozioni).filter(e => e._sporca).length, backend: (backend() || {}).nome || "" }, stato); },
    esportaCSV() {
      const q = (v) => '"' + String(v === null || v === undefined ? "" : v).replace(/"/g, '""') + '"';
      const righe = [["Data", "Ora", "Emozione", "Descrizione", "Intensità", "Cosa l'ha scatenata", "Come ho reagito", "Punti del corpo"].map(q).join(";")];
      this.tutte().sort((a, b) => (a.data + a.ora).localeCompare(b.data + b.ora)).forEach(e => {
        righe.push([e.data, e.ora, e.nome, e.descrizione, e.intensita, e.scatenante, e.reazione,
          (e.punti || []).map(p => p.nome_punto + (p.descrizione ? ": " + p.descrizione : "")).join(" | ")].map(q).join(";"));
      });
      return "﻿" + righe.join("\r\n");
    }
  };
})();
