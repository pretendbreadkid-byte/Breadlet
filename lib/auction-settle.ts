import { notify } from './inbox';

// Ends every Bazaar auction whose time is up (migration 0114: the winner gets the Breadlet and the
// seller the Tokens, or with no bids the Breadlet goes back to the seller) and tells them.
// The Auctions tab runs this, and so does every player load (settleAuctionsSoon), so a Breadlet
// comes back when time runs out even if nobody opens the Auctions tab.
const nameOf = (blooks: Map<string, string>, id: string, shiny: boolean) => `${shiny ? 'Shiny ' : ''}${blooks.get(id) || 'Breadlet'}`;

export async function settleAuctions(admin: any) {
  const { data, error } = await admin.rpc('settle_bazaar_auctions');
  if (error || !Array.isArray(data) || !data.length) return;
  const { data: blookRows } = await admin.from('blooks').select('id, name').in('id', Array.from(new Set(data.map((row: any) => row.blook))));
  const blooks = new Map<string, string>((blookRows || []).map((row: any) => [row.id, row.name]));
  for (const row of data) {
    const name = nameOf(blooks, row.blook, row.shiny);
    if (row.status === 'sold') {
      await notify(admin, row.seller, 'bazaar_sale', { title: `Your ${name} auction sold!`, message: `It went for ${Number(row.price).toLocaleString()} Tokens. You got ${(row.price - row.fee).toLocaleString()} after the 10% fee.` });
      await notify(admin, row.winner, 'bazaar_sale', { title: `You won the ${name} auction!`, message: `It's in your Breadlets now. You paid ${Number(row.price).toLocaleString()} Tokens.` });
    } else {
      await notify(admin, row.seller, 'bazaar_sale', { title: `Nobody bid on your ${name}`, message: 'The auction ended with no bids, so it is back in your Breadlets.' });
    }
  }
}


// For the player load: at most once every 20 seconds per server, and never fails the load.
let lastRun = 0;
export async function settleAuctionsSoon(admin: any) {
  if (Date.now() - lastRun < 20_000) return;
  lastRun = Date.now();
  await settleAuctions(admin).catch(() => undefined);
}
