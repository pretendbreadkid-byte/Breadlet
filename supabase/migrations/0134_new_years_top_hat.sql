-- The New Years Top Hat: a Breadlet sold straight off Ted's shelf for 1000 Tokens until the end of
-- January 2, 2027 (US Central) (lib/limited-shop.ts, app/api/shop). Unique, one per player: the
-- existing buy_shop_blook (migration 0083) remembers the purchase in stats.shopBought.

insert into public.blooks (name, rarity, artwork_key)
values ('New Years Top Hat', 'Unique', 'new-years-top-hat.svg')
on conflict (name) do update set rarity = excluded.rarity, artwork_key = excluded.artwork_key;

notify pgrst, 'reload schema';
