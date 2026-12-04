/* PAMPINK startup: connect to the database, load the user, draw the first page, register the offline support */
(async function () {
  const PP = window.PP;
  PP.captureRef();

  if (!PP.configured()) {
    PP.$('#app').innerHTML = PP.empty('🌸', 'Store is being set up', 'The online shop will open here very soon.').s;
    PP.refreshChrome();
  } else {
    try {
      PP.initClient();
      await PP.loadSettings();
      await PP.loadUser();
      PP.sb.auth.onAuthStateChange(async (event) => {
        if (event === 'SIGNED_OUT') { PP.S.user = null; PP.S.profile = null; PP.S.aff = null; PP.S.dist = null; PP.refreshChrome(); }
        if (event === 'SIGNED_IN' || event === 'USER_UPDATED') await PP.loadUser();
      });
      // remember which affiliate referred this visit (counted once per visit)
      const ref = PP.getRef();
      if (ref && /[?&]ref=/.test(location.search + location.hash) && !PP.ls.get('pp_visit_counted_' + ref, 0)) {
        PP.ls.set('pp_visit_counted_' + ref, 1);
        PP.sb.rpc('record_referral_visit', { p_code: ref }).then(() => {}, () => {});
      }
    } catch (e) {
      console.error(e);
      PP.$('#app').innerHTML = PP.empty('⚠️', 'Could not connect', 'Please check your internet connection and refresh the page.', PP.raw('<button class="btn" data-act="reload">Try again</button>')).s;
    }
  }

  PP.renderFooter();
  PP.render();
  PP.refreshChrome();

  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
})();
