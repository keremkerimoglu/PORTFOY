(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = matchMedia("(hover: hover)").matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  $("#year").textContent = new Date().getFullYear();

  /* ---------------- Açılış (boot) ---------------- */
  const boot = $("#boot");
  const bootLog = $("#boot-log");
  const bar = $(".boot-bar span");
  const lines = [
    "$ make portfolio",
    "  [CC]  vision.o  rag.o  fullstack.o  xr.o",
    "  [LD]  kerem.bin  ← microsoft · techvizit · btk",
    "  graf kuruluyor: V=110, kNN(k=3)  [ok]",
    "<span class='ok'>✓ derleme başarılı (0 hata, 0 uyarı) — Hoş geldin.</span>",
  ];
  document.body.classList.add("loading");

  function finishBoot() {
    boot.classList.add("done");
    document.body.classList.remove("loading");
    document.body.classList.add("ready");
    scrambleAll();
    setTimeout(() => boot.remove(), 1000);
  }

  // Aynı oturumda ikinci ziyarette açılışı kısalt
  let seen = false;
  try { seen = sessionStorage.getItem("booted") === "1"; sessionStorage.setItem("booted", "1"); } catch (e) {}

  if (reduce || seen) {
    finishBoot();
  } else {
    let i = 0;
    const step = () => {
      if (i < lines.length) {
        bootLog.innerHTML += lines[i] + "\n";
        i++;
        bar.style.width = (i / lines.length) * 100 + "%";
        setTimeout(step, 230 + Math.random() * 160);
      } else setTimeout(finishBoot, 350);
    };
    setTimeout(step, 200);
    boot.addEventListener("click", finishBoot, { once: true });
  }

  /* ---------------- Text scramble ---------------- */
  const glyphs = "!<>-_\\/[]{}—=+*^?#ABCDEFGHIJKLMNOPRSTUVYZ01";
  function scramble(el) {
    const text = el.dataset.text;
    let frame = 0;
    const queue = [...text].map((ch, i) => ({ ch, start: Math.floor(Math.random() * 12) + i, end: Math.floor(Math.random() * 18) + i + 14 }));
    const tick = () => {
      let out = "", done = 0;
      for (const q of queue) {
        if (frame >= q.end) { out += q.ch; done++; }
        else if (frame >= q.start && q.ch !== " ") out += glyphs[(Math.random() * glyphs.length) | 0];
        else out += q.ch === " " ? " " : " ";
      }
      el.textContent = out;
      frame++;
      if (done < queue.length) requestAnimationFrame(tick);
    };
    tick();
  }
  function scrambleAll() { if (!reduce) $$(".scramble").forEach(scramble); }
  $$(".scramble").forEach((el) => el.closest(".line").addEventListener("mouseenter", () => !reduce && scramble(el)));

  /* ---------------- Rotator ---------------- */
  const words = ["makine öğrenmesini derinleştiriyor", "tabldot fotoğraflarını analiz ediyor", "yerel LLM'lerle RAG kuruyor", "Flask ile REST API yazıyor", "yapay zekâ yüksek lisansına hazırlanıyor", "bir sonraki projeyi düşünüyor"];
  const rot = $("#rotate");
  (function typeLoop(w = 0, c = 0, del = false) {
    const word = words[w];
    rot.textContent = word.slice(0, c);
    let next = del ? 30 : 60;
    if (!del && c === word.length) { next = 1800; del = true; }
    else if (del && c === 0) { del = false; w = (w + 1) % words.length; next = 300; }
    else c += del ? -1 : 1;
    setTimeout(() => typeLoop(w, c, del), next);
  })();

  /* ---------------- Cursor ---------------- */
  const cursor = $(".cursor"), dot = $(".cursor-dot");
  let mx = innerWidth / 2, my = innerHeight / 2, cx = mx, cy = my;
  addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") document.body.classList.add("has-pointer"); mx = e.clientX; my = e.clientY; dot.style.transform = `translate(${mx}px,${my}px)`; });
  if (finePointer) {
    (function loop() {
      cx += (mx - cx) * 0.18; cy += (my - cy) * 0.18;
      cursor.style.transform = `translate(${cx}px,${cy}px)`;
      requestAnimationFrame(loop);
    })();
    $$("a, button, [data-tilt]").forEach((el) => {
      el.addEventListener("mouseenter", () => cursor.classList.add("hover"));
      el.addEventListener("mouseleave", () => cursor.classList.remove("hover"));
    });
  }

  /* ---------------- Magnetic ---------------- */
  if (finePointer && !reduce) {
    $$("[data-magnetic]").forEach((el) => {
      el.style.transition = "transform .4s cubic-bezier(.16,1,.3,1)";
      el.addEventListener("pointermove", (e) => {
        const r = el.getBoundingClientRect();
        const x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2;
        el.style.transform = `translate(${x * 0.3}px, ${y * 0.4}px)`;
      });
      el.addEventListener("pointerleave", () => (el.style.transform = ""));
    });
  }

  /* ---------------- Hero: devre kartı + graf alanı ----------------
     Düğümler bir graf; kenarlar devre yolu gibi dik açılı çiziliyor,
     üzerlerinden veri paketleri akıyor. Tıklayınca o düğümden BFS dalgası yayılıyor. */
  const cv = $("#field"), ctx = cv.getContext("2d");
  let W, H, nodes = [], edges = [], adj = [], dpr = Math.min(devicePixelRatio || 1, 2);
  const mouse = { x: -9999, y: -9999 };
  const LINK = 150, MAX_DEG = 3;
  let bfs = null;
  const ACC = "198,255,61", VIO = "122,92,255", FG = "236,235,230";
  const KINDS = ["via", "via", "via", "chip", "bit"];

  function resize() {
    W = cv.clientWidth; H = cv.clientHeight;
    cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = Math.min(110, Math.floor((W * H) / 13000));
    nodes = Array.from({ length: n }, (_, id) => ({
      id, x: Math.random() * W, y: Math.random() * H,
      vx: (Math.random() - 0.5) * 0.18, vy: (Math.random() - 0.5) * 0.18,
      kind: KINDS[(Math.random() * KINDS.length) | 0],
      bit: Math.random() < 0.5 ? "0" : "1",
      vFirst: Math.random() < 0.5,
    }));
    bfs = null;
  }

  // Her düğümü en yakın en fazla MAX_DEG komşusuna bağla (k-en-yakın-komşu grafı)
  function buildGraph() {
    edges = []; adj = nodes.map(() => []);
    const seen = new Set();
    for (const a of nodes) {
      const near = [];
      for (const b of nodes) {
        if (a === b) continue;
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (d < LINK) near.push({ b, d });
      }
      near.sort((p, q) => p.d - q.d);
      for (const { b, d } of near.slice(0, MAX_DEG)) {
        const key = a.id < b.id ? a.id + "-" + b.id : b.id + "-" + a.id;
        if (seen.has(key)) continue;
        seen.add(key);
        edges.push({ a, b, d });
        adj[a.id].push(b.id); adj[b.id].push(a.id);
      }
    }
  }

  // Dik açılı yol: önce yatay sonra dikey (ya da tersi)
  function elbow(a, b) { return a.vFirst ? { x: a.x, y: b.y } : { x: b.x, y: a.y }; }
  function tracePath(a, b) { const m = elbow(a, b); ctx.moveTo(a.x, a.y); ctx.lineTo(m.x, m.y); ctx.lineTo(b.x, b.y); }
  function pointOn(a, b, t) {
    const m = elbow(a, b);
    const l1 = Math.hypot(m.x - a.x, m.y - a.y), l2 = Math.hypot(b.x - m.x, b.y - m.y), s = t * (l1 + l2);
    if (s <= l1) { const k = l1 ? s / l1 : 0; return { x: a.x + (m.x - a.x) * k, y: a.y + (m.y - a.y) * k }; }
    const k = l2 ? (s - l1) / l2 : 0; return { x: m.x + (b.x - m.x) * k, y: m.y + (b.y - m.y) * k };
  }

  resize(); addEventListener("resize", resize);
  const hero = cv.parentElement;
  hero.addEventListener("pointermove", (e) => { const r = cv.getBoundingClientRect(); mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; });
  hero.addEventListener("pointerleave", () => { mouse.x = mouse.y = -9999; });

  // Veri paketleri
  const packets = [];
  function spawnPacket() {
    if (!edges.length) return;
    const e = edges[(Math.random() * edges.length) | 0];
    const fwd = Math.random() < 0.5;
    packets.push({ a: fwd ? e.a : e.b, b: fwd ? e.b : e.a, t: 0, speed: 0.008 + Math.random() * 0.012, hot: Math.random() < 0.3 });
  }

  // BFS dalgası
  let frame = 0;
  const STEP = 9; // her derinlik seviyesi kaç karede açılır
  function nearestNode(x, y) {
    let best = null, bd = Infinity;
    for (const n of nodes) { const d = Math.hypot(n.x - x, n.y - y); if (d < bd) { bd = d; best = n; } }
    return best;
  }
  hero.addEventListener("click", (e) => {
    if (e.target.closest("a, button")) return;
    const r = cv.getBoundingClientRect();
    const root = nearestNode(e.clientX - r.left, e.clientY - r.top);
    if (!root) return;
    buildGraph();
    const depth = new Map([[root.id, 0]]), parent = new Map(), q = [root.id];
    while (q.length) {
      const u = q.shift();
      for (const v of adj[u]) if (!depth.has(v)) { depth.set(v, depth.get(u) + 1); parent.set(v, u); q.push(v); }
    }
    bfs = { root, depth, parent, start: frame, maxD: Math.max(...depth.values()) };
  });

  let heroVisible = true;
  new IntersectionObserver(([e]) => (heroVisible = e.isIntersecting)).observe(cv);

  function draw() {
    if (!reduce) requestAnimationFrame(draw);
    if (!heroVisible) return;
    frame++;
    ctx.clearRect(0, 0, W, H);

    for (const p of nodes) {
      const dx = mouse.x - p.x, dy = mouse.y - p.y, d = Math.hypot(dx, dy);
      if (d < 160 && d > 1) { p.vx += (dx / d) * 0.012; p.vy += (dy / d) * 0.012; }
      p.vx *= 0.985; p.vy *= 0.985;
      p.vx += (Math.random() - 0.5) * 0.01; p.vy += (Math.random() - 0.5) * 0.01;
      p.x += p.vx; p.y += p.vy;
      if (p.x < 0 || p.x > W) p.vx *= -1;
      if (p.y < 0 || p.y > H) p.vy *= -1;
      p.x = Math.max(0, Math.min(W, p.x)); p.y = Math.max(0, Math.min(H, p.y));
    }
    if (frame % 3 === 0 || !edges.length) buildGraph();

    // Kenarlar (devre yolları)
    ctx.lineWidth = 1;
    for (const e of edges) {
      const near = Math.hypot(mouse.x - e.a.x, mouse.y - e.a.y) < 170;
      ctx.strokeStyle = near ? `rgba(${ACC},${0.5 * (1 - e.d / LINK) + 0.1})` : `rgba(${FG},${0.1 * (1 - e.d / LINK) + 0.03})`;
      ctx.beginPath(); tracePath(e.a, e.b); ctx.stroke();
    }

    // BFS ağacı
    let level = -1;
    if (bfs) {
      level = (frame - bfs.start) / STEP;
      ctx.lineWidth = 1.6;
      for (const [v, u] of bfs.parent) {
        const d = bfs.depth.get(v);
        if (d > level) continue;
        const k = Math.min(1, level - d + 1);
        const fade = Math.max(0, 1 - (level - bfs.maxD) / 25);
        ctx.strokeStyle = `rgba(${ACC},${0.85 * k * fade})`;
        ctx.beginPath(); tracePath(nodes[u], nodes[v]); ctx.stroke();
      }
      if (level - bfs.maxD > 25) bfs = null;
    }

    // Paketler
    if (!reduce && frame % 5 === 0 && packets.length < 40) spawnPacket();
    for (let i = packets.length - 1; i >= 0; i--) {
      const pk = packets[i]; pk.t += pk.speed;
      if (pk.t >= 1) { packets.splice(i, 1); continue; }
      const col = pk.hot ? ACC : VIO;
      for (let s = 0; s < 6; s++) {
        const tt = pk.t - s * 0.025; if (tt < 0) break;
        const p = pointOn(pk.a, pk.b, tt);
        ctx.fillStyle = `rgba(${col},${0.9 - s * 0.15})`;
        const sz = s === 0 ? 3 : 2;
        ctx.fillRect(p.x - sz / 2, p.y - sz / 2, sz, sz);
      }
    }

    // Düğümler
    ctx.font = "10px JetBrains Mono, monospace";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    let hovered = null, hd = 28;
    for (const n of nodes) {
      const md = Math.hypot(mouse.x - n.x, mouse.y - n.y);
      if (md < hd) { hd = md; hovered = n; }
      const d = bfs ? bfs.depth.get(n.id) : undefined;
      const lit = d !== undefined && d <= level;
      const stroke = lit ? `rgba(${ACC},1)` : `rgba(${FG},.55)`;
      if (n.kind === "chip") {
        ctx.strokeStyle = stroke; ctx.fillStyle = lit ? `rgba(${ACC},.25)` : "rgba(14,16,22,1)";
        ctx.fillRect(n.x - 5, n.y - 4, 10, 8); ctx.strokeRect(n.x - 5, n.y - 4, 10, 8);
        // pinler
        ctx.fillStyle = stroke;
        for (const px of [-3, 0, 3]) { ctx.fillRect(n.x + px - 0.5, n.y - 6, 1, 2); ctx.fillRect(n.x + px - 0.5, n.y + 4, 1, 2); }
      } else if (n.kind === "bit") {
        if (frame % 90 === n.id % 90 && Math.random() < 0.5) n.bit = n.bit === "0" ? "1" : "0";
        ctx.fillStyle = lit ? `rgba(${ACC},1)` : `rgba(${VIO},.9)`;
        ctx.fillText(n.bit, n.x, n.y);
      } else {
        ctx.strokeStyle = stroke; ctx.fillStyle = "rgba(7,8,11,1)";
        ctx.beginPath(); ctx.arc(n.x, n.y, 2.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      if (lit && d > 0 && level - d < 30) {
        ctx.fillStyle = `rgba(${ACC},${Math.max(0, 0.8 - (level - d) / 30)})`;
        ctx.fillText("d=" + d, n.x + 14, n.y - 10);
      }
    }

    // BFS kökü etiketi
    if (bfs) {
      const r = bfs.root;
      ctx.strokeStyle = `rgba(${ACC},.9)`;
      ctx.beginPath(); ctx.arc(r.x, r.y, 9 + Math.sin(frame / 6) * 2, 0, Math.PI * 2); ctx.stroke();
      ctx.textAlign = "left"; ctx.fillStyle = `rgba(${ACC},.95)`;
      ctx.fillText(`bfs(node#${r.id}) → ${bfs.depth.size} düğüm`, r.x + 16, r.y + 14);
      ctx.textAlign = "center";
    }

    // Üzerine gelinen düğümün bilgisi
    if (hovered) {
      ctx.strokeStyle = `rgba(${FG},.8)`;
      ctx.strokeRect(hovered.x - 8, hovered.y - 8, 16, 16);
      ctx.textAlign = "left"; ctx.fillStyle = `rgba(${FG},.85)`;
      ctx.fillText(`node#${hovered.id} · deg ${adj[hovered.id]?.length ?? 0} · 0x${(hovered.id * 2654435761 >>> 0).toString(16).slice(0, 4)}`, hovered.x + 14, hovered.y - 12);
      ctx.textAlign = "center";
    }
  }
  draw();
  if (reduce) addEventListener("resize", () => requestAnimationFrame(draw));

  /* ---------------- Reveal + sayaçlar ---------------- */
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.classList.add("in");
      $$("[data-count]", e.target).forEach(countUp);
      io.unobserve(e.target);
    });
  }, { threshold: 0.15 });
  $$(".reveal").forEach((el, i) => { el.style.transitionDelay = (i % 4) * 0.08 + "s"; io.observe(el); });

  function countUp(el) {
    const target = +el.dataset.count, suffix = el.dataset.suffix || "";
    if (reduce) { el.textContent = target + suffix; return; }
    const t0 = performance.now(), dur = 1600;
    (function f(t) {
      const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 4);
      el.textContent = Math.round(target * e) + suffix;
      if (k < 1) requestAnimationFrame(f);
    })(t0);
  }

  /* ---------------- Kartlar: tilt + spotlight ---------------- */
  $$("[data-tilt]").forEach((card) => {
    card.addEventListener("pointermove", (e) => {
      const r = card.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
      card.style.setProperty("--mx", px * 100 + "%");
      card.style.setProperty("--my", py * 100 + "%");
      if (!reduce && finePointer) {
        card.style.setProperty("--rx", (0.5 - py) * 6 + "deg");
        card.style.setProperty("--ry", (px - 0.5) * 8 + "deg");
        card.style.transitionDelay = "0s";
      }
    });
    card.addEventListener("pointerleave", () => { card.style.setProperty("--rx", "0deg"); card.style.setProperty("--ry", "0deg"); });
  });

  /* ---------------- RAG mini görselleştirme ---------------- */
  $$(".rag-viz").forEach((c) => {
    const g = c.getContext("2d");
    let w, h, docs, q = { x: 0, y: 0 }, tgt = { x: 0, y: 0 }, hover = null;
    function setup() {
      w = c.clientWidth; h = c.clientHeight; c.width = w * dpr; c.height = h * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0);
      docs = Array.from({ length: 38 }, () => ({ x: 10 + Math.random() * (w - 20), y: 10 + Math.random() * (h - 20) }));
      q.x = tgt.x = w / 2; q.y = tgt.y = h / 2;
    }
    setup(); addEventListener("resize", setup);
    const card = c.closest(".card");
    card.addEventListener("pointermove", (e) => { const r = c.getBoundingClientRect(); hover = { x: Math.max(0, Math.min(w, e.clientX - r.left)), y: Math.max(0, Math.min(h, e.clientY - r.top)) }; });
    card.addEventListener("pointerleave", () => (hover = null));
    let t = 0;
    (function loop() {
      requestAnimationFrame(loop);
      t += 0.01;
      if (hover) { tgt = hover; } else if (!reduce) { tgt = { x: w / 2 + Math.cos(t) * w * 0.32, y: h / 2 + Math.sin(t * 1.7) * h * 0.3 }; }
      q.x += (tgt.x - q.x) * 0.08; q.y += (tgt.y - q.y) * 0.08;
      g.clearRect(0, 0, w, h);
      const ranked = docs.map((d) => ({ d, dist: Math.hypot(d.x - q.x, d.y - q.y) })).sort((a, b) => a.dist - b.dist);
      const top = ranked.slice(0, 4);
      top.forEach(({ d }, i) => { g.strokeStyle = `rgba(198,255,61,${0.8 - i * 0.15})`; g.beginPath(); g.moveTo(q.x, q.y); g.lineTo(d.x, d.y); g.stroke(); });
      docs.forEach((d) => { const isTop = top.some((x) => x.d === d); g.fillStyle = isTop ? "#c6ff3d" : "rgba(236,235,230,.35)"; g.beginPath(); g.arc(d.x, d.y, isTop ? 3 : 2, 0, 7); g.fill(); });
      g.fillStyle = "#7a5cff"; g.beginPath(); g.arc(q.x, q.y, 5, 0, 7); g.fill();
      g.font = "10px JetBrains Mono, monospace"; g.fillStyle = "rgba(236,235,230,.6)";
      g.fillText("sorgu → top-4 benzer parça", 10, h - 10);
    })();
  });

  /* ---------------- QR animasyonu ---------------- */
  $$(".qr-anim").forEach((box) => {
    const N = 13, F = 5, cells = [];
    // Üç köşede 5x5 bulucu kare (dış çerçeve + merkez), çevresinde 1 hücre boşluk; geri kalanı rastgele veri
    const corners = [[0, 0], [0, N - F], [N - F, 0]];
    const cellOn = (r, c) => {
      for (const [r0, c0] of corners) {
        const dr = r - r0, dc = c - c0;
        if (dr >= 0 && dr < F && dc >= 0 && dc < F) return dr === 0 || dr === F - 1 || dc === 0 || dc === F - 1 || (dr === 2 && dc === 2);
        if (dr >= -1 && dr <= F && dc >= -1 && dc <= F) return false;
      }
      return Math.random() < 0.48;
    };
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
      const i = document.createElement("i");
      i.dataset.on = cellOn(r, c) ? "1" : "0";
      box.appendChild(i); cells.push(i);
    }
    const play = () => {
      cells.forEach((c) => c.classList.remove("on"));
      const order = cells.filter((c) => c.dataset.on === "1").sort(() => Math.random() - 0.5);
      order.forEach((c, i) => setTimeout(() => c.classList.add("on"), reduce ? 0 : i * 8));
    };
    new IntersectionObserver(([e], o) => { if (e.isIntersecting) { play(); o.disconnect(); } }, { threshold: 0.5 }).observe(box);
    box.closest(".card").addEventListener("mouseenter", play);
  });

  /* ---------------- Timeline ilerleme ---------------- */
  const tl = $(".timeline");
  function tlProgress() {
    const r = tl.getBoundingClientRect();
    const p = Math.max(0, Math.min(1, (innerHeight * 0.6 - r.top) / r.height));
    tl.style.setProperty("--progress", p * 100 + "%");
  }
  addEventListener("scroll", tlProgress, { passive: true }); tlProgress();

  /* ---------------- Komut paleti ---------------- */
  const pal = $("#palette"), input = $("#palette-input"), list = $("#palette-list");
  const go = (sel) => () => $(sel).scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
  const open = (url) => () => window.open(url, "_blank", "noopener");
  const cmds = [
    { t: "Kariyer günlüğü (deneyim, eğitim, sertifikalar)", k: "git", run: go("#deneyim") },
    { t: "Projeler", k: "git", run: go("#projeler") },
    { t: "Kod yolculuğu", k: "git", run: go("#yolculuk") },
    { t: "Yetenekler", k: "git", run: go("#yetenekler") },
    { t: "İletişim", k: "git", run: go("#iletisim") },
    { t: "E-posta gönder", k: "mail", run: () => (location.href = "mailto:keremkerimoglu.285@gmail.com") },
    { t: "GitHub profilini aç", k: "link", run: open("https://github.com/keremkerimoglu") },
    { t: "LinkedIn profilini aç", k: "link", run: open("https://www.linkedin.com/in/kerem-kerimoglu-7388322a6/") },
    { t: "Yerel RAG Asistanı", k: "repo", run: open("https://github.com/keremkerimoglu/Microsof_RAG_Project") },
    { t: "Tabldot İsraf Analizi", k: "repo", run: open("https://github.com/keremkerimoglu/goruntu_isleme_proje") },
    { t: "Sağlık Takip Sistemi", k: "repo", run: open("https://github.com/keremkerimoglu/healthcare-tracking-system") },
    { t: "Başa dön", k: "git", run: go("#top") },
  ];
  let filtered = cmds, active = 0;
  function render() {
    const q = input.value.toLocaleLowerCase("tr");
    filtered = cmds.filter((c) => c.t.toLocaleLowerCase("tr").includes(q));
    active = Math.min(active, Math.max(0, filtered.length - 1));
    list.innerHTML = filtered.map((c, i) => `<li class="${i === active ? "active" : ""}" data-i="${i}">${c.t}<small>${c.k}</small></li>`).join("") || `<li>Sonuç yok</li>`;
  }
  function openPal() { pal.hidden = false; input.value = ""; active = 0; render(); input.focus(); }
  function closePal() { pal.hidden = true; }
  function runActive() { const c = filtered[active]; if (c) { closePal(); c.run(); } }
  $("#open-palette").addEventListener("click", openPal);
  addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); pal.hidden ? openPal() : closePal(); }
    if (pal.hidden) return;
    if (e.key === "Escape") closePal();
    if (e.key === "ArrowDown") { active = (active + 1) % filtered.length; render(); e.preventDefault(); }
    if (e.key === "ArrowUp") { active = (active - 1 + filtered.length) % filtered.length; render(); e.preventDefault(); }
    if (e.key === "Enter") runActive();
  });
  input.addEventListener("input", () => { active = 0; render(); });
  list.addEventListener("click", (e) => { const li = e.target.closest("li[data-i]"); if (li) { active = +li.dataset.i; runActive(); } });
  pal.addEventListener("click", (e) => { if (e.target === pal) closePal(); });
})();
