const messageSid = /^(?:SM|MM)[a-f0-9]{32}$/i;
const phone = /^whatsapp:\+[1-9]\d{6,14}$/;

export function phoneInquiriesConfigured(env) {
  return env.STUDIO_DB && /^AC[a-f0-9]{32}$/i.test(env.TWILIO_ACCOUNT_SID || "") &&
    /^HX[a-f0-9]{32}$/i.test(env.TWILIO_INQUIRY_TEMPLATE || "") &&
    phone.test(env.TWILIO_WHATSAPP_FROM || "") && phone.test(env.STUDIO_WHATSAPP_TO || "") &&
    env.TWILIO_WHATSAPP_FROM !== env.STUDIO_WHATSAPP_TO &&
    env.TWILIO_AUTH_TOKEN && env.RESEND_API_KEY && env.STUDIO_REPLY_FROM;
}

export async function alertStudio(env, id) {
  const db = env.STUDIO_DB;
  const inquiry = await db.prepare(`
    SELECT kind, subject, message, details FROM inquiries
    WHERE id = ? AND json_extract(details, '$.phoneAlertQueued') = 1
  `).bind(id).first();
  if (!inquiry) return;
  await db.prepare("INSERT OR IGNORE INTO inquiry_phone_alerts (inquiry_id) VALUES (?)").bind(id).run();
  const lease = Math.floor(Date.now() / 1000) + 60;
  const claim = await db.prepare(`
    UPDATE inquiry_phone_alerts SET retry_after = ?
    WHERE inquiry_id = ? AND message_sid IS NULL AND retry_after < unixepoch()
  `).bind(lease, id).run();
  if (!claim.meta.changes) return;

  const details = JSON.parse(inquiry.details);
  const type = details.faq ? "FAQ" : inquiry.kind[0].toUpperCase() + inquiry.kind.slice(1);
  const excerpt = [details.faq ? "" : inquiry.subject, inquiry.message].filter(Boolean).join(" — ")
    .replace(/\s+/g, " ").trim();
  const instructions = details.faq && details.publishFaq === true
    ? "Your reply will be emailed and published in the FAQ. Start with PRIVATE: to email it only."
    : "Your reply will be emailed privately.";
  const form = new URLSearchParams({
    From: env.TWILIO_WHATSAPP_FROM,
    To: env.STUDIO_WHATSAPP_TO,
    ContentSid: env.TWILIO_INQUIRY_TEMPLATE,
    ContentVariables: JSON.stringify({
      1: type,
      2: excerpt.length > 670 ? excerpt.slice(0, 667) + "…" : excerpt,
      3: instructions,
    }),
  });
  const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${env.TWILIO_ACCOUNT_SID}/Messages.json`, {
    method: "POST",
    headers: { authorization: "Basic " + btoa(env.TWILIO_ACCOUNT_SID + ":" + env.TWILIO_AUTH_TOKEN) },
    body: form,
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error("WhatsApp alert rejected (" + response.status + ")");
  const { sid } = await response.json();
  if (!messageSid.test(sid)) throw new Error("WhatsApp alert response had no message SID.");
  await db.prepare("UPDATE inquiry_phone_alerts SET message_sid = ? WHERE inquiry_id = ? AND retry_after = ?")
    .bind(sid, id, lease).run();
}

export async function retryPhoneAlerts(env) {
  const { results } = await env.STUDIO_DB.prepare(`
    SELECT i.id FROM inquiries AS i LEFT JOIN inquiry_phone_alerts AS a ON a.inquiry_id = i.id
    WHERE json_extract(i.details, '$.phoneAlertQueued') = 1 AND a.message_sid IS NULL
      AND coalesce(a.retry_after, 0) < unixepoch()
    ORDER BY coalesce(a.retry_after, 0), i.created_at LIMIT 5
  `).bind().all();
  return Promise.allSettled(results.map(({ id }) => alertStudio(env, id)));
}

export async function forwardStudioReply(env, form) {
  const replySid = form.get("MessageSid");
  const alertSid = form.get("OriginalRepliedMessageSid");
  const raw = form.get("Body")?.trim() || "";
  if (!messageSid.test(replySid || "") || !messageSid.test(alertSid || "") || !raw || raw.length > 4096) return false;
  const answer = raw.replace(/^private:\s*/i, "");
  if (!answer) return false;

  const db = env.STUDIO_DB;
  const inquiry = await db.prepare(`
    SELECT i.id, i.email, i.details, r.completed_at
    FROM inquiry_phone_alerts AS a JOIN inquiries AS i ON i.id = a.inquiry_id
    LEFT JOIN inquiry_phone_replies AS r ON r.message_sid = ?
    WHERE a.message_sid = ?
  `).bind(replySid, alertSid).first();
  if (!inquiry) return false;
  if (inquiry.completed_at) return true;

  await db.prepare("INSERT OR IGNORE INTO inquiry_phone_replies (message_sid, inquiry_id) VALUES (?, ?)")
    .bind(replySid, inquiry.id).run();
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      authorization: "Bearer " + env.RESEND_API_KEY,
      "content-type": "application/json",
      "idempotency-key": "artbeats/whatsapp/" + replySid,
    },
    body: JSON.stringify({
      from: env.STUDIO_REPLY_FROM,
      to: [inquiry.email],
      subject: "A reply from Art Beats by Saloni",
      text: answer,
      ...(env.STUDIO_REPLY_TO ? { reply_to: env.STUDIO_REPLY_TO } : {}),
    }),
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error("Email reply rejected (" + response.status + ")");

  const details = JSON.parse(inquiry.details);
  const completion = db.prepare(`
    UPDATE inquiry_phone_replies SET completed_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
    WHERE message_sid = ? AND completed_at IS NULL
  `).bind(replySid);
  if (details.faq && details.publishFaq === true && !/^private:/i.test(raw)) {
    await db.batch([
      db.prepare(`
        UPDATE inquiries SET details = json_set(details, '$.publicQuestion', message, '$.publicAnswer', ?)
        WHERE id = ? AND json_extract(details, '$.publishFaq') = 1
          AND EXISTS (SELECT 1 FROM inquiry_phone_replies WHERE message_sid = ? AND completed_at IS NULL)
      `).bind(answer, inquiry.id, replySid),
      completion,
    ]);
  } else {
    await completion.run();
  }
  return true;
}
