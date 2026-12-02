const fetch = require('node-fetch');

const QUIET_HOURS_START = "15:00";
const QUIET_HOURS_END = "10:30";

function isQuietTime() {
  const now = new Date();
  const options = { timeZone: 'Asia/Kathmandu', hour12: false, hour: '2-digit', minute: '2-digit' };
  const timeStr = new Intl.DateTimeFormat('en-GB', options).format(now);
  return timeStr >= QUIET_HOURS_START || timeStr <= QUIET_HOURS_END;
}

async function sendTelegram(token, chatId, message) {
  if (!token || !chatId) return;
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
  if (!topic) return;
  const url = `https://ntfy.sh/${topic}`;
  await fetch(url, {
    method: 'POST',
    body: message,
    headers: { 'Title': 'NEPSE Alert' }
  });
}

async function sendSms(apiKey, to, message) {
  if (!apiKey || !to) return;
  console.log(`Sending SMS to ${to}: ${message}`);
}

async function runAlertCheck(settings, stateStorage) {
  if (!settings.alerts || !settings.alerts.enabled) return;
  if (isQuietTime()) {
    console.log("Skipping alert check during quiet hours.");
    return;
  }

  console.log("Running NEPSE alert check worker...");
  
  if (settings.alerts.channel === 'telegram') {
    await sendTelegram(settings.alerts.telegramBotToken, settings.alerts.telegramChatId, "NEPSE Alert Worker check triggered.");
  }
}

module.exports = { runAlertCheck, isQuietTime, sendTelegram, sendNtfy, sendSms };