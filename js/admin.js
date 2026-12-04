/* PAMPINK admin dashboard. Every write goes through a database function or a row-level-security rule. */
(function () {
  const PP = window.PP, html = PP.html, money = PP.money;
  const TABS = [['overview', 'Overview'], ['orders', 'Orders'], ['products', 'Products'], ['affiliates', 'Affiliates'], ['distributors', 'Distributors'], ['customers', 'Customers'], ['settings', 'Settings']];
  const ORDER_FILTERS = [['awaiting', 'Awaiting payment check'], ['active', 'Confirmed / in progress'], ['delivered', 'Delivered'], ['unpaid', 'Unpaid'], ['cancelled', 'Cancelled'], ['all', 'All']];
  const nameOf = (m, id) => (m[id] ? m[id].full_name || m[id].email : id);

  PP.route('/admin', async (_, query) => {
    const tab = TABS.some((t) => t[0] === query.tab) ? query.tab : 'overview';
    const body = await VIEWS[tab](query);
    return html`<div class="wrap page"><h1>Admin</h1>
      <div class="tabs">${TABS.map(([k, l]) => html`<a class="${k === tab ? 'on' : ''}" href="#/admin?tab=${k}">${l}</a>`)}</div>${body}</div>`;
  }, { name: 'admin', admin: true });

  const VIEWS = {};

  /* ---------- overview & sales report ---------- */
  VIEWS.overview = async () => {
    const [orders, affs, dists, prods] = await Promise.all([
      PP.q(PP.sb.from('orders').select('total,status,payment_status,created_at,order_type').order('created_at', { ascending: false }).limit(2000)),
      PP.q(PP.sb.from('affiliates').select('status')),
      PP.q(PP.sb.from('distributors').select('status')),
      PP.q(PP.sb.from('products').select('name,stock,is_active')),
    ]);
    const live = (o) => o.payment_status === 'verified' && o.status !== 'cancelled';
    const paid = orders.filter(live);
    const revenue = paid.reduce((a, o) => a + Number(o.total), 0);
    const retail = paid.filter((o) => o.order_type === 'retail').reduce((a, o) => a + Number(o.total), 0);
    const whole = paid.filter((o) => o.order_type === 'wholesale').reduce((a, o) => a + Number(o.total), 0);
    const awaiting = orders.filter((o) => o.payment_status === 'submitted').length;
    const days = []; const today = new Date();
    for (let i = 13; i >= 0; i--) { const d = new Date(today); d.setDate(today.getDate() - i); days.push({ key: d.toLocaleDateString('en-CA'), label: d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }), total: 0, n: 0 }); }
    paid.forEach((o) => { const k = new Date(o.created_at).toLocaleDateString('en-CA'); const d = days.find((x) => x.key === k); if (d) { d.total += Number(o.total); d.n++; } });
    const max = Math.max(1, ...days.map((d) => d.total));
    const lowStock = prods.filter((p) => p.is_active && p.stock <= 5).length;
    return html`
      <div class="stats mb">
        <div class="stat"><span class="small muted">Revenue (verified)</span><b>${money(revenue)}</b></div>
        <div class="stat"><span class="small muted">Orders</span><b>${orders.length}</b></div>
        <div class="stat"><span class="small muted">Awaiting payment check</span><b>${awaiting}</b></div>
        <div class="stat"><span class="small muted">Retail / Wholesale</span><b style="font-size:1.1rem">${money(retail)} / ${money(whole)}</b></div>
        <div class="stat"><span class="small muted">Affiliates pending</span><b>${affs.filter((a) => a.status === 'pending').length}</b></div>
        <div class="stat"><span class="small muted">Distributors pending</span><b>${dists.filter((d) => d.status === 'pending').length}</b></div>
        <div class="stat"><span class="small muted">Low stock products</span><b>${lowStock}</b></div>
      </div>
      <div class="card"><h3>Sales, last 14 days</h3>
        ${days.map((d) => html`<div class="row small" style="gap:10px;margin:6px 0"><span style="width:64px" class="muted">${d.label}</span>
          <div style="flex:1;background:var(--blush);border-radius:99px;height:14px;overflow:hidden"><div style="width:${(d.total / max) * 100}%;height:100%;background:var(--pink)"></div></div>
          <span style="width:110px;text-align:right">${money(d.total)} <span class="muted">(${d.n})</span></span></div>`)}
        <p class="small muted mt">Counts only orders whose payment you have verified and that were not cancelled.</p>
      </div>`;
  };

  /* ---------- orders ---------- */
  VIEWS.orders = async (query) => {
    const f = ORDER_FILTERS.some((x) => x[0] === query.f) ? query.f : 'awaiting';
    let q = PP.sb.from('orders').select('*').order('created_at', { ascending: false }).limit(300);
    if (f === 'awaiting') q = q.eq('payment_status', 'submitted');
    if (f === 'active') q = q.in('status', ['confirmed', 'packed', 'shipped']);
    if (f === 'delivered') q = q.eq('status', 'delivered');
    if (f === 'unpaid') q = q.eq('status', 'pending_payment');
    if (f === 'cancelled') q = q.eq('status', 'cancelled');
    const rows = await PP.q(q); PP.v.orders = rows;
    return html`<div class="chips mb">${ORDER_FILTERS.map(([k, l]) => html`<a class="chip ${k === f ? 'on' : ''}" href="#/admin?tab=orders&f=${k}">${l}</a>`)}</div>
      <div class="row between mb"><span class="small muted">${rows.length} orders</span><button class="btn sm ghost" data-act="exportOrders">Export CSV</button></div>
      ${rows.length ? html`<div class="tw"><table><thead><tr><th>Order</th><th>Date</th><th>Customer</th><th>Type</th><th>Total</th><th>Payment</th><th>Status</th><th></th></tr></thead><tbody>
        ${rows.map((o) => html`<tr><td><b>${o.order_no}</b></td><td class="small">${PP.dt(o.created_at)}</td><td>${o.ship_name}<div class="small muted">${o.ship_phone}</div></td>
          <td>${o.order_type}</td><td>${money(o.total)}</td><td>${o.payment_status}${o.utr ? html`<div class="small muted">UTR ${o.utr}</div>` : ''}</td>
          <td>${PP.statusPill(o.status)}</td><td><button class="btn sm" data-act="ordOpen" data-id="${o.id}">Open</button></td></tr>`)}
        </tbody></table></div>` : PP.empty('📦', 'No orders here', 'Nothing matches this filter.')}`;
  };
  PP.A.ordOpen = async (el) => {
    const o = (PP.v.orders || []).find((x) => x.id === el.dataset.id) || (await PP.q(PP.sb.from('orders').select('*').eq('id', el.dataset.id).single()));
    const [items, events] = await Promise.all([PP.q(PP.sb.from('order_items').select('*').eq('order_id', o.id)), PP.q(PP.sb.from('order_events').select('*').eq('order_id', o.id).order('created_at'))]);
    const canVerify = o.payment_status === 'submitted';
    const canShip = o.payment_status === 'verified' && ['confirmed', 'packed', 'shipped'].includes(o.status);
    const open = o.status !== 'cancelled' && o.status !== 'delivered';
    PP.modal(html`<div class="row between"><h2 style="margin:0">${o.order_no}</h2><button class="btn sm ghost" data-act="close" aria-label="Close">&#10005;</button></div>
      <p class="small muted">${PP.dt(o.created_at)} &middot; ${o.order_type} &middot; ${PP.statusPill(o.status)}</p>
      <div class="card mb"><b>${o.ship_name}</b> &middot; ${o.ship_phone}<div class="small muted">${o.ship_address}</div></div>
      <div class="card mb">${items.map((i) => html`<div class="sum small"><span>${i.name} &times; ${i.qty}</span><span>${money(i.unit_price * i.qty)}</span></div>`)}
        <div class="sum t"><span>Total</span><span>${money(o.total)}</span></div>
        <div class="small">Payment: <b>${o.payment_status}</b> ${o.utr ? html`&middot; UTR <b>${o.utr}</b>` : ''}</div></div>
      ${canVerify ? html`<div class="card mb"><h3>Check payment</h3><p class="small muted">Open your UPI app or bank statement and confirm an incoming payment of ${money(o.total)} with reference <b>${o.utr}</b>.</p>
        <div class="field"><label for="ordNote">Note (optional)</label><input id="ordNote" placeholder="e.g. Received in GPay"></div>
        <div class="row"><button class="btn ok grow" data-act="ordVerify" data-id="${o.id}">Payment received</button><button class="btn danger grow" data-act="ordReject" data-id="${o.id}">Not found</button></div></div>` : ''}
      ${canShip || (o.payment_status === 'verified' && open) ? html`<div class="card mb"><h3>Fulfilment</h3>
        <div class="grid2"><div class="field"><label for="ordCourier">Courier</label><input id="ordCourier" value="${o.courier || ''}"></div><div class="field"><label for="ordTrack">Tracking number</label><input id="ordTrack" value="${o.tracking_no || ''}"></div></div>
        <div class="row">${o.status === 'confirmed' ? html`<button class="btn sm" data-act="ordStatus" data-st="packed" data-id="${o.id}">Mark packed</button>` : ''}
          ${o.status !== 'delivered' ? html`<button class="btn sm" data-act="ordStatus" data-st="shipped" data-id="${o.id}">Mark shipped</button>` : ''}
          ${o.status === 'shipped' ? html`<button class="btn sm ok" data-act="ordStatus" data-st="delivered" data-id="${o.id}">Mark delivered</button>` : ''}</div></div>` : ''}
      ${open ? html`<button class="btn danger block mt" data-act="ordStatus" data-st="cancelled" data-id="${o.id}">Cancel order (restocks items)</button>` : ''}
      <h3 class="mt">History</h3><ul class="tl">${events.map((e) => html`<li><b>${(PP.STATUS[e.status] || [e.status])[0]}</b><div class="small muted">${PP.dt(e.created_at)}${e.note ? ' · ' + e.note : ''}</div></li>`)}</ul>`);
  };
  PP.A.ordVerify = async (el) => { await PP.q(PP.sb.rpc('admin_verify_payment', { p_order: el.dataset.id, p_ok: true, p_note: PP.$('#ordNote').value.trim() })); PP.toast('Payment confirmed', 'ok'); PP.render(); };
  PP.A.ordReject = async (el) => {
    if (!PP.confirm('Mark this payment as NOT received? The customer will be asked to resubmit.')) return;
    await PP.q(PP.sb.rpc('admin_verify_payment', { p_order: el.dataset.id, p_ok: false, p_note: PP.$('#ordNote').value.trim() }));
    PP.toast('Customer asked to check the payment', 'ok'); PP.render();
  };
  PP.A.ordStatus = async (el) => {
    const st = el.dataset.st;
    if (st === 'cancelled' && !PP.confirm('Cancel this order and return stock?')) return;
    const courier = (PP.$('#ordCourier') || {}).value || '', tracking = (PP.$('#ordTrack') || {}).value || '';
    await PP.q(PP.sb.rpc('admin_set_status', { p_order: el.dataset.id, p_status: st, p_note: '', p_courier: courier.trim(), p_tracking: tracking.trim() }));
    PP.toast('Order updated: ' + (PP.STATUS[st] || [st])[0], 'ok'); PP.render();
  };
  PP.A.exportOrders = () => {
    const rows = PP.v.orders || [];
    const head = ['order_no', 'date', 'customer', 'phone', 'type', 'total', 'payment_status', 'utr', 'status', 'courier', 'tracking'];
    const csv = [head.join(','), ...rows.map((o) => [o.order_no, PP.dt(o.created_at), o.ship_name, o.ship_phone, o.order_type, o.total, o.payment_status, o.utr || '', o.status, o.courier, o.tracking_no].map((v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"').join(','))].join('\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'pampink-orders.csv'; a.click();
  };

  /* ---------- products ---------- */
  VIEWS.products = async () => {
    const rows = await PP.q(PP.sb.from('products').select('*').order('created_at', { ascending: false })); PP.v.prods = rows;
    return html`<div class="row between mb"><span class="small muted">${rows.length} products</span><button class="btn sm" data-act="prodNew">+ Add product</button></div>
      ${rows.length ? html`<div class="tw"><table><thead><tr><th></th><th>Name</th><th>Category</th><th>Price</th><th>Wholesale</th><th>Stock</th><th>Live</th><th></th></tr></thead><tbody>
      ${rows.map((p) => html`<tr><td>${p.image_url ? html`<img src="${p.image_url}" alt="" style="width:44px;height:44px;object-fit:cover;border-radius:8px">` : '🌸'}</td>
        <td><b>${p.name}</b><div class="small muted">${p.sku || ''}</div></td><td>${p.category}</td><td>${money(p.price)}</td>
        <td>${p.wholesale_price != null ? html`${money(p.wholesale_price)} <span class="small muted">min ${p.wholesale_min_qty}</span>` : '—'}</td>
        <td>${p.stock <= 5 ? html`<span class="pill warn">${p.stock}</span>` : p.stock}</td>
        <td><button class="btn sm ${p.is_active ? 'ok' : 'ghost'}" data-act="prodToggle" data-id="${p.id}" data-on="${p.is_active ? 1 : 0}">${p.is_active ? 'Yes' : 'Hidden'}</button></td>
        <td><button class="btn sm ghost" data-act="prodEdit" data-id="${p.id}">Edit</button></td></tr>`)}</tbody></table></div>`
        : PP.empty('🌸', 'No products yet', 'Add your first product.')}`;
  };
  PP.A.prodNew = () => openProd(null);
  PP.A.prodEdit = (el) => openProd((PP.v.prods || []).find((p) => String(p.id) === String(el.dataset.id)));
  PP.A.prodToggle = async (el) => { await PP.q(PP.sb.from('products').update({ is_active: el.dataset.on !== '1' }).eq('id', el.dataset.id)); PP.render(); };
  function openProd(p) {
    p = p || { is_active: true, category: 'General', wholesale_min_qty: 10, stock: 0 };
    PP.modal(html`<div class="row between"><h2 style="margin:0">${p.id ? 'Edit product' : 'New product'}</h2><button class="btn sm ghost" data-act="close" aria-label="Close">&#10005;</button></div>
      <form class="mt" data-form="prod" data-id="${p.id || ''}">
        <div class="field"><label>Product name *</label><input name="name" required value="${p.name || ''}"></div>
        <div class="grid2"><div class="field"><label>SKU (optional)</label><input name="sku" value="${p.sku || ''}"></div><div class="field"><label>Category</label><input name="category" value="${p.category || ''}" list="catlist"><datalist id="catlist"><option>Sanitary Pads</option><option>Menstrual Cups</option><option>Daily Care</option><option>Intimate Care</option><option>Combos</option></datalist></div></div>
        <div class="field"><label>Description</label><textarea name="description">${p.description || ''}</textarea></div>
        <div class="grid2">
          <div class="field"><label>Selling price (₹) *</label><input name="price" required type="number" min="0" step="0.01" value="${p.price ?? ''}"></div>
          <div class="field"><label>MRP / crossed-out price (₹)</label><input name="mrp" type="number" min="0" step="0.01" value="${p.mrp || ''}"></div>
          <div class="field"><label>Stock *</label><input name="stock" required type="number" min="0" step="1" value="${p.stock ?? 0}"></div>
          <div class="field"><label>Wholesale price (₹)</label><input name="wholesale_price" type="number" min="0" step="0.01" value="${p.wholesale_price ?? ''}"></div>
          <div class="field"><label>Wholesale minimum units</label><input name="wholesale_min_qty" type="number" min="1" step="1" value="${p.wholesale_min_qty || 10}"></div>
        </div>
        <div class="field"><label>Photo (max 3 MB)</label><input type="file" name="photo" accept="image/*">${p.image_url ? html`<div class="small muted mt">Current photo kept unless you choose a new one.</div><input type="hidden" name="current_image" value="${p.image_url}">` : ''}</div>
        <label class="check"><input type="checkbox" name="is_active" ${p.is_active ? 'checked' : ''}> Show in shop</label>
        <button class="btn block mt" type="submit">Save product</button>
      </form>`);
  }
  PP.F.prod = async (form) => {
    const f = PP.fd(form), id = form.dataset.id;
    const file = form.querySelector('input[type=file]').files[0];
    let image_url = f.current_image || null;
    if (file && file.size) {
      if (file.size > 3 * 1024 * 1024) throw new Error('Photo must be under 3 MB');
      const ext = ((file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '')) || 'jpg';
      const path = Date.now() + '-' + Math.random().toString(36).slice(2, 8) + '.' + ext;
      await PP.q(PP.sb.storage.from('product-images').upload(path, file, { contentType: file.type || 'image/jpeg', upsert: false }));
      image_url = PP.sb.storage.from('product-images').getPublicUrl(path).data.publicUrl;
    }
    const num = (v) => (v === '' || v == null ? null : Number(v));
    const row = {
      name: f.name.trim(), sku: (f.sku || '').trim() || null, category: (f.category || '').trim() || 'General', description: (f.description || '').trim(),
      price: num(f.price), mrp: num(f.mrp) || 0, stock: parseInt(f.stock, 10), wholesale_price: num(f.wholesale_price),
      wholesale_min_qty: parseInt(f.wholesale_min_qty || '10', 10), image_url, is_active: !!f.is_active,
    };
    if (!row.name) throw new Error('Enter a product name');
    if (!(row.price >= 0) || row.price === null) throw new Error('Enter a valid price');
    if (!(row.stock >= 0)) throw new Error('Enter a valid stock number');
    if (row.wholesale_price != null && row.wholesale_price > row.price) throw new Error('Wholesale price should be lower than the selling price');
    if (id) await PP.q(PP.sb.from('products').update(row).eq('id', id));
    else await PP.q(PP.sb.from('products').insert(row));
    PP.closeModal(); PP.toast('Product saved', 'ok'); PP.render();
  };

  /* ---------- affiliates ---------- */
  VIEWS.affiliates = async () => {
    const [rows, profs] = await Promise.all([PP.q(PP.sb.from('affiliates').select('*').order('created_at', { ascending: false })), PP.q(PP.sb.from('profiles').select('id,full_name,email'))]);
    const pm = Object.fromEntries(profs.map((p) => [p.id, p]));
    return html`<p class="small muted mb">Approve applicants, set each commission rate, and mark approved commissions as paid after you send the money by UPI.</p>
      ${rows.length ? html`<div class="tw"><table><thead><tr><th>Affiliate</th><th>Code</th><th>Visits</th><th>Commission</th><th>Payout UPI</th><th>Status</th><th>Actions</th></tr></thead><tbody>
      ${rows.map((a) => html`<tr><td>${nameOf(pm, a.user_id)}</td><td><b>${a.code}</b></td><td>${a.visits}</td><td>${a.commission_pct}%
        <button class="btn sm ghost" data-act="affPct" data-id="${a.user_id}" data-st="${a.status}" data-pct="${a.commission_pct}">Edit</button></td>
        <td class="small">${a.payout_upi || '—'}</td><td>${PP.statusPill(a.status === 'active' ? 'confirmed' : a.status === 'pending' ? 'payment_submitted' : 'cancelled')} <span class="small">${a.status}</span></td>
        <td><div class="row" style="gap:6px">
          ${a.status !== 'active' ? html`<button class="btn sm ok" data-act="affSet" data-id="${a.user_id}" data-st="active" data-pct="${a.commission_pct}">Approve</button>` : ''}
          ${a.status === 'active' ? html`<button class="btn sm danger" data-act="affSet" data-id="${a.user_id}" data-st="suspended" data-pct="${a.commission_pct}">Suspend</button>` : ''}
          <button class="btn sm" data-act="affPay" data-id="${a.user_id}">Mark approved as paid</button></div></td></tr>`)}</tbody></table></div>`
      : PP.empty('💞', 'No affiliates yet', 'Applications will appear here.')}`;
  };
  PP.A.affSet = async (el) => { await PP.q(PP.sb.rpc('admin_update_affiliate', { p_user: el.dataset.id, p_status: el.dataset.st, p_pct: Number(el.dataset.pct) })); PP.toast('Affiliate updated', 'ok'); PP.render(); };
  PP.A.affPct = async (el) => {
    const v = window.prompt('New commission percentage (0 to 100)', el.dataset.pct); if (v === null) return;
    const n = Number(v); if (!(n >= 0 && n <= 100)) throw new Error('Enter a number from 0 to 100');
    await PP.q(PP.sb.rpc('admin_update_affiliate', { p_user: el.dataset.id, p_status: el.dataset.st, p_pct: n })); PP.toast('Commission rate saved', 'ok'); PP.render();
  };
  PP.A.affPay = async (el) => {
    if (!PP.confirm('Mark all APPROVED commissions for this affiliate as paid? Do this only after you have sent the money.')) return;
    const amt = await PP.q(PP.sb.rpc('admin_pay_commissions', { p_affiliate: el.dataset.id }));
    PP.toast('Marked ' + money(amt) + ' as paid', 'ok'); PP.render();
  };

  /* ---------- distributors ---------- */
  VIEWS.distributors = async () => {
    const [rows, profs] = await Promise.all([PP.q(PP.sb.from('distributors').select('*').order('created_at', { ascending: false })), PP.q(PP.sb.from('profiles').select('id,full_name,email'))]);
    const pm = Object.fromEntries(profs.map((p) => [p.id, p]));
    return rows.length ? html`<div class="tw"><table><thead><tr><th>Business</th><th>Contact</th><th>Location</th><th>GSTIN</th><th>Status</th><th>Actions</th></tr></thead><tbody>
      ${rows.map((d) => html`<tr><td><b>${d.business_name}</b><div class="small muted">${nameOf(pm, d.user_id)}</div></td><td>${d.contact_phone}</td>
        <td class="small">${d.address}<br>${d.city}, ${d.state} - ${d.pincode}</td><td>${d.gstin || '—'}</td><td>${PP.statusPill(d.status === 'approved' ? 'confirmed' : d.status === 'pending' ? 'payment_submitted' : 'cancelled')} <span class="small">${d.status}</span></td>
        <td><div class="row" style="gap:6px">
          ${d.status !== 'approved' ? html`<button class="btn sm ok" data-act="distSet" data-id="${d.user_id}" data-st="approved">Approve</button>` : ''}
          ${d.status !== 'rejected' ? html`<button class="btn sm danger" data-act="distSet" data-id="${d.user_id}" data-st="rejected">Reject</button>` : ''}
        </div></td></tr>`)}</tbody></table></div>`
      : PP.empty('🏪', 'No distributor applications', 'Applications will appear here.');
  };
  PP.A.distSet = async (el) => { await PP.q(PP.sb.rpc('admin_set_distributor', { p_user: el.dataset.id, p_status: el.dataset.st })); PP.toast('Distributor ' + el.dataset.st, 'ok'); PP.render(); };

  /* ---------- customers ---------- */
  VIEWS.customers = async () => {
    const rows = await PP.q(PP.sb.from('profiles').select('*').order('created_at', { ascending: false }));
    return html`<p class="small muted mb">${rows.length} registered accounts</p><div class="tw"><table><thead><tr><th>Name</th><th>Email</th><th>Mobile</th><th>Role</th><th>Joined</th></tr></thead><tbody>
      ${rows.map((c) => html`<tr><td>${c.full_name || '—'}</td><td>${c.email}</td><td>${c.phone || '—'}</td><td>${c.role}</td><td class="small">${PP.dt(c.created_at)}</td></tr>`)}</tbody></table></div>`;
  };

  /* ---------- settings ---------- */
  const SETTING_FIELDS = [
    ['store_name', 'Store name', 'text'], ['upi_id', 'Your UPI ID (customers pay here)', 'text'], ['upi_name', 'Name shown in UPI apps', 'text'],
    ['shipping_fee', 'Delivery charge (₹)', 'number'], ['free_shipping_above', 'Free delivery above (₹, 0 = never)', 'number'],
    ['affiliate_commission_pct', 'Default affiliate commission (%)', 'number'], ['support_phone', 'Support phone', 'text'], ['support_email', 'Support email', 'email'],
    ['whatsapp_number', 'WhatsApp number (with country code, no +, e.g. 919074122212)', 'text'], ['address', 'Store address (shown in footer)', 'text'],
    ['hero_image_url', 'Home page photo URL (optional, https link to a photo you have rights to use)', 'url'],
    ['lifestyle_image_url', 'Home page second photo URL (optional, https link)', 'url'],
  ];
  VIEWS.settings = async () => {
    const rows = await PP.q(PP.sb.from('settings').select('key,value'));
    const v = Object.fromEntries(rows.map((r) => [r.key, r.value]));
    return html`<div class="card" style="max-width:640px"><h3>Store settings</h3>
      <form data-form="settings">${SETTING_FIELDS.map(([k, l, t]) => html`<div class="field"><label for="s_${k}">${l}</label><input id="s_${k}" name="${k}" type="${t}" value="${v[k] || ''}"></div>`)}
        <button class="btn" type="submit">Save settings</button></form>
      <p class="small muted mt">Only enter the UPI ID that receives your customers' payments. Never enter a bank password or OTP anywhere in this app.</p></div>
      <div class="card mt" style="max-width:640px"><h3>Make another admin</h3><p class="small muted">Ask the person to sign up first. Then in Supabase, open SQL Editor and run: <code>update profiles set role = 'admin' where email = 'their@email.com';</code></p></div>`;
  };
  PP.F.settings = async (form) => {
    const f = PP.fd(form);
    const rows = SETTING_FIELDS.map(([k]) => ({ key: k, value: String(f[k] || '').trim() }));
    await PP.q(PP.sb.from('settings').upsert(rows));
    await PP.loadSettings(); PP.renderFooter(); PP.toast('Settings saved', 'ok');
  };
})();
