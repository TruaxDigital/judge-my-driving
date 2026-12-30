import { createClientFromRequest } from 'npm:@base44/sdk@0.8.23';

// Public scorecard, only for drivers whose owner turned it on. Comments that
// moderation flagged and exact locations are never returned.
Deno.serve(async (req) => {
  try {
    const db = createClientFromRequest(req).asServiceRole.entities;
    const { code } = await req.json();
    const [sticker] = code ? await db.Sticker.filter({ unique_code: String(code).toUpperCase() }) : [];
    if (!sticker?.public_scorecard) return Response.json({ sticker: null });

    const [feedback, cards] = await Promise.all([
      db.Feedback.filter({ sticker_id: sticker.id, is_flagged: false }, '-created_date', 5),
      db.SocialCard.filter({ driver_id: sticker.id }),
    ]);
    return Response.json({
      sticker: {
        driver_label: sticker.driver_label,
        home_state: sticker.home_state,
        average_rating: sticker.average_rating,
        feedback_count: sticker.feedback_count,
      },
      feedback: feedback.map((f) => ({ id: f.id, rating: f.rating, comment: f.comment })),
      cards: cards.map((c) => ({ id: c.id, card_type: c.card_type, image_url: c.image_url, share_text: c.share_text })),
    });
  } catch (error) {
    console.error('getPublicProfile error:', error);
    return Response.json({ error: 'Could not load this profile.' }, { status: 500 });
  }
});
