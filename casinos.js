// ============================================================
//  CASINOS.JS — Modifie uniquement ce fichier pour les données
//  Langues disponibles : fr | en | de | ca
// ============================================================

const CASINOS = {

  // ─────────────────────────────────
  //  🇫🇷  FRANÇAIS
  // ─────────────────────────────────
  fr: [
    {
      name: "Razed",
      url: "https://www.razed.com/signup/?raf=degench",
      bonus: "200%",
      tags: ["WAGER NON STICKY", "200 FREESPINS"],
      color: "anim-purple",
      featured: true,
      banner: "assets/razed.jpg",
      desc: "200% wager non sticky + 200 freespins. Offre exclusive réservée à la communauté Degen Club House."
    },
    {
      name: "Casino FR 2",
      url: "#",
      bonus: "100%",
      tags: ["200 FREESPINS", "WAGER NON STICKY"],
      color: "anim-orange",
      featured: false,
      desc: "100% wager non sticky + 200 freespins."
    },
    {
      name: "Casino FR 3",
      url: "#",
      bonus: "100%",
      tags: ["200 FREESPINS", "WAGER NON STICKY"],
      color: "bg-purple",
      featured: false,
      desc: "100% wager non sticky + 200 freespins."
    },
    {
      name: "Casino FR 4",
      url: "#",
      bonus: "100%",
      tags: ["200 FREESPINS", "WAGER NON STICKY"],
      color: "bg-green",
      featured: false,
      desc: "100% wager non sticky + 200 freespins."
    },
    {
      name: "Casino FR 5",
      url: "#",
      bonus: "100%",
      tags: ["RETRAIT CRYPTO", "5€ SANS CONDITIONS"],
      color: "bg-slate",
      featured: false,
      desc: "Retrait instantané crypto · 5€ offert sans conditions."
    },
  ],

  // ─────────────────────────────────
  //  🇬🇧  ENGLISH
  // ─────────────────────────────────
  en: [
    {
      name: "Razed",
      url: "https://www.razed.com/signup/?raf=degench",
      bonus: "200%",
      tags: ["NO WAGER", "200 FREESPINS"],
      color: "anim-purple",
      featured: true,
      banner: "assets/razed.jpg",
      desc: "200% no-wager bonus + 200 freespins. Exclusive offer for the Degen Club House community."
    },
    {
      name: "Casino EN 2",
      url: "#",
      bonus: "100%",
      tags: ["200 FREESPINS", "NO WAGER"],
      color: "anim-blue",
      featured: false,
      desc: "100% no-wager + 200 freespins."
    },
    {
      name: "Casino EN 3",
      url: "#",
      bonus: "150%",
      tags: ["FREE BETS", "CASHBACK"],
      color: "bg-teal",
      featured: false,
      desc: "150% bonus + free bets every week."
    },
    {
      name: "Casino EN 4",
      url: "#",
      bonus: "100%",
      tags: ["VIP PROGRAM", "FAST WITHDRAWAL"],
      color: "bg-blue",
      featured: false,
      desc: "VIP program + instant crypto withdrawals."
    },
    {
      name: "Casino EN 5",
      url: "#",
      bonus: "50$",
      tags: ["NO DEPOSIT", "INSTANT CRYPTO"],
      color: "bg-slate",
      featured: false,
      desc: "50$ no deposit bonus · Instant crypto payout."
    },
  ],

  // ─────────────────────────────────
  //  🇩🇪  DEUTSCH
  // ─────────────────────────────────
  de: [
    {
      name: "Razed",
      url: "https://www.razed.com/signup/?raf=degench",
      bonus: "200%",
      tags: ["OHNE WAGER", "200 FREISPIELE"],
      color: "anim-purple",
      featured: true,
      banner: "assets/razed.jpg",
      desc: "200% ohne Wager + 200 Freispiele. Exklusives Angebot für die Degen Club House Community."
    },
    {
      name: "Casino DE 2",
      url: "#",
      bonus: "100%",
      tags: ["200 FREISPIELE", "OHNE WAGER"],
      color: "anim-red",
      featured: false,
      desc: "100% ohne Wager + 200 Freispiele."
    },
    {
      name: "Casino DE 3",
      url: "#",
      bonus: "150%",
      tags: ["CASHBACK", "SOFORT-AUSZAHLUNG"],
      color: "bg-yellow",
      featured: false,
      desc: "150% Bonus + wöchentlicher Cashback."
    },
    {
      name: "Casino DE 4",
      url: "#",
      bonus: "100%",
      tags: ["KRYPTO", "VIP"],
      color: "bg-indigo",
      featured: false,
      desc: "Krypto-Einzahlung + VIP-Programm."
    },
    {
      name: "Casino DE 5",
      url: "#",
      bonus: "10€",
      tags: ["OHNE EINZAHLUNG", "SOFORT CRYPTO"],
      color: "bg-slate",
      featured: false,
      desc: "10€ ohne Einzahlung · Sofortige Krypto-Auszahlung."
    },
  ],

  // ─────────────────────────────────
  //  🇨🇦  CANADA
  // ─────────────────────────────────
  ca: [
    {
      name: "Razed",
      url: "https://www.razed.com/signup/?raf=degench",
      bonus: "200%",
      tags: ["NO WAGER", "200 FREESPINS"],
      color: "anim-purple",
      featured: true,
      banner: "assets/razed.jpg",
      desc: "200% no-wager bonus + 200 freespins. Exclusive offer for the Degen Club House community."
    },
    {
      name: "Casino CA 2",
      url: "#",
      bonus: "100%",
      tags: ["200 FREESPINS", "NO WAGER"],
      color: "anim-green",
      featured: false,
      desc: "100% no-wager + 200 freespins."
    },
    {
      name: "Casino CA 3",
      url: "#",
      bonus: "150%",
      tags: ["FREE SPINS", "INTERAC"],
      color: "bg-pink",
      featured: false,
      desc: "150% bonus + Interac deposits accepted."
    },
    {
      name: "Casino CA 4",
      url: "#",
      bonus: "100%",
      tags: ["CAD ACCEPTED", "FAST PAYOUT"],
      color: "bg-teal",
      featured: false,
      desc: "CAD deposits + fast payouts."
    },
    {
      name: "Casino CA 5",
      url: "#",
      bonus: "50CA$",
      tags: ["NO DEPOSIT", "CRYPTO"],
      color: "bg-slate",
      featured: false,
      desc: "50 CA$ no deposit · Instant crypto payout."
    },
  ],

};

