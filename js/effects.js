/* PAMPINK visual effects: 3D hero (Three.js), 3D tilt cards, scroll reveal.
   Everything here is optional. If WebGL or the library is missing, the CSS fallback stays visible. */
(function () {
  const PP = window.PP;
  const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches;

  /* ---------- tilt ---------- */
  function tilt(el) {
    if (!fine || reduce || el.dataset.tiltOn) return;
    el.dataset.tiltOn = 1;
    const max = Number(el.dataset.tilt) || 8;
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      el.style.setProperty('--ry', ((x - 0.5) * max * 2).toFixed(2) + 'deg');
      el.style.setProperty('--rx', ((0.5 - y) * max * 2).toFixed(2) + 'deg');
      el.style.setProperty('--mx', (x * 100).toFixed(1) + '%'); el.style.setProperty('--my', (y * 100).toFixed(1) + '%');
    });
    el.addEventListener('pointerleave', () => { el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ry', '0deg'); });
  }

  /* ---------- reveal on scroll ---------- */
  const io = 'IntersectionObserver' in window ? new IntersectionObserver((entries) => {
    entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } });
  }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }) : null;
  function reveal(el) {
    if (el.dataset.revOn) return; el.dataset.revOn = 1;
    if (!io || reduce) el.classList.add('in'); else io.observe(el);
  }

  /* ---------- 3D hero ---------- */
  let hero = null;
  function startHero(stage) {
    if (!window.THREE || !stage || stage.dataset.init) return;
    stage.dataset.init = 1;
    let renderer;
    try {
      const probe = document.createElement('canvas');
      if (!(probe.getContext('webgl2') || probe.getContext('webgl'))) return;
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    } catch (e) { return; }
    const host = stage.querySelector('#hero3d');
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
    camera.position.set(0, 0.2, 6.2);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    host.appendChild(renderer.domElement);

    // lights for a glossy, premium look
    scene.add(new THREE.AmbientLight(0xffffff, 0.75));
    const key = new THREE.DirectionalLight(0xffffff, 1.4); key.position.set(3, 4, 5); scene.add(key);
    const rim = new THREE.PointLight(0xff4f8b, 2.2, 20); rim.position.set(-3, -1, 3); scene.add(rim);
    const fill = new THREE.PointLight(0xffc2d9, 1.4, 20); fill.position.set(3, -2, -2); scene.add(fill);

    // drop-shaped hero object (lathe of a parametric teardrop)
    const pts = [];
    for (let i = 0; i <= 80; i++) {
      const a = Math.PI * (i / 80);
      const r = Math.sin(a) * (0.36 + 0.64 * (1 + Math.cos(a)) / 2) * 1.05;
      pts.push(new THREE.Vector2(Math.max(0.0001, r), -Math.cos(a) * 1.25));
    }
    const dropGeo = new THREE.LatheGeometry(pts, 96);
    const glossy = new THREE.MeshPhysicalMaterial({ color: 0xd81b60, roughness: 0.18, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.08, sheen: 0.4, sheenColor: new THREE.Color(0xffc2d9) });
    const drop = new THREE.Mesh(dropGeo, glossy);
    const group = new THREE.Group(); group.add(drop); scene.add(group);

    // soft white inner highlight sphere
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.42, 48, 48), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, emissive: 0xffe3ee, emissiveIntensity: 0.25 }));
    core.position.set(0, -0.35, 0.25); group.add(core);

    // floating petals / particles
    const orbs = [];
    const orbGeo = new THREE.SphereGeometry(0.09, 20, 20);
    for (let i = 0; i < 16; i++) {
      const m = new THREE.Mesh(orbGeo, new THREE.MeshStandardMaterial({ color: i % 3 ? 0xffffff : 0xff4f8b, roughness: 0.25, metalness: 0.1, emissive: i % 3 ? 0x000000 : 0x3a0014, emissiveIntensity: 0.4 }));
      const ang = (i / 16) * Math.PI * 2, rad = 2.2 + (i % 4) * 0.35;
      m.userData = { ang, rad, sp: 0.2 + (i % 5) * 0.06, y: ((i % 6) - 2.5) * 0.45 };
      scene.add(m); orbs.push(m);
    }

    // ground glow ring
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.02, 8, 120), new THREE.MeshBasicMaterial({ color: 0xff4f8b, transparent: true, opacity: 0.35 }));
    ring.rotation.x = Math.PI / 2; ring.position.y = -1.75; scene.add(ring);

    let tx = 0, ty = 0, cx = 0, cy = 0;
    const onMove = (e) => { const r = stage.getBoundingClientRect(); tx = ((e.clientX - r.left) / r.width - 0.5) * 0.9; ty = ((e.clientY - r.top) / r.height - 0.5) * 0.6; };
    stage.addEventListener('pointermove', onMove);
    stage.addEventListener('pointerleave', () => { tx = 0; ty = 0; });

    function resize() {
      const w = host.clientWidth || 300, h = host.clientHeight || 300;
      renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    }
    const ro = 'ResizeObserver' in window ? new ResizeObserver(resize) : null;
    if (ro) ro.observe(host); else window.addEventListener('resize', resize);
    resize();

    let t0 = performance.now(), running = true, raf = 0;
    const visible = new IntersectionObserver((en) => { running = en[0].isIntersecting; if (running && !raf) loop(); }, { threshold: 0 });
    visible.observe(stage);

    function loop() {
      raf = 0;
      if (!stage.isConnected) { dispose(); return; }
      if (!running) return;
      const t = (performance.now() - t0) / 1000;
      cx += (tx - cx) * 0.06; cy += (ty - cy) * 0.06;
      group.rotation.y = t * 0.45 + cx * 1.2;
      group.rotation.x = Math.sin(t * 0.7) * 0.08 + cy * 0.6;
      group.position.y = Math.sin(t * 1.3) * 0.12;
      core.position.y = -0.35 + Math.sin(t * 2) * 0.04;
      ring.rotation.z = t * 0.3;
      orbs.forEach((m) => { const u = m.userData, a = u.ang + t * u.sp; m.position.set(Math.cos(a) * u.rad, u.y + Math.sin(t * 1.5 + u.ang) * 0.2, Math.sin(a) * u.rad * 0.6); });
      renderer.render(scene, camera);
      raf = requestAnimationFrame(loop);
    }
    function dispose() {
      cancelAnimationFrame(raf); visible.disconnect(); if (ro) ro.disconnect();
      dropGeo.dispose(); glossy.dispose(); orbGeo.dispose(); renderer.dispose();
      if (renderer.domElement.parentNode) renderer.domElement.remove();
      stage.classList.remove('has3d');
    }
    stage.classList.add('has3d');
    hero = { dispose };
    loop();
  }

  /* called by the router after each page is drawn */
  PP.enhance = (root) => {
    root.querySelectorAll('[data-tilt]').forEach(tilt);
    root.querySelectorAll('.reveal').forEach(reveal);
    const stage = root.querySelector('.stage[data-hero]');
    if (stage) {
      if (window.THREE) startHero(stage);
      else {
        // three.js may still be loading: try again shortly
        let n = 0; const iv = setInterval(() => { if (!stage.isConnected || window.THREE || ++n > 40) { clearInterval(iv); if (window.THREE && stage.isConnected) startHero(stage); } }, 250);
      }
    }
  };
})();
