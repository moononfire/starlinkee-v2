// Worker entry: the OpenNext app plus the daily job that vercel.json ran as a cron.
import app from "./.open-next/worker.js";

export default {
  fetch: app.fetch,
  async scheduled(_event, env, ctx) {
    const request = new Request("https://app.starlinkee.com/api/cron/expire-subscriptions", {
      headers: { authorization: `Bearer ${env.CRON_SECRET}` },
    });
    const response = await app.fetch(request, env, ctx);
    if (!response.ok) throw new Error(`expire-subscriptions failed: ${response.status}`);
  },
};
