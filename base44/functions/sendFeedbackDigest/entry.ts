import { createClientFromRequest } from 'npm:@base44/sdk@0.8.23';

// Daily and weekly feedback summaries for owners who turned instant alerts off
// in Settings. Runs from the "Daily Feedback Digest" workflow every morning.
// Weekly summaries go out on Mondays.

const DAY_MS = 24 * 60 * 60 * 1000;

const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (c) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
));

function digestHtml(items, stickers, period) {
  const average = items.reduce((sum, f) => sum + f.rating, 0) / items.length;
  const concerns = items.filter((f) => f.safety_flag).length;
  const rows = items.slice(0, 20).map((f) => {
    const label = stickers.get(f.sticker_id)?.driver_label || f.sticker_code || 'Your vehicle';
    return `<tr><td style="padding:12px 0;border-top:1px solid #e5e5e5;">
      <strong>${escapeHtml(label)}</strong>, ${f.rating} out of 5${f.safety_flag ? ', <span style="color:#b91c1c;">safety concern</span>' : ''}
      ${f.comment ? `<br>${escapeHtml(f.comment)}` : ''}
    </td></tr>`;
  }).join('');
  return `<div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px;color:#2b2b2b;line-height:1.5;">
    <h1 style="font-size:22px;margin:0 0 12px;">${items.length} new rating${items.length === 1 ? '' : 's'} ${period === 'weekly' ? 'this week' : 'since yesterday'}</h1>
    <p>Average: ${average.toFixed(1)} out of 5.${concerns ? ` Safety concerns: ${concerns}.` : ''}</p>
    <table style="width:100%;border-collapse:collapse;">${rows}</table>
    <p style="margin-top:24px;"><a href="https://app.judgemydriving.com/Dashboard" style="background:#ffd500;color:#2b2b2b;font-weight:bold;padding:12px 24px;border-radius:6px;text-decoration:none;display:inline-block;">See all ratings</a></p>
    <p style="color:#6b7280;font-size:13px;">Change how often you hear from us in Settings.</p>
  </div>`;
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    // Scheduled runs carry no user. A signed-in caller must be an admin.
    const caller = await base44.auth.me().catch(() => null);
    if (caller && caller.role !== 'admin') return Response.json({ error: 'Forbidden' }, { status: 403 });

    const db = base44.asServiceRole.entities;
    const now = Date.now();
    const periods = [['daily', DAY_MS]];
    if (new Date(now).getUTCDay() === 1) periods.push(['weekly', 7 * DAY_MS]);

    let sent = 0;
    for (const [period, span] of periods) {
      const users = await db.User.filter({ notification_pref: period });
      for (const user of users) {
        // One email per period, even if the job runs twice.
        const last = user.last_digest_at ? new Date(user.last_digest_at).getTime() : 0;
        if (now - last < span / 2) continue;
        try {
          const owned = await db.Sticker.filter({ owner_id: user.id });
          const stickers = new Map(owned.map((s) => [s.id, s]));
          const since = now - span;
          const lists = await Promise.all(owned.map((s) => db.Feedback.filter({ sticker_id: s.id }, '-created_date', 50)));
          const items = lists.flat().filter((f) => !f.is_flagged && new Date(f.created_date).getTime() >= since);
          if (items.length === 0) continue;
          await db.User.update(user.id, { last_digest_at: new Date(now).toISOString() });
          await base44.asServiceRole.integrations.Core.SendEmail({
            to: user.email,
            subject: `${items.length} new driving rating${items.length === 1 ? '' : 's'}`,
            body: digestHtml(items, stickers, period),
          });
          sent += 1;
        } catch (err) {
          console.error(`Digest failed for user ${user.id}:`, err.message);
        }
      }
    }
    return Response.json({ success: true, sent });
  } catch (err) {
    console.error('sendFeedbackDigest error:', err);
    return Response.json({ error: 'Digest failed' }, { status: 500 });
  }
});
