/**
 * The page Payload's Live Preview loads beside the campaign editor (`GET …/:id/live`). Payload posts
 * the editor's unsaved values to it on every change; the page asks the preview endpoint to render
 * them, in the editor's language, and shows the email with its subject and preview line. It reads
 * nothing from the parent window except those messages, and only from its own origin.
 */
export function livePreviewPage(): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Campaign preview</title>
<style>
  html, body { margin: 0; height: 100%; background: #f4f4f5; font: 14px/1.4 system-ui, -apple-system, Segoe UI, sans-serif; color: #18181b; }
  body { display: flex; flex-direction: column; }
  header { padding: 12px 16px; background: #fff; border-bottom: 1px solid #e4e4e7; }
  #subject { font-weight: 600; font-size: 15px; }
  #preheader { color: #71717a; margin-top: 2px; }
  #meta { color: #a1a1aa; font-size: 12px; margin-top: 4px; }
  #error { display: none; padding: 10px 16px; background: #fef2f2; color: #991b1b; border-bottom: 1px solid #fecaca; }
  iframe { flex: 1; width: 100%; border: 0; background: #fff; }
</style>
</head>
<body>
<header>
  <div id="subject">Waiting for the editor…</div>
  <div id="preheader"></div>
  <div id="meta"></div>
</header>
<div id="error"></div>
<iframe id="email" sandbox="" title="Email"></iframe>
<script>
(function () {
  var endpoint = location.pathname.replace(/\\/live\\/?$/, '/preview');
  var latest = null, timer = null, seq = 0;
  var $ = function (id) { return document.getElementById(id); };

  function render() {
    var message = latest, mine = ++seq, data = message.data || {};
    fetch(endpoint, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        draft: { subject: data.subject, previewText: data.previewText, body: data.body, template: data.template },
        htmlOnly: true,
        locale: message.locale
      })
    }).then(function (res) {
      return res.json().then(function (json) { return { ok: res.ok, json: json }; });
    }).then(function (result) {
      if (mine !== seq) return;
      if (!result.ok) throw new Error(result.json.message || 'Preview failed');
      $('error').style.display = 'none';
      $('subject').textContent = result.json.subject || '(no subject)';
      $('preheader').textContent = result.json.preheader || '';
      $('meta').textContent = (result.json.locale ? 'Language: ' + result.json.locale + ' · ' : '') + 'as a sample subscriber · not saved yet';
      $('email').srcdoc = result.json.html;
    }).catch(function (error) {
      if (mine !== seq) return;
      $('error').textContent = error.message;
      $('error').style.display = 'block';
    });
  }

  window.addEventListener('message', function (event) {
    if (event.origin !== location.origin) return;
    var message = event.data;
    if (!message || typeof message !== 'object' || message.type !== 'payload-live-preview' || !message.data) return;
    latest = message;
    clearTimeout(timer);
    timer = setTimeout(render, 350);
  });

  var ready = { type: 'payload-live-preview', ready: true };
  if (window.parent && window.parent !== window) window.parent.postMessage(ready, location.origin);
  if (window.opener) window.opener.postMessage(ready, location.origin);
})();
</script>
</body>
</html>`
}
