// Serves Google Search Console verification files (googleXXXX.html) at their exact
// address with a 200. Static assets would redirect "/name.html" to "/name", which
// verification does not accept. Every other request is a plain static asset.
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const m = url.pathname.match(/^\/(google[0-9a-f]+)\.html$/);
    if (m) {
      const file = await env.ASSETS.fetch(new Request(new URL(`/${m[1]}`, url)));
      if (file.status === 200) {
        return new Response(await file.text(), { headers: { "content-type": "text/html; charset=utf-8" } });
      }
    }
    return env.ASSETS.fetch(request);
  },
};
