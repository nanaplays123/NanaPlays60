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
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ChannelSelectMenuBuilder,
  ChannelType
} = require("discord.js");

const token = process.env.DISCORD_BOT_TOKEN;

if (!token) {
  console.error("Missing DISCORD_BOT_TOKEN. Check your environment settings.");
  process.exit(1);
}

const client = new Client({ intents: [GatewayIntentBits.Guilds] });
const settingsPath = path.join(__dirname, "custom-messages.json");
const ALLOWED_CUSTOMIZERS = new Set([
  "1547123335933206571",
  "1510679439284113569"
]);
const editorSessions = new Map();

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

function sessionKey(interaction) {
  return interaction.guildId + ":" + interaction.user.id;
}

function makeEmbed(session) {
  const embed = new EmbedBuilder()
    .setColor(parseInt(session.color.replace("#", ""), 16))
    .setTitle(session.title || "Your title")
    .setDescription(session.description || "Your message preview will appear here.");

  if (session.image) embed.setImage(session.image);
  if (session.thumbnail) embed.setThumbnail(session.thumbnail);
  if (session.footer) embed.setFooter({ text: session.footer });
  if (session.author) embed.setAuthor({ name: session.author });

  return embed;
}

function makePanel(session) {
  const embed = makeEmbed(session);
  embed.addFields({
    name: "Posting channel",
    value: session.channelId ? "<#" + session.channelId + ">" : "Choose a channel below.",
    inline: false
  });

  const textRow = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("customize:text")
      .setLabel("Edit title & message")
      .setStyle(ButtonStyle.Primary),
    new ButtonBuilder()
      .setCustomId("customize:design")
      .setLabel("Design settings")
      .setStyle(ButtonStyle.Secondary)
  );

  const channelRow = new ActionRowBuilder().addComponents(
    new ChannelSelectMenuBuilder()
      .setCustomId("customize:channel")
      .setPlaceholder("Choose where the bot should post")
      .setChannelTypes(ChannelType.GuildText)
      .setMinValues(1)
      .setMaxValues(1)
  );

  const publishRow = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("customize:publish")
      .setLabel("Publish new")
      .setStyle(ButtonStyle.Success),
    new ButtonBuilder()
      .setCustomId("customize:update")
      .setLabel("Update previous")
      .setStyle(ButtonStyle.Secondary)
  );

  return { embeds: [embed], components: [textRow, channelRow, publishRow] };
}

function makeTextModal(session) {
  const modal = new ModalBuilder()
    .setCustomId("customize:modal:text")
    .setTitle("Edit embed text");

  const title = new TextInputBuilder()
    .setCustomId("title")
    .setLabel("Embed title")
    .setStyle(TextInputStyle.Short)
    .setMaxLength(256)
    .setRequired(true)
    .setValue(session.title || "");

  const description = new TextInputBuilder()
    .setCustomId("description")
    .setLabel("Message / description")
    .setStyle(TextInputStyle.Paragraph)
    .setMaxLength(4000)
    .setRequired(true)
    .setValue(session.description || "");

  modal.addComponents(
    new ActionRowBuilder().addComponents(title),
    new ActionRowBuilder().addComponents(description)
  );
  return modal;
}

function makeDesignModal(session) {
  const modal = new ModalBuilder()
    .setCustomId("customize:modal:design")
    .setTitle("Customize embed design");

  const fields = [
    ["color", "HEX color (example: #8B5CF6)", session.color, 7, false],
    ["image", "Main image URL (https://...)", session.image, 500, false],
    ["thumbnail", "Thumbnail URL (https://...)", session.thumbnail, 500, false],
    ["footer", "Footer text", session.footer, 2048, false],
    ["author", "Author name", session.author, 256, false]
  ];

  for (const [id, label, value, maxLength, required] of fields) {
    const input = new TextInputBuilder()
      .setCustomId(id)
      .setLabel(label)
      .setStyle(TextInputStyle.Short)
      .setMaxLength(maxLength)
      .setRequired(required);
    if (value) input.setValue(value);
    modal.addComponents(new ActionRowBuilder().addComponents(input));
  }

  return modal;
}

