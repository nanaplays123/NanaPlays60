// Vercel serverless endpoint: receives project orders and DMs the owner via Discord bot.
const OWNER_DISCORD_ID = "1510679439284113569";

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed." });
  }
  const { name, discord, service, details, website } = req.body || {};
  if (website) return res.status(200).json({ message: "Thanks! Your order has been received." });
  if (typeof name !== "string" || !name.trim() || name.length > 100 ||
      typeof service !== "string" || !service.trim() || service.length > 500 ||
      typeof details !== "string" || !details.trim() || details.length > 4000 ||
      (discord != null && (typeof discord !== "string" || discord.length > 100))) {
    return res.status(400).json({ error: "Please complete the required order details and try again." });
  }
  const token = process.env.DISCORD_BOT_TOKEN;
  if (!token) return res.status(503).json({ error: "Order notifications are not configured yet. Please message me on Discord." });
  const message = [
    "🛎️ **NEW WEBSITE ORDER — NanaPlays60**",
    "**Name:** " + name.trim(),
    "**Discord:** " + ((discord || "").trim() || "Not provided"),
    "**Services:** " + service.trim(),
    "**Details:**",
    details.trim()
  ].join("\n");
  try {
    const dmResponse = await fetch("https://discord.com/api/v10/users/@me/channels", {
      method: "POST",
      headers: { Authorization: "Bot " + token, "Content-Type": "application/json" },
      body: JSON.stringify({ recipient_id: OWNER_DISCORD_ID })
    });
    if (!dmResponse.ok) throw new Error("Discord DM channel could not be opened.");
    const dmChannel = await dmResponse.json();
    const sendResponse = await fetch("https://discord.com/api/v10/channels/" + dmChannel.id + "/messages", {
      method: "POST",
      headers: { Authorization: "Bot " + token, "Content-Type": "application/json" },
      body: JSON.stringify({ content: message.slice(0, 1900) })
    });
    if (!sendResponse.ok) throw new Error("Discord notification could not be delivered.");
    return res.status(200).json({
      message: "Your order was sent successfully! I'll contact you soon.",
      invite: process.env.DISCORD_SERVER_INVITE_URL || null
    });
  } catch (error) {
    console.error("Order notification error:", error.message);
    return res.status(502).json({ error: "Your order could not be delivered right now. Please try again in a moment." });
  }
};
