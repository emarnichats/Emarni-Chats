// Pure helpers for the live time, weather and atmosphere. No DOM and no network, so they can be tested.
// Weather codes follow the WMO standard that Open-Meteo returns.
export const WEATHER = {
  0: ["Clear sky", "sun", "clear"],
  1: ["Mainly clear", "sun", "clear"],
  2: ["Partly cloudy", "cloudsun", "cloud"],
  3: ["Overcast", "cloud", "cloud"],
  45: ["Fog", "fog", "fog"],
  48: ["Freezing fog", "fog", "fog"],
  51: ["Light drizzle", "rain", "rain"],
  53: ["Drizzle", "rain", "rain"],
  55: ["Heavy drizzle", "rain", "rain"],
  61: ["Light rain", "rain", "rain"],
  63: ["Rain", "rain", "rain"],
  65: ["Heavy rain", "rain", "rain"],
  71: ["Light snow", "snow", "snow"],
  73: ["Snow", "snow", "snow"],
  75: ["Heavy snow", "snow", "snow"],
  56: ["Light freezing drizzle", "rain", "rain"],
  57: ["Freezing drizzle", "rain", "rain"],
  66: ["Light freezing rain", "rain", "rain"],
  67: ["Freezing rain", "rain", "rain"],
  77: ["Snow grains", "snow", "snow"],
  80: ["Rain showers", "rain", "rain"],
  81: ["Rain showers", "rain", "rain"],
  82: ["Violent showers", "storm", "storm"],
  85: ["Light snow showers", "snow", "snow"],
  86: ["Snow showers", "snow", "snow"],
  95: ["Thunderstorm", "storm", "storm"],
  96: ["Thunderstorm with hail", "storm", "storm"],
  99: ["Thunderstorm with hail", "storm", "storm"]
};

// Returns accurate weather description and swaps sun icons to moon icons at night.
export function describeWeather(code, isNight = false, phase = "") {
  const [rawLabel, rawIcon, family] = WEATHER[Number(code)] || ["Weather unavailable", "cloud", "cloud"];
  let icon = rawIcon;
  let label = rawLabel;
  if (isNight) {
    if (rawIcon === "sun") {
      icon = "moon";
      label = Number(code) === 0 ? "Clear night" : "Mainly clear night";
    } else if (rawIcon === "cloudsun") {
      icon = "cloudmoon";
      label = "Partly cloudy night";
    }
  } else if (phase === "sunrise" && rawIcon === "sun") {
    icon = "sunrise";
  } else if (phase === "sunset" && rawIcon === "sun") {
    icon = "sunset";
  }
  return { label, icon, family };
}

function parseMinutes(isoOrTime) {
  if (!isoOrTime) return null;
  const m = String(isoOrTime).match(/(\d{1,2}):(\d{2})/);
  if (!m) return null;
  return Number(m[1]) * 60 + Number(m[2]);
}

// Accurate day phase using real sunrise/sunset times from Open-Meteo when available.
export function dayPhase(dateOrHour = new Date(), sunTimes = null) {
  let mins;
  if (typeof dateOrHour === "number") mins = dateOrHour * 60;
  else mins = dateOrHour.getHours() * 60 + dateOrHour.getMinutes();

  const rise = parseMinutes(sunTimes?.sunrise) ?? 375; // ~06:15 fallback
  const set = parseMinutes(sunTimes?.sunset) ?? 1055; // ~17:35 fallback

  if (mins >= rise - 25 && mins < rise + 40) return "sunrise";
  if (mins >= rise + 40 && mins < 690) return "morning";       // until 11:30
  if (mins >= 690 && mins < set - 55) return "afternoon";
  if (mins >= set - 55 && mins < set + 25) return "sunset";
  if (mins >= set + 25 && mins < set + 115) return "evening";
  return "night";
}

export function isNightNow(dateOrHour = new Date(), sunTimes = null, apiIsDay = null) {
  if (typeof apiIsDay === "number" && !sunTimes?.sunrise) return apiIsDay === 0;
  const p = dayPhase(dateOrHour, sunTimes);
  return p === "night" || p === "evening";
}

// Backward-compatible helper.
export function partOfDay(hour) {
  const p = dayPhase(hour);
  if (p === "sunrise") return "morning";
  if (p === "sunset") return "evening";
  return p;
}

// Season detection aware of the hemisphere. December is winter north of the equator and
// summer south of it; `lat` comes from the detected/selected location and defaults northward.
export function seasonOf(date = new Date(), lat = null) {
  const m = date.getMonth() + 1; // 1..12
  const southern = typeof lat === "number" && Number.isFinite(lat) && lat < 0;
  if (southern) {
    if (m === 12 || m === 1 || m === 2) return "summer";
    if (m >= 3 && m <= 5) return "autumn";
    if (m >= 6 && m <= 8) return "winter";
    return "spring";
  }
  if (m === 12 || m === 1 || m === 2) return "winter";
  if (m >= 3 && m <= 5) return "spring";
  if (m >= 6 && m <= 9) return "monsoon";
  return "autumn";
}

// Short label for the daily forecast strip (Open-Meteo WMO code → plain words + icon).
export function dailyWeather(code, night = false) {
  const [label, iconName] = WEATHER[Number(code)] || ["Cloudy", "cloud"];
  return { label, icon: night && iconName === "sun" ? "moon" : iconName };
}

// The classes that set the atmosphere, for the time of day, weather family, and season.
export function atmosphereClasses(dateOrHour, family, sunTimes = null, lat = null) {
  const phase = dayPhase(dateOrHour, sunTimes);
  const weatherClass = family && family !== "clear" ? `wx-${family}` : "wx-clear";
  const d = typeof dateOrHour === "number" ? new Date() : dateOrHour;
  const season = seasonOf(d, lat);
  const classes = [`env-${phase === "sunrise" ? "morning" : phase === "sunset" ? "evening" : phase}`, `phase-${phase}`, weatherClass, `season-${season}`];
  return classes;
}

// Cities for the manual choice, used when location is not shared.
export const CITIES = [
  { name: "Dhaka", lat: 23.8103, lon: 90.4125 },
  { name: "Chattogram", lat: 22.3569, lon: 91.7832 },
  { name: "Sylhet", lat: 24.8949, lon: 91.8687 },
  { name: "Khulna", lat: 22.8456, lon: 89.5403 },
  { name: "Rajshahi", lat: 24.3745, lon: 88.6042 },
  { name: "Barishal", lat: 22.701, lon: 90.3535 },
  { name: "Rangpur", lat: 25.7439, lon: 89.2752 },
  { name: "Mymensingh", lat: 24.7471, lon: 90.4203 }
];
