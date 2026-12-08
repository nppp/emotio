/* Emotio – il corpo 3D.
   Un dito: ruota in ogni direzione. Due dita: torci e zoom. Tocco breve: segna un punto o apre un punto già segnato.
   La zona toccata (petto, mano sinistra…) si ricava dallo scheletro del personaggio. */
(function () {
  const INT_COL = ["#8FB59A", "#D8C06A", "#F0A35E", "#EE7A4F", "#E0504A"];
  let T, r, scena, cam, rig, corpo, el;
  let gruppi = {}, parti = [], marcatori = [], H = 1.8, L = null, genere = "m", chiave = "", attivo = true;
  let cb = { tocco: () => {}, marcatore: () => {}, pronto: () => {} };
  let lista = [];
  const RESPIRO = { value: 0 };                       // ampiezza del respiro, aggiornata a ogni fotogramma
  const fermo = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  function bin(b64) { const s = atob(b64); const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u.buffer; }

  function gruppoAvatar(g) {
    if (gruppi[g]) return gruppi[g];
    const d = window.EMOTIO_BODIES[g]; const grp = new T.Group(); const meshes = [];
    d.parts.forEach(pt => {
      const q = new Uint16Array(bin(pt.pos)); const pos = new Float32Array(q.length);
      for (let i = 0; i < q.length; i++) { const k = i % 3; pos[i] = pt.lo[k] + q[i] / 65535 * (pt.hi[k] - pt.lo[k]); }
      const uq = new Uint16Array(bin(pt.uv)); const uv = new Float32Array(uq.length);
      for (let i = 0; i < uq.length; i++) uv[i] = uq[i] / 65535;
      const ib = bin(pt.idx); const idx = pt.big ? new Uint32Array(ib) : new Uint16Array(ib);
      const geo = new T.BufferGeometry();
      geo.setAttribute("position", new T.BufferAttribute(pos, 3)); geo.setAttribute("uv", new T.BufferAttribute(uv, 2));
      geo.setIndex(new T.BufferAttribute(idx, 1)); geo.computeVertexNormals();
      geo.userData.grp = new Uint8Array(bin(pt.grp));
      geo.setAttribute("aGrp", new T.BufferAttribute(Float32Array.from(geo.userData.grp), 1));
      const tex = new T.TextureLoader().load(pt.url); tex.encoding = T.sRGBEncoding; tex.anisotropy = 4;
      const mat = pt.hair ? new T.MeshStandardMaterial({ map: tex, roughness: 0.9, transparent: true, alphaTest: 0.35, side: T.DoubleSide })
                          : new T.MeshStandardMaterial({ map: tex, roughness: 0.82, metalness: 0 });
      // respiro: il petto (e un po' la pancia) si alza e si allarga appena
      mat.onBeforeCompile = (sh) => {
        sh.uniforms.uRespiro = RESPIRO;
        sh.vertexShader = "attribute float aGrp;\nuniform float uRespiro;\n" + sh.vertexShader.replace("#include <begin_vertex>",
          "#include <begin_vertex>\nfloat wR = (aGrp > 1.5 && aGrp < 2.5) ? 1.0 : ((aGrp > 2.5 && aGrp < 3.5) ? 0.6 : 0.0);\ntransformed += normal * uRespiro * wR + vec3(0.0, uRespiro * 0.45 * wR, 0.0);");
      };
      const m = new T.Mesh(geo, mat); m.userData.hair = pt.hair; grp.add(m); meshes.push(m);
    });
    gruppi[g] = { grp, meshes, H: d.H, L: punti(meshes, d.H) };
    return gruppi[g];
  }

  function montaAvatar() {
    if (!T || !window.EMOTIO_BODIES) return;
    while (corpo.children.length) corpo.remove(corpo.children[0]);
    marcatori = []; chiave = "";
    const G = gruppoAvatar(genere === "f" ? "f" : "m");
    corpo.add(G.grp); parti = G.meshes; H = G.H; L = G.L; corpo.position.y = -H / 2;
    aggiornaMarcatori(); cb.pronto();
  }

  // Punti di riferimento del corpo, misurati sul modello: naso, gomiti, polsi, ginocchia, caviglie e larghezza del busto a ogni altezza.
  function punti(meshes, H) {
    const G = window.EMOTIO_BODIES.groups, idx = (n) => G.indexOf(n);
    const maxY = {}, busto = new Set(["Chest", "Spine1", "Spine", "Hips"].map(idx));
    const larg = new Float32Array(120);          // mezza larghezza del busto per fasce di 2 cm
    let naso = { y: 0.91 * H, z: 0 };
    meshes.forEach(m => {
      const pos = m.geometry.attributes.position.array, grp = m.geometry.userData.grp;
      for (let i = 0; i < grp.length; i++) {
        const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], g = grp[i];
        if (!(g in maxY) || y > maxY[g]) maxY[g] = y;
        if (busto.has(g)) { const k = Math.floor(y / 0.02); if (k >= 0 && k < 120) larg[k] = Math.max(larg[k], Math.abs(x)); }
        if (g === idx("Head") && !m.userData.hair && y > 0.86 * H && y < 0.95 * H && z > naso.z) naso = { y, z };
      }
    });
    const my = (n) => Math.max(maxY[idx("L" + n)] || 0, maxY[idx("R" + n)] || 0);
    return { naso, gomito: my("ForeArm"), polso: my("Hand"), ginocchio: my("Leg"), caviglia: my("Foot"), larg };
  }

  function zona(g, p, n, capelli) {
    const y = p.y, x = p.x, ax = Math.abs(x), r = y / H;
    const sin = x > 0;                                  // il lato sinistro del personaggio è a +x
    const sF = sin ? "sinistra" : "destra", sM = sin ? "sinistro" : "destro", sFP = sin ? "sinistre" : "destre";
    const davanti = n.z > 0.35, dietro = n.z < -0.35;
    const fuori = n.x * (sin ? 1 : -1);                 // >0: la superficie guarda verso l'esterno del corpo
    // testa e collo
    if (capelli || g === "Head" || g === "Neck") {
      const dy = y - L.naso.y;
      if (capelli) return n.y > 0.6 ? "Testa" : dietro ? (dy < 0.05 ? "Nuca" : "Testa (dietro)") : davanti ? "Fronte" : "Tempia " + sF;
      if (dy < -0.085) return davanti ? "Gola" : dietro ? "Cervicale" : "Collo lato " + sM;
      if (n.y > 0.7 || dy > 0.12) return "Testa";
      if (dietro) return "Nuca";
      if (ax > 0.058 && Math.abs(n.x) > 0.55) return "Orecchio " + sM;
      if (dy > 0.05) return ax > 0.038 ? "Tempia " + sF : "Fronte";
      if (dy > 0.018) return ax < 0.014 ? "Tra gli occhi" : ax < 0.048 ? "Occhio " + sM : "Tempia " + sF;
      if (dy > -0.012) return ax < 0.017 ? "Naso" : "Guancia " + sF;
      if (dy > -0.045) return ax < 0.03 ? "Bocca" : "Guancia " + sF;
      return ax < 0.024 ? "Mento" : "Mascella " + sF;
    }

    // busto: fasce in altezza × centro/lati × davanti/dietro/fianco
    if (g === "Chest" || g === "Spine1" || g === "Spine" || g === "Hips" || (g.slice(1) === "Shoulder" && davanti && r < 0.83)) {
      const k = Math.min(119, Math.max(0, Math.floor(y / 0.02)));
      const hw = Math.max(L.larg[k], 0.08), rx = ax / hw;
      if (!davanti && !dietro) {
        if (r >= 0.80) return "Spalla " + sF;
        if (r >= 0.765) return "Ascella " + sF;
        if (r >= 0.66) return "Costato " + sM;
        if (r >= 0.55) return "Fianco " + sM;
        return "Anca " + sF;
      }
      if (davanti) {
        if (r >= 0.80) return rx < 0.2 ? "Base del collo" : "Clavicola " + sF;
        if (r >= 0.70) return rx < 0.17 ? "Sterno" : "Petto " + sM;
        if (r >= 0.655) return rx < 0.32 ? "Bocca dello stomaco" : "Costole " + sFP;
        if (r >= 0.615) return rx < 0.3 ? "Stomaco" : rx < 0.7 ? "Pancia lato " + sM : "Fianco " + sM;
        if (r >= 0.575) return rx < 0.3 ? "Ombelico" : rx < 0.7 ? "Pancia lato " + sM : "Fianco " + sM;
        if (r >= 0.53) return rx < 0.3 ? "Basso ventre" : "Anca " + sF;
        return rx < 0.28 ? "Pube" : "Inguine " + sM;
      }
      if (r >= 0.80) return rx < 0.2 ? "Base del collo (dietro)" : "Trapezio " + sM;
      if (r >= 0.70) return rx < 0.17 ? "Tra le scapole" : "Scapola " + sF;
      if (r >= 0.62) return rx < 0.18 ? "Centro della schiena" : "Schiena lato " + sM;
      if (r >= 0.55) return rx < 0.22 ? "Zona lombare" : "Lombare " + sM;
      if (r >= 0.50) return rx < 0.2 ? "Osso sacro" : "Gluteo " + sM;
      return "Gluteo " + sM;
    }

    const k2 = g.slice(1);
    if (k2 === "Shoulder") return "Spalla " + sF;
    if (k2 === "Arm") {
      if (y > L.gomito + 0.25) return "Spalla " + sF;
      if (Math.abs(y - L.gomito) < 0.035) return davanti ? "Piega del gomito " + sM : "Gomito " + sM;
      if (fuori > 0.6) return "Braccio " + sM + " (esterno)";
      if (fuori < -0.6) return "Interno braccio " + sM;
      return n.z >= 0 ? "Bicipite " + sM : "Tricipite " + sM;
    }
    if (k2 === "ForeArm") {
      if (Math.abs(y - L.gomito) < 0.035) return davanti ? "Piega del gomito " + sM : "Gomito " + sM;
      if (y < L.polso + 0.03) return "Polso " + sM;
      return "Avambraccio " + sM;
    }
    if (k2 === "Hand") {
      if (y > L.polso - 0.02) return "Polso " + sM;
      if (y < L.polso - 0.095) return "Dita mano " + sF;
      return fuori < -0.3 || n.z < -0.4 ? "Palmo " + sM : "Dorso mano " + sF;
    }
    if (k2 === "UpLeg") {
      if (y < L.ginocchio + 0.06) return dietro ? "Dietro al ginocchio " + sM : "Ginocchio " + sM;
      if (r > 0.46 && davanti && fuori < 0.3) return "Inguine " + sM;
      if (fuori < -0.5) return "Interno coscia " + sF;
      if (fuori > 0.6) return "Coscia " + sF + " (esterno)";
      return dietro ? "Retro coscia " + sF : "Coscia " + sF;
    }
    if (k2 === "Leg") {
      if (y > L.ginocchio - 0.05) return dietro ? "Dietro al ginocchio " + sM : "Ginocchio " + sM;
      if (y < L.caviglia + 0.04) return "Caviglia " + sF;
      return dietro ? "Polpaccio " + sM : davanti ? "Stinco " + sM : "Gamba " + sF;
    }
    if (n.y < -0.75) return "Pianta del piede " + sM;
    if (p.z < -0.02 && dietro) return "Tallone " + sM;
    if (y > L.caviglia - 0.03) return "Caviglia " + sF;
    return "Piede " + sM;
  }

  // per i test: tocca il corpo nel punto (x, y) visto da davanti (lato=1) o da dietro (lato=-1)
  function provaZona(x, y, lato) {
    const ray = new T.Raycaster(new T.Vector3(x, y - H / 2, 3 * lato), new T.Vector3(0, 0, -lato));
    rig.quaternion.identity(); rig.updateMatrixWorld(true);
    const h = ray.intersectObjects(parti, false)[0]; if (!h) return null;
    const lp = corpo.worldToLocal(h.point.clone());
    const ln = h.face.normal.clone().applyMatrix3(new T.Matrix3().getNormalMatrix(h.object.matrixWorld)).normalize();
    return zona(window.EMOTIO_BODIES.groups[h.object.geometry.userData.grp[h.face.a]], lp, ln, h.object.userData.hair);
  }

  function aggiornaMarcatori() {
    if (!T || !corpo) return;
    const k = genere + JSON.stringify(lista.map(m => [m.x, m.y, m.z, m.i]));
    if (k === chiave) return; chiave = k;
    marcatori.forEach(m => corpo.remove(m)); marcatori = [];
    lista.forEach((m, idx) => {
      if (m.x === null || m.x === undefined) return;
      const col = new T.Color(INT_COL[(m.i || 3) - 1]);
      const g = new T.Group();
      const core = new T.Mesh(new T.SphereGeometry(0.02, 20, 14), new T.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.5, roughness: 0.5 }));
      const halo = new T.Mesh(new T.SphereGeometry(0.038, 20, 14), new T.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.3, depthWrite: false }));
      g.add(core); g.add(halo);
      const nx = m.nx || 0, ny = m.ny || 0, nz = m.nz || 0;
      g.position.set(m.x + nx * 0.008, m.y + ny * 0.008, m.z + nz * 0.008);
      g.userData = { halo, fase: idx * 0.7 };
      core.userData.idx = idx; halo.userData.idx = idx;
      corpo.add(g); marcatori.push(g);
    });
  }

  function ruota(dx, dy, dz) {
    const q = new T.Quaternion();
    q.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), dx * 0.009));
    q.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), dy * 0.009));
    if (dz) q.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), dz));
    rig.quaternion.premultiply(q);
  }
  function zoom(f) { cam.position.z = Math.min(6, Math.max(1.6, cam.position.z * f)); }

  function tocca(cx, cy) {
    if (!attivo || !parti.length) return;
    const rect = el.getBoundingClientRect();
    const v = new T.Vector2(((cx - rect.left) / rect.width) * 2 - 1, -((cy - rect.top) / rect.height) * 2 + 1);
    const ray = new T.Raycaster(); ray.setFromCamera(v, cam);
    const mh = ray.intersectObjects(marcatori, true);
    if (mh.length && cb.marcatore(lista[mh[0].object.userData.idx]) !== false) return;
    const hits = ray.intersectObjects(parti, false);
    if (!hits.length) return;
    const h = hits[0];
    const lp = corpo.worldToLocal(h.point.clone());
    const nw = h.face.normal.clone().applyMatrix3(new T.Matrix3().getNormalMatrix(h.object.matrixWorld)).normalize();
    const ln = nw.applyQuaternion(rig.quaternion.clone().invert());
    const gi = h.object.geometry.userData.grp[h.face.a];
    const nome = zona(window.EMOTIO_BODIES.groups[gi], lp, ln, h.object.userData.hair);
    const r4 = (v) => Math.round(v * 10000) / 10000;
    cb.tocco({ nome_punto: nome, zona: nome, lato: ln.z >= 0 ? "davanti" : "dietro", x: r4(lp.x), y: r4(lp.y), z: r4(lp.z), nx: r4(ln.x), ny: r4(ln.y), nz: r4(ln.z) });
  }

  window.Corpo3D = {
    avvia(canvas, callbacks) {
      el = canvas; Object.assign(cb, callbacks || {});
      T = window.THREE; if (!T) return;
      r = new T.WebGLRenderer({ canvas: el, antialias: true, alpha: true });
      r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); r.outputEncoding = T.sRGBEncoding;
      scena = new T.Scene();
      cam = new T.PerspectiveCamera(32, 1, 0.1, 20); cam.position.set(0, -0.02, 4.8);
      scena.add(new T.HemisphereLight(0xfff4ea, 0x6b5446, 0.85));
      const d1 = new T.DirectionalLight(0xffffff, 0.9); d1.position.set(1.5, 2.2, 3); scena.add(d1);
      const d2 = new T.DirectionalLight(0xffd9c2, 0.35); d2.position.set(-2, 1, -2.5); scena.add(d2);
      rig = new T.Group(); scena.add(rig); corpo = new T.Group(); rig.add(corpo);

      const ptr = new Map(); let inizio = null, mosso = 0, torsione = null;
      el.addEventListener("pointerdown", e => {
        try { el.setPointerCapture(e.pointerId); } catch (x) {}
        ptr.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (ptr.size === 1) { inizio = performance.now(); mosso = 0; } else { mosso = 99; torsione = null; }
      });
      el.addEventListener("pointermove", e => {
        if (!ptr.has(e.pointerId)) return;
        const prima = ptr.get(e.pointerId), ora = { x: e.clientX, y: e.clientY }; ptr.set(e.pointerId, ora);
        if (ptr.size === 1) { const dx = ora.x - prima.x, dy = ora.y - prima.y; mosso += Math.abs(dx) + Math.abs(dy); if (mosso > 6) ruota(dx, dy, 0); }
        else if (ptr.size === 2) {
          const v = Array.from(ptr.values()); const ang = Math.atan2(v[1].y - v[0].y, v[1].x - v[0].x); const dist = Math.hypot(v[1].x - v[0].x, v[1].y - v[0].y);
          if (torsione) { ruota(0, 0, -(ang - torsione.ang)); zoom(torsione.dist / Math.max(dist, 1)); }
          torsione = { ang, dist };
        }
      });
      const su = (e, annulla) => {
        if (!ptr.has(e.pointerId)) return;
        ptr.delete(e.pointerId); if (ptr.size < 2) torsione = null;
        if (!annulla && ptr.size === 0 && inizio !== null && mosso <= 6 && performance.now() - inizio < 500) tocca(e.clientX, e.clientY);
        if (ptr.size === 0) inizio = null;
      };
      el.addEventListener("pointerup", e => su(e, false));
      el.addEventListener("pointercancel", e => su(e, true));
      el.addEventListener("wheel", e => { e.preventDefault(); zoom(e.deltaY > 0 ? 1.08 : 0.93); }, { passive: false });

      let w = 0, h = 0;
      const ciclo = (t) => {
        requestAnimationFrame(ciclo);
        const cw = el.clientWidth, ch = el.clientHeight;
        if (cw && ch && (cw !== w || ch !== h)) { w = cw; h = ch; r.setSize(cw, ch, false); cam.aspect = cw / ch; cam.position.z = 4.8; cam.updateProjectionMatrix(); }
        marcatori.forEach(g => g.userData.halo.scale.setScalar(1 + 0.35 * Math.sin(t / 420 + g.userData.fase)));
        if (!fermo && corpo) {                         // respiro lento (~4,5 s) e un ondeggiare appena percettibile
          const sec = t / 1000;
          RESPIRO.value = 0.0042 * (0.5 - 0.5 * Math.cos(sec * 2 * Math.PI / 4.5));
          corpo.rotation.z = 0.006 * Math.sin(sec * 2 * Math.PI / 9);
          corpo.rotation.y = 0.018 * Math.sin(sec * 2 * Math.PI / 13);
        }
        r.render(scena, cam);
      };
      requestAnimationFrame(ciclo);
      if (window.EMOTIO_BODIES) montaAvatar();
    },
    avatarPronti() { montaAvatar(); },
    pronto() { return parti.length > 0; },
    impostaGenere(g) { g = g === "f" ? "f" : "m"; if (g !== genere) { genere = g; montaAvatar(); } },
    impostaMarcatori(l) { lista = l || []; aggiornaMarcatori(); },
    attiva(si) { attivo = !!si; },
    gira() { if (rig) ruota(Math.PI / 0.009, 0, 0); },
    reimposta() { if (rig) { rig.quaternion.identity(); cam.position.z = 4.8; } },
    colori: INT_COL,
    provaZona: (x, y, lato) => provaZona(x, y, lato || 1),
    altezza: () => H
  };
})();
