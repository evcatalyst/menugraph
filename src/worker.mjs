import chatApi from "../docs/chat-utils.js";
import { handleChat, handleSnapshot } from "./chat-server.mjs";

function noindex(response) {
  const headers = new Headers(response.headers);
  headers.set("x-robots-tag", "noindex, nofollow");
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    try {
      if (url.pathname === "/robots.txt" && request.method === "GET") {
        return noindex(
          new Response("User-agent: *\nDisallow: /\n", {
            headers: { "content-type": "text/plain; charset=utf-8" },
          })
        );
      }
      if (url.pathname === "/api/chat") {
        return noindex(await handleChat(request, env, chatApi));
      }
      if (request.method === "GET" && url.pathname.startsWith("/data/")) {
        const snapshot = await handleSnapshot(request, env);
        if (snapshot) return noindex(snapshot);
      }
      if (!env.ASSETS) return noindex(new Response("Not found", { status: 404 }));
      return noindex(await env.ASSETS.fetch(request));
    } catch (error) {
      return noindex(Response.json({ error: error.message || "Unexpected worker error" }, { status: 500 }));
    }
  },
};
