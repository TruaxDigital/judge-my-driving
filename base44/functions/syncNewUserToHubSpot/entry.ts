import { createClientFromRequest } from 'npm:@base44/sdk@0.8.21';

// Only other backend functions may call this one. The key is derived from a
// secret both sides already hold, so there is nothing extra to configure.
async function internalKey() {
  const bytes = new TextEncoder().encode(`jmd-internal:${Deno.env.get('STRIPE_SECRET_KEY')}`);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

// Triggered by entity automation on User create
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const payload = await req.json();

    const { event, data } = payload;

    // Only handle new user creation
    if (event?.type !== 'create') {
      return Response.json({ skipped: true });
    }

    // The payload only says which account to look at. The details come from us.
    const userId = data?.id || event?.entity_id;
    const [user] = userId ? await base44.asServiceRole.entities.User.filter({ id: userId }) : [];
    if (!user?.email) {
      console.log('No email on new user, skipping HubSpot sync');
      return Response.json({ skipped: true });
    }

    console.log(`Syncing new user to HubSpot: ${user.email}`);

    await base44.asServiceRole.functions.invoke('syncToHubSpot', { internal_key: await internalKey(),
      email: user.email,
      full_name: user.full_name || '',
      plan_tier: user.plan_tier || null,
      total_stickers: 0,
    });

    return Response.json({ success: true });
  } catch (err) {
    console.error('syncNewUserToHubSpot error:', err.message);
    return Response.json({ error: err.message }, { status: 500 });
  }
});