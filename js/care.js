/* PAMPINK care pages: cycle guide, menstrual care guide, FAQ and public order tracker. */
(function () {
  const PP = window.PP, html = PP.html;
  const DAY = 864e5;
  const utc = (s) => { const [y, m, d] = String(s).split('-').map(Number); return Date.UTC(y, m - 1, d); };
  const todayUtc = () => { const n = new Date(); return Date.UTC(n.getFullYear(), n.getMonth(), n.getDate()); };
  const isoOf = (ms) => new Date(ms).toISOString().slice(0, 10);
  const fmt = (ms) => new Date(ms).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  const PHASE = {
    m: ['Menstrual phase', 'Bleeding days. Rest, warmth and fluids can help you feel comfortable.'],
    f: ['Follicular phase', 'Energy often builds as the body prepares an egg.'],
    o: ['Ovulation (estimated)', 'An egg may be released. Some people notice more slippery discharge.'],
    l: ['Luteal phase', 'Before a period, cramps, mood or appetite changes are common. Be gentle with yourself.'],
  };
  const getCycle = () => {
    const c = PP.ls.get('pp_cycle', null);
    return c && c.start ? c : null;
  };
  // Estimates from the start date and cycle length. Not contraception, not a medical tool.
  const info = (c, at) => {
    const len = c.length, pd = c.period, ov = len - 14;
    const diff = Math.round((at - utc(c.start)) / DAY);
    const d = ((diff % len) + len) % len + 1;
    const phase = d <= pd ? 'm' : d < ov - 4 ? 'f' : d <= ov + 1 ? 'o' : 'l';
    return { d, phase, ov };
  };

  const cycleBody = () => {
    const c = getCycle();
    const form = html`<form data-form="cycle" class="card">
      <h3>Your cycle</h3>
      <div class="field"><label for="cy_start">First day of your last period</label><input id="cy_start" name="start" type="date" required value="${c ? c.start : ''}"></div>
      <div class="grid2">
        <div class="field"><label for="cy_len">Average cycle length (days)</label><input id="cy_len" name="length" type="number" min="21" max="45" value="${c ? c.length : 28}"></div>
        <div class="field"><label for="cy_per">Period length (days)</label><input id="cy_per" name="period" type="number" min="1" max="10" value="${c ? c.period : 5}"></div>
      </div>
      <button class="btn" type="submit">Save my cycle</button>
      ${c ? html`<button class="btn ghost mt" type="button" data-act="cycleClear">Clear my data</button>` : ''}
      <p class="small muted mt">Saved only in this browser on this device. Nothing is sent to our servers.</p>
    </form>`;
    if (!c) {
      return html`<div class="cycle-wrap">${form}<div class="card"><h3>How it works</h3><p>Enter the first day of your last period. We estimate your phase, your next period and your fertile window. Estimates are only a guide because cycles vary from month to month.</p><p class="small muted">Not contraception. Not medical advice. Talk to a doctor about irregular cycles, very heavy bleeding or pain.</p></div></div>`;
    }
    const today = todayUtc(), t = info(c, today);
    const diffNow = Math.round((today - utc(c.start)) / DAY);
    const nextStart = utc(c.start) + (Math.floor(diffNow / c.length) + 1) * c.length * DAY;
    const ovDate = nextStart - 14 * DAY;
    const fertileFrom = ovDate - 5 * DAY, fertileTo = ovDate + 1 * DAY;
    const now = new Date(today), y = now.getUTCFullYear(), m = now.getUTCMonth();
    const first = new Date(Date.UTC(y, m, 1)).getUTCDay(), days = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    const cells = [];
    for (let i = 0; i < first; i++) cells.push(html`<div class="x"></div>`);
    for (let day = 1; day <= days; day++) {
      const at = Date.UTC(y, m, day), k = info(c, at);
      const cls = at === today ? 'o' : k.phase === 'm' ? 'p' : k.phase === 'o' ? 'f' : '';
      cells.push(html`<div class="${cls}" title="${fmt(at)}">${day}</div>`);
    }
    return html`<div class="cycle-wrap">
      <div>
        <div class="card"><span class="pill">Cycle day ${t.d} of about ${c.length}</span>
          <h3 class="mt">${PHASE[t.phase][0]}</h3><p class="muted">${PHASE[t.phase][1]}</p>
          <div class="stats mt">
            <div class="stat"><span class="small muted">Next period (est.)</span><b style="font-size:1.1rem">${fmt(nextStart)}</b></div>
            <div class="stat"><span class="small muted">Fertile window (est.)</span><b style="font-size:1.1rem">${fmt(fertileFrom)} to ${fmt(fertileTo)}</b></div>
          </div>
        </div>
        <div class="card mt"><h3>${now.toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' })}</h3>
          <div class="cal-days"><div class="x">S</div><div class="x">M</div><div class="x">T</div><div class="x">W</div><div class="x">T</div><div class="x">F</div><div class="x">S</div>${cells}</div>
          <div class="legend"><span class="lp">Period</span><span class="lf">Fertile window</span><span>Today is dark</span></div>
        </div>
      </div>
      <div>${form}</div>
    </div>
    <p class="small muted mt">Estimates for planning and understanding your body only. Not contraception and not medical advice.</p>`;
  };

  PP.route('/cycle', async () => html`
    <section class="wrap page">
      <div class="sec-head"><div><span class="eyebrow">Cycle tracker</span><h1 class="mt">Know what your body is doing</h1>
        <p>Track your period, fertile window and phases. Stored only on this device.</p></div></div>
      ${cycleBody()}
      <div class="sec-head mt2"><div><span class="eyebrow">The four phases</span><h2 class="mt">What each phase can feel like</h2></div></div>
      <div class="phase-grid">
        <div class="phase"><span class="phase-n">1</span><h3>Menstrual</h3><div class="pill">Days 1 to 5</div><p class="small muted mt">Bleeding. Use the right absorbency and change regularly. A hot water bottle can ease cramps.</p></div>
        <div class="phase"><span class="phase-n">2</span><h3>Follicular</h3><div class="pill">After your period</div><p class="small muted mt">Hormones rise and energy often improves. A good time for new routines.</p></div>
        <div class="phase"><span class="phase-n">3</span><h3>Ovulation</h3><div class="pill">Mid-cycle</div><p class="small muted mt">Around mid-cycle an egg may be released. Fertile days are roughly 5 days before to 1 day after.</p></div>
        <div class="phase"><span class="phase-n">4</span><h3>Luteal</h3><div class="pill">Last 2 weeks</div><p class="small muted mt">Progesterone rises, then falls before the period. Cravings, bloating and tiredness can appear.</p></div>
      </div>
      <p class="small muted mt">When to see a doctor: periods that stop, come less than 21 days or more than 35 days apart, bleeding that soaks a pad every hour for several hours, periods over 7 days, or severe pain.</p>
    </section>`, { name: 'cycle' });

  PP.F.cycle = async (form) => {
    const f = PP.fd(form);
    if (!f.start || Number.isNaN(utc(f.start))) throw new Error('Please choose the first day of your last period');
    const length = Number(f.length), period = Number(f.period);
    if (!(length >= 21 && length <= 45)) throw new Error('Cycle length should be between 21 and 45 days');
    if (!(period >= 1 && period <= 10)) throw new Error('Period length should be between 1 and 10 days');
    PP.ls.set('pp_cycle', { start: f.start, length, period });
    PP.toast('Saved on this device', 'ok');
    PP.render();
  };
  PP.A.cycleClear = async () => { PP.ls.del('pp_cycle'); PP.toast('Cycle data cleared', 'ok'); PP.render(); };

  PP.route('/care', async () => html`
    <section class="wrap page">
      <div class="sec-head"><div><span class="eyebrow">Menstrual care guide</span><h1 class="mt">Comfort, hygiene and confidence</h1>
        <p>Simple, practical guidance for everyday period care.</p></div><a class="btn" href="#/shop">Shop essentials</a></div>
      <div class="guide-list">
        <div class="card"><h3>Choosing a product</h3><ul class="small">
          <li><b>Pads</b>: easy to use and good for most flows. Pick a length that covers your underwear well.</li>
          <li><b>Panty liners</b>: for light days, discharge or freshness between periods, not for heavy flow.</li>
          <li><b>Menstrual cups</b>: reusable, and suited to people who are comfortable with internal products. Read the size guide first.</li></ul></div>
        <div class="card"><h3>Hygiene basics</h3><ul class="small">
          <li>Wash your hands before and after changing any product.</li>
          <li>Change pads regularly, usually every 4 to 6 hours, or sooner when soaked.</li>
          <li>Empty and rinse a cup as the packet says, and clean it between cycles.</li>
          <li>Wash the external area with plain water or a gentle intimate wash. Avoid douching inside the vagina.</li>
          <li>Wear breathable cotton underwear and change it daily.</li></ul></div>
        <div class="card"><h3>Comfort during your period</h3><ul class="small">
          <li>Warmth from a hot water bottle or warm bath can ease cramps.</li>
          <li>Drink water, keep light movement going, and rest when you need it.</li>
          <li>Keep a spare pack in your bag so you are never caught off guard.</li></ul></div>
        <div class="card"><h3>When to see a doctor</h3><ul class="small">
          <li>Bleeding that soaks a pad or cup every hour for several hours.</li>
          <li>Periods lasting more than 7 days, or very large clots.</li>
          <li>Severe pain that does not ease with rest or simple measures.</li>
          <li>Bleeding between periods, after sex, or after menopause.</li>
          <li>Fever, bad smell or itching with discharge.</li></ul>
          <p class="small muted">This guide is general information and does not replace advice from a doctor.</p></div>
      </div>
    </section>`, { name: 'care' });

  const FAQS = [
    ['Which product is right for me?', 'Pads suit most people and most flows. Liners are for light days and freshness. Cups suit people who are comfortable with internal products. Read each label and the size guide.'],
    ['How do I pay?', 'Pay the order total to our UPI ID shown at checkout, then enter the transaction reference (UTR) from your UPI app. Your order is confirmed after we check the payment.'],
    ['How do I track my order?', 'Open Track order, then enter your order number and the mobile number you used at checkout. You do not need to log in.'],
    ['What are the delivery charges?', null],
    ['Can I cancel my order?', 'You can cancel an order from your account before it is packed. Once it is packed or shipped, please contact support.'],
    ['What if a product arrives damaged or wrong?', 'Please contact us with your order number and a photo of the product within the time shown on your receipt. Use the support details below.'],
    ['Are your products safe to use?', 'Please read the packaging before use and stop using any product that causes rash, itching or discomfort. If symptoms continue, see a doctor.'],
    ['Is the cycle tracker medical advice?', 'No. It gives estimates from the dates you enter. It is not contraception and does not replace a doctor. Your data stays on your device.'],
    ['When should I see a doctor?', 'See a doctor for bleeding that soaks a product every hour for several hours, periods over 7 days, severe pain, bleeding between periods, or irregular cycles.'],
  ];
  PP.route('/faq', async () => {
    const free = Number(PP.setting('free_shipping_above', 0));
    const fee = Number(PP.setting('shipping_fee', 0));
    const email = PP.setting('support_email', ''), phone = PP.setting('support_phone', '');
    return html`
    <section class="wrap page">
      <div class="sec-head"><div><span class="eyebrow">FAQ</span><h1 class="mt">Frequently asked questions</h1><p>Quick answers about products, payment, delivery and care.</p></div></div>
      <div class="faq-list">${FAQS.map(([q, a]) => html`<details><summary>${q}</summary><p>${a === null ? (free > 0 ? `Delivery is ${PP.money(fee)}. Free delivery on orders above ${PP.money(free)}.` : `Delivery is ${PP.money(fee)}.`) : a}</p></details>`)}</div>
      <div class="card mt" style="max-width:840px"><h3>Still need help?</h3>
        <p>${email || phone ? 'Contact our support team:' : 'Our support details will appear here once the store owner adds them.'}</p>
        ${email ? html`<p><b>Email:</b> <a href="mailto:${email}">${email}</a></p>` : ''}
        ${phone ? html`<p><b>Phone:</b> <a href="tel:${phone}">${phone}</a></p>` : ''}
      </div>
    </section>`;
  }, { name: 'faq' });

  const STEPS = ['Order placed', 'Payment verified', 'Packed', 'Shipped', 'Delivered'];
  const trackView = (r) => {
    if (!r || !r.found) return html`<div class="alert bad">We could not find an order with that number and mobile number. Please check both and try again.</div>`;
    const cancelled = r.status === 'cancelled';
    const reached = cancelled ? -1 : ({ packed: 2, shipped: 3, delivered: 4 }[r.status] ?? (r.payment_status === 'verified' ? 1 : 0));
    const events = Array.isArray(r.events) ? r.events : [];
    return html`<div class="card mt">
      <div class="row between"><div><span class="small muted">Order</span><h3 style="margin:2px 0 0">${r.order_no}</h3></div>
        <span class="pill ${cancelled ? 'bad' : r.status === 'delivered' ? 'ok' : ''}">${cancelled ? 'Cancelled' : STEPS[reached] || 'Processing'}</span></div>
      ${r.payment_status === 'submitted' ? html`<p class="small muted mt">Payment received. We are checking it and will update this page.</p>` : ''}
      ${r.payment_status === 'rejected' ? html`<div class="alert bad mt">We could not verify this payment. Please contact support with your UTR.</div>` : ''}
      ${cancelled ? '' : html`<ol class="tl mt">${STEPS.map((s, i) => html`<li style="opacity:${i <= reached ? 1 : .45}"><b>${s}</b></li>`)}</ol>`}
      ${r.courier || r.tracking_no ? html`<p class="mt"><b>Courier:</b> ${r.courier || '-'} &middot; <b>Tracking no.:</b> ${r.tracking_no || '-'}</p>` : ''}
      ${events.length ? html`<div class="mt small"><b>Updates</b>${events.map((e) => html`<div class="muted">${fmt(utc(String(e.at).slice(0, 10)))} &middot; ${e.note || e.status}</div>`)}</div>` : ''}
      <p class="small muted mt">Total paid: ${PP.money(r.total)}</p>
    </div>`;
  };
  PP.F.track = async (form) => {
    const f = PP.fd(form), out = PP.$('#trackOut');
    const no = String(f.order_no || '').trim(), ph = String(f.phone || '').replace(/\D/g, '');
    if (!no || ph.length < 10) throw new Error('Enter your order number and 10-digit mobile number');
    out.innerHTML = '<div class="spin" style="margin:24px auto"></div>';
    const r = await PP.q(PP.sb.rpc('track_order', { p_order_no: no, p_phone: ph }));
    out.innerHTML = trackView(r).s;
  };
  PP.route('/track', async () => html`
    <section class="wrap page">
      <div class="sec-head"><div><span class="eyebrow">Order tracker</span><h1 class="mt">Where is my order?</h1>
        <p>Enter the order number from your confirmation and the mobile number used at checkout. No login needed.</p></div></div>
      <div class="cycle-wrap">
        <form data-form="track" class="card">
          <div class="field"><label for="tr_no">Order number</label><input id="tr_no" name="order_no" placeholder="for example PP1001" required autocomplete="off"></div>
          <div class="field"><label for="tr_ph">Mobile number</label><input id="tr_ph" name="phone" type="tel" placeholder="10-digit mobile" required autocomplete="tel"></div>
          <button class="btn block" type="submit">Track order</button>
        </form>
        <div id="trackOut"></div>
      </div>
    </section>`, { name: 'track' });
})();