// ─────────────────────────────────
//  Textes UI par langue
// ─────────────────────────────────
const UI_TEXT = {
  fr: {
    header_desc: "Retrouvez les meilleurs bonus. Sélection exclusive pour la communauté.",
    tab_bonus: "BONUS", tab_discord: "DISCORD", tab_youtube: "YOUTUBE", tab_live: "LIVE",
    live_soon: "Les lives arrivent prochainement, restez branchés...",
    soc_live_title: "Live", soc_live_desc: "Sessions casino en direct",
    soc_yt_title: "YouTube", soc_yt_desc: "Test de slot, et bien plus...",
    soc_dc_title: "Discord", soc_dc_desc: "Gagne-y tous les jours",
    discord_title: "Rejoins le Discord", discord_sub: "Degen Club House · Communauté exclusive", discord_btn: "Rejoindre →",
    yt_title: "Rejoins la Chaîne", yt_sub: "Degen Club House · Test de slots et bien plus...", yt_btn: "S'abonner →",
    footer_legal: "Interdit aux mineurs.", footer_rg: "Aide au jeu responsable", footer_aff: "Liens affiliés",
    change_lang: "🌐 Changer de langue",
  },
  en: {
    header_desc: "Find the best bonuses. Exclusive selection for the community.",
    tab_bonus: "BONUS", tab_discord: "DISCORD", tab_youtube: "YOUTUBE", tab_live: "LIVE",
    live_soon: "Lives coming soon, stay tuned...",
    soc_live_title: "Live", soc_live_desc: "Live casino sessions",
    soc_yt_title: "YouTube", soc_yt_desc: "Slot reviews and more...",
    soc_dc_title: "Discord", soc_dc_desc: "Win every day",
    discord_title: "Join the Discord", discord_sub: "Degen Club House · Exclusive community", discord_btn: "Join →",
    yt_title: "Join the Channel", yt_sub: "Degen Club House · Slot reviews and more...", yt_btn: "Subscribe →",
    footer_legal: "For adults only.", footer_rg: "Responsible gambling", footer_aff: "Affiliate links",
    change_lang: "🌐 Change language",
  },
  de: {
    header_desc: "Die besten Boni auf einen Blick. Exklusive Auswahl für die Community.",
    tab_bonus: "BONUS", tab_discord: "DISCORD", tab_youtube: "YOUTUBE", tab_live: "LIVE",
    live_soon: "Lives kommen bald, bleib dran...",
    soc_live_title: "Live", soc_live_desc: "Live Casino Sessions",
    soc_yt_title: "YouTube", soc_yt_desc: "Slot-Tests und mehr...",
    soc_dc_title: "Discord", soc_dc_desc: "Täglich gewinnen",
    discord_title: "Discord beitreten", discord_sub: "Degen Club House · Exklusive Community", discord_btn: "Beitreten →",
    yt_title: "Kanal abonnieren", yt_sub: "Degen Club House · Slot-Tests und mehr...", yt_btn: "Abonnieren →",
    footer_legal: "Nur für Erwachsene.", footer_rg: "Verantwortungsvolles Spielen", footer_aff: "Affiliate-Links",
    change_lang: "🌐 Sprache ändern",
  },
  ca: {
    header_desc: "Find the best bonuses. Exclusive selection for Canadian players.",
    tab_bonus: "BONUS", tab_discord: "DISCORD", tab_youtube: "YOUTUBE", tab_live: "LIVE",
    live_soon: "Lives coming soon, stay tuned...",
    soc_live_title: "Live", soc_live_desc: "Live casino sessions",
    soc_yt_title: "YouTube", soc_yt_desc: "Slot reviews and more...",
    soc_dc_title: "Discord", soc_dc_desc: "Win every day",
    discord_title: "Join the Discord", discord_sub: "Degen Club House · Exclusive community", discord_btn: "Join →",
    yt_title: "Join the Channel", yt_sub: "Degen Club House · Slot reviews and more...", yt_btn: "Subscribe →",
    footer_legal: "For adults only (18+).", footer_rg: "Responsible gambling", footer_aff: "Affiliate links",
    change_lang: "🌐 Change language",
  },
};