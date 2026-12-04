/* PAMPINK pages: our story, our brands, contact; mobile menu; scroll parallax. */
(function () {
  const PP = window.PP, html = PP.html;
  const WA = () => 'https://wa.me/' + PP.setting('whatsapp_number', '919074122212') + '?text=Hi%20PAMPINK';
  const head = (eyebrow, title, sub) => html`<div class="page-hero reveal in"><span class="eyebrow">${eyebrow}</span><h1 class="mt">${title}</h1><p class="lead">${sub}</p></div>`;

  PP.route('/about', async () => { PP.go('/our-story'); return null; }, { name: 'about' });

  PP.route('/our-story', async () => html`
    <section class="wrap page">${head('Our story', 'Comfort is our priority', 'Your comfort our priority. That is the promise behind every PAMPINK pack.')}
      <div class="story-grid">
        <div class="card reveal"><h3>Who we are</h3><p>PAMPINK is a women's care brand based in Kochi, Ernakulam, Kerala. We make sanitary pads for everyday comfort.</p></div>
        <div class="card reveal"><h3>What we stand for</h3><p>Soft, secure and dependable everyday care, with clear pack sizes so you can choose what fits your flow and your budget.</p></div>
        <div class="card reveal"><h3>How we work with you</h3><p>Shop online with UPI payment, track your order, and talk to us on WhatsApp. Women can also join us as promoters or distributors.</p></div>
      </div>
      <div class="ctas mt2"><a class="btn" href="#/shop">Shop packs</a><a class="btn ghost" href="#/our-brands">Our brands</a><a class="btn ghost" href="${WA()}" target="_blank" rel="noopener">WhatsApp us</a></div>
    </section>`, { name: 'about' });

  PP.route('/our-brands', async () => {
    const mode = PP.cart.mode();
    const products = await PP.q(PP.sb.from('products').select('*').eq('is_active', true).order('created_at', { ascending: true }));
    return html`
    <section class="wrap page">${head('Our brands', 'PAMPINK', 'Sanitary pads in three pack sizes: 10, 20 and 40 pads.')}
      <div class="brand-card reveal" data-tilt="5">
        <div class="brand-pack"><img src="icons/logo-white.png" alt="PAMPINK logo"></div>
        <div><h3>PAMPINK Sanitary Pads</h3><p class="muted">Your comfort our priority. Choose the pack size that suits you.</p>
          <div class="pack-sizes"><span>Pack of 10</span><span>Pack of 20</span><span>Pack of 40</span></div>
          <a class="btn sm mt" href="#/shop">Shop all packs</a></div>
      </div>
      ${products.length ? html`<div class="cards mt2">${products.map((p) => PP.html`<a class="pc reveal" href="#/product/${p.id}" data-tilt="6"><div class="pb"><span class="pcat">${p.category || 'Pads'}</span><span class="pname">${p.name}</span><span class="price">${PP.money(p.price)}</span></div></a>`)}</div>` : ''}
      <p class="small muted mt2">More PAMPINK product lines will appear here when they are launched.</p>
    </section>`;
  }, { name: 'brands' });

  PP.route('/contact', async () => {
    const em = PP.setting('support_email', 'pampinkcare@gmail.com'), addr = PP.setting('address', 'Kochi, Ernakulam, Kerala 682023');
    const wa = PP.setting('whatsapp_number', '919074122212');
    return html`
    <section class="wrap page">${head('Contact', 'We would love to hear from you', 'WhatsApp is the fastest way to reach us. You can also send an email.')}
      <div class="contact-grid">
        <a class="contact-card reveal" href="${WA()}" target="_blank" rel="noopener"><span class="ci">WA</span><b>WhatsApp</b><span>+${wa}</span></a>
        <a class="contact-card reveal" href="mailto:${em}"><span class="ci">@</span><b>Email</b><span>${em}</span></a>
        <div class="contact-card reveal"><span class="ci">&#9906;</span><b>Address</b><span>${addr}</span></div>
      </div>
      <p class="small muted mt2">For an order, have your order number and mobile number ready. You can also <a href="#/track">track your order</a> here.</p>
    </section>`;
  }, { name: 'contact' });

  /* mobile menu */
  PP.A.menu = () => {
    const m = PP.$('#mnav'), b = PP.$('#menuBtn'); if (!m) return;
    const open = !m.classList.contains('open');
    m.classList.toggle('open', open); if (b) b.setAttribute('aria-expanded', String(open));
  };
  window.addEventListener('hashchange', () => { const m = PP.$('#mnav'); if (m) m.classList.remove('open'); });

  /* scroll parallax: move elements marked data-parallax by a small amount as the page scrolls */
  let ticking = false;
  const par = () => {
    const vh = window.innerHeight, wide = window.innerWidth >= 860;
    document.querySelectorAll('[data-parallax]').forEach((el) => {
      if (!wide) { el.style.transform = ''; return; } // phones: no parallax, keeps text clear
      const k = parseFloat(el.dataset.parallax) || 0.1;
      const r = el.getBoundingClientRect();
      if (r.bottom < -200 || r.top > vh + 200) return;
      const c = r.top + r.height / 2 - vh / 2;
      const off = Math.max(-40, Math.min(40, -c * k));
      el.style.transform = 'translate3d(0,' + off.toFixed(1) + 'px,0)';
    });
    ticking = false;
  };
  window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(par); } }, { passive: true });
  window.addEventListener('resize', par);
  const baseEnhance = PP.enhance;
  PP.enhance = (root) => { if (baseEnhance) baseEnhance(root); par(); };
  PP.parallax = par;
})();
