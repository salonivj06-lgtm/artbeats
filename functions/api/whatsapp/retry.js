import { authorized, json } from "../../../src/inbox.js";
import { phoneInquiriesConfigured, retryPhoneAlerts } from "../../../src/phone-inquiries.js";

export async function onRequestPost({ request, env }) {
  if (!phoneInquiriesConfigured(env) || !env.PHONE_ALERT_RETRY_TOKEN) {
    return json({ error: "Phone alert retries are unavailable." }, 503);
  }
  if (!await authorized(request, env.PHONE_ALERT_RETRY_TOKEN)) return json({ error: "Unauthorized." }, 401);
  const attempts = await retryPhoneAlerts(env);
  const failed = attempts.filter((result) => result.status === "rejected").length;
  return json({ attempted: attempts.length, failed }, failed ? 503 : 200);
}
