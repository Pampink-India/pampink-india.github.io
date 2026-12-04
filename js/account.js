/* PAMPINK accounts: login, register, forgot/reset password, profile, addresses */
(function () {
  const PP = window.PP, html = PP.html;
  const SITE = 'https://pampink-india.github.io/';
  const clean = (s) => String(s || '').replace(/\s|\+91/g, '');

  // Phone OTP login. New numbers create an account automatically.
  let otpPhone = null; // the +91 number waiting for its code (kept only while the page is open)
  const otpError = (e) => {
    const m = String((e && e.message) || '');
    if (/phone|sms|provider|unsupported/i.test(m)) return 'OTP login is not switched on yet. The store owner needs to enable Phone sign-in in Supabase.';
    if (/rate|too many|seconds/i.test(m)) return 'Please wait a minute before asking for another code.';
    return m || 'Could not send the code. Please try again.';
  };
  PP.route('/login', async () => {
    if (PP.S.user) { PP.go('/account'); return null; }
    const step = otpPhone
      ? html`<form data-form="otpVerify">
          <p class="small muted">We sent a 6-digit code by SMS to <b>${otpPhone}</b>.</p>
          <div class="field"><label for="oc">Enter the 6-digit code</label><input id="oc" name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" required style="letter-spacing:.3em;font-size:1.2rem;text-align:center"></div>
          <button class="btn block" type="submit">Verify and continue</button>
          <p class="small center mt"><button class="linkbtn" type="button" data-act="otpReset">Change number or resend code</button></p>
        </form>`
      : html`<form data-form="otpSend">
          <div class="field"><label for="on">Your name (only for a new account)</label><input id="on" name="full_name" autocomplete="name"></div>
          <div class="field"><label for="op">Mobile number</label>
            <div class="row" style="flex-wrap:nowrap"><span class="pill" style="min-height:48px;padding:0 14px">+91</span><input id="op" name="phone" inputmode="tel" autocomplete="tel-national" placeholder="10-digit mobile" required></div></div>
          <button class="btn block" type="submit">Send OTP</button>
        </form>`;
    return html`<div class="wrap page" style="max-width:460px"><div class="card">
      <span class="eyebrow">Login</span>
      <h1 class="mt">Log in with mobile</h1><p class="muted small">We will send a one-time code by SMS. No password needed.</p>
      ${step}
      <details class="mt"><summary class="small"><b>Log in with email instead</b></summary>
        <form data-form="login" class="mt">
          <div class="field"><label for="le">Email</label><input id="le" name="email" type="email" required autocomplete="email"></div>
          <div class="field"><label for="lp">Password</label><input id="lp" name="password" type="password" required autocomplete="current-password"></div>
          <button class="btn ghost block" type="submit">Log in with email</button>
        </form>
        <p class="small center mt"><a href="#/forgot">Forgot password?</a></p>
      </details>
    </div></div>`;
  }, { name: 'account' });
  PP.F.otpSend = async (form) => {
    const f = PP.fd(form), d = clean(f.phone);
    if (!/^[6-9][0-9]{9}$/.test(d)) throw new Error('Enter a valid 10-digit Indian mobile number');
    const { error } = await PP.sb.auth.signInWithOtp({ phone: '+91' + d, options: { shouldCreateUser: true, data: { full_name: String(f.full_name || '').trim(), phone: d } } });
    if (error) throw new Error(otpError(error));
    otpPhone = '+91' + d; PP.toast('Code sent by SMS', 'ok'); PP.render();
  };
  PP.F.otpVerify = async (form) => {
    const f = PP.fd(form), token = String(f.code || '').replace(/\D/g, '');
    if (token.length !== 6) throw new Error('Enter the 6-digit code');
    const { error } = await PP.sb.auth.verifyOtp({ phone: otpPhone, token, type: 'sms' });
    if (error) throw new Error('That code is wrong or has expired. Try again or resend.');
    otpPhone = null; await PP.loadUser(); PP.toast('Welcome to PAMPINK!', 'ok');
    const next = PP.ls.get('pp_next', null); PP.ls.del('pp_next'); PP.go(next || '/account');
  };
  PP.A.otpReset = async () => { otpPhone = null; PP.render(); };
  PP.F.login = async (form) => {
    const f = PP.fd(form);
    const { error } = await PP.sb.auth.signInWithPassword({ email: f.email.trim(), password: f.password });
    if (error) throw new Error(error.message === 'Invalid login credentials' ? 'Email or password is wrong' : error.message);
    await PP.loadUser(); PP.toast('Welcome back!', 'ok');
    const next = PP.ls.get('pp_next', null); PP.ls.del('pp_next'); PP.go(next || '/account');
  };

  // One sign-in screen for new and returning customers: the OTP login creates the account.
  PP.route('/register', async () => { PP.go('/login'); return null; }, { name: 'account' });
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
