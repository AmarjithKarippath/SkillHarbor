// Everything is a static asset, except:
// - /mcp: the SkillHarbor MCP server (worker/mcp.js).
// - googleXXXX.html: Google Search Console verification files, served at their exact address
//   with a 200. Static assets would redirect "/name.html" to "/name", which verification rejects.
import { handleMcp } from "./mcp.js";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/mcp" || url.pathname === "/mcp/") return handleMcp(request, env);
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
