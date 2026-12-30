// EMARNI Global Location Intelligence Engine
// Privacy-first multi-level location detection:
//   1. Manually selected location (never silently overwritten)
//   2. Previously approved precise device location
//   3. Automatic IP-based approximate location (no GPS popup on load; raw IP never stored)
//   4. Browser time zone fallback
//   5. Manual selection prompt
// Uses free, keyless HTTPS services: ipapi.co (fallback: ipwho.is) + Open-Meteo Geocoding API.
// Expanded dataset (195 countries, BD 8 divisions / 64 districts) lives in geo-data.js and is
// merged below; the seeded COUNTRIES list retains time-zone and approximate coordinates for
// the offline fallback path.

import {
  GEO_COUNTRIES,
  worldCountryByCode,
  searchWorldCountries,
  searchBangladeshAdmin,
  BANGLADESH,
  GEO_SOURCE
} from "./geo-data.js?v=1";

const STORE_KEY = "emarni-global-location-v1";
const RECENT_KEY = "emarni-recent-locations-v1";
const FAV_KEY = "emarni-fav-locations-v1";
const IP_CACHE_TTL = 6 * 60 * 60 * 1000; // 6 hours

export const CONTINENTS = [
  { code: "AS", name: "Asia" },
  { code: "AF", name: "Africa" },
  { code: "EU", name: "Europe" },
  { code: "NA", name: "North America" },
  { code: "SA", name: "South America" },
  { code: "OC", name: "Oceania" },
  { code: "AN", name: "Antarctica" }
];

