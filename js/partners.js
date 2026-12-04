/* PAMPINK affiliates and distributors */
(function () {
  const PP = window.PP, html = PP.html, money = PP.money;
  const BASE = 'https://pampink-india.github.io/';

  PP.route('/affiliate', async () => {
    if (!PP.S.user) {
      PP.ls.set('pp_next', '/affiliate');
      return html`<div class="wrap page"><div class="band"><h1 style="color:#fff">Earn with PAMPINK</h1>
        <p>Share your personal link. When a customer buys through it and the order is delivered, you earn commission.</p>
        <a class="btn" href="#/register">Create account</a> <a class="btn ghost" href="#/login" style="margin-left:6px">Log in</a></div>
        ${howItWorks()}</div>`;
    }
    const aff = PP.S.aff;
    if (!aff) return html`<div class="wrap page"><h1>Become an affiliate</h1>
      <p class="muted">Applications are reviewed by our team. Once approved you get a unique referral link.</p>
      <form class="card mt" data-form="affApply" style="max-width:560px">
        <div class="field"><label for="pu">UPI ID for commission payouts (optional now)</label><input id="pu" name="payout_upi" placeholder="name@upi"></div>
        <button class="btn" type="submit">Apply to become an affiliate</button>
      </form>${howItWorks()}</div>`;
    if (aff.status === 'pending') return PP.empty('⏳', 'Application under review', 'We will let you know once your account is approved.');
    if (aff.status === 'suspended') return PP.empty('⛔', 'Account suspended', 'Please contact us for help.');
    const d = await PP.q(PP.sb.rpc('affiliate_dashboard'));
    const link = BASE + '?ref=' + aff.code + '#/';
    return html`<div class="wrap page"><h1>Affiliate dashboard</h1>
      <div class="card mb"><div class="small muted">Your referral link</div>
        <div class="copybox mt"><span class="grow small">${link}</span><button class="btn sm ghost" data-act="copy" data-text="${link}">Copy</button></div>
        <div class="row mt"><button class="btn sm" data-act="shareRef" data-url="${link}">Share link</button><span class="small muted">Commission rate: ${aff.commission_pct}%</span></div></div>
      <div class="stats mb">
        <div class="stat"><span class="small muted">Link visits</span><b>${aff.visits}</b></div>
        <div class="stat"><span class="small muted">Orders</span><b>${d.orders || 0}</b></div>
        <div class="stat"><span class="small muted">Pending</span><b>${money(d.pending)}</b></div>
        <div class="stat"><span class="small muted">Approved</span><b>${money(d.approved)}</b></div>
        <div class="stat"><span class="small muted">Paid</span><b>${money(d.paid)}</b></div>
      </div>
      <p class="small muted">Commission becomes &ldquo;Approved&rdquo; when the order is delivered. Payouts are made by PAMPINK to your UPI ID.</p>
      <div class="tw mt">${(d.rows || []).length ? html`<table><thead><tr><th>Order</th><th>Order status</th><th>Order value</th><th>Commission</th><th>Status</th><th>Date</th></tr></thead><tbody>
        ${d.rows.map((r) => html`<tr><td>${r.order_no}</td><td>${PP.STATUS[r.order_status] ? PP.statusPill(r.order_status) : r.order_status}</td><td>${money(r.subtotal)}</td><td>${money(r.amount)} <span class="muted small">(${r.pct}%)</span></td><td>${r.status}</td><td class="small">${PP.dt(r.created_at)}</td></tr>`)}
        </tbody></table>` : html`<div class="empty">No referred orders yet. Share your link to get started.</div>`}</div>
      <form class="card mt" data-form="payout" style="max-width:560px"><div class="field"><label for="pu2">Payout UPI ID</label><input id="pu2" name="payout_upi" value="${aff.payout_upi || ''}" placeholder="name@upi"></div><button class="btn sm" type="submit">Save UPI ID</button></form>
    </div>`;
  }, { name: 'affiliate' });

  function howItWorks() {
    return html`<div class="perks mt2">
      <div class="perk"><div class="ic">1</div><div><b>Apply</b><span class="small muted">Register for free.</span></div></div>
      <div class="perk"><div class="ic">2</div><div><b>Share</b><span class="small muted">Send your link to friends and followers.</span></div></div>
      <div class="perk"><div class="ic">3</div><div><b>Earn</b><span class="small muted">Commission on each delivered order.</span></div></div></div>`;
  }

  PP.F.affApply = async (form) => {
    await PP.q(PP.sb.rpc('register_affiliate', { p_payout_upi: PP.fd(form).payout_upi || '' }));
    await PP.loadUser(); PP.toast('Application sent. We will review it soon.', 'ok'); PP.render();
  };
  PP.F.payout = async (form) => {
    await PP.q(PP.sb.from('affiliates').update({ payout_upi: PP.fd(form).payout_upi.trim() }).eq('user_id', PP.S.user.id));
    await PP.loadUser(); PP.toast('UPI ID saved', 'ok');
  };
  PP.A.shareRef = async (el) => {
    if (navigator.share) { try { await navigator.share({ title: 'PAMPINK', text: 'Shop PAMPINK with my link', url: el.dataset.url }); } catch (e) { /* cancelled */ } }
    else PP.copy(el.dataset.url);
  };

  /* ---------- distributors ---------- */
  PP.route('/distributor', async () => {
    const intro = html`<h1>Distributor wholesale</h1>
      <p class="muted">Buy in bulk at wholesale prices for your shop or business. Apply below and our team will review your details.</p>
      <div class="perks mb">
        <div class="perk"><div class="ic">₹</div><div><b>Wholesale prices</b><span class="small muted">Lower rates on bulk orders</span></div></div>
        <div class="perk"><div class="ic">📦</div><div><b>Minimum order quantities</b><span class="small muted">Shown on each product</span></div></div>
      </div>`;
    if (!PP.S.user) { PP.ls.set('pp_next', '/distributor'); return html`<div class="wrap page">${intro}<a class="btn" href="#/login">Log in to apply</a> <a class="btn ghost" href="#/register">Create account</a></div>`; }
    const d = PP.S.dist;
    if (d && d.status === 'approved') return html`<div class="wrap page">${intro}
      <div class="alert ok">You are an approved distributor: <b>${d.business_name}</b></div>
      <div class="row"><button class="btn" data-act="wsShop">Open wholesale shop</button><a class="btn ghost" href="#/orders">My orders</a></div></div>`;
    if (d && d.status === 'pending') return html`<div class="wrap page">${intro}<div class="alert warn">Your application for <b>${d.business_name}</b> is under review.</div></div>`;
    return html`<div class="wrap page">${intro}
      ${d && d.status === 'rejected' ? html`<div class="alert bad">Your last application was not approved. You can update the details and apply again.</div>` : ''}
      <form class="card" data-form="distApply" style="max-width:640px">
        <div class="grid2">
          <div class="field"><label for="db">Business name *</label><input id="db" name="business" required value="${d ? d.business_name : ''}"></div>
          <div class="field"><label for="dg">GSTIN (optional)</label><input id="dg" name="gstin" value="${d ? d.gstin : ''}"></div>
          <div class="field"><label for="dp">Contact mobile *</label><input id="dp" name="phone" required inputmode="tel" value="${d ? d.contact_phone : ''}"></div>
          <div class="field"><label for="dc">City *</label><input id="dc" name="city" required value="${d ? d.city : ''}"></div>
          <div class="field"><label for="ds">State *</label><input id="ds" name="state" required value="${d ? d.state : ''}"></div>
          <div class="field"><label for="dk">Pincode *</label><input id="dk" name="pincode" required inputmode="numeric" pattern="[0-9]{6}" value="${d ? d.pincode : ''}"></div>
        </div>
        <div class="field"><label for="da">Business address *</label><textarea id="da" name="address" required>${d ? d.address : ''}</textarea></div>
        <button class="btn" type="submit">Submit application</button>
      </form></div>`;
  }, { name: 'distributor' });
  PP.F.distApply = async (form) => {
    const f = PP.fd(form);
    if (!/^[0-9]{6}$/.test(f.pincode.trim())) throw new Error('Pincode must be 6 digits');
    await PP.q(PP.sb.rpc('apply_distributor', { p_business: f.business, p_gstin: f.gstin || '', p_phone: f.phone, p_address: f.address, p_city: f.city, p_state: f.state, p_pincode: f.pincode }));
    await PP.loadUser(); PP.toast('Application submitted', 'ok'); PP.render();
  };
  PP.A.wsShop = () => { PP.cart.setMode('wholesale'); PP.go('/shop'); };
})();
