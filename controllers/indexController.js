const fs = require('fs');
const path = require('path');
const config = require(global.BASE_DIR + '/utils/config');
const { stringClean } = require(global.BASE_DIR + '/utils/textSanitizer');

const {
  getRecentlyOnline,
  getCharacterBirthdays,
  getQuickStats,
  getBadgeSpotlight
} = require('../services/homeWidgets');

const newsPath = path.join(global.BASE_DIR, 'data', 'news.json');

async function showHomePage(req, res) {
  let news = [];
  if (fs.existsSync(newsPath)) {
    try {
      news = JSON.parse(fs.readFileSync(newsPath));
      news.sort((a, b) => {
        if (a.pinned && !b.pinned) return -1;
        if (!a.pinned && b.pinned) return 1;
        return new Date(b.date) - new Date(a.date);
      });
    } catch (err) {
      console.error('[News Load Error]', err);
    }
  }

  // Each widget falls back on its own (empty list, zero counts), so the page
  // still renders while the game database is unreachable.
  const emptyStats = {
    totalChars: 0,
    avgLevel: 0,
    avgInfluence: 0,
    archetypeCounts: {},
    originCounts: {},
    hero50s: 0,
    villain50s: 0,
    onlineNow: 0,
    onlineToday: 0,
    onlineMonth: 0
  };
  const settled = await Promise.allSettled([
    getRecentlyOnline(),
    getCharacterBirthdays(),
    getBadgeSpotlight(),
    getQuickStats()
  ]);
  settled.forEach((r, i) => {
    if (r.status === 'rejected') {
      console.error('[Homepage Widget Error]', ['recent', 'birthdays', 'badges', 'stats'][i], r.reason && r.reason.message || r.reason);
    }
  });
  const value = (i) => (settled[i].status === 'fulfilled' ? settled[i].value : undefined);

  const recent = Array.isArray(value(0)) ? value(0) : [];
  const birthdayData = value(1) || {};
  const birthdays = Array.isArray(birthdayData.entries) ? birthdayData.entries : [];
  const moreBirthdays = Number(birthdayData.extraCount) || 0;
  const badgeSpotlight = Array.isArray(value(2)) ? value(2) : [];
  const stats = { ...emptyStats };
  for (const [k, v] of Object.entries(value(3) || {})) if (v !== null && v !== undefined) stats[k] = v;
  const minBadges = Number.isInteger(config.minBadges) ? config.minBadges : 500;

  recent.sort((a, b) => new Date(b.LastActive) - new Date(a.LastActive));
  birthdays.sort((a, b) => new Date(b.DateCreated) - new Date(a.DateCreated));
  badgeSpotlight.sort(() => 0.5 - Math.random());

  res.render('index', {
    news,
    recent: recent.slice(0, 9),
    birthdays: birthdays.slice(0, 6),
    allBirthdays: birthdays,
    moreBirthdays,
    stats,
    badgeSpotlight: badgeSpotlight.slice(0, 6),
    stringClean,
    minBadges
  });
}


module.exports = {
  showHomePage
};
