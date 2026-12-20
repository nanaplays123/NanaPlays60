require("dotenv").config();

const fs = require("node:fs");
const path = require("node:path");
const {
  Client,
  GatewayIntentBits,
  ActivityType,
  REST,
  Routes,
  SlashCommandBuilder,
  EmbedBuilder,
  PermissionFlagsBits,
  ChannelType
} = require("discord.js");

const token = process.env.DISCORD_BOT_TOKEN;

if (!token) {
  console.error("Missing DISCORD_BOT_TOKEN. Check your environment settings.");
  process.exit(1);
}

const client = new Client({ intents: [GatewayIntentBits.Guilds] });
const settingsPath = path.join(__dirname, "custom-messages.json");

function readSettings() {
  try {
    return JSON.parse(fs.readFileSync(settingsPath, "utf8"));
  } catch {
    return {};
  }
}

function saveSettings(settings) {
  fs.writeFileSync(settingsPath, JSON.stringify(settings, null, 2));
}

const customizeCommand = new SlashCommandBuilder()
  .setName("customize")
  .setDescription("Create or update a custom bot message in a channel")
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
  .setDMPermission(false)
  .addChannelOption(option =>
    option
      .setName("channel")
      .setDescription("Where the bot should post the message")
      .addChannelTypes(ChannelType.GuildText)
      .setRequired(true)
  )
  .addStringOption(option =>
    option
      .setName("mode")
      .setDescription("Create a new message or edit the previous one")
      .addChoices(
        { name: "Send a new message", value: "new" },
        { name: "Edit the previous message", value: "edit" }
      )
      .setRequired(true)
  )
  .addStringOption(option =>
    option.setName("title").setDescription("Embed title").setMaxLength(256).setRequired(true)
  )
  .addStringOption(option =>
    option.setName("message").setDescription("Message description").setMaxLength(4000).setRequired(true)
  )
  .addStringOption(option =>
    option.setName("color").setDescription("Hex color, e.g. #8B5CF6").setMaxLength(7).setRequired(false)
  )
  .addStringOption(option =>
    option.setName("image_url").setDescription("Optional image URL (https://...)").setMaxLength(500).setRequired(false)
  )
  .addStringOption(option =>
    option.setName("footer").setDescription("Optional footer text").setMaxLength(2048).setRequired(false)
  );

client.once("ready", async () => {
  console.log("Logged in as " + client.user.tag);

  client.user.setPresence({
    status: "online",
    activities: [{ name: "NanaPlays60 orders", type: ActivityType.Watching }]
  });

  try {
    const rest = new REST({ version: "10" }).setToken(token);
    await rest.put(Routes.applicationCommands(client.user.id), {
      body: [customizeCommand.toJSON()]
    });
    console.log("Slash command /customize registered.");
  } catch (error) {
    console.error("Failed to register /customize:", error);
  }
});

client.on("interactionCreate", async interaction => {
  if (!interaction.isChatInputCommand() || interaction.commandName !== "customize") return;

  if (!interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) {
    return interaction.reply({ content: "Only server administrators can use this command.", ephemeral: true });
  }

  const channel = interaction.options.getChannel("channel", true);
  const mode = interaction.options.getString("mode", true);
  const title = interaction.options.getString("title", true);
  const message = interaction.options.getString("message", true);
  const colorInput = interaction.options.getString("color") || "#8B5CF6";
  const imageUrl = interaction.options.getString("image_url");
  const footer = interaction.options.getString("footer");

  if (!/^#?[0-9a-fA-F]{6}$/.test(colorInput)) {
    return interaction.reply({
      content: "Invalid color. Use a six-digit HEX color such as #8B5CF6.",
      ephemeral: true
    });
  }

  const color = parseInt(colorInput.replace("#", ""), 16);
  const embed = new EmbedBuilder()
    .setColor(color)
    .setTitle(title)
    .setDescription(message);

  if (imageUrl) {
    if (!/^https:\/\//i.test(imageUrl)) {
      return interaction.reply({ content: "Image URL must start with https://", ephemeral: true });
    }
    embed.setImage(imageUrl);
  }

  if (footer) embed.setFooter({ text: footer });

  const settings = readSettings();
  const key = interaction.guildId + ":" + channel.id;
  const previousMessageId = settings[key];

  try {
    await interaction.deferReply({ ephemeral: true });

    if (mode === "edit" && previousMessageId) {
      try {
        const previousMessage = await channel.messages.fetch(previousMessageId);
        await previousMessage.edit({ embeds: [embed] });
        return interaction.editReply("Updated your previous message in " + channel.toString() + ".");
      } catch {
        // If the old message was deleted or is unavailable, send a replacement below.
      }
    }

    const sentMessage = await channel.send({ embeds: [embed] });
    settings[key] = sentMessage.id;
    saveSettings(settings);

    const note = mode === "edit" && previousMessageId
      ? "The previous message was unavailable, so I sent a new one."
      : "Message posted.";
    return interaction.editReply(note + " " + channel.toString());
  } catch (error) {
    console.error("Customize command failed:", error);
    if (interaction.deferred || interaction.replied) {
      return interaction.editReply("I couldn't post there. Check that I have View Channel, Send Messages, and Embed Links permissions.");
    }
    return interaction.reply({
      content: "I couldn't post there. Check my channel permissions.",
      ephemeral: true
    });
  }
});

client.on("error", error => console.error("Discord client error:", error));
process.on("unhandledRejection", error => console.error("Unhandled rejection:", error));

client.login(token).catch(error => {
  console.error("Discord login failed:", error.message);
  process.exit(1);
});
