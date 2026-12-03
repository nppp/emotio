/* Emotio – schermate e interazioni. I dati passano solo da Dati (js/dati.js), il corpo da Corpo3D (js/corpo3d.js). */
(function () {
  const INT_COL = ["#8FB59A", "#D8C06A", "#F0A35E", "#EE7A4F", "#E0504A"];
  const INT_LBL = ["Lieve", "Leggera", "Media", "Forte", "Travolgente"];
  const MESI = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"];
  const MESI_B = ["gen", "feb", "mar", "apr", "mag", "giu", "lug", "ago", "set", "ott", "nov", "dic"];
  const GG = ["dom", "lun", "mar", "mer", "gio", "ven", "sab"];
  const SUGG = ["Paura", "Ansia", "Gioia", "Rabbia", "Tristezza", "Vergogna", "Gratitudine", "Sorpresa", "Frustrazione", "Calma", "Entusiasmo", "Disgusto", "Solitudine", "Orgoglio", "Colpa", "Serenità"];
  const ICO = {
    corpo: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="4.5" r="2.5"/><path d="M12 7v8M7 10l5-1 5 1M9.5 21l2.5-6 2.5 6"/></svg>',
    diario: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M9 9h6M9 13h6"/></svg>',
    cal: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M9 3v4M15 3v4"/></svg>',
    stats: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M5 20V11M12 20V5M19 20v-6"/></svg>',
    piu: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
    gira: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M3 12a9 4 0 0 0 18 0"/><path d="M21 12a9 4 0 0 0-14-3.3"/><path d="M7 5v4h4"/></svg>',
    centro: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>'
  };

  const oggi = new Date();
  const S = { screen: "home", picking: false, sheet: null, form: null, search: "", month: { y: oggi.getFullYear(), m: oggi.getMonth() }, calDay: null, toast: "", confermaElimina: false, coll: null, collMsg: "", collOk: false };
  const $ui = document.getElementById("ui");

  // ---------- utilità ----------
  const esc = (s) => String(s === null || s === undefined ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const pad = (n) => (n < 10 ? "0" : "") + n;
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const dataISO = (d) => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  const quando = (d, t) => { const x = new Date(d + "T00:00"); return GG[x.getDay()] + " " + x.getDate() + " " + MESI_B[x.getMonth()] + " · " + t; };
  const meseKey = () => S.month.y + "-" + pad(S.month.m + 1);
  const meseLabel = () => cap(MESI[S.month.m]) + " " + S.month.y;
  const delMese = () => Dati.tutte().filter(e => (e.data || "").slice(0, 7) === meseKey());
  const ordina = (l) => l.slice().sort((a, b) => (b.data + b.ora).localeCompare(a.data + a.ora));
  const zoneDi = (e) => (e.punti || []).map(p => p.nome_punto).join(" · ") || "nessun punto";
  const plur = (n, s, p) => n + " " + (n === 1 ? s : p);
  function bozza(punti) { const d = new Date(); return { id: null, nome: "", descrizione: "", intensita: 3, data: dataISO(d), ora: pad(d.getHours()) + ":" + pad(d.getMinutes()), scatenante: "", reazione: "", punti: punti || [] }; }
  function toast(t) { S.toast = t; render(); clearTimeout(toast._t); toast._t = setTimeout(() => { S.toast = ""; render(); }, 2200); }
  function profilo() { return Dati.profilo() || {}; }

  // ---------- pezzi di interfaccia ----------
  function vTab() {
    const on = (k) => (S.screen === k && !S.picking) ? " on" : "";
    return `<nav class="tabbar" aria-label="Menu"><div class="wrap">
      <button class="tab${on("home")}" data-act="vai" data-to="home">${ICO.corpo}Corpo</button>
      <button class="tab${on("diario")}" data-act="vai" data-to="diario">${ICO.diario}Diario</button>
      <div><button class="fab" data-act="nuova" aria-label="Nuova emozione">${ICO.piu}</button></div>
      <button class="tab${on("calendario")}" data-act="vai" data-to="calendario">${ICO.cal}Calendario</button>
      <button class="tab${on("statistiche")}" data-act="vai" data-to="statistiche">${ICO.stats}Statistiche</button>
    </div></nav>`;
  }
  function frecceMese(grandi) {
    const cls = grandi ? "iconbtn" : "ghostbtn";
    return `<button class="${cls}" data-act="mese" data-d="-1" aria-label="Mese precedente">‹</button><button class="${cls}" data-act="mese" data-d="1" aria-label="Mese successivo">›</button>`;
  }

  function vHome() {
    const pr = profilo(), nick = (pr.soprannome || "").trim();
    const em = delMese();
    const zc = {};
    em.forEach(e => (e.punti || []).forEach(p => { const z = zc[p.nome_punto] || (zc[p.nome_punto] = { n: 0, i: 0, p }); z.n++; z.i = Math.max(z.i, e.intensita); }));
    const chips = Object.keys(zc).sort((a, b) => zc[b].n - zc[a].n).map(k => `<button class="chip" data-act="apriZona" data-z="${esc(k)}"><span class="dot" style="background:${INT_COL[zc[k].i - 1]}"></span>${esc(k)} · ${zc[k].n}</button>`).join("");
    const st = Dati.stato();
    let banner = "";
    if (st.fase === "locale") banner = `<button class="banner" data-act="vai" data-to="profilo">Dati solo su questo dispositivo · <b>Collega il foglio</b></button>`;
    else if (st.fase === "errore") banner = `<button class="banner" data-act="vai" data-to="profilo"><span class="err">Sincronizzazione non riuscita</span> · <b>Dettagli</b></button>`;
    return `
      <header class="top"><div class="wrap">
        <div>
          <div class="brand">Emotio</div>
          <h1>${nick ? "Ciao, " + esc(nick) : "Il tuo corpo"}</h1>
          <div class="month">${frecceMese(false).replace("</button><button", `</button><span>${meseLabel()} · ${plur(em.length, "emozione", "emozioni")}</span><button`)}</div>
        </div>
        <button class="iconbtn avatarbtn" data-act="vai" data-to="profilo" aria-label="Profilo">${esc(nick ? nick[0].toUpperCase() : "E")}</button>
      </div></header>
      ${Corpo3D.pronto() ? "" : '<div class="loading">Preparo il tuo avatar…</div>'}
      <div class="tools">
        <button class="iconbtn" data-act="gira" aria-label="Gira il corpo">${ICO.gira}</button>
        <button class="iconbtn" data-act="centra" aria-label="Ripristina la vista">${ICO.centro}</button>
      </div>
      ${S.picking ? `<div class="picking"><div style="flex:1"><b>Tocca dove l'hai sentita</b><small>${plur(S.form.punti.length, "punto segnato", "punti segnati")} · ruota il corpo per il retro</small></div><button class="primary small" data-act="fattoPunti">Fatto</button></div>` : `
      <div class="homebottom">
        ${banner}
        <div class="hint">${em.length ? "Trascina per ruotare · tocca un punto vuoto per aggiungere" : "Tocca il corpo dove senti un'emozione, oppure premi +"}</div>
        ${chips ? `<div class="chips">${chips}</div>` : ""}
      </div>`}`;
  }

  function vSheet() {
    const sh = S.sheet; const items = [];
    ordina(delMese()).forEach(e => (e.punti || []).forEach(p => {
      const vicino = sh.x !== undefined && p.x !== null && Math.hypot(p.x - sh.x, p.y - sh.y, p.z - sh.z) < 0.06;
      if (p.nome_punto === sh.label || vicino) items.push({ e, p });
    }));
    return `<div class="sheetwrap"><button class="closer" data-act="chiudiScheda" aria-label="Chiudi"></button>
      <div class="sheet" role="dialog" aria-label="${esc(sh.label)}"><div class="grab"></div>
        <div><h2 style="font-size:26px">${esc(sh.label)}</h2><div class="muted" style="font-size:13px">${plur(items.length, "emozione sentita", "emozioni sentite")} qui a ${MESI[S.month.m]}</div></div>
        ${items.map(({ e, p }) => `<div class="item">
          <span class="badge" style="background:${INT_COL[e.intensita - 1]};width:30px;height:30px">${e.intensita}</span>
          <div class="li-body"><div class="row"><strong>${esc(e.nome)}</strong><span class="li-meta">${quando(e.data, e.ora)}</span></div>
            <div style="font-size:14px;color:#d2c6ba">${p.descrizione ? "«" + esc(p.descrizione) + "»" : '<span class="muted">nessuna descrizione</span>'}</div></div>
          <button class="secondary" style="min-height:44px;border-radius:22px;font-size:13px;padding:0 12px" data-act="modifica" data-id="${e.id}">Modifica</button>
        </div>`).join("")}
        <button class="primary" data-act="aggiungiQui">Aggiungi un'emozione qui</button>
      </div></div>`;
  }

  function vNuova() {
    const f = S.form, i = f.intensita;
    const sugg = SUGG.map(g => `<button class="chip${f.nome.trim().toLowerCase() === g.toLowerCase() ? " on" : ""}" data-act="sugg" data-v="${g}">${g}</button>`).join("");
    const punti = f.punti.map((p, k) => `<div class="point">
        <div class="row"><span class="dot pdot" style="background:${INT_COL[i - 1]};width:10px;height:10px;border-radius:5px"></span>
          <input value="${esc(p.nome_punto)}" data-pf="nome_punto" data-i="${k}" aria-label="Nome del punto">
          <button class="ghostbtn" style="width:44px;height:44px;font-size:20px" data-act="togliPunto" data-i="${k}" aria-label="Togli questo punto">×</button></div>
        <input class="input" value="${esc(p.descrizione)}" data-pf="descrizione" data-i="${k}" placeholder="Com'era? (es. secchezza, calore, peso…)" aria-label="Descrizione della sensazione">
      </div>`).join("");
    return `<div class="panel full" id="pannello"><div class="wrap">
      <div class="formhead"><button class="textbtn" data-act="annulla">Annulla</button><b>${f.id ? "Modifica emozione" : "Nuova emozione"}</b><button class="primary small" data-act="salva">Salva</button></div>
      <label class="field">Che emozione è?<input class="input big" data-f="nome" value="${esc(f.nome)}" placeholder="Scrivila con parole tue" autocomplete="off"></label>
      <div class="chips" style="margin:-6px -20px 0;padding:0 20px">${sugg}</div>
      <label class="field">Descrivila<textarea class="input" rows="3" data-f="descrizione" placeholder="Cosa senti, cosa pensi…">${esc(f.descrizione)}</textarea></label>
      <div style="display:flex;flex-direction:column;align-items:center;gap:6px">
        <div class="field" style="align-self:stretch">Quanto è intensa?</div>
        <div class="circlewrap"><div class="circle" id="cerchio" role="img" aria-label="Intensità ${i} su 5"></div></div>
        <b id="cerchioLbl"></b>
        <label style="align-self:stretch"><span class="muted" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)">Intensità da 1 a 5</span>
          <input type="range" min="1" max="5" step="1" value="${i}" id="slider" data-f="intensita"></label>
        <div class="ends" style="align-self:stretch"><span>1 · lieve</span><span>5 · travolgente</span></div>
      </div>
      <div class="field">Dove l'hai sentita nel corpo?</div>
      ${punti}
      <button class="addpoint" data-act="segna">${f.punti.length ? "+ Segna un altro punto sul corpo" : "+ Segna sul corpo dove l'hai sentita"}</button>
      <div class="grid2">
        <label class="field">Giorno<input class="input" type="date" data-f="data" value="${esc(f.data)}"></label>
        <label class="field">Ora<input class="input" type="time" data-f="ora" value="${esc(f.ora)}"></label>
      </div>
      <label class="field">Cosa l'ha scatenata?<textarea class="input" rows="2" data-f="scatenante" placeholder="Situazione, persona, pensiero…">${esc(f.scatenante)}</textarea></label>
      <label class="field">Come hai reagito?<textarea class="input" rows="2" data-f="reazione" placeholder="Cosa hai fatto, detto, evitato…">${esc(f.reazione)}</textarea></label>
      ${f.id ? `<button class="danger" data-act="elimina">${S.confermaElimina ? "Tocca di nuovo per eliminare definitivamente" : "Elimina questa emozione"}</button>` : ""}
    </div></div>`;
  }
  function aggiornaCerchio() {
    const c = document.getElementById("cerchio"); if (!c) return;
    const i = S.form.intensita, col = INT_COL[i - 1];
    c.textContent = i; c.style.width = c.style.height = (96 + i * 18) + "px"; c.style.background = col;
    c.style.boxShadow = `0 0 0 14px ${col}33, 0 0 60px ${col}55`;
    c.style.setProperty("--dur", (2.4 - i * 0.32) + "s"); c.style.setProperty("--amp", (1.03 + i * 0.015).toFixed(3));
    c.setAttribute("aria-label", "Intensità " + i + " su 5");
    const l = document.getElementById("cerchioLbl"); if (l) l.textContent = INT_LBL[i - 1];
    const s = document.getElementById("slider"); if (s) s.style.accentColor = col;
    document.querySelectorAll(".pdot").forEach(d => { d.style.background = col; });
  }

  function cardEm(e) {
    return `<button class="list-item" data-act="modifica" data-id="${e.id}">
      <span class="badge" style="background:${INT_COL[e.intensita - 1]}">${e.intensita}</span>
      <span class="li-body"><span class="row"><strong style="font-size:16px">${esc(e.nome)}</strong><span class="li-meta">${quando(e.data, e.ora)}</span></span>
      ${e.descrizione ? `<span class="li-desc">${esc(e.descrizione)}</span>` : ""}<span class="li-meta">${esc(zoneDi(e))}</span></span></button>`;
  }
  function vDiario() {
    const q = S.search.trim().toLowerCase();
    const lista = ordina(Dati.tutte()).filter(e => !q || [e.nome, e.descrizione, e.scatenante, e.reazione, zoneDi(e)].join(" ").toLowerCase().includes(q));
    return `<div class="panel" id="pannello"><div class="wrap">
      <h1>Diario</h1>
      <label class="field">Cerca<input class="input" id="cerca" value="${esc(S.search)}" placeholder="Emozione, parola, parte del corpo…" autocomplete="off"></label>
      <div id="listaDiario" style="display:flex;flex-direction:column;gap:12px">${lista.map(cardEm).join("") || `<div class="empty">${Dati.tutte().length ? "Nessuna emozione trovata." : "Il diario è vuoto. Premi + per registrare la prima emozione."}</div>`}</div>
    </div></div>`;
  }

  function vCal() {
    const em = delMese(); const primo = new Date(S.month.y, S.month.m, 1); const vuoti = (primo.getDay() + 6) % 7; const giorni = new Date(S.month.y, S.month.m + 1, 0).getDate();
    let celle = ""; for (let k = 0; k < vuoti; k++) celle += "<span></span>";
    const oggiK = dataISO(new Date());
    for (let d = 1; d <= giorni; d++) {
      const k = meseKey() + "-" + pad(d); const de = em.filter(e => e.data === k); const mx = de.reduce((a, e) => Math.max(a, e.intensita), 0);
      celle += `<button class="${mx ? "has" : ""}${S.calDay === k ? " sel" : ""}${k === oggiK ? " today" : ""}" style="${mx ? "background:" + INT_COL[mx - 1] : ""}" data-act="giorno" data-k="${k}" aria-label="${d} ${MESI[S.month.m]}${de.length ? ", " + plur(de.length, "emozione", "emozioni") : ""}">${d}</button>`;
    }
    const sel = S.calDay ? ordina(Dati.tutte().filter(e => e.data === S.calDay)) : [];
    let titolo = "Tocca un giorno per vederne le emozioni";
    if (S.calDay) { const x = new Date(S.calDay + "T00:00"); titolo = x.getDate() + " " + MESI[x.getMonth()] + (sel.length ? "" : " · nessuna emozione"); }
    return `<div class="panel" id="pannello"><div class="wrap">
      <div class="row"><h1>${meseLabel()}</h1><div style="display:flex;gap:4px">${frecceMese(true)}</div></div>
      <div class="cal"><span class="wd">L</span><span class="wd">M</span><span class="wd">M</span><span class="wd">G</span><span class="wd">V</span><span class="wd">S</span><span class="wd">D</span>${celle}</div>
      <div class="legend">meno intensa ${INT_COL.map(c => `<span class="dot" style="background:${c};width:10px;height:10px;border-radius:5px"></span>`).join("")} più intensa</div>
      <b>${titolo}</b>${sel.map(cardEm).join("")}
    </div></div>`;
  }

  function vStats() {
    const em = delMese(); const giorni = new Date(S.month.y, S.month.m + 1, 0).getDate();
    const conta = {}, zone = {}; em.forEach(e => { conta[e.nome] = (conta[e.nome] || 0) + 1; (e.punti || []).forEach(p => { zone[p.nome_punto] = (zone[p.nome_punto] || 0) + 1; }); });
    const barre = (c, col) => { const ks = Object.keys(c).sort((a, b) => c[b] - c[a]).slice(0, 5); const mx = ks.length ? c[ks[0]] : 1;
      return ks.map(k => `<div class="bar"><span>${esc(k)}</span><span class="track"><span class="fill" style="width:${Math.round(c[k] / mx * 100)}%;background:${col}"></span></span><span style="text-align:right">${c[k]}</span></div>`).join("") || '<div class="muted" style="font-size:14px">Ancora nessun dato questo mese.</div>'; };
    const cron = em.slice().sort((a, b) => (a.data + a.ora).localeCompare(b.data + b.ora));
    const pts = cron.map(e => ({ x: Math.round(10 + (+e.data.slice(8, 10) - 1) / Math.max(giorni - 1, 1) * 280), y: 90 - (e.intensita - 1) * 20, c: INT_COL[e.intensita - 1] }));
    const media = em.length ? (em.reduce((a, e) => a + e.intensita, 0) / em.length).toFixed(1).replace(".", ",") : "–";
    return `<div class="panel" id="pannello"><div class="wrap">
      <div class="row"><div><h1>Statistiche</h1><div class="muted" style="font-size:13px">${meseLabel()}</div></div><div style="display:flex;gap:4px">${frecceMese(true)}</div></div>
      <div class="grid2"><div class="card"><div class="stat">${em.length}</div><div class="muted" style="font-size:13px">emozioni registrate</div></div>
        <div class="card"><div class="stat">${media}</div><div class="muted" style="font-size:13px">intensità media</div></div></div>
      <div class="card" style="display:flex;flex-direction:column;gap:8px"><b>Le più frequenti</b>${barre(conta, "#EF8B7A")}</div>
      <div class="card" style="display:flex;flex-direction:column;gap:8px"><b>Dove le senti di più</b>${barre(zone, "#a2968a")}</div>
      <div class="card"><b>Intensità nel tempo</b>
        <svg viewBox="0 0 300 100" width="100%" height="110" role="img" aria-label="Andamento dell'intensità nel mese">
          <line x1="10" y1="90" x2="290" y2="90" stroke="#3a312a"/><line x1="10" y1="10" x2="290" y2="10" stroke="#33291f"/>
          ${pts.length > 1 ? `<polyline points="${pts.map(p => p.x + "," + p.y).join(" ")}" fill="none" stroke="#EF8B7A" stroke-width="2"/>` : ""}
          ${pts.map(p => `<circle cx="${p.x}" cy="${p.y}" r="4.5" fill="${p.c}"/>`).join("")}
        </svg><div class="ends" style="font-size:11px"><span>inizio mese</span><span>fine mese</span></div></div>
    </div></div>`;
  }

  function vSync() {
    const st = Dati.stato();
    const ult = st.ultima ? new Date(st.ultima).toLocaleString("it-IT", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "mai";
    return `<span class="dot" style="background:currentColor"></span><span>${esc(st.messaggio || "")}${st.fase !== "locale" ? " · ultima: " + ult : ""}${st.inAttesa ? " · " + plur(st.inAttesa, "modifica in attesa", "modifiche in attesa") : ""}</span>`;
  }
  function vProfilo() {
    const pr = profilo(); const c = S.coll || Dati.collegamento(); const st = Dati.stato();
    const cls = st.fase === "ok" ? "ok" : st.fase === "errore" ? "err" : "muted";
    return `<div class="panel" id="pannello"><div class="wrap">
      <h1>Profilo</h1>
      <label class="field">Come ti chiamo?<input class="input" data-prof="soprannome" value="${esc(pr.soprannome)}" placeholder="Il tuo soprannome"></label>
      <div class="field">Avatar<div class="seg"><button class="${pr.genere !== "f" ? "on" : ""}" data-act="genere" data-g="m">Uomo</button><button class="${pr.genere === "f" ? "on" : ""}" data-act="genere" data-g="f">Donna</button></div></div>
      <label class="field">Età<input class="input" type="number" inputmode="numeric" data-prof="eta" value="${esc(pr.eta)}" placeholder="Anni"></label>
      <div class="card" style="display:flex;flex-direction:column;gap:10px">
        <b>Collegamento dati</b>
        <div class="sync ${cls}" id="syncline">${vSync()}</div>
        <label class="field">Indirizzo dello script Google<input class="input" data-coll="scriptUrl" value="${esc(c.scriptUrl)}" placeholder="https://script.google.com/macros/s/…/exec" autocomplete="off" autocapitalize="off" spellcheck="false"></label>
        <label class="field">Codice di accesso<input class="input" data-coll="codice" value="${esc(c.codice)}" placeholder="Lo stesso scritto nel foglio" autocomplete="off" autocapitalize="off" spellcheck="false"></label>
        ${S.collMsg ? `<div class="${S.collOk ? "ok" : "err"}" style="font-size:14px">${esc(S.collMsg)}</div>` : ""}
        <div class="grid2"><button class="primary small" data-act="collega">Collega</button><button class="secondary" data-act="sincronizza">Sincronizza ora</button></div>
      </div>
      <button class="secondary" data-act="esporta">Esporta le emozioni (CSV per Excel)</button>
      <div class="muted" style="font-size:12px">Emotio · versione ${esc((window.EMOTIO_CONFIG || {}).versione || "")} · i dati restano sul tuo dispositivo e nel tuo foglio Google.</div>
    </div></div>`;
  }

  function vBenvenuto() {
    const pr = S.form || {};
    return `<div class="panel full" style="display:flex"><div class="wrap" style="gap:18px;padding-top:40px">
      <div class="brand">Emotio</div>
      <h1 style="font-size:36px;line-height:1.1">Ascolta cosa senti, e dove lo senti.</h1>
      <p style="margin:0;color:#d2c6ba;line-height:1.5">Ogni volta che ti accorgi di un'emozione, segnala qui: nome, intensità e i punti del corpo in cui si è fatta sentire. Col tempo diventa la tua mappa.</p>
      <label class="field">Come ti chiamo?<input class="input" data-on="soprannome" value="${esc(pr.soprannome || "")}" placeholder="Il tuo soprannome"></label>
      <div class="field">Il tuo avatar<div class="seg"><button class="${pr.genere !== "f" ? "on" : ""}" data-act="onGenere" data-g="m">Uomo</button><button class="${pr.genere === "f" ? "on" : ""}" data-act="onGenere" data-g="f">Donna</button></div></div>
      <label class="field">Età<input class="input" type="number" inputmode="numeric" data-on="eta" value="${esc(pr.eta || "")}" placeholder="Anni"></label>
      <button class="primary" data-act="inizia" style="margin-top:8px">Inizia</button>
    </div></div>`;
  }

  // ---------- disegno ----------
  function render() {
    const p = document.getElementById("pannello"); const scroll = p ? p.scrollTop : 0; const prima = render._screen;
    let h = "";
    if (S.screen === "benvenuto") h = vBenvenuto();
    else {
      h = vHome();
      if (S.screen === "diario") h += vDiario();
      if (S.screen === "calendario") h += vCal();
      if (S.screen === "statistiche") h += vStats();
      if (S.screen === "profilo") h += vProfilo();
      if (!(S.screen === "nuova" && !S.picking)) h += vTab();
      if (S.screen === "nuova" && !S.picking) h += vNuova();
      if (S.sheet) h += vSheet();
    }
    if (S.toast) h += `<div class="toast" role="status">${esc(S.toast)}</div>`;
    $ui.innerHTML = h;
    render._screen = S.screen + (S.picking ? "p" : "");
    const np = document.getElementById("pannello"); if (np && prima === render._screen) np.scrollTop = scroll;
    if (S.screen === "nuova" && !S.picking) aggiornaCerchio();
    // corpo: marcatori e tocchi
    const home = (S.screen === "home" || S.picking) && !S.sheet;
    Corpo3D.attiva(home);
    if (S.picking) Corpo3D.impostaMarcatori(S.form.punti.map(p => ({ x: p.x, y: p.y, z: p.z, nx: p.nx, ny: p.ny, nz: p.nz, i: S.form.intensita, label: p.nome_punto })));
    else { const l = []; delMese().forEach(e => (e.punti || []).forEach(p => l.push({ x: p.x, y: p.y, z: p.z, nx: p.nx, ny: p.ny, nz: p.nz, i: e.intensita, label: p.nome_punto }))); Corpo3D.impostaMarcatori(l); }
  }

  // ---------- azioni ----------
  const A = {
    vai: (d) => { S.screen = d.to; S.sheet = null; S.picking = false; S.collMsg = ""; S.coll = null; render(); },
    nuova: () => { S.form = bozza([]); S.confermaElimina = false; S.screen = "nuova"; S.sheet = null; S.picking = false; render(); },
    mese: (d) => { let m = S.month.m + (+d.d), y = S.month.y; if (m < 0) { m = 11; y--; } if (m > 11) { m = 0; y++; } S.month = { y, m }; S.calDay = null; render(); },
    gira: () => Corpo3D.gira(), centra: () => Corpo3D.reimposta(),
    apriZona: (d) => { const p = []; delMese().forEach(e => (e.punti || []).forEach(x => { if (x.nome_punto === d.z) p.push(x); })); S.sheet = { label: d.z, x: p[0] && p[0].x, y: p[0] && p[0].y, z: p[0] && p[0].z }; render(); },
    chiudiScheda: () => { S.sheet = null; render(); },
    aggiungiQui: () => { const sh = S.sheet; const base = { nome_punto: sh.label, zona: sh.label, descrizione: "", x: sh.x, y: sh.y, z: sh.z }; S.form = bozza(sh.x !== undefined ? [base] : []); S.confermaElimina = false; S.sheet = null; S.screen = "nuova"; render(); },
    modifica: (d) => { const e = Dati.tutte().find(x => x.id === d.id); if (!e) return; S.form = JSON.parse(JSON.stringify(e)); S.confermaElimina = false; S.sheet = null; S.screen = "nuova"; S.picking = false; render(); },
    fattoPunti: () => { S.picking = false; S.screen = "nuova"; render(); },
    segna: () => { S.picking = true; S.screen = "nuova"; render(); },
    togliPunto: (d) => { S.form.punti.splice(+d.i, 1); render(); },
    sugg: (d) => { S.form.nome = d.v; render(); },
    annulla: () => { S.screen = "home"; S.picking = false; S.form = null; render(); },
    salva: async () => {
      const f = S.form; if (!f.nome.trim()) { toast("Dai un nome all'emozione"); return; }
      f.nome = f.nome.trim(); const nuovo = !f.id;
      const e = await Dati.salva(f);
      const d = new Date(e.data + "T00:00"); S.month = { y: d.getFullYear(), m: d.getMonth() };
      S.screen = "home"; S.form = null; toast(nuovo ? "Emozione salvata" : "Modifiche salvate");
    },
    elimina: async () => {
      if (!S.confermaElimina) { S.confermaElimina = true; render(); return; }
      await Dati.elimina(S.form.id); S.form = null; S.screen = "home"; toast("Emozione eliminata");
    },
    giorno: (d) => { S.calDay = d.k; render(); },
    genere: async (d) => { await Dati.salvaProfilo({ genere: d.g }); Corpo3D.impostaGenere(d.g); render(); },
    collega: async () => {
      const c = S.coll || Dati.collegamento();
      if (!c.scriptUrl || !c.codice) { S.collMsg = "Inserisci indirizzo dello script e codice di accesso."; S.collOk = false; render(); return; }
      S.collMsg = "Provo il collegamento…"; S.collOk = true; render();
      try { await Dati.impostaCollegamento(c); S.collMsg = "Collegato al foglio. Le emozioni ora si sincronizzano da sole."; S.collOk = true; S.coll = null; }
      catch (err) { S.collMsg = "Non riesco a collegarmi: " + (err.message || err); S.collOk = false; }
      render();
    },
    sincronizza: async () => { await Dati.sincronizza(); render(); },
    esporta: () => {
      const blob = new Blob([Dati.esportaCSV()], { type: "text/csv;charset=utf-8" });
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "emotio-emozioni-" + dataISO(new Date()) + ".csv";
      document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    },
    onGenere: (d) => { S.form = Object.assign({}, S.form, { genere: d.g }); Corpo3D.impostaGenere(d.g); render(); },
    inizia: async () => { const f = S.form || {}; await Dati.salvaProfilo({ soprannome: (f.soprannome || "").trim(), genere: f.genere || "m", eta: f.eta || "" }); S.form = null; S.screen = "home"; render(); }
  };

  $ui.addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-act]"); if (!b || !$ui.contains(b)) return;
    const f = A[b.dataset.act]; if (f) { ev.preventDefault(); f(b.dataset); }
  });
  $ui.addEventListener("input", (ev) => {
    const t = ev.target;
    if (t.dataset.f && S.form) { S.form[t.dataset.f] = t.dataset.f === "intensita" ? +t.value : t.value; if (t.dataset.f === "intensita") { aggiornaCerchio(); if (S.picking) render(); } return; }
    if (t.dataset.pf && S.form) { S.form.punti[+t.dataset.i][t.dataset.pf] = t.value; return; }
    if (t.dataset.coll) { S.coll = Object.assign({}, S.coll || Dati.collegamento(), { [t.dataset.coll]: t.value }); return; }
    if (t.dataset.on) { S.form = Object.assign({}, S.form || {}, { [t.dataset.on]: t.value }); return; }
    if (t.id === "cerca") { S.search = t.value; const box = document.getElementById("listaDiario"); if (box) { const tmp = document.createElement("div"); tmp.innerHTML = vDiario(); box.innerHTML = tmp.querySelector("#listaDiario").innerHTML; } }
  });
  $ui.addEventListener("change", (ev) => {
    const t = ev.target;
    if (t.dataset.prof) Dati.salvaProfilo({ [t.dataset.prof]: t.value.trim() });
  });

  // ---------- avvio ----------
  async function avvia() {
    Corpo3D.avvia(document.getElementById("scene"), {
      tocco: (pt) => {
        const p = Object.assign({ descrizione: "" }, pt);
        if (S.picking) { S.form.punti.push(p); render(); return; }
        if (S.screen === "home" && !S.sheet) { S.form = bozza([p]); S.confermaElimina = false; S.screen = "nuova"; render(); }
      },
      marcatore: (m) => { if (S.picking) return false; S.sheet = { label: m.label, x: m.x, y: m.y, z: m.z }; render(); },
      pronto: () => render()
    });
    await Dati.avvia();
    const pr = Dati.profilo();
    if (!pr) { S.screen = "benvenuto"; S.form = { genere: "m" }; } else Corpo3D.impostaGenere(pr.genere);
    Dati.alCambio(() => {
      if (S.screen === "nuova" || S.screen === "benvenuto" || S.picking) return;
      if (S.screen === "profilo") { const l = document.getElementById("syncline"); if (l) { const st = Dati.stato(); l.className = "sync " + (st.fase === "ok" ? "ok" : st.fase === "errore" ? "err" : "muted"); l.innerHTML = vSync(); } return; }
      render();
    });
    render();
  }
  avvia();
})();
