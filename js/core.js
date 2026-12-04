/* PAMPINK core: helpers, state, router, cart, UI utilities */
(function () {
  const PP = (window.PP = { cfg: window.PP_CONFIG || {}, S: { user: null, profile: null, aff: null, dist: null, settings: {} }, A: {}, F: {}, routes: [], v: {} });

  /* ---------- safe HTML templating: every ${value} is escaped unless it is already safe ---------- */
  class Safe { constructor(s) { this.s = s; } toString() { return this.s; } }
  const MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => MAP[c]);
  const val = (x) => (x instanceof Safe ? x.s : Array.isArray(x) ? x.map(val).join('') : x == null || x === false ? '' : esc(x));
  PP.esc = esc;
  PP.raw = (s) => new Safe(s);
  PP.html = (st, ...v) => { let o = st[0]; v.forEach((x, i) => { o += val(x) + st[i + 1]; }); return new Safe(o); };
  const html = PP.html;

  /* ---------- small helpers ---------- */
  PP.money = (n) => '₹' + Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  PP.dt = (s) => (s ? new Date(s).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '');
  PP.$ = (sel, root) => (root || document).querySelector(sel);
  PP.$$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  PP.ls = {
    mem: {},
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return k in this.mem ? this.mem[k] : d; } },
    set(k, v) { this.mem[k] = v; try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ } },
    del(k) { delete this.mem[k]; try { localStorage.removeItem(k); } catch (e) { /* ignore */ } },
  };
  PP.q = async (p) => { const r = await p; if (r.error) throw new Error(r.error.message || 'Something went wrong'); return r.data; };
  PP.setting = (k, d = '') => (PP.S.settings[k] != null && PP.S.settings[k] !== '' ? PP.S.settings[k] : d);
  PP.isAdmin = () => !!(PP.S.profile && PP.S.profile.role === 'admin');
  PP.isDist = () => !!(PP.S.dist && PP.S.dist.status === 'approved');
  PP.fd = (form) => Object.fromEntries(new FormData(form).entries());

  const EMOJI = { 'Sanitary Pads': '🌸', 'Menstrual Cups': '🌷', 'Daily Care': '🍃', 'Intimate Care': '💧', Combos: '🎁' };
  PP.thumb = (p, cls) => html`<div class="${cls || 'pimg'}">${p.image_url ? html`<img src="${p.image_url}" alt="${p.name}" loading="lazy">` : html`<span class="ph">${EMOJI[p.category] || '💗'}</span>`}</div>`;
  PP.unitPrice = (p, mode) => (mode === 'wholesale' && p.wholesale_price != null ? Number(p.wholesale_price) : Number(p.price));
  PP.STATUS = {
    pending_payment: ['Awaiting payment', 'warn'], payment_submitted: ['Payment under review', 'warn'], confirmed: ['Confirmed', 'ok'],
    packed: ['Packed', ''], shipped: ['Shipped', ''], delivered: ['Delivered', 'ok'], cancelled: ['Cancelled', 'bad'],
  };
  PP.statusPill = (s) => { const [t, c] = PP.STATUS[s] || [s, 'grey']; return html`<span class="pill ${c}">${t}</span>`; };

  /* ---------- UI utilities ---------- */
  PP.toast = (msg, type) => {
    const box = PP.$('#toasts'); if (!box) return;
    const t = document.createElement('div'); t.className = 'toast ' + (type || ''); t.textContent = msg; box.appendChild(t);
    setTimeout(() => t.remove(), type === 'bad' ? 5200 : 2800);
  };
  PP.modal = (content) => {
    const root = PP.$('#modalRoot');
    root.innerHTML = html`<div class="modal" data-act="closeBackdrop"><div class="box" role="dialog" aria-modal="true">${content}</div></div>`.s;
  };
  PP.closeModal = () => { const r = PP.$('#modalRoot'); if (r) r.innerHTML = ''; };
  PP.copy = async (text) => {
    try { await navigator.clipboard.writeText(text); PP.toast('Copied', 'ok'); }
    catch (e) { const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); PP.toast('Copied', 'ok'); } catch (e2) { PP.toast('Could not copy', 'bad'); } ta.remove(); }
  };
  PP.confirm = (msg) => window.confirm(msg);
  PP.spinner = () => html`<div class="spin" aria-label="Loading"></div>`;
  PP.empty = (icon, title, sub, btn) => html`<div class="empty"><div class="big">${icon}</div><h3>${title}</h3><p>${sub || ''}</p>${btn || ''}</div>`;

  /* ---------- cart (browser storage; prices are always re-read from the database) ---------- */
  const cart = (PP.cart = {
    items() { const c = PP.ls.get('pp_cart', []); return Array.isArray(c) ? c : []; },
    save(c) { PP.ls.set('pp_cart', c); PP.refreshChrome(); },
    count() { return this.items().reduce((a, b) => a + b.qty, 0); },
    add(id, qty) { const c = this.items(); const i = c.find((x) => x.id === id); if (i) i.qty += qty; else c.push({ id, qty }); this.save(c); },
    set(id, qty) { let c = this.items(); if (qty <= 0) c = c.filter((x) => x.id !== id); else { const i = c.find((x) => x.id === id); if (i) i.qty = qty; } this.save(c); },
    clear() { this.save([]); },
    mode() { return PP.ls.get('pp_mode', 'retail') === 'wholesale' && PP.isDist() ? 'wholesale' : 'retail'; },
    setMode(m) { PP.ls.set('pp_mode', m); },
  });

  /* ---------- referral tracking ---------- */
  PP.captureRef = () => {
    try {
      const m = /[?&]ref=([A-Za-z0-9]{4,20})/.exec(location.search + location.hash);
      if (m) PP.ls.set('pp_ref', { code: m[1].toUpperCase(), t: Date.now() });
    } catch (e) { /* ignore */ }
  };
  PP.getRef = () => { const r = PP.ls.get('pp_ref', null); if (!r || Date.now() - r.t > 30 * 864e5) return null; return r.code; };

  /* ---------- data / auth ---------- */
  PP.configured = () => !!(PP.cfg.SUPABASE_URL && PP.cfg.SUPABASE_ANON_KEY && window.supabase);
  PP.initClient = () => {
    PP.sb = window.supabase.createClient(PP.cfg.SUPABASE_URL, PP.cfg.SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' } });
  };
  PP.loadSettings = async () => {
    try { const rows = await PP.q(PP.sb.from('settings').select('key,value')); PP.S.settings = Object.fromEntries(rows.map((r) => [r.key, r.value])); } catch (e) { /* keep defaults */ }
  };
  PP.loadUser = async () => {
    const { data } = await PP.sb.auth.getSession();
    const user = data && data.session ? data.session.user : null;
    PP.S.user = user; PP.S.profile = null; PP.S.aff = null; PP.S.dist = null;
    if (user) {
      try {
        const [p, a, d] = await Promise.all([
          PP.sb.from('profiles').select('*').eq('id', user.id).maybeSingle(),
          PP.sb.from('affiliates').select('*').eq('user_id', user.id).maybeSingle(),
          PP.sb.from('distributors').select('*').eq('user_id', user.id).maybeSingle(),
        ]);
        PP.S.profile = p.data || { id: user.id, role: 'customer', full_name: '', email: user.email };
        PP.S.aff = a.data || null; PP.S.dist = d.data || null;
      } catch (e) { PP.S.profile = { id: user.id, role: 'customer', full_name: '', email: user.email }; }
    }
    PP.refreshChrome();
  };

  /* ---------- header / footer / nav ---------- */
  PP.refreshChrome = () => {
    const n = cart.count();
    PP.$$('[data-cartbadge]').forEach((b) => { b.textContent = n ? String(n) : ''; b.dataset.n = n; });
    const first = PP.S.profile && PP.S.profile.full_name ? PP.S.profile.full_name.split(' ')[0] : '';
    const label = PP.S.user ? first || 'Account' : 'Login';
    const a = PP.$('#navAcc'), b = PP.$('#bnavAcc'); if (a) a.textContent = label; if (b) b.textContent = PP.S.user ? 'Account' : 'Login';
    const cur = PP.curRoute || 'home';
    PP.$$('[data-r]').forEach((el) => el.classList.toggle('on', el.dataset.r === cur));
  };
  PP.renderFooter = () => {
    const f = PP.$('#foot'); if (!f) return;
    const ph = PP.setting('support_phone'), em = PP.setting('support_email');
    const wa = PP.setting('whatsapp_number', '919074122212'), addr = PP.setting('address', 'Kochi, Ernakulam, Kerala 682023');
    f.innerHTML = html`<div class="wrap"><div class="cols">
      <div><img src="icons/logo-white.png" alt="PAMPINK" class="foot-logo"><p class="small">Women's care and menstrual products, made simple and delivered to your door.</p>
        <a class="btn sm wa-btn" href="https://wa.me/${wa}?text=Hi%20PAMPINK" target="_blank" rel="noopener">Chat on WhatsApp</a></div>
      <div><b>Shop</b><a href="#/shop">All products</a><a href="#/cycle">Cycle guide</a><a href="#/care">Care guide</a><a href="#/faq">FAQ</a><a href="#/track">Track order</a></div>
      <div><b>Partner with us</b><a href="#/affiliate">Affiliate programme</a><a href="#/distributor">Become a distributor</a><a href="#/account">My account</a></div>
      <div><b>Contact</b><a href="https://wa.me/${wa}" target="_blank" rel="noopener">WhatsApp: +${wa}</a>${em ? html`<a href="mailto:${em}">${em}</a>` : ''}${ph ? html`<a href="tel:${ph}">${ph}</a>` : ''}<span class="small">${addr}</span><a href="#" data-act="install" class="hide" id="installLink">Install the app</a></div>
    </div><p class="small center mt">&copy; ${new Date().getFullYear()} PAMPINK. All rights reserved.</p></div>`.s;
    if (PP.deferredInstall) PP.$('#installLink').classList.remove('hide');
  };

  /* ---------- router ---------- */
  PP.route = (pattern, handler, opts) => {
    const keys = []; const re = new RegExp('^' + pattern.replace(/:[a-z]+/g, (m) => { keys.push(m.slice(1)); return '([^/]+)'; }) + '/?$');
    PP.routes.push({ re, keys, handler, opts: opts || {}, name: opts && opts.name });
  };
  PP.go = (path) => { if (location.hash === '#' + path) PP.render(); else location.hash = path; };
  PP.parse = () => { const h = location.hash.replace(/^#/, '') || '/'; const [path, qs] = h.split('?'); return { path, query: Object.fromEntries(new URLSearchParams(qs || '')) }; };
  let token = 0;
  PP.render = async () => {
    const my = ++token; const { path, query } = PP.parse(); const app = PP.$('#app');
    PP.closeModal();
    let hit = null, params = {};
    for (const r of PP.routes) { const m = r.re.exec(path); if (m) { hit = r; r.keys.forEach((k, i) => (params[k] = decodeURIComponent(m[i + 1]))); break; } }
    PP.curRoute = hit ? hit.name || 'home' : 'home'; PP.refreshChrome();
    if (!hit) { app.innerHTML = PP.empty('🔍', 'Page not found', 'That page does not exist.', html`<a class="btn" href="#/">Go home</a>`).s; return; }
    if (hit.opts.auth && !PP.S.user) { PP.ls.set('pp_next', path); PP.go('/login'); return; }
    if (hit.opts.admin && !PP.isAdmin()) { app.innerHTML = PP.empty('🔒', 'Admins only', 'You do not have access to this page.', html`<a class="btn" href="#/">Go home</a>`).s; return; }
    app.innerHTML = PP.spinner().s;
    try {
      const out = await hit.handler(params, query);
      if (my !== token) return;
      if (out == null) return;
      const content = out instanceof Safe ? out : out.html; app.innerHTML = content.s; window.scrollTo(0, 0);
      if (out.after) out.after();
      if (PP.enhance) PP.enhance(app);
    } catch (e) {
      if (my !== token) return;
      console.error(e);
      app.innerHTML = html`<div class="wrap page"><div class="alert bad"><b>Something went wrong.</b><br>${e.message || e}</div><button class="btn" data-act="reload">Try again</button></div>`.s;
    }
  };

  /* ---------- delegated events ---------- */
  document.addEventListener('click', async (e) => {
    const el = e.target.closest('[data-act]'); if (!el) return;
    const fn = PP.A[el.dataset.act]; if (!fn) return;
    if (el.dataset.act === 'closeBackdrop' && e.target !== el) return;
    if (el.tagName === 'A' && el.getAttribute('href') === '#') e.preventDefault();
    try { await fn(el, e); } catch (err) { console.error(err); PP.toast(err.message || 'Something went wrong', 'bad'); }
  });
  document.addEventListener('submit', async (e) => {
    const form = e.target.closest('form[data-form]'); if (!form) return;
    e.preventDefault(); const fn = PP.F[form.dataset.form]; if (!fn) return;
    const btn = form.querySelector('[type=submit]'); const old = btn ? btn.textContent : '';
    if (btn) { btn.disabled = true; btn.textContent = 'Please wait...'; }
    try { await fn(form, e); } catch (err) { console.error(err); PP.toast(err.message || 'Something went wrong', 'bad'); }
    finally { if (btn && btn.isConnected) { btn.disabled = false; btn.textContent = old; } }
  });
  PP.A.close = () => PP.closeModal();
  PP.A.closeBackdrop = () => PP.closeModal();
  PP.A.reload = () => PP.render();
  PP.A.copy = (el) => PP.copy(el.dataset.text);
  PP.A.install = async (el, e) => { e.preventDefault(); if (!PP.deferredInstall) return; PP.deferredInstall.prompt(); await PP.deferredInstall.userChoice; PP.deferredInstall = null; PP.$('#installBanner') && PP.$('#installBanner').remove(); };
  PP.A.dismissInstall = () => { PP.ls.set('pp_install_dismissed', 1); const b = PP.$('#installBanner'); if (b) b.remove(); };

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); PP.deferredInstall = e;
    const l = PP.$('#installLink'); if (l) l.classList.remove('hide');
    if (!PP.ls.get('pp_install_dismissed', 0) && !PP.$('#installBanner')) {
      const d = document.createElement('div'); d.id = 'installBanner'; d.className = 'notice-install';
      d.innerHTML = html`<span style="font-size:1.6rem">💗</span><div class="grow"><b>Install PAMPINK</b><div class="small muted">Add the app to your home screen.</div></div><button class="btn sm" data-act="install">Install</button><button class="btn sm ghost" data-act="dismissInstall" aria-label="Dismiss">✕</button>`.s;
      document.body.appendChild(d);
    }
  });
  window.addEventListener('hashchange', () => PP.render());
})();
