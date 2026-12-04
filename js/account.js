/* PAMPINK accounts: login, register, forgot/reset password, profile, addresses */
(function () {
  const PP = window.PP, html = PP.html;
  const SITE = 'https://pampink-india.github.io/';
  const clean = (s) => String(s || '').replace(/\s|\+91/g, '');

  PP.route('/login', async () => {
    if (PP.S.user) { PP.go('/account'); return null; }
    return html`<div class="wrap page" style="max-width:460px"><div class="card">
      <h1>Log in</h1><p class="muted small">Welcome back to PAMPINK.</p>
      <form data-form="login">
        <div class="field"><label for="le">Email</label><input id="le" name="email" type="email" required autocomplete="email"></div>
        <div class="field"><label for="lp">Password</label><input id="lp" name="password" type="password" required autocomplete="current-password"></div>
        <button class="btn block" type="submit">Log in</button>
      </form>
      <p class="small center mt"><a href="#/forgot">Forgot password?</a></p>
      <p class="center mt">New here? <a href="#/register"><b>Create an account</b></a></p>
    </div></div>`;
  }, { name: 'account' });
  PP.F.login = async (form) => {
    const f = PP.fd(form);
    const { error } = await PP.sb.auth.signInWithPassword({ email: f.email.trim(), password: f.password });
    if (error) throw new Error(error.message === 'Invalid login credentials' ? 'Email or password is wrong' : error.message);
    await PP.loadUser(); PP.toast('Welcome back!', 'ok');
    const next = PP.ls.get('pp_next', null); PP.ls.del('pp_next'); PP.go(next || '/account');
  };

  PP.route('/register', async () => {
    if (PP.S.user) { PP.go('/account'); return null; }
    return html`<div class="wrap page" style="max-width:460px"><div class="card">
      <h1>Create account</h1><p class="muted small">Save your addresses and track your orders.</p>
      <form data-form="register">
        <div class="field"><label for="rn">Full name</label><input id="rn" name="full_name" required autocomplete="name"></div>
        <div class="field"><label for="rp">Mobile number</label><input id="rp" name="phone" required inputmode="tel" pattern="[0-9+ ]{10,15}" placeholder="10-digit mobile"></div>
        <div class="field"><label for="re">Email</label><input id="re" name="email" type="email" required autocomplete="email"></div>
        <div class="field"><label for="rw">Password (min 6 characters)</label><input id="rw" name="password" type="password" required minlength="6" autocomplete="new-password"></div>
        <button class="btn block" type="submit">Create account</button>
      </form>
      <p class="center mt small">Already have an account? <a href="#/login"><b>Log in</b></a></p>
    </div></div>`;
  }, { name: 'account' });
  PP.F.register = async (form) => {
    const f = PP.fd(form), phone = clean(f.phone);
    if (!/^[0-9]{10}$/.test(phone)) throw new Error('Enter a valid 10-digit mobile number');
    const { data, error } = await PP.sb.auth.signUp({
      email: f.email.trim(), password: f.password,
      options: { data: { full_name: f.full_name.trim(), phone }, emailRedirectTo: SITE },
    });
    if (error) throw new Error(error.message);
    if (!data.session) {
      PP.modal(html`<h2>Check your email</h2><p>We sent a confirmation link to <b>${f.email}</b>. Open it to activate your account, then log in.</p><button class="btn block" data-act="close">OK</button>`);
      return;
    }
    await PP.loadUser(); PP.toast('Account created', 'ok');
    const next = PP.ls.get('pp_next', null); PP.ls.del('pp_next'); PP.go(next || '/account');
  };

  PP.route('/forgot', async () => html`<div class="wrap page" style="max-width:460px"><div class="card">
    <h1>Reset password</h1><p class="muted small">Enter your email and we will send you a reset link.</p>
    <form data-form="forgot">
      <div class="field"><label for="fe">Email</label><input id="fe" name="email" type="email" required></div>
      <button class="btn block" type="submit">Send reset link</button>
    </form></div></div>`, { name: 'account' });
  PP.F.forgot = async (form) => {
    const { error } = await PP.sb.auth.resetPasswordForEmail(PP.fd(form).email.trim(), { redirectTo: SITE + '#/reset' });
    if (error) throw new Error(error.message);
    PP.toast('If this email is registered, a reset link is on its way.', 'ok'); PP.go('/login');
  };

  PP.route('/reset', async () => {
    if (!PP.S.user) return PP.empty('⏳', 'Link expired', 'Please request a new reset link.', html`<a class="btn" href="#/forgot">Request new link</a>`);
    return html`<div class="wrap page" style="max-width:460px"><div class="card"><h1>Choose a new password</h1>
      <form data-form="reset"><div class="field"><label for="np">New password (min 6 characters)</label><input id="np" name="password" type="password" required minlength="6" autocomplete="new-password"></div>
      <button class="btn block" type="submit">Save password</button></form></div></div>`;
  }, { name: 'account' });
  PP.F.reset = async (form) => {
    const { error } = await PP.sb.auth.updateUser({ password: PP.fd(form).password });
    if (error) throw new Error(error.message);
    PP.toast('Password updated', 'ok'); PP.go('/account');
  };

  PP.route('/account', async () => {
    const addrs = await PP.q(PP.sb.from('addresses').select('*').order('created_at', { ascending: false }));
    PP.v.addrs = addrs; const p = PP.S.profile || {};
    const links = [['#/orders', 'My orders', 'Track and review your orders'], ['#/affiliate', 'Affiliate programme', 'Earn commission with your link'], ['#/distributor', 'Distributor', 'Wholesale prices for resellers']];
    if (PP.isAdmin()) links.push(['#/admin', 'Admin dashboard', 'Manage the store']);
    return html`<div class="wrap page"><h1>My account</h1>
      <div class="two"><div>
        <div class="card mb"><h3>Profile</h3>
          <form data-form="profile">
            <div class="grid2">
              <div class="field"><label for="pn">Full name</label><input id="pn" name="full_name" required value="${p.full_name || ''}"></div>
              <div class="field"><label for="pm">Mobile</label><input id="pm" name="phone" inputmode="tel" value="${p.phone || ''}"></div>
            </div>
            <div class="small muted">Email: ${PP.S.user.email}</div>
            <button class="btn sm mt" type="submit">Save profile</button>
          </form></div>
        <div class="card"><div class="row between"><h3 style="margin:0">Addresses</h3><button class="btn sm" data-act="addrNew" data-from="account">+ Add address</button></div>
          ${addrs.length ? addrs.map((a) => html`<div class="line"><div class="grow">
            <b>${a.label}</b> ${a.is_default ? html`<span class="pill ok">Default</span>` : ''}
            <div>${a.name} &middot; ${a.phone}</div>
            <div class="small muted">${a.line1}${a.line2 ? ', ' + a.line2 : ''}, ${a.city}, ${a.state} - ${a.pincode}</div>
            <div class="row mt" style="gap:6px">
              <button class="btn sm ghost" data-act="addrEdit" data-id="${a.id}">Edit</button>
              ${a.is_default ? '' : html`<button class="btn sm ghost" data-act="addrDefault" data-id="${a.id}">Make default</button>`}
              <button class="btn sm danger" data-act="addrDel" data-id="${a.id}">Delete</button>
            </div></div></div>`) : html`<p class="muted mt">No addresses yet.</p>`}
        </div>
      </div><div>
        <div class="card mb">${links.map(([h, t, s]) => html`<a href="${h}" class="line" style="color:inherit;display:block"><b>${t}</b><div class="small muted">${s}</div></a>`)}</div>
        <button class="btn ghost block" data-act="logout">Log out</button>
      </div></div></div>`;
  }, { name: 'account', auth: true });

  PP.F.profile = async (form) => {
    const f = PP.fd(form);
    await PP.q(PP.sb.from('profiles').update({ full_name: f.full_name.trim(), phone: clean(f.phone) }).eq('id', PP.S.user.id));
    await PP.loadUser(); PP.toast('Profile saved', 'ok');
  };

  /* addresses */
  function openAddr(a, from) {
    a = a || {}; const pr = PP.S.profile || {};
    PP.modal(html`<div class="row between"><h2 style="margin:0">${a.id ? 'Edit address' : 'New address'}</h2><button class="btn sm ghost" data-act="close" aria-label="Close">&#10005;</button></div>
      <form class="mt" data-form="addr" data-id="${a.id || ''}" data-from="${from || 'account'}">
        <div class="grid2">
          <div class="field"><label>Label</label><input name="label" value="${a.label || 'Home'}"></div>
          <div class="field"><label>Full name</label><input name="name" required value="${a.name || pr.full_name || ''}"></div>
          <div class="field"><label>Mobile</label><input name="phone" required inputmode="tel" value="${a.phone || pr.phone || ''}"></div>
          <div class="field"><label>Pincode</label><input name="pincode" required inputmode="numeric" pattern="[0-9]{6}" value="${a.pincode || ''}"></div>
        </div>
        <div class="field"><label>Address line 1</label><input name="line1" required value="${a.line1 || ''}"></div>
        <div class="field"><label>Address line 2 (optional)</label><input name="line2" value="${a.line2 || ''}"></div>
        <div class="grid2">
          <div class="field"><label>City</label><input name="city" required value="${a.city || ''}"></div>
          <div class="field"><label>State</label><input name="state" required value="${a.state || ''}"></div>
        </div>
        <label class="check"><input type="checkbox" name="is_default" ${a.is_default || !(PP.v.addrs || []).length ? 'checked' : ''}> Make this my default address</label>
        <button class="btn block mt" type="submit">Save address</button>
      </form>`);
  }
  PP.A.addrNew = (el) => openAddr(null, el.dataset.from);
  PP.A.addrEdit = (el) => openAddr((PP.v.addrs || []).find((x) => x.id === el.dataset.id), 'account');
  PP.F.addr = async (form) => {
    const f = PP.fd(form), id = form.dataset.id;
    const row = { label: f.label.trim() || 'Home', name: f.name.trim(), phone: clean(f.phone), pincode: f.pincode.trim(), line1: f.line1.trim(), line2: (f.line2 || '').trim(), city: f.city.trim(), state: f.state.trim(), is_default: !!f.is_default };
    if (!/^[0-9]{6}$/.test(row.pincode)) throw new Error('Pincode must be 6 digits');
    if (row.is_default) await PP.q(PP.sb.from('addresses').update({ is_default: false }).eq('user_id', PP.S.user.id));
    let saved;
    if (id) saved = await PP.q(PP.sb.from('addresses').update(row).eq('id', id).select().single());
    else saved = await PP.q(PP.sb.from('addresses').insert({ ...row, user_id: PP.S.user.id }).select().single());
    PP.v.selAddr = saved.id; PP.closeModal(); PP.toast('Address saved', 'ok');
    PP.render();
  };
  PP.A.addrDefault = async (el) => {
    await PP.q(PP.sb.from('addresses').update({ is_default: false }).eq('user_id', PP.S.user.id));
    await PP.q(PP.sb.from('addresses').update({ is_default: true }).eq('id', el.dataset.id));
    PP.toast('Default address updated', 'ok'); PP.render();
  };
  PP.A.addrDel = async (el) => {
    if (!PP.confirm('Delete this address?')) return;
    await PP.q(PP.sb.from('addresses').delete().eq('id', el.dataset.id));
    PP.toast('Address deleted', 'ok'); PP.render();
  };
  PP.A.logout = async () => {
    await PP.sb.auth.signOut(); PP.S.user = null; PP.S.profile = null; PP.S.aff = null; PP.S.dist = null;
    PP.refreshChrome(); PP.toast('Logged out', 'ok'); PP.go('/');
  };
})();