// Core global country directory with ISO codes, capitals, continent grouping and time zones.
// The directory seeds the picker; worldwide city-level search (Open-Meteo Geocoding) extends it
// live without shipping thousands of records to the browser. Coordinates are capital-city centroid
// approximations used only for weather and time; they are never published to other users.
export const COUNTRIES = [
  // Asia
  { code: "BD", capital: "Dhaka", name: "Bangladesh", continent: "AS", tz: "Asia/Dhaka", lat: 23.8103, lon: 90.4125, unit: "metric" },
  { code: "IN", capital: "New Delhi", name: "India", continent: "AS", tz: "Asia/Kolkata", lat: 28.6139, lon: 77.2090, unit: "metric" },
  { code: "PK", capital: "Islamabad", name: "Pakistan", continent: "AS", tz: "Asia/Karachi", lat: 33.6844, lon: 73.0479, unit: "metric" },
  { code: "NP", capital: "Kathmandu", name: "Nepal", continent: "AS", tz: "Asia/Kathmandu", lat: 27.7172, lon: 85.3240, unit: "metric" },
  { code: "LK", capital: "Sri Jayawardenepura Kotte", name: "Sri Lanka", continent: "AS", tz: "Asia/Colombo", lat: 6.9271, lon: 79.8612, unit: "metric" },
  { code: "AE", capital: "Abu Dhabi", name: "United Arab Emirates", continent: "AS", tz: "Asia/Dubai", lat: 24.4539, lon: 54.3773, unit: "metric" },
  { code: "SA", capital: "Riyadh", name: "Saudi Arabia", continent: "AS", tz: "Asia/Riyadh", lat: 24.7136, lon: 46.6753, unit: "metric" },
  { code: "QA", capital: "Doha", name: "Qatar", continent: "AS", tz: "Asia/Qatar", lat: 25.2854, lon: 51.5310, unit: "metric" },
  { code: "KW", capital: "Kuwait City", name: "Kuwait", continent: "AS", tz: "Asia/Kuwait", lat: 29.3759, lon: 47.9774, unit: "metric" },
  { code: "OM", capital: "Muscat", name: "Oman", continent: "AS", tz: "Asia/Muscat", lat: 23.5880, lon: 58.3829, unit: "metric" },
  { code: "IL", capital: "Jerusalem", name: "Israel", continent: "AS", tz: "Asia/Jerusalem", lat: 31.7683, lon: 35.2137, unit: "metric" },
  { code: "TR", capital: "Ankara", name: "Türkiye", continent: "AS", tz: "Europe/Istanbul", lat: 39.9334, lon: 32.8597, unit: "metric" },
  { code: "MY", capital: "Kuala Lumpur", name: "Malaysia", continent: "AS", tz: "Asia/Kuala_Lumpur", lat: 3.1390, lon: 101.6869, unit: "metric" },
  { code: "SG", capital: "Singapore", name: "Singapore", continent: "AS", tz: "Asia/Singapore", lat: 1.3521, lon: 103.8198, unit: "metric" },
  { code: "ID", capital: "Jakarta", name: "Indonesia", continent: "AS", tz: "Asia/Jakarta", lat: -6.2088, lon: 106.8456, unit: "metric" },
  { code: "PH", capital: "Manila", name: "Philippines", continent: "AS", tz: "Asia/Manila", lat: 14.5995, lon: 120.9842, unit: "metric" },
  { code: "TH", capital: "Bangkok", name: "Thailand", continent: "AS", tz: "Asia/Bangkok", lat: 13.7563, lon: 100.5018, unit: "metric" },
  { code: "VN", capital: "Hanoi", name: "Vietnam", continent: "AS", tz: "Asia/Ho_Chi_Minh", lat: 21.0285, lon: 105.8542, unit: "metric" },
  { code: "JP", capital: "Tokyo", name: "Japan", continent: "AS", tz: "Asia/Tokyo", lat: 35.6762, lon: 139.6503, unit: "metric" },
  { code: "KR", capital: "Seoul", name: "South Korea", continent: "AS", tz: "Asia/Seoul", lat: 37.5665, lon: 126.9780, unit: "metric" },
  { code: "CN", capital: "Beijing", name: "China", continent: "AS", tz: "Asia/Shanghai", lat: 39.9042, lon: 116.4074, unit: "metric" },
  { code: "KZ", capital: "Astana", name: "Kazakhstan", continent: "AS", tz: "Asia/Almaty", lat: 48.0196, lon: 66.9237, unit: "metric" },
  // Europe
  { code: "GB", capital: "London", name: "United Kingdom", continent: "EU", tz: "Europe/London", lat: 51.5072, lon: -0.1276, unit: "metric" },
  { code: "IE", capital: "Dublin", name: "Ireland", continent: "EU", tz: "Europe/Dublin", lat: 53.3498, lon: -6.2603, unit: "metric" },
  { code: "DE", capital: "Berlin", name: "Germany", continent: "EU", tz: "Europe/Berlin", lat: 52.5200, lon: 13.4050, unit: "metric" },
  { code: "FR", capital: "Paris", name: "France", continent: "EU", tz: "Europe/Paris", lat: 48.8566, lon: 2.3522, unit: "metric" },
  { code: "ES", capital: "Madrid", name: "Spain", continent: "EU", tz: "Europe/Madrid", lat: 40.4168, lon: -3.7038, unit: "metric" },
  { code: "PT", capital: "Lisbon", name: "Portugal", continent: "EU", tz: "Europe/Lisbon", lat: 38.7223, lon: -9.1393, unit: "metric" },
  { code: "IT", capital: "Rome", name: "Italy", continent: "EU", tz: "Europe/Rome", lat: 41.9028, lon: 12.4964, unit: "metric" },
  { code: "NL", capital: "Amsterdam", name: "Netherlands", continent: "EU", tz: "Europe/Amsterdam", lat: 52.3676, lon: 4.9041, unit: "metric" },
  { code: "BE", capital: "Brussels", name: "Belgium", continent: "EU", tz: "Europe/Brussels", lat: 50.8503, lon: 4.3517, unit: "metric" },
  { code: "CH", capital: "Bern", name: "Switzerland", continent: "EU", tz: "Europe/Zurich", lat: 46.9480, lon: 7.4474, unit: "metric" },
  { code: "AT", capital: "Vienna", name: "Austria", continent: "EU", tz: "Europe/Vienna", lat: 48.2082, lon: 16.3738, unit: "metric" },
  { code: "PL", capital: "Warsaw", name: "Poland", continent: "EU", tz: "Europe/Warsaw", lat: 52.2297, lon: 21.0122, unit: "metric" },
  { code: "SE", capital: "Stockholm", name: "Sweden", continent: "EU", tz: "Europe/Stockholm", lat: 59.3293, lon: 18.0686, unit: "metric" },
  { code: "NO", capital: "Oslo", name: "Norway", continent: "EU", tz: "Europe/Oslo", lat: 59.9139, lon: 10.7522, unit: "metric" },
  { code: "DK", capital: "Copenhagen", name: "Denmark", continent: "EU", tz: "Europe/Copenhagen", lat: 55.6761, lon: 12.5683, unit: "metric" },
  { code: "FI", capital: "Helsinki", name: "Finland", continent: "EU", tz: "Europe/Helsinki", lat: 60.1699, lon: 24.9384, unit: "metric" },
  { code: "GR", capital: "Athens", name: "Greece", continent: "EU", tz: "Europe/Athens", lat: 37.9838, lon: 23.7275, unit: "metric" },
  { code: "CZ", capital: "Prague", name: "Czechia", continent: "EU", tz: "Europe/Prague", lat: 50.0755, lon: 14.4378, unit: "metric" },
  { code: "HU", capital: "Budapest", name: "Hungary", continent: "EU", tz: "Europe/Budapest", lat: 47.4979, lon: 19.0402, unit: "metric" },
  { code: "RO", capital: "Bucharest", name: "Romania", continent: "EU", tz: "Europe/Bucharest", lat: 44.4268, lon: 26.1025, unit: "metric" },
  // North America
  { code: "US", capital: "Washington, D.C.", name: "United States", continent: "NA", tz: "America/New_York", lat: 38.9072, lon: -77.0369, unit: "imperial" },
  { code: "CA", capital: "Ottawa", name: "Canada", continent: "NA", tz: "America/Toronto", lat: 45.4215, lon: -75.6972, unit: "metric" },
  { code: "MX", capital: "Mexico City", name: "Mexico", continent: "NA", tz: "America/Mexico_City", lat: 19.4326, lon: -99.1332, unit: "metric" },
  { code: "CU", capital: "Havana", name: "Cuba", continent: "NA", tz: "America/Havana", lat: 23.1136, lon: -82.3666, unit: "metric" },
  { code: "GT", capital: "Guatemala City", name: "Guatemala", continent: "NA", tz: "America/Guatemala", lat: 14.6349, lon: -90.5069, unit: "metric" },
  { code: "CR", capital: "San José", name: "Costa Rica", continent: "NA", tz: "America/Costa_Rica", lat: 9.9281, lon: -84.0907, unit: "metric" },
  { code: "PA", capital: "Panama City", name: "Panama", continent: "NA", tz: "America/Panama", lat: 8.9824, lon: -79.5199, unit: "metric" },
  { code: "JM", capital: "Kingston", name: "Jamaica", continent: "NA", tz: "America/Jamaica", lat: 18.0179, lon: -76.8099, unit: "metric" },
  // South America
  { code: "BR", capital: "Brasília", name: "Brazil", continent: "SA", tz: "America/Sao_Paulo", lat: -15.7942, lon: -47.8822, unit: "metric" },
  { code: "AR", capital: "Buenos Aires", name: "Argentina", continent: "SA", tz: "America/Argentina/Buenos_Aires", lat: -34.6037, lon: -58.3816, unit: "metric" },
  { code: "CO", capital: "Bogotá", name: "Colombia", continent: "SA", tz: "America/Bogota", lat: 4.7110, lon: -74.0721, unit: "metric" },
  { code: "PE", capital: "Lima", name: "Peru", continent: "SA", tz: "America/Lima", lat: -12.0464, lon: -77.0428, unit: "metric" },
  { code: "CL", capital: "Santiago", name: "Chile", continent: "SA", tz: "America/Santiago", lat: -33.4489, lon: -70.6693, unit: "metric" },
  { code: "VE", capital: "Caracas", name: "Venezuela", continent: "SA", tz: "America/Caracas", lat: 10.4806, lon: -66.9036, unit: "metric" },
  { code: "UY", capital: "Montevideo", name: "Uruguay", continent: "SA", tz: "America/Montevideo", lat: -34.9011, lon: -56.1645, unit: "metric" },
  { code: "EC", capital: "Quito", name: "Ecuador", continent: "SA", tz: "America/Guayaquil", lat: -0.1807, lon: -78.4678, unit: "metric" },
  // Africa
  { code: "ZA", capital: "Pretoria", name: "South Africa", continent: "AF", tz: "Africa/Johannesburg", lat: -25.7479, lon: 28.2293, unit: "metric" },
  { code: "EG", capital: "Cairo", name: "Egypt", continent: "AF", tz: "Africa/Cairo", lat: 30.0444, lon: 31.2357, unit: "metric" },
  { code: "NG", capital: "Abuja", name: "Nigeria", continent: "AF", tz: "Africa/Lagos", lat: 9.0579, lon: 7.4951, unit: "metric" },
  { code: "KE", capital: "Nairobi", name: "Kenya", continent: "AF", tz: "Africa/Nairobi", lat: -1.2921, lon: 36.8219, unit: "metric" },
  { code: "MA", capital: "Rabat", name: "Morocco", continent: "AF", tz: "Africa/Casablanca", lat: 34.0209, lon: -6.8416, unit: "metric" },
  { code: "GH", capital: "Accra", name: "Ghana", continent: "AF", tz: "Africa/Accra", lat: 5.6037, lon: -0.1870, unit: "metric" },
  { code: "ET", capital: "Addis Ababa", name: "Ethiopia", continent: "AF", tz: "Africa/Addis_Ababa", lat: 9.0250, lon: 38.7469, unit: "metric" },
  { code: "TZ", capital: "Dodoma", name: "Tanzania", continent: "AF", tz: "Africa/Dar_es_Salaam", lat: -6.1659, lon: 39.2026, unit: "metric" },
  { code: "DZ", capital: "Algiers", name: "Algeria", continent: "AF", tz: "Africa/Algiers", lat: 36.7538, lon: 3.0588, unit: "metric" },
  { code: "TN", capital: "Tunis", name: "Tunisia", continent: "AF", tz: "Africa/Tunis", lat: 36.8065, lon: 10.1815, unit: "metric" },
  { code: "UG", capital: "Kampala", name: "Uganda", continent: "AF", tz: "Africa/Kampala", lat: 0.3476, lon: 32.5825, unit: "metric" },
  { code: "CI", capital: "Yamoussoukro", name: "Côte d'Ivoire", continent: "AF", tz: "Africa/Abidjan", lat: 6.8276, lon: -5.2893, unit: "metric" },
  // Oceania
  { code: "AU", capital: "Canberra", name: "Australia", continent: "OC", tz: "Australia/Sydney", lat: -35.2809, lon: 149.1300, unit: "metric" },
  { code: "NZ", capital: "Wellington", name: "New Zealand", continent: "OC", tz: "Pacific/Auckland", lat: -41.2865, lon: 174.7762, unit: "metric" },
  { code: "FJ", capital: "Suva", name: "Fiji", continent: "OC", tz: "Pacific/Fiji", lat: -18.1248, lon: 178.4501, unit: "metric" },
  { code: "PG", capital: "Port Moresby", name: "Papua New Guinea", continent: "OC", tz: "Pacific/Port_Moresby", lat: -9.4438, lon: 147.1803, unit: "metric" },
  { code: "PF", capital: "Papeete", name: "French Polynesia", continent: "OC", tz: "Pacific/Tahiti", lat: -17.6509, lon: -149.4260, unit: "metric" },
  // Antarctica
  { code: "AQ", capital: "McMurdo Station", name: "Antarctica", continent: "AN", tz: "Antarctica/McMurdo", lat: -77.8419, lon: 166.6863, unit: "metric" }
];

