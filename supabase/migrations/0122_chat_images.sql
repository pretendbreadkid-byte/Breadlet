-- Chat images: the message column only allowed 500 characters, but an uploaded image is sent as a
-- data URL of up to ~600,000 characters, so every image upload failed. Text stays capped at 500;
-- image messages ("[img]data:image/...[/img]", Verified players only, checked in
-- app/api/chat/route.ts) can be up to 600,000.
alter table public.global_chat_messages drop constraint if exists global_chat_messages_message_check;
alter table public.global_chat_messages add constraint global_chat_messages_message_check
  check (char_length(message) >= 1 and (
    char_length(message) <= 500
    or (message like '[img]data:image/%' and char_length(message) <= 600000)
  ));

-- From 0055 (it wasn't applied): light columns so chat refreshes don't download every image again.
-- Images are served once from /api/chat/image instead.
alter table public.global_chat_messages
  add column if not exists is_image boolean generated always as (message like '[img]%') stored,
  add column if not exists text_body text generated always as (case when message like '[img]%' then '' else message end) stored;

-- The chat bot's tips had an old Discord invite and still said Bread Bucks.
create or replace function public.post_breadlet_chat_fact()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  message_count bigint;
  facts text[] := array[
    'Share your referral code with friends who make an account to get Tokens!',
    'Remember, making alt accounts is prohibited.',
    'Also play Picklet!',
    'Play safe and have fun, and always remember to be kind to others.',
    'Having fun? Join the Discord: https://discord.gg/HUvyD7z9sc',
    'Thank you to the mods for helping!',
    'Remember, cross trading is not allowed and will result in a permanent ban.',
    'You can change your password or username in Settings.',
    'Use /ai to ask a question.',
    'Need to report an issue? Report it in the Discord: https://discord.gg/HUvyD7z9sc'
  ];
begin
  if new.is_breadlet_bot then
    return new;
  end if;

  update public.global_chat_bot_cadence
  set human_message_count = human_message_count + 1
  where id = 1
  returning human_message_count into message_count;

  if message_count % 30 = 0 then
    perform set_config('app.breadlet_bot_insert', 'true', true);
    insert into public.global_chat_messages (profile_id, message, is_breadlet_bot, created_at)
    values (
      new.profile_id,
      facts[1 + floor(random() * array_length(facts, 1))::integer],
      true,
      clock_timestamp()
    );
    perform set_config('app.breadlet_bot_insert', 'false', true);
  end if;

  return new;
end;
$$;

notify pgrst, 'reload schema';
