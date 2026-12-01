import { DurableObject } from "cloudflare:workers";

// Guarda cuántas visitas llegan desde cada ciudad. No se guardan IPs.
export class Counter extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(
      "CREATE TABLE IF NOT EXISTS visits(country TEXT, city TEXT, count INTEGER, PRIMARY KEY(country, city))"
    );
  }
  async hit(country, city) {
    this.sql.exec(
      "INSERT INTO visits(country, city, count) VALUES(?, ?, 1) ON CONFLICT(country, city) DO UPDATE SET count = count + 1",
      country,
      city
    );
  }
  async stats() {
    const cities = this.sql.exec("SELECT city, country, count FROM visits ORDER BY count DESC").toArray();
    const total = cities.reduce((n, c) => n + c.count, 0);
    return { total, cities };
  }
}

const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp/i;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const stub = env.COUNTER.get(env.COUNTER.idFromName("global"));

    if (url.pathname === "/api/visit" && request.method === "POST") {
      if (!BOT.test(request.headers.get("user-agent") || "")) {
        const cf = request.cf || {};
        await stub.hit(cf.country || "", cf.city || "Desconocida");
      }
      return new Response("ok");
    }

    if (url.pathname === "/api/stats") {
      return new Response(JSON.stringify(await stub.stats()), {
        headers: { "content-type": "application/json", "cache-control": "no-store" },
      });
    }

    return env.ASSETS.fetch(request);
  },
};
