const { Client, GatewayIntentBits, ActivityType } = require("discord.js");

const token = process.env.DISCORD_BOT_TOKEN;
if (!token) {
  console.error("Missing DISCORD_BOT_TOKEN environment variable.");
  process.exit(1);
}

const client = new Client({ intents: [GatewayIntentBits.Guilds] });

client.once("ready", () => {
  console.log("Logged in as " + client.user.tag);
  client.user.setPresence({
    status: "online",
    activities: [{ name: "NanaPlays60 orders", type: ActivityType.Watching }]
  });
});

client.on("error", (error) => console.error("Discord client error:", error));
process.on("unhandledRejection", (error) => console.error("Unhandled rejection:", error));

client.login(token).catch((error) => {
  console.error("Discord login failed:", error.message);
  process.exit(1);
});
