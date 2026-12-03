/* Emotio – il corpo 3D.
   Un dito: ruota in ogni direzione. Due dita: torci e zoom. Tocco breve: segna un punto o apre un punto già segnato.
   La zona toccata (petto, mano sinistra…) si ricava dallo scheletro del personaggio. */
(function () {
  const INT_COL = ["#8FB59A", "#D8C06A", "#F0A35E", "#EE7A4F", "#E0504A"];
  let T, r, scena, cam, rig, corpo, el;
  let gruppi = {}, parti = [], marcatori = [], H = 1.8, genere = "m", chiave = "", attivo = true;
  let cb = { tocco: () => {}, marcatore: () => {}, pronto: () => {} };
  let lista = [];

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
      const tex = new T.TextureLoader().load(pt.url); tex.encoding = T.sRGBEncoding; tex.anisotropy = 4;
      const mat = pt.hair ? new T.MeshStandardMaterial({ map: tex, roughness: 0.9, transparent: true, alphaTest: 0.35, side: T.DoubleSide })
                          : new T.MeshStandardMaterial({ map: tex, roughness: 0.82, metalness: 0 });
      const m = new T.Mesh(geo, mat); m.userData.hair = pt.hair; grp.add(m); meshes.push(m);
    });
    gruppi[g] = { grp, meshes, H: d.H };
    return gruppi[g];
  }

  function montaAvatar() {
    if (!T || !window.EMOTIO_BODIES) return;
    while (corpo.children.length) corpo.remove(corpo.children[0]);
    marcatori = []; chiave = "";
    const G = gruppoAvatar(genere === "f" ? "f" : "m");
    corpo.add(G.grp); parti = G.meshes; H = G.H; corpo.position.y = -H / 2;
    aggiornaMarcatori(); cb.pronto();
  }

  function zona(g, p, n, capelli) {
    const y = p.y, davanti = n.z >= 0;
    if (capelli) return "Testa";
    if (g === "Head" || g === "Neck") {
      if (y < 0.872 * H) return davanti ? "Gola" : "Collo";
      if (n.y > 0.75) return "Testa";
      if (!davanti) return "Nuca";
      if (Math.abs(n.x) > 0.75 && Math.abs(p.x) > 0.055) return "Orecchio " + (p.x > 0 ? "sinistro" : "destro");
      if (y < 0.902 * H) return "Bocca";
      return y > 0.935 * H ? "Fronte" : "Viso";
    }
    if (g === "Chest") return davanti ? "Petto" : "Schiena alta";
    if (g === "Spine1") return davanti ? "Stomaco" : "Schiena";
    if (g === "Spine") return davanti ? "Pancia" : "Zona lombare";
    if (g === "Hips") return davanti ? (y > 0.56 * H ? "Pancia" : "Bacino") : "Glutei";
    const L = g[0] === "L", sF = L ? "sinistra" : "destra", sM = L ? "sinistro" : "destro", k = g.slice(1);
    if (k === "Shoulder") return "Spalla " + sF;
    if (k === "Arm") return "Braccio " + sM;
    if (k === "ForeArm") return "Avambraccio " + sM;
    if (k === "Hand") return "Mano " + sF;
    if (k === "UpLeg") return y < 0.31 * H ? "Ginocchio " + sM : "Coscia " + sF;
    if (k === "Leg") return y > 0.255 * H ? "Ginocchio " + sM : (davanti ? "Gamba " + sF : "Polpaccio " + sM);
    return "Piede " + sM;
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
    colori: INT_COL
  };
})();