// Search the merged directory: expanded 195-country dataset (name / ISO / capital / continent)
// plus the seeded timezone+coordinate list. Results are de-duplicated by ISO code or name.
export function searchCountries(query = "", continentCode = "") {
  const q = String(query || "").trim().toLowerCase();
  const world = searchWorldCountries(q, continentCode);
  const local = COUNTRIES.filter(c => {
    if (continentCode && c.continent !== continentCode) return false;
    if (!q) return true;
    return (
      c.name.toLowerCase().includes(q) ||
      (c.code || "").toLowerCase() === q ||
      (c.code || "").toLowerCase().startsWith(q)
    );
  });
  const byKey = new Map();
  for (const c of [...world, ...local]) {
    const key = (c.code || c.name || "").toUpperCase();
    if (!key) continue;
    if (byKey.has(key)) Object.assign(byKey.get(key), c);
    else byKey.set(key, { ...c });
  }
  return [...byKey.values()];
}

export function countryByCode(code) {
  const world = worldCountryByCode(code);
  if (world) {
    const local = COUNTRIES.find(c => c.code === world.code);
    return local ? { ...local, ...world } : world;
  }
  return COUNTRIES.find(c => c.code === String(code || "").toUpperCase()) || null;
}

// Bangladesh administrative hierarchy (8 divisions, 64 districts) exposed for the location UI.
export { searchBangladeshAdmin, BANGLADESH, GEO_SOURCE, GEO_COUNTRIES };

