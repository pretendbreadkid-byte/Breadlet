-- Winter Bag: Snowman (Uncommon) and Snow Globe (Rare), and the Present's new art.
insert into public.blooks (name, rarity, artwork_key) values
  ('Snowman', 'Uncommon', 'breadlets/winter-bag/snowman.webp'),
  ('Snow Globe', 'Rare', 'breadlets/winter-bag/snow-globe.webp')
on conflict (name) do update set rarity = excluded.rarity, artwork_key = excluded.artwork_key;

update public.blooks set artwork_key = 'breadlets/winter-bag/present-2.svg' where name = 'Present';

notify pgrst, 'reload schema';
