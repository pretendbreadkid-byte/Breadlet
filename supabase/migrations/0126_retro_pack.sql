-- Retro Pack (lib/gameplay-catalog.ts). Opening a pack saves rewards by blook id, so each
-- Breadlet needs a catalog row.
insert into public.blooks (name, rarity, artwork_key) values
  ('Game Disc', 'Common', 'breadlets/retro-pack/game-disc.webp'),
  ('Mini Radio', 'Common', 'breadlets/retro-pack/mini-radio.svg'),
  ('8 Ball', 'Uncommon', 'breadlets/retro-pack/8-ball.svg'),
  ('Joystick', 'Uncommon', 'breadlets/retro-pack/joystick.webp'),
  ('Walkie Talkie', 'Uncommon', 'breadlets/retro-pack/walkie-talkie.svg'),
  ('Console Controller', 'Rare', 'breadlets/retro-pack/console-controller.svg'),
  ('Retro TV', 'Rare', 'breadlets/retro-pack/retro-tv.webp'),
  ('Blook a Sketch', 'Epic', 'breadlets/retro-pack/blook-a-sketch.webp'),
  ('Pocket Pet', 'Legendary', 'breadlets/retro-pack/pocket-pet.webp'),
  ('Bread-Boy', 'Mythic', 'breadlets/retro-pack/bread-boy.webp'),
  ('Claw Machine', 'Secret', 'breadlets/retro-pack/claw-machine.svg'),
  ('Bread-Boy Color', 'Breadled', 'breadlets/retro-pack/bread-boy-color.svg')
on conflict (name) do update set rarity = excluded.rarity, artwork_key = excluded.artwork_key;

notify pgrst, 'reload schema';
