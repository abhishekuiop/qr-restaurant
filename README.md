# QR ordering, kitchen display and owner dashboard

The database (Supabase project `qr-restaurant-demo`) already has the schema and demo data.

## Deploy, no terminal needed
1. Unzip. At github.com/new create a private repository, choose "uploading an existing file", drag in everything inside the folder, and commit.
2. At vercel.com/new import that repository and press Deploy. No settings are needed.

## Staff logins
Supabase > Authentication > Users > Add user (tick Auto Confirm) for kitchen@deccanspice.demo and owner@deccanspice.demo, then link them to their roles (ask Claude to do it).

## Verify before sharing
- [ ] Sign in at `/admin`, open a table QR in an incognito tab, place an order.
- [ ] It appears on `/kitchen` without refreshing.
- [ ] Mark it Preparing, Ready, Served: customer page and `/admin` update.
- [ ] Tick Settled: the order leaves the customer bill.
- [ ] The kitchen login is refused at `/admin`.

## Client handoff
- Live URL: ________
- Customer demo: a table link from `/admin` (includes the table token).
- Kitchen: `/kitchen`. Owner: `/admin`. Share logins privately.
