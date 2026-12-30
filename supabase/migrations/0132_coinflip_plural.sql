-- Coin flip bot messages said "1 Lucky Chips" / "1 Tokens". One of something is now singular.
-- Same name and arguments as in 0129, so everything that already calls it picks this up.

create or replace function public.coinflip_currency_name(p_currency text, p_amount bigint)
returns text
language sql
immutable
as $$
  select to_char(p_amount, 'FM999,999,999,999')
    || case when p_currency = 'chips' then ' Lucky Chip' else ' Token' end
    || case when p_amount = 1 then '' else 's' end;
$$;

notify pgrst, 'reload schema';