function isHttpsUrl(value) {
  if (!value) return true;
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

const customizeCommand = new SlashCommandBuilder()
  .setName("customize")
  .setDescription("Open the visual bot message editor")
  .setDMPermission(false);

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
  try {
    if (!ALLOWED_CUSTOMIZERS.has(interaction.user.id)) {
      if (interaction.isRepliable()) {
        return interaction.reply({
          content: "You are not allowed to use this editor.",
          ephemeral: true
        });
      }
      return;
    }

    if (interaction.isChatInputCommand() && interaction.commandName === "customize") {
      const session = {
        title: "NanaPlays60",
        description: "Write your message here...",
        color: "#8B5CF6",
        image: "",
        thumbnail: "",
        footer: "",
        author: "",
        channelId: null
      };
      editorSessions.set(sessionKey(interaction), session);
      return interaction.reply({
        ...makePanel(session),
        ephemeral: true
      });
    }

    if (
      interaction.isButton() ||
      interaction.isChannelSelectMenu() ||
      interaction.isModalSubmit()
    ) {
      const session = editorSessions.get(sessionKey(interaction));
      if (!session) {
        return interaction.reply({
          content: "Your editor session expired. Run /customize again.",
          ephemeral: true
        });
      }

      if (interaction.isButton()) {
        if (interaction.customId === "customize:text") {
          return interaction.showModal(makeTextModal(session));
        }

        if (interaction.customId === "customize:design") {
          return interaction.showModal(makeDesignModal(session));
        }

        if (interaction.customId === "customize:publish" ||
            interaction.customId === "customize:update") {
          if (!session.channelId) {
            return interaction.reply({
              content: "Choose a posting channel first.",
              ephemeral: true
            });
          }

          await interaction.deferReply({ ephemeral: true });
          const channel = await interaction.guild.channels.fetch(session.channelId);
          if (!channel || channel.type !== ChannelType.GuildText) {
            return interaction.editReply("That channel is no longer available. Choose another channel.");
          }

          const embed = makeEmbed(session);
          const settings = readSettings();
          const key = interaction.guildId + ":" + channel.id;
          const previousMessageId = settings[key];

          if (interaction.customId === "customize:update" && previousMessageId) {
            try {
              const previousMessage = await channel.messages.fetch(previousMessageId);
              await previousMessage.edit({ embeds: [embed] });
              return interaction.editReply("Updated the previous message in " + channel.toString() + ".");
            } catch {
              // Send a replacement if the previous message was deleted or cannot be edited.
            }
          }

          const sentMessage = await channel.send({ embeds: [embed] });
          settings[key] = sentMessage.id;
          saveSettings(settings);

          const note = interaction.customId === "customize:update" && previousMessageId
            ? "The old message was unavailable, so I posted a new one."
            : "Published your embed in " + channel.toString() + ".";
          return interaction.editReply(note);
        }
      }

      if (interaction.isChannelSelectMenu() && interaction.customId === "customize:channel") {
        session.channelId = interaction.values[0];
        return interaction.update(makePanel(session));
      }

      if (interaction.isModalSubmit() && interaction.customId === "customize:modal:text") {
        session.title = interaction.fields.getTextInputValue("title");
        session.description = interaction.fields.getTextInputValue("description");
        return interaction.reply({
          ...makePanel(session),
          ephemeral: true
        });
      }

      if (interaction.isModalSubmit() && interaction.customId === "customize:modal:design") {
        const color = interaction.fields.getTextInputValue("color").trim() || "#8B5CF6";
        const image = interaction.fields.getTextInputValue("image").trim();
        const thumbnail = interaction.fields.getTextInputValue("thumbnail").trim();

        if (!/^#?[0-9a-fA-F]{6}$/.test(color)) {
          return interaction.reply({
            content: "Invalid HEX color. Use a six-digit color like #8B5CF6.",
            ephemeral: true
          });
        }
        if (!isHttpsUrl(image) || !isHttpsUrl(thumbnail)) {
          return interaction.reply({
            content: "Image and thumbnail links must be valid HTTPS URLs.",
            ephemeral: true
          });
        }

        session.color = color.startsWith("#") ? color : "#" + color;
        session.image = image;
        session.thumbnail = thumbnail;
        session.footer = interaction.fields.getTextInputValue("footer").trim();
        session.author = interaction.fields.getTextInputValue("author").trim();

        return interaction.reply({
          ...makePanel(session),
          ephemeral: true
        });
      }
    }
  } catch (error) {
    console.error("Customize interaction failed:", error);
    const message = "Something went wrong. Check the bot console and its channel permissions.";
    if (interaction.isRepliable()) {
      if (interaction.deferred || interaction.replied) {
        return interaction.followUp({ content: message, ephemeral: true }).catch(() => {});
      }
      return interaction.reply({ content: message, ephemeral: true }).catch(() => {});
    }
  }
});

client.on("error", error => console.error("Discord client error:", error));
process.on("unhandledRejection", error => console.error("Unhandled rejection:", error));

client.login(token).catch(error => {
  console.error("Discord login failed:", error.message);
  process.exit(1);
});
