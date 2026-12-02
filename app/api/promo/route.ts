import { NextResponse } from "next/server";
import { createClient } from "../../../lib/supabase/server";
import { createAdminClient } from "../../../lib/supabase/admin";
import { DISCORD_TED } from "../../../lib/gameplay-catalog";

// Beta access code for Breadlet Explore; unlocks the Explore tab for the account.
const EXPLORE_BETA_CODE = "breadletislands32";
// BAD: 500 tokens, once per account (migration 0092).
const BAD_CODE = "bad";
// DISCORD_TED35: the Discord Ted Breadlet (Unique, can't be sold or traded), once per account
// (migration 0121). It's shared in the Breadlet Discord.
const DISCORD_CODE = "discord_ted35";

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const code = String(body.code || "").trim();

    if (code !== "Breadlet2.0" && code.toLowerCase() !== EXPLORE_BETA_CODE && code.toLowerCase() !== BAD_CODE && code.toLowerCase() !== DISCORD_CODE) {
      return NextResponse.json(
        { error: "That promo code is not active." },
        { status: 400 },
      );
    }

    const client = await createClient();

    if (!client) {
      return NextResponse.json(
        { error: "Supabase is not configured." },
        { status: 503 },
      );
    }

    const {
      data: { user },
    } = await client.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: "You must be logged in." },
        { status: 401 },
      );
    }

    const admin = createAdminClient();

    if (!admin) {
      return NextResponse.json(
        { error: "Promo redemption is not configured." },
        { status: 503 },
      );
    }

    if (code.toLowerCase() === EXPLORE_BETA_CODE) {
      const { data: profile } = await admin.from("profiles").select("stats").eq("id", user.id).maybeSingle();
      if (!profile) return NextResponse.json({ error: "Player not found." }, { status: 404 });
      const { error: unlockError } = await admin.from("profiles").update({ stats: { ...(profile.stats || {}), exploreBeta: true } }).eq("id", user.id);
      if (unlockError) return NextResponse.json({ error: unlockError.message }, { status: 500 });
      return NextResponse.json({ ok: true, unlocked: "explore" });
    }

    if (code.toLowerCase() === DISCORD_CODE) {
      const { data: blook } = await admin.from("blooks").select("id").eq("name", DISCORD_TED).maybeSingle();
      if (!blook) return NextResponse.json({ error: "This code isn't switched on yet." }, { status: 409 });
      // One row per player and Breadlet, so a second try (or two at once) can't give another.
      const { error: giveError } = await admin.from("inventory").insert({ profile_id: user.id, blook_id: blook.id, quantity: 1, shiny: false });
      if (giveError?.code === "23505") return NextResponse.json({ error: `You already have ${DISCORD_TED}.` }, { status: 409 });
      if (giveError) return NextResponse.json({ error: giveError.message }, { status: 500 });
      return NextResponse.json({ ok: true, blook: DISCORD_TED });
    }

    if (code.toLowerCase() === BAD_CODE) {
      const { error: badError } = await admin.rpc("secure_bad_promo", { p_profile_id: user.id });
      if (badError) return NextResponse.json({ error: badError.code === "PGRST202" ? "This code isn't switched on yet." : badError.message }, { status: 409 });
      return NextResponse.json({ ok: true, amount: 500 });
    }

    const { error } = await admin.rpc("secure_builtin_promo", { p_profile_id: user.id });
    if (error) return NextResponse.json({ error: error.code === "PGRST202" ? "Apply migration 0015_secure_gameplay.sql to enable protected promo rewards." : error.message }, { status: 409 });

    return NextResponse.json({
      ok: true,
      amount: 1000,
    });
  } catch {
    return NextResponse.json(
      { error: "Promo redemption failed." },
      { status: 500 },
    );
  }
}
