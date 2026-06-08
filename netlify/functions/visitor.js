exports.handler = async (event) => {
  const webhookUrl = process.env.DISCORD_WEBHOOK;
  if (!webhookUrl) return { statusCode: 500 };

  const ip = (event.headers['x-forwarded-for'] || 'Inconnu').split(',')[0].trim();
  const userAgent = event.headers['user-agent'] || 'Inconnu';
  const isMobile = /Mobi|Android/i.test(userAgent);

  await fetch(webhookUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      embeds: [{
        title: "🟢 Nouveau visiteur — degenclubhouse.com",
        color: 5763719,
        fields: [
          { name: "🕐 Heure", value: new Date().toLocaleString("fr-FR", { timeZone: "Europe/Paris" }), inline: true },
          { name: "📱 Appareil", value: isMobile ? "Mobile" : "Desktop", inline: true },
          { name: "🌍 IP", value: ip, inline: true }
        ],
        footer: { text: "degenclubhouse.com" }
      }]
    })
  });

  return { statusCode: 200 };
};
