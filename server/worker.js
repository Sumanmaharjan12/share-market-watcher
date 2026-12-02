const fetch = require('node-fetch');

const QUIET_HOURS_START = "15:00";
const QUIET_HOURS_END = "10:30";

function getKathmanduTimeStr() {
  const now = new Date();
  const options = { timeZone: 'Asia/Kathmandu', hour12: false, hour: '2-digit', minute: '2-digit' };
  return new Intl.DateTimeFormat('en-GB', options).format(now);
}

function getKathmanduDateStr() {
  const now = new Date();
  const options = { timeZone: 'Asia/Kathmandu', year: 'numeric', month: '2-digit', day: '2-digit' };
  return new Intl.DateTimeFormat('en-CA', options).format(now);
}

function isQuietTime() {
  const timeStr = getKathmanduTimeStr();
  return timeStr >= QUIET_HOURS_START || timeStr <= QUIET_HOURS_END;
}

async function sendTelegram(token, chatId, message) {
  if (!token || !chatId) {
    console.log('[DRY-RUN / TELEGRAM SKIPPED] Missing token or chat ID:', message);
    return;
  }
  const url = `https://api.telegram.org/bot${token}/sendMessage`;
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text: message, parse_mode: 'Markdown' })
    });
    const data = await response.json();
    if (!data.ok) {
      console.error('Telegram API error:', data.description);
    }
  } catch (err) {
    console.error('Failed to send Telegram message:', err);
  }
}

async function sendNtfy(topic, message) {
  if (!topic) {
    console.log('[DRY-RUN / NTFY SKIPPED]:', message);
    return;
  }
  const url = `https://ntfy.sh/${topic}`;
  await fetch(url, {
    method: 'POST',
    body: message,
    headers: { 'Title': 'NEPSE Alert' }
  });
}

async function sendSms(apiKey, to, message) {
  if (!apiKey || !to) {
    console.log('[DRY-RUN / SMS SKIPPED]:', message);
    return;
  }
  console.log(`Sending SMS to ${to}: ${message}`);
}

async function runAlertCheck(settings, stateStorage = {}) {
  if (!settings.alerts || !settings.alerts.enabled) return;
  if (isQuietTime()) {
    console.log("Skipping alert check during quiet hours.");
    return;
  }

  console.log("Running NEPSE alert check worker...");
  const todayStr = getKathmanduDateStr();
  
  const mockIpos = [
    { name: "GarJhya Hydropower Limited (IPO)", price: 100, units: "1,200,000 units", openDate: "2026-12-05", closeDate: "2026-12-15", minUnits: 10, maxUnits: 10000, manager: "Global IME Capital", link: "#" },
    { name: "Himalayan Life Insurance Limited (FPO)", price: 175, units: "8,500,000 units", openDate: "2026-12-08", closeDate: "2026-12-22", minUnits: 10, maxUnits: 50000, manager: "Nabil Investment Banking", link: "#" }
  ];

  stateStorage.sentAlerts = stateStorage.sentAlerts || {};

  for (const ipo of mockIpos) {
    const openD = new Date(ipo.openDate + "T00:00:00+05:45");
    const closeD = new Date(ipo.closeDate + "T23:59:59+05:45");
    const todayD = new Date(todayStr + "T00:00:00+05:45");

    if (closeD < todayD) continue;

    const diffTime = closeD.getTime() - todayD.getTime();
    const daysLeft = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    let alertType = null;
    if (ipo.openDate === todayStr) {
      alertType = "OPEN_TODAY";
    } else if (daysLeft === 3 || daysLeft === 1 || daysLeft === 0) {
      alertType = `CLOSING_IN_${daysLeft}`;
    }

    if (alertType) {
      const alertKey = `${ipo.name}_${alertType}_${todayStr}`;
      if (!stateStorage.sentAlerts[alertKey]) {
        const msg = `${ipo.name} | Rs. ${ipo.price} | Min ${ipo.minUnits} - Max ${ipo.maxUnits} units | ${daysLeft === 0 ? 'Closes TODAY' : 'Closes in ' + daysLeft + ' day(s)'} | Notice: ${ipo.link}`;
        if (settings.alerts.channel === 'telegram') {
          await sendTelegram(settings.alerts.telegramBotToken, settings.alerts.telegramChatId, msg);
        } else if (settings.alerts.channel === 'ntfy') {
          await sendNtfy(settings.alerts.ntfyTopic, msg);
        } else if (settings.alerts.channel === 'sms') {
          await sendSms(settings.alerts.smsApiKey, settings.alerts.smsTo, msg);
        }
        stateStorage.sentAlerts[alertKey] = true;
      }
    }
  }
}

module.exports = { runAlertCheck, isQuietTime, sendTelegram, sendNtfy, sendSms, getKathmanduDateStr };