require("dotenv").config();

const {
  Client,
  GatewayIntentBits,
  ActivityType,
  REST,
  Routes
} = require("discord.js");

const token = process.env.DISCORD_BOT_TOKEN;

if (!token) {
  console.error("Missing DISCORD_BOT_TOKEN. Check your environment settings.");
  process.exit(1);
}

const client = new Client({
  intents: [GatewayIntentBits.Guilds]
});

client.once("ready", async () => {
  console.log("Logged in as " + client.user.tag);

  client.user.setPresence({
    status: "online",
    activities: [
      {
        name: "NanaPlays60 orders",
        type: ActivityType.Watching
      }
    ]
  });

  // Remove the old /customize command from Discord.
  try {
    const rest = new REST({ version: "10" }).setToken(token);
    await rest.put(Routes.applicationCommands(client.user.id), {
      body: []
    });
    console.log("Old slash commands cleared.");
  } catch (error) {
    console.error("Could not clear old slash commands:", error);
  }
});

client.on("error", error => {
  console.error("Discord client error:", error);
});

process.on("unhandledRejection", error => {
  console.error("Unhandled rejection:", error);
});

client.login(token).catch(error => {
  console.error("Discord login failed:", error.message);
  process.exit(1);
});
