// Email links from Supabase (invite, password reset, email confirm) land on the home page.
// Send them to the right page, keeping the secure part of the link (after #).
(function () {
  const h = location.hash;
  if (!/access_token=|error_description=/.test(h)) return;
  if (/type=(invite|recovery)/.test(h)) location.replace('/reset-password' + h);
  else location.replace('/login' + h);
})();
