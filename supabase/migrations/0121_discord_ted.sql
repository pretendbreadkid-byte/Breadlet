-- Discord Ted: a Unique Breadlet from the promo code DISCORD_TED35 (app/api/promo/route.ts), one per
-- account. It can't be sold, traded or listed on the Bazaar (isUniqueBreadlet in lib/gameplay-catalog.ts).
insert into public.blooks (name, rarity, artwork_key) values
  ('Discord Ted', 'Unique', 'breadlets/other/discord-ted.svg')
on conflict (name) do update set rarity = excluded.rarity, artwork_key = excluded.artwork_key;

notify pgrst, 'reload schema';