// Approximate-IP reliability flag: providers can misplace VPN/proxy users; the UI shows the source
// label and never presents IP location as house-level precision.
export function locationReliability(loc) {
  if (!loc) return "none";
  if (loc.source === "device") return "precise";
  if (loc.source === "manual") return "chosen";
  if (loc.source === "ip") return "approximate";
  return "estimated";
}

function readJSON(key, fallback = null) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJSON(key, val) {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {
    // Storage unavailable; keep working in memory.
  }
}

export function accuracyLabel(source) {
  if (source === "device") return "Precise device location";
  if (source === "ip") return "Approximate IP location";
  if (source === "manual") return "Manually selected";
  return "Estimated location";
}

export function getSavedLocation() {
  return readJSON(STORE_KEY, null);
}

export function saveLocation(loc) {
  const clean = {
    source: loc.source || "manual", // manual | device | ip | timezone
    mode: loc.mode || "auto",       // auto | ip | device | manual
    unit: loc.unit || (loc.countryCode === "US" ? "imperial" : "metric"),
    planet: "Earth",
    continent: String(loc.continent || "").slice(0, 40),
    country: String(loc.country || "").slice(0, 64),
    countryCode: String(loc.countryCode || "").toUpperCase().slice(0, 4),
    region: String(loc.region || "").slice(0, 80),
    city: String(loc.city || "").slice(0, 80),
    area: String(loc.area || "").slice(0, 80),
    street: String(loc.street || "").slice(0, 100),
    building: String(loc.building || "").slice(0, 80),
    postalCode: String(loc.postalCode || "").slice(0, 24),
    timezone: String(loc.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC").slice(0, 64),
    lat: Number.isFinite(Number(loc.lat)) ? Number(loc.lat) : null,
    lon: Number.isFinite(Number(loc.lon)) ? Number(loc.lon) : null,
    updatedAt: Date.now()
  };
  writeJSON(STORE_KEY, clean);
  if (clean.city || clean.country) pushRecent(clean);
  return clean;
}

export function clearSavedLocation() {
  try {
    localStorage.removeItem(STORE_KEY);
    localStorage.removeItem("emarni-place");
    localStorage.removeItem("emarni-weather");
  } catch {}
}

export function formatBreadcrumb(loc) {
  if (!loc) return "Earth";
  return ["Earth", loc.continent, loc.country, loc.region, loc.city, loc.area, loc.street, loc.building]
    .filter(Boolean)
    .join(" → ");
}

export function shortPlaceLabel(loc) {
  if (!loc) return "Global";
  if (loc.city && loc.country) return `${loc.city}, ${loc.country}`;
  return loc.city || loc.region || loc.country || loc.timezone || "Your area";
}

function pushRecent(loc) {
  const list = readJSON(RECENT_KEY, []).filter(x => !(x.city === loc.city && x.countryCode === loc.countryCode));
  list.unshift({
    city: loc.city,
    region: loc.region,
    country: loc.country,
    countryCode: loc.countryCode,
    continent: loc.continent,
    lat: loc.lat,
    lon: loc.lon,
    timezone: loc.timezone
  });
  writeJSON(RECENT_KEY, list.slice(0, 6));
}

export function getRecentLocations() {
  return readJSON(RECENT_KEY, []);
}

export function getFavoriteLocations() {
  return readJSON(FAV_KEY, []);
}

export function toggleFavoriteLocation(loc) {
  if (!loc?.city && !loc?.country) return getFavoriteLocations();
  const favs = getFavoriteLocations();
  const idx = favs.findIndex(x => x.city === loc.city && x.countryCode === loc.countryCode);
  if (idx >= 0) favs.splice(idx, 1);
  else favs.unshift({ city: loc.city, region: loc.region, country: loc.country, countryCode: loc.countryCode, continent: loc.continent, lat: loc.lat, lon: loc.lon, timezone: loc.timezone });
  const trimmed = favs.slice(0, 10);
  writeJSON(FAV_KEY, trimmed);
  return trimmed;
}

// Continent lookup from ISO country code (fallback helper).
function continentForCode(code) {
  const world = worldCountryByCode(code);
  if (world) return world.continentName || "";
  const found = COUNTRIES.find(c => c.code === String(code || "").toUpperCase());
  if (!found) return "";
  return CONTINENTS.find(ct => ct.code === found.continent)?.name || "";
}

// Approximate IP geolocation WITHOUT storing raw IP or requesting GPS permission.
export async function detectIpLocation() {
  const cached = getSavedLocation();
  if (cached && cached.source === "ip" && cached.lat != null && Date.now() - (cached.updatedAt || 0) < IP_CACHE_TTL) {
    return cached;
  }

  // Provider 1: ipapi.co (HTTPS, JSON, no key required for low-volume client checks)
  try {
    const res = await fetch("https://ipapi.co/json/", { cache: "no-store" });
    if (res.ok) {
      const d = await res.json();
      if (!d.error && Number.isFinite(Number(d.latitude)) && Number.isFinite(Number(d.longitude))) {
        return saveLocation({
          source: "ip",
          mode: "auto",
          continent: continentForCode(d.country_code) || d.continent_code || "",
          country: d.country_name || "",
          countryCode: d.country_code || "",
          region: d.region || "",
          city: d.city || "",
          postalCode: d.postal || "",
          timezone: d.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
          lat: Number(d.latitude),
          lon: Number(d.longitude),
          unit: d.country_code === "US" ? "imperial" : "metric"
        });
      }
    }
  } catch { /* fallback below */ }

  // Provider 2: ipwho.is (HTTPS, JSON, free fallback)
  try {
    const res = await fetch("https://ipwho.is/", { cache: "no-store" });
    if (res.ok) {
      const d = await res.json();
      if (d.success !== false && Number.isFinite(Number(d.latitude)) && Number.isFinite(Number(d.longitude))) {
        return saveLocation({
          source: "ip",
          mode: "auto",
          continent: d.continent || continentForCode(d.country_code),
          country: d.country || "",
          countryCode: d.country_code || "",
          region: d.region || "",
          city: d.city || "",
          postalCode: d.postal || "",
          timezone: d.timezone?.id || Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
          lat: Number(d.latitude),
          lon: Number(d.longitude),
          unit: d.country_code === "US" ? "imperial" : "metric"
        });
      }
    }
  } catch { /* fallback to timezone below */ }

  return null;
}

// Fallback using browser timezone (never claims exact city/address).
export function timezoneFallback() {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const guess = COUNTRIES.find(c => c.tz === tz) || null;
  if (guess) {
    return {
      source: "timezone",
      mode: "auto",
      unit: guess.unit,
      continent: CONTINENTS.find(ct => ct.code === guess.continent)?.name || "",
      country: guess.name,
      countryCode: guess.code,
      region: "",
      city: guess.tz.split("/").pop().replace(/_/g, " "),
      timezone: tz,
      lat: guess.lat,
      lon: guess.lon
    };
  }
  return {
    source: "timezone",
    mode: "auto",
    unit: "metric",
    continent: "",
    country: "",
    countryCode: "",
    region: "",
    city: "",
    timezone: tz,
    lat: null,
    lon: null
  };
}

// Master priority resolver (never silently overwrites manual choice).
export async function resolveBestLocation() {
  const saved = getSavedLocation();
  if (saved?.mode === "manual" && saved.lat != null) return saved;
  if (saved?.source === "device" && saved.lat != null) return saved;
  if (saved?.source === "ip" && saved.lat != null && Date.now() - (saved.updatedAt || 0) < IP_CACHE_TTL) {
    return saved;
  }
  const ipLoc = await detectIpLocation();
  if (ipLoc) return ipLoc;
  if (saved?.lat != null) return saved;
  return timezoneFallback();
}

// Live worldwide city/town/area search powered by Open-Meteo Geocoding API (Unicode, international scripts).
export async function searchGlobalPlaces(query, countryCode = "") {
  const q = String(query || "").trim();
  if (q.length < 2) return [];
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=12&language=en&format=json`;
  const res = await fetch(url);
  if (!res.ok) return [];
  const data = await res.json();
  let results = Array.isArray(data.results) ? data.results : [];
  if (countryCode) {
    const cc = countryCode.toUpperCase();
    const filtered = results.filter(r => String(r.country_code || "").toUpperCase() === cc);
    if (filtered.length) results = filtered;
  }
  return results.map(r => ({
    city: r.name || "",
    region: r.admin1 || "",
    area: r.admin2 || "",
    country: r.country || "",
    countryCode: String(r.country_code || "").toUpperCase(),
    continent: continentForCode(r.country_code),
    lat: Number(r.latitude),
    lon: Number(r.longitude),
    timezone: r.timezone || "UTC"
  }));
}
