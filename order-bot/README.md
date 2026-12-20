# NanaPlays60 Order Bot

This small Node.js process keeps the Discord bot connected to Discord Gateway and visibly online. The website existing `/api/order` endpoint continues to send order DMs using the same bot token.

## Run on a Node.js bot host

1. Create a Node.js application/container and upload this `order-bot` folder (or set it as the startup directory).
2. Use Node.js 18 or newer.
3. Install dependencies with `npm install`.
4. Set the environment variable `DISCORD_BOT_TOKEN` to the same bot token configured in Vercel. Never put the token in source code or commit it.
5. Set the startup command to `npm start`.
6. Start the process and keep the container running. The bot should show Online and display “Watching NanaPlays60 orders”.

Vercel serverless functions are not an always-running Discord Gateway host. Run this process on a persistent Node.js host (for example, a bot hosting service or VPS). Keep the Vercel environment variable too, because the website API uses it to deliver order notifications.
