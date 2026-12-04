/* PAMPINK storefront: home, shop, product, cart, checkout, payment, orders */
(function () {
  const PP = window.PP, html = PP.html, money = PP.money;

  /* extra delegated events: typing / changing inputs */
  document.addEventListener('input', (e) => { const el = e.target.closest('[data-input]'); if (el && PP.A[el.dataset.input]) PP.A[el.dataset.input](el, e); });
  document.addEventListener('change', (e) => { const el = e.target.closest('[data-change]'); if (el && PP.A[el.dataset.change]) PP.A[el.dataset.change](el, e); });

  const fetchProducts = async () => PP.q(PP.sb.from('products').select('*').eq('is_active', true).order('created_at', { ascending: true }));
  PP.fetchProducts = fetchProducts;

  const stockLabel = (p) => (p.stock <= 0 ? html`<span class="pill bad">Out of stock</span>` : p.stock <= 10 ? html`<span class="pill warn">Only ${p.stock} left</span>` : html`<span class="pill ok">In stock</span>`);

  function card(p, mode) {
    const price = PP.unitPrice(p, mode), off = mode === 'retail' && p.mrp > p.price ? Math.round((1 - p.price / p.mrp) * 100) : 0;
    const wsOk = mode !== 'wholesale' || p.wholesale_price != null;
    return html`<div class="pc reveal" data-tilt="7">
      <a href="#/product/${p.id}" style="color:inherit">
        <div style="position:relative">${PP.thumb(p)}${p.stock <= 0 ? html`<span class="tag out">Sold out</span>` : off ? html`<span class="tag">${off}% OFF</span>` : ''}</div>
      </a>
      <div class="pb">
        <div class="pcat">${p.category}</div>
        <a class="pname" href="#/product/${p.id}" style="color:inherit">${p.name}</a>
        <div class="price">${money(price)}${mode === 'retail' && p.mrp > p.price ? html`<span class="mrp">${money(p.mrp)}</span>` : ''}</div>
        ${mode === 'wholesale' ? html`<div class="small muted">Min. order ${p.wholesale_min_qty} units</div>` : ''}
        <div style="margin-top:auto;padding-top:8px"><button class="btn sm block" data-act="quickAdd" data-id="${p.id}" ${p.stock <= 0 || !wsOk ? 'disabled' : ''}>${p.stock <= 0 ? 'Sold out' : wsOk ? 'Add to cart' : 'Retail only'}</button></div>
      </div></div>`;
  }

  PP.A.quickAdd = async (el) => {
    const id = el.dataset.id; const mode = PP.cart.mode();
    let qty = 1;
    if (mode === 'wholesale') { const p = (PP.v.products || []).find((x) => String(x.id) === String(id)); qty = p ? p.wholesale_min_qty : 1; }
    PP.cart.add(id, qty); PP.toast('Added to cart', 'ok');
  };

  /* ---------- home ---------- */
  PP.route('/', async () => {
    const products = await fetchProducts(); PP.v.products = products; const mode = PP.cart.mode();
    const free = Number(PP.setting('free_shipping_above', 0));
    const heroImg = PP.setting('hero_image_url', '');
    const lifeImg = PP.setting('lifestyle_image_url', '');
    const WA = 'https://wa.me/' + PP.setting('whatsapp_number', '919074122212') + '?text=Hi%20PAMPINK';
    const phases = [['1', 'Menstrual', 'Days 1 to 5', 'Bleeding starts. Rest, warmth and water can help you feel more comfortable.'], ['2', 'Follicular', 'After your period', 'Energy often builds as the body prepares an egg.'], ['3', 'Ovulation', 'Around mid-cycle', 'An egg may be released. Some people notice more slippery discharge.'], ['4', 'Luteal', 'Last two weeks', 'Hormones shift before a period. Cramps, mood or appetite changes are common.']];
    const pack = (cls) => html`<div class="pack3d ${cls}" data-tilt="9"><span class="pack-sheen"></span><div class="pack-top"><span>Soft</span><span>Secure</span></div><img class="pack-logo" src="icons/logo-white.png" alt="PAMPINK"><b class="pack-name">Sanitary Pads</b><span class="pack-count">10 pads</span></div>`;
    return html`
    <section class="hero3d">
      <div class="halo" aria-hidden="true"></div>
      <div class="wrap hero3d-grid">
        <div class="hero-copy reveal">
          <span class="eyebrow">Your comfort our priority</span>
          <h1>Feel safe.<br><em>Feel strong.</em></h1>
          <p class="lead">Soft, comfortable sanitary pads in easy packs of 10, 20 and 40, for every day of your cycle.</p>
          <div class="ctas"><a class="btn" href="#/shop">Shop packs</a><a class="btn ghost" href="${WA}" target="_blank" rel="noopener">WhatsApp us</a></div>
          <ul class="trust"><li><span>&#10003;</span> Pay by UPI</li><li><span>&#10003;</span> Track your order</li><li><span>&#10003;</span> Free delivery above ${money(free)}</li></ul>
        </div>
        <div class="hero-visual reveal"><div data-parallax="0.12">
          ${heroImg ? html`<div class="hero-photo" data-tilt="6"><img src="${heroImg}" alt="PAMPINK"></div>` : pack('')}
        </div></div>
      </div>
      <a class="scroll-cue" href="#packs" aria-label="Scroll to packs">Scroll</a>
    </section>

    <div class="marquee" aria-hidden="true"><div class="marquee-track">${[0, 1].map(() => html`<span>Soft</span><i>&#10022;</i><span>Secure</span><i>&#10022;</i><span>Breathable</span><i>&#10022;</i><span>Your comfort our priority</span><i>&#10022;</i><span>Pay by UPI</span><i>&#10022;</i>`)}</div></div>

    <section class="wrap page" id="packs">
      <div class="sec-head reveal"><div><span class="eyebrow">Our packs</span><h2 class="mt">Choose the pack that fits you</h2></div><a href="#/shop">View all &rarr;</a></div>
      ${products.length ? html`<div class="cards">${products.slice(0, 3).map((p) => card(p, mode))}</div>` : PP.empty('🌸', 'Packs coming soon', 'Please check back shortly.')}
    </section>

    <section class="wrap">
      <div class="partner-grid">
        <div class="partner reveal" data-tilt="5"><span class="eyebrow">Promoter</span><h3>Share PAMPINK, earn commission</h3><p>Minimum start: 1 carton (40 packs). Get your own referral link and track your sales.</p><a class="btn" href="#/affiliate">Become a promoter</a></div>
        <div class="partner dark reveal" data-tilt="5"><span class="eyebrow">Distributor</span><h3>Wholesale partner</h3><p>Minimum order: 10 cartons. Wholesale pricing for approved distributors.</p><a class="btn light" href="#/distributor">Become a distributor</a></div>
      </div>
    </section>

    <section class="wrap page split">
      <div class="split-media reveal"><div data-parallax="0.08">${lifeImg ? html`<img src="${lifeImg}" alt="PAMPINK">` : pack('small')}</div></div>
      <div class="reveal">
        <span class="eyebrow">Our story</span>
        <h2 class="mt">Comfort is our priority</h2>
        <p class="muted">PAMPINK is a women's care brand based in Kochi, Kerala. We make everyday menstrual care simple, soft and dependable.</p>
        <div class="ctas"><a class="btn ghost" href="#/our-story">Read our story &rarr;</a><a class="btn ghost" href="#/our-brands">Our brands</a></div>
      </div>
    </section>

    <section class="wrap page">
      <div class="sec-head reveal"><div><span class="eyebrow">Why PAMPINK</span><h2 class="mt">Designed around how you feel</h2></div></div>
      <div class="perks">
        <div class="perk reveal"><span class="ic">&#10022;</span><div><b>Soft and gentle</b><p class="small">Soft surface layers that feel light against the skin.</p></div></div>
        <div class="perk reveal"><span class="ic">&#9678;</span><div><b>Secure fit</b><p class="small">Shaped to stay in place and help you feel secure.</p></div></div>
        <div class="perk reveal"><span class="ic">&#10047;</span><div><b>Breathable comfort</b><p class="small">Breathable materials for everyday wear.</p></div></div>
        <div class="perk reveal"><span class="ic">&#9825;</span><div><b>Care you can talk to</b><p class="small">Chat with us on WhatsApp for product, order or delivery help.</p></div></div>
      </div>
    </section>

    <section class="wrap">
      <div class="band alt reveal"><h2>We are here to help</h2><p>Message us on WhatsApp at +91 90741 22212 or email pampinkcare@gmail.com. Kochi, Ernakulam, Kerala 682023.</p>
        <div class="row"><a class="btn light" href="${WA}" target="_blank" rel="noopener">Chat on WhatsApp</a><a class="btn ghost" href="mailto:pampinkcare@gmail.com">Email us</a></div></div>
    </section>

    <section class="wrap">
      <div class="band reveal"><h2>Where is my order?</h2><p>Enter your order number and mobile number to see every step, from payment check to delivery.</p><a class="btn light" href="#/track">Track my order</a></div>
    </section>

    <section class="wrap page">
      <div class="sec-head reveal"><div><span class="eyebrow">Cycle guide</span><h2 class="mt">Understand the four phases</h2></div><a href="#/cycle">Open cycle tracker &rarr;</a></div>
      <div class="phase-grid">${phases.map(([n, t, when, tip]) => html`<div class="phase reveal" data-tilt="5"><span class="phase-n">${n}</span><h3>${t}</h3><div class="small pill">${when}</div><p class="small muted mt">${tip}</p></div>`)}</div>
      <p class="small muted mt">Every body is different. This is general information, not medical advice.</p>
    </section>

    <section class="wrap page">
      <div class="sec-head reveal"><div><span class="eyebrow">Questions</span><h2 class="mt">Good to know</h2></div><a href="#/faq">All questions &rarr;</a></div>
      <div class="faq-list">
        <details class="reveal" open><summary>Which pack should I choose?</summary><p>Start with the 10-pad pack to try us. The 20 and 40 pad packs are better value if you use them every cycle.</p></details>
        <details class="reveal"><summary>How do I pay?</summary><p>Pay the total to our UPI ID, then enter the transaction reference (UTR) on the payment screen. We confirm it, then pack your order.</p></details>
        <details class="reveal"><summary>When should I see a doctor?</summary><p>See a doctor if bleeding soaks through a product every hour for several hours, periods last longer than 7 days, or you have severe pain or bleeding between periods.</p></details>
      </div>
    </section>`;
  }, { name: 'home' });

  /* ---------- shop ---------- */
  PP.route('/shop', async (_, query) => {
    const products = await fetchProducts(); PP.v.products = products; const mode = PP.cart.mode();
    const cats = ['All', ...new Set(products.map((p) => p.category))]; let cat = query.cat && cats.includes(query.cat) ? query.cat : 'All'; let term = '';
    const draw = () => {
      const list = products.filter((p) => (cat === 'All' || p.category === cat) && (!term || (p.name + ' ' + p.description).toLowerCase().includes(term)));
      PP.$('#grid').innerHTML = (list.length ? html`<div class="cards">${list.map((p) => card(p, mode))}</div>` : PP.empty('🔍', 'No products found', 'Try a different search or category.')).s;
      PP.$$('.chip').forEach((c) => c.classList.toggle('on', c.dataset.cat === cat));
    };
    PP.A.shopCat = (el) => { cat = el.dataset.cat; draw(); };
    PP.A.shopSearch = (el) => { term = el.value.trim().toLowerCase(); draw(); };
    return { html: html`<div class="wrap page">
      <h1>${mode === 'wholesale' ? 'Wholesale shop' : 'Shop'}</h1>
      ${PP.isDist() ? html`<div class="alert row between"><span>${mode === 'wholesale' ? 'You are viewing wholesale prices.' : 'You are an approved distributor.'}</span><button class="btn sm ${mode === 'wholesale' ? 'ghost' : ''}" data-act="toggleMode">${mode === 'wholesale' ? 'Switch to retail' : 'Switch to wholesale'}</button></div>` : ''}
      <div class="field"><input type="search" placeholder="Search products" data-input="shopSearch" aria-label="Search products"></div>
      <div class="chips mb">${cats.map((c) => html`<button class="chip" data-act="shopCat" data-cat="${c}">${c}</button>`)}</div>
      <div id="grid"></div></div>`, after: draw };
  }, { name: 'shop' });

  PP.A.toggleMode = () => {
    const next = PP.cart.mode() === 'wholesale' ? 'retail' : 'wholesale';
    if (PP.cart.count() && !PP.confirm('Switching changes prices, so your cart will be emptied. Continue?')) return;
    PP.cart.clear(); PP.cart.setMode(next); PP.render();
  };

  /* ---------- product ---------- */
  PP.route('/product/:id', async ({ id }) => {
    const p = await PP.q(PP.sb.from('products').select('*').eq('id', id).eq('is_active', true).maybeSingle());
    if (!p) return PP.empty('😕', 'Product not found', 'It may have been removed.', html`<a class="btn" href="#/shop">Back to shop</a>`);
    const mode = PP.cart.mode(), ws = mode === 'wholesale', price = PP.unitPrice(p, mode), min = ws ? p.wholesale_min_qty : 1, off = !ws && p.mrp > p.price ? Math.round((1 - p.price / p.mrp) * 100) : 0;
    const can = p.stock > 0 && (!ws || p.wholesale_price != null);
    return html`<div class="wrap page"><a href="#/shop" class="small">&larr; All products</a>
      <div class="pdetail mt">
        <div class="card pad0">${PP.thumb(p)}</div>
        <div><div class="pcat">${p.category}</div><h1>${p.name}</h1>
          <div class="price" style="font-size:1.7rem">${money(price)}${!ws && p.mrp > p.price ? html`<span class="mrp">${money(p.mrp)}</span> <span class="pill ok">${off}% off</span>` : ''}</div>
          <p class="small muted">Inclusive of all taxes.${ws ? '' : ' ' + (Number(PP.setting('free_shipping_above', 0)) ? 'Free delivery above ' + money(PP.setting('free_shipping_above')) + '.' : '')}</p>
          <div class="mb">${stockLabel(p)} ${ws ? html`<span class="pill">Min. order ${min} units</span>` : ''}</div>
          <p>${p.description}</p>
          ${ws && p.wholesale_price == null ? html`<div class="alert warn">This product is not sold wholesale.</div>` : ''}
          ${can ? html`<div class="row mt">
            <div class="qty"><button type="button" data-act="pqty" data-d="-1" aria-label="Less">&minus;</button><input id="pq" type="number" inputmode="numeric" min="${min}" max="${p.stock}" value="${min}" aria-label="Quantity"><button type="button" data-act="pqty" data-d="1" aria-label="More">+</button></div>
            <button class="btn grow" data-act="pAdd" data-id="${p.id}" data-go="0">Add to cart</button></div>
            <button class="btn ghost block mt" data-act="pAdd" data-id="${p.id}" data-go="1">Buy now</button>` : ''}
        </div></div></div>`;
  }, { name: 'shop' });
  PP.A.pqty = (el) => { const i = PP.$('#pq'); const min = Number(i.min) || 1, max = Number(i.max) || 9999; i.value = Math.min(max, Math.max(min, (parseInt(i.value, 10) || min) + Number(el.dataset.d))); };
  PP.A.pAdd = (el) => {
    const i = PP.$('#pq'); const min = Number(i.min) || 1, max = Number(i.max) || 9999; const q = parseInt(i.value, 10);
    if (!q || q < min) throw new Error('Minimum quantity is ' + min); if (q > max) throw new Error('Only ' + max + ' in stock');
    PP.cart.add(el.dataset.id, q); if (el.dataset.go === '1') PP.go('/cart'); else PP.toast('Added to cart', 'ok');
  };

  /* ---------- cart ---------- */
  async function loadCart() {
    const items = PP.cart.items(); if (!items.length) return { lines: [], mode: PP.cart.mode() };
    const rows = await PP.q(PP.sb.from('products').select('*').in('id', items.map((i) => i.id)).eq('is_active', true));
    const mode = PP.cart.mode(); const lines = []; const keep = [];
    items.forEach((it) => {
      const p = rows.find((r) => String(r.id) === String(it.id)); if (!p) return;
      const qty = Math.max(1, Math.min(it.qty, p.stock || 1)); keep.push({ id: it.id, qty });
      const price = PP.unitPrice(p, mode); const issues = [];
      if (p.stock <= 0) issues.push('Out of stock');
      if (mode === 'wholesale') { if (p.wholesale_price == null) issues.push('Not sold wholesale'); else if (qty < p.wholesale_min_qty) issues.push('Minimum ' + p.wholesale_min_qty + ' units'); }
      lines.push({ p, qty, price, total: price * qty, issues });
    });
    if (JSON.stringify(keep) !== JSON.stringify(items)) PP.cart.save(keep);
    return { lines, mode };
  }
  const totals = (lines, mode) => {
    const sub = lines.reduce((a, l) => a + l.total, 0); const free = Number(PP.setting('free_shipping_above', 0)), fee = Number(PP.setting('shipping_fee', 0));
    const ship = mode === 'retail' && sub > 0 && sub < free ? fee : 0; return { sub, ship, total: sub + ship };
  };
  PP.route('/cart', async () => {
    const { lines, mode } = await loadCart();
    if (!lines.length) return html`<div class="wrap page"><h1>Your cart</h1>${PP.empty('🛍️', 'Your cart is empty', 'Add something you love.', html`<a class="btn" href="#/shop">Start shopping</a>`)}</div>`;
    const t = totals(lines, mode), bad = lines.some((l) => l.issues.length), free = Number(PP.setting('free_shipping_above', 0));
    return html`<div class="wrap page"><h1>Your cart</h1>
      ${mode === 'wholesale' ? html`<div class="alert">Wholesale order. Shipping charges are confirmed by PAMPINK.</div>` : ''}
      <div class="two"><div class="card">${lines.map((l) => html`<div class="line">
        <a class="th" href="#/product/${l.p.id}">${l.p.image_url ? html`<img src="${l.p.image_url}" alt="">` : '💗'}</a>
        <div class="grow"><a href="#/product/${l.p.id}" style="color:inherit;font-weight:600">${l.p.name}</a><div class="small muted">${money(l.price)} each</div>
          ${l.issues.map((i) => html`<div class="small" style="color:var(--bad)">${i}</div>`)}
          <div class="row mt" style="gap:8px"><div class="qty"><button data-act="cartDec" data-id="${l.p.id}" aria-label="Less">&minus;</button><input type="number" inputmode="numeric" value="${l.qty}" data-change="cartSet" data-id="${l.p.id}" aria-label="Quantity"><button data-act="cartInc" data-id="${l.p.id}" aria-label="More">+</button></div>
          <button class="btn sm ghost" data-act="cartDel" data-id="${l.p.id}">Remove</button></div></div>
        <b>${money(l.total)}</b></div>`)}</div>
      <div class="card stick"><h3>Order summary</h3>
        <div class="sum"><span>Subtotal</span><span>${money(t.sub)}</span></div>
        <div class="sum"><span>Delivery</span><span>${mode === 'wholesale' ? 'To be confirmed' : t.ship ? money(t.ship) : 'Free'}</span></div>
        <div class="sum t"><span>Total</span><span>${money(t.total)}</span></div>
        ${mode === 'retail' && t.ship && free ? html`<p class="small muted mt">Add ${money(free - t.sub)} more for free delivery.</p>` : ''}
        <a class="btn block mt ${bad ? 'hide' : ''}" href="#/checkout">Checkout</a>
        ${bad ? html`<div class="alert warn mt">Please fix the items marked in red.</div>` : ''}
      </div></div></div>`;
  }, { name: 'cart' });
  PP.A.cartInc = (el) => { const c = PP.cart.items().find((i) => i.id === el.dataset.id); PP.cart.set(el.dataset.id, (c ? c.qty : 0) + 1); PP.render(); };
  PP.A.cartDec = (el) => { const c = PP.cart.items().find((i) => i.id === el.dataset.id); PP.cart.set(el.dataset.id, (c ? c.qty : 1) - 1); PP.render(); };
  PP.A.cartDel = (el) => { PP.cart.set(el.dataset.id, 0); PP.render(); };
  PP.A.cartSet = (el) => { PP.cart.set(el.dataset.id, parseInt(el.value, 10) || 1); PP.render(); };

  /* ---------- checkout ---------- */
  PP.route('/checkout', async () => {
    const { lines, mode } = await loadCart();
    if (!lines.length) { PP.go('/cart'); return null; }
    if (lines.some((l) => l.issues.length)) { PP.toast('Please fix your cart first', 'bad'); PP.go('/cart'); return null; }
    const addrs = await PP.q(PP.sb.from('addresses').select('*').order('created_at', { ascending: false }));
    PP.v.addrs = addrs; const sel = addrs.find((a) => a.id === PP.v.selAddr) || addrs.find((a) => a.is_default) || addrs[0];
    PP.v.selAddr = sel ? sel.id : null; const t = totals(lines, mode);
    return html`<div class="wrap page"><h1>Checkout</h1>
      <div class="two"><div>
        <div class="card mb"><div class="row between"><h3 style="margin:0">Delivery address</h3><button class="btn sm ghost" data-act="addrNew" data-from="checkout">+ Add new</button></div>
          ${addrs.length ? addrs.map((a) => html`<label class="line" style="cursor:pointer"><input type="radio" name="addr" style="width:auto;min-height:0" value="${a.id}" ${a.id === PP.v.selAddr ? 'checked' : ''} data-change="pickAddr"><div><b>${a.name}</b> <span class="muted">${a.phone}</span><div class="small">${a.line1}${a.line2 ? ', ' + a.line2 : ''}, ${a.city}, ${a.state} - ${a.pincode}</div></div></label>`)
            : html`<p class="muted mt">Add a delivery address to continue.</p>`}</div>
        <div class="card"><h3>Payment</h3><p class="small muted" style="margin:0">After placing your order you will pay by UPI (any UPI app or QR code) and enter the transaction reference. Your order is confirmed once we verify the payment.</p></div>
      </div>
      <div class="card stick"><h3>Order summary</h3>
        ${lines.map((l) => html`<div class="sum small"><span>${l.p.name} &times; ${l.qty}</span><span>${money(l.total)}</span></div>`)}
        <div class="sum" style="margin-top:8px"><span>Delivery</span><span>${mode === 'wholesale' ? 'To be confirmed' : t.ship ? money(t.ship) : 'Free'}</span></div>
        <div class="sum t"><span>Total</span><span>${money(t.total)}</span></div>
        <button class="btn block mt" data-act="placeOrder" ${sel ? '' : 'disabled'}>Place order &amp; pay</button>
      </div></div></div>`;
  }, { name: 'cart', auth: true });
  PP.A.pickAddr = (el) => { PP.v.selAddr = el.value; };
  PP.A.placeOrder = async (el) => {
    const a = (PP.v.addrs || []).find((x) => x.id === PP.v.selAddr); if (!a) throw new Error('Please choose a delivery address');
    el.disabled = true; el.textContent = 'Placing order...';
    try {
      const items = PP.cart.items().map((i) => ({ id: i.id, qty: i.qty })); const mode = PP.cart.mode();
      const res = await PP.q(PP.sb.rpc('place_order', { p_items: items, p_address: { name: a.name, phone: a.phone, line1: a.line1, line2: a.line2, city: a.city, state: a.state, pincode: a.pincode }, p_ref: PP.getRef(), p_type: mode }));
      PP.cart.clear(); PP.go('/pay/' + res.id);
    } catch (e) { el.disabled = false; el.textContent = 'Place order & pay'; throw e; }
  };

  /* ---------- UPI payment ---------- */
  const upiLink = (o) => 'upi://pay?pa=' + encodeURIComponent(PP.setting('upi_id')) + '&pn=' + encodeURIComponent(PP.setting('upi_name', 'PAMPINK')) + '&am=' + Number(o.total).toFixed(2) + '&cu=INR&tn=' + encodeURIComponent('Order ' + o.order_no);
  const qrSvg = (text) => { try { if (!window.qrcode) return ''; const q = window.qrcode(0, 'M'); q.addData(text); q.make(); return q.createSvgTag({ cellSize: 5, margin: 0, scalable: true }); } catch (e) { return ''; } };
  PP.route('/pay/:id', async ({ id }) => {
    const o = await PP.q(PP.sb.from('orders').select('*').eq('id', id).maybeSingle());
    if (!o) return PP.empty('😕', 'Order not found', '', html`<a class="btn" href="#/orders">My orders</a>`);
    if (o.status === 'cancelled') return html`<div class="wrap page"><div class="alert bad">This order was cancelled.</div><a class="btn" href="#/order/${o.id}">View order</a></div>`;
    if (!['unpaid', 'rejected'].includes(o.payment_status)) { PP.go('/order/' + o.id); return null; }
    const upi = PP.setting('upi_id'); const link = upi ? upiLink(o) : '';
    return { html: html`<div class="wrap page" style="max-width:640px"><h1>Pay for order ${o.order_no}</h1>
      ${o.payment_status === 'rejected' ? html`<div class="alert bad">We could not verify your last payment reference. Please check and submit again, or contact us.</div>` : html`<div class="alert ok">Order placed. Complete the payment below to confirm it.</div>`}
      <div class="card center"><div class="muted">Amount to pay</div><div style="font-family:var(--serif);font-size:2.2rem;color:var(--pink-d);font-weight:700">${money(o.total)}</div>
        ${upi ? html`<div class="qr mt" id="qrBox"></div>
          <div class="mt"><a class="btn block" href="${link}">Pay with UPI app</a><div class="small muted mt">On a computer, scan the QR code with any UPI app.</div></div>
          <div class="mt small muted">Or pay to this UPI ID</div><div class="copybox"><span class="grow">${upi}</span><button class="btn sm ghost" data-act="copy" data-text="${upi}">Copy</button></div>
          <div class="small muted mt">Pay exactly ${money(o.total)} and add "${o.order_no}" in the note if your app allows.</div>`
          : html`<div class="alert warn mt">UPI payment is not set up yet. Please contact the store to complete payment.</div>`}</div>
      ${upi ? html`<form class="card mt" data-form="utr" data-id="${o.id}"><h3>After paying</h3><p class="small muted">Enter the UTR / UPI reference number shown in your payment app (usually 12 digits) so we can verify your payment.</p>
        <div class="field"><label for="utr">UTR / transaction reference</label><input id="utr" name="utr" required minlength="8" maxlength="30" autocomplete="off" placeholder="e.g. 412345678901"></div>
        <button class="btn block" type="submit">I have paid - submit reference</button></form>` : ''}
      <p class="center mt"><a href="#/order/${o.id}">View order details</a></p></div>`,
    after: () => { const b = PP.$('#qrBox'); if (b && link) { const s = qrSvg(link); b.innerHTML = s || ''; if (!s) b.classList.add('hide'); } } };
  }, { name: 'orders', auth: true });
  PP.F.utr = async (form) => { const id = form.dataset.id; await PP.q(PP.sb.rpc('submit_payment', { p_order: id, p_utr: PP.fd(form).utr })); PP.toast('Reference submitted. We will verify it shortly.', 'ok'); PP.go('/order/' + id); };

  /* ---------- orders ---------- */
  PP.route('/orders', async () => {
    const orders = await PP.q(PP.sb.from('orders').select('*').order('created_at', { ascending: false }));
    return html`<div class="wrap page"><h1>My orders</h1>${orders.length ? orders.map((o) => html`<a class="card mb row between" href="#/order/${o.id}" style="color:inherit;display:flex">
      <div><b>${o.order_no}</b> ${o.order_type === 'wholesale' ? html`<span class="pill">Wholesale</span>` : ''}<div class="small muted">${PP.dt(o.created_at)}</div></div>
      <div class="right"><b>${money(o.total)}</b><div>${PP.statusPill(o.status)}</div></div></a>`)
      : PP.empty('📦', 'No orders yet', 'When you place an order it will appear here.', html`<a class="btn" href="#/shop">Shop now</a>`)}</div>`;
  }, { name: 'account', auth: true });

  PP.route('/order/:id', async ({ id }) => {
    const o = await PP.q(PP.sb.from('orders').select('*').eq('id', id).maybeSingle());
    if (!o) return PP.empty('😕', 'Order not found', '', html`<a class="btn" href="#/orders">My orders</a>`);
    const [items, events] = await Promise.all([PP.q(PP.sb.from('order_items').select('*').eq('order_id', id)), PP.q(PP.sb.from('order_events').select('*').eq('order_id', id).order('created_at', { ascending: true }))]);
    const needsPay = ['unpaid', 'rejected'].includes(o.payment_status) && o.status !== 'cancelled';
    return html`<div class="wrap page"><a href="#/orders" class="small">&larr; My orders</a>
      <div class="row between mt"><h1 style="margin:0">Order ${o.order_no}</h1>${PP.statusPill(o.status)}</div><p class="muted small">Placed ${PP.dt(o.created_at)}${o.order_type === 'wholesale' ? ' · Wholesale' : ''}</p>
      ${needsPay ? html`<div class="alert warn row between"><span>Payment pending: ${money(o.total)}</span><a class="btn sm" href="#/pay/${o.id}">Pay now</a></div>` : ''}
      ${o.payment_status === 'submitted' ? html`<div class="alert">We are verifying your payment (ref ${o.utr}). This usually takes a short while.</div>` : ''}
      ${o.tracking_no || o.courier ? html`<div class="alert ok"><b>Shipment:</b> ${o.courier} ${o.tracking_no ? html`&middot; Tracking no. <b>${o.tracking_no}</b>` : ''}</div>` : ''}
      <div class="two"><div>
        <div class="card mb"><h3>Items</h3>${items.map((i) => html`<div class="sum"><span>${i.name} &times; ${i.qty}</span><span>${money(i.unit_price * i.qty)}</span></div>`)}
          <div class="sum"><span>Delivery</span><span>${o.shipping_fee > 0 ? money(o.shipping_fee) : o.order_type === 'wholesale' ? 'To be confirmed' : 'Free'}</span></div><div class="sum t"><span>Total</span><span>${money(o.total)}</span></div></div>
        <div class="card"><h3>Delivery address</h3><b>${o.ship_name}</b> &middot; ${o.ship_phone}<div class="muted">${o.ship_address}</div></div>
      </div>
      <div class="card"><h3>Order tracking</h3><ul class="tl">${events.map((e) => html`<li><b>${(PP.STATUS[e.status] || [e.status])[0]}</b><div class="small muted">${PP.dt(e.created_at)}${e.note ? ' · ' + e.note : ''}</div></li>`)}</ul>
        ${o.status === 'pending_payment' ? html`<button class="btn danger block mt" data-act="cancelOrder" data-id="${o.id}">Cancel order</button>` : ''}</div></div></div>`;
  }, { name: 'account', auth: true });
  PP.A.cancelOrder = async (el) => { if (!PP.confirm('Cancel this order?')) return; await PP.q(PP.sb.rpc('cancel_order', { p_order: el.dataset.id })); PP.toast('Order cancelled', 'ok'); PP.render(); };
})();
