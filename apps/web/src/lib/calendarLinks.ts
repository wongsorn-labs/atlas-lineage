/** The ways to open one calendar link, from the secret part of its address. */
export function calendarLinks(token: string, origin = window.location.origin) {
  const https = `${origin}/api/calendar/birthdays/${token}.ics`;
  // webcal: tells the device to subscribe, where https: would only import the events once.
  const webcal = https.replace(/^https?:/, 'webcal:');
  return { https, webcal, google: `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcal)}` };
}
