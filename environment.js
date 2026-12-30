// EMARNI Global Weather & Location Atmosphere Engine
// Automatic worldwide IP-based detection on first load (zero GPS popup),
// 8-level manual global location selector, °C/°F toggle, Open-Meteo weather,
// and accurate sunrise/sunset day/night atmosphere.
import { describeWeather, atmosphereClasses, dayPhase, isNightNow, seasonOf, dailyWeather, CITIES } from "./envcore.js";
import {
  CONTINENTS, COUNTRIES, accuracyLabel, getSavedLocation, saveLocation, clearSavedLocation,
  formatBreadcrumb, shortPlaceLabel, getRecentLocations, getFavoriteLocations, toggleFavoriteLocation,
  resolveBestLocation, detectIpLocation, searchGlobalPlaces, searchCountries, countryByCode, locationReliability,
  BANGLADESH, searchBangladeshAdmin
} from "./location-engine.js";
import { getPref, onPrefs } from "./prefs.js?v=9";
import { icon } from "./icons.js";
import { $, esc, toast, timeOf } from "./ui.js";

const WEATHER_KEY = "emarni-weather";
const WEATHER_TTL = 15 * 60 * 1000;
const RECHECK = 5 * 60 * 1000;

let loc = null;
let weather = null;
let lastClasses = [];
let started = false;
let lastPhase = "";

function readJSON(key) {
  try { return JSON.parse(localStorage.getItem(key) || "null"); } catch { return null; }
}
function writeJSON(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
}

function fmtTemp(cVal, unit = "metric") {
  if (!Number.isFinite(Number(cVal))) return "--";
  const c = Number(cVal);
  return unit === "imperial" ? `${Math.round(c * 9 / 5 + 32)}°F` : `${Math.round(c)}°C`;
}
function fmtWind(kmh, unit = "metric") {
  if (!Number.isFinite(Number(kmh))) return "--";
  return unit === "imperial" ? `${Math.round(Number(kmh) * 0.621371)} mph` : `${Math.round(Number(kmh))} km/h`;
}

function windCompass(deg) {
  if (!Number.isFinite(Number(deg))) return "";
  const dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  return dirs[Math.round(((Number(deg) % 360) + 360) % 360 / 45) % 8];
}

function fmtTempShort(cVal, unit = "metric") {
  if (!Number.isFinite(Number(cVal))) return "--";
  return unit === "imperial" ? `${Math.round(cVal * 9 / 5 + 32)}°` : `${Math.round(cVal)}°`;
}

// Compact 6-hour strip + 3-day row rendered inside the weather popover.
function renderForecast(unit) {
  const box = $("#envForecast");
  if (!box) return;
  if (!weather || (!Array.isArray(weather.hourly) || !weather.hourly.length) && (!Array.isArray(weather.daily) || !weather.daily.length)) {
    box.innerHTML = "";
    return;
  }
  const cellStyle = "display:grid;gap:2px;justify-items:center;text-align:center;min-width:44px;";
  const smallStyle = "font-size:10px;opacity:.75;";
  const hourRow = (weather.hourly || []).slice(0, 6).map(h => {
    const w = dailyWeather(h.code, false);
    const label = new Date(h.time).toLocaleTimeString([], { hour: "2-digit" });
    return `<div style="${cellStyle}"><small style="${smallStyle}">${esc(label)}</small><span style="font-size:15px;">${icon(w.icon)}</span><b style="font-size:12px;">${fmtTempShort(h.temp, unit)}</b>${Number(h.precip) > 10 ? `<em style="font-size:9px;color:#7dd3fc;font-style:normal;">${h.precip}%</em>` : "<em style='font-size:9px;opacity:0'></em>"}</div>`;
  }).join("");
  const dayRow = (weather.daily || []).slice(0, 3).map((d, i) => {
    const w = dailyWeather(d.code, false);
    const label = i === 0 ? "Today" : new Date(d.date).toLocaleDateString([], { weekday: "short" });
    return `<div style="${cellStyle}"><small style="${smallStyle}">${esc(label)}</small><span style="font-size:15px;">${icon(w.icon)}</span><b style="font-size:12px;">${fmtTempShort(d.tmax, unit)}</b><i style="font-size:10px;opacity:.6;font-style:normal;">${fmtTempShort(d.tmin, unit)}</i></div>`;
  }).join("");
  box.innerHTML =
    `<div style="display:flex;gap:10px;overflow-x:auto;padding-bottom:2px;">${hourRow}</div>` +
    `<div style="display:flex;gap:10px;border-top:1px solid var(--line,rgba(148,163,184,.2));padding-top:6px;">${dayRow}</div>`;
}

function mountWeatherMeta() {
  const pop = $("#envPop");
  if (!pop || $("#envUpdated")) return;

  const extra = document.createElement("div");
  extra.id = "envExtra";
  extra.style.cssText = "display:grid;gap:6px;margin-top:8px;font-size:12px;min-width:240px;";
  extra.innerHTML = `
    <div id="envAccuracy" class="hint" style="font-size:11.5px;"></div>
    <div style="display:flex;gap:6px;flex-wrap:wrap;">
      <button class="chip" type="button" id="envOpenGlobal">Global Selector</button>
      <button class="chip" type="button" id="envUnitToggle">°C / °F</button>
      <button class="chip" type="button" id="envAutoIp">Auto IP</button>
      <button class="chip" type="button" id="envRetry" hidden>Retry</button>
    </div>
    <div id="envForecast" style="display:grid;gap:8px;margin-top:4px;"></div>
    <div id="envDetails" class="hint" style="font-size:11.5px;display:grid;gap:2px;"></div>
    <div id="envUpdated" class="env-updated hint" style="font-size:11px;display:grid;gap:2px;"></div>
  `;
  pop.appendChild(extra);

  $("#envOpenGlobal")?.addEventListener("click", () => {
    $("#envPop")?.classList.add("hidden");
    openGlobalLocationModal();
  });
  $("#envUnitToggle")?.addEventListener("click", () => {
    if (!loc) return;
    loc = saveLocation({ ...loc, unit: loc.unit === "imperial" ? "metric" : "imperial" });
    paintWeather();
    toast.success(`Switched to ${loc.unit === "imperial" ? "Fahrenheit (°F, mph)" : "Celsius (°C, km/h)"}.`);
  });
  $("#envAutoIp")?.addEventListener("click", async () => {
    toast.loading("Detecting approximate location…");
    const ip = await detectIpLocation();
    if (ip) {
      loc = ip;
      paintPlace();
      refreshWeather(true);
      toast.success(`Location updated to ${shortPlaceLabel(loc)}.`);
    } else {
      toast.warning("Could not detect your approximate location. Please choose manually.");
    }
  });
  $("#envRetry")?.addEventListener("click", () => {
    refreshWeather(true);
    toast.info("Refreshing weather…");
  });
}

export async function initEnvironment() {
  if (started) return;
  started = true;
  weather = readJSON(WEATHER_KEY);

  const dirCountries = searchCountries()
    .slice()
    .sort((a, b) => String(a.name).localeCompare(String(b.name)));
  $("#envCitySel").innerHTML = `<option value="">Choose a country or capital</option>${dirCountries.map(c => `<option value="${esc(c.code || c.name)}">${esc((c.capital ? c.capital + ", " : "") + c.name)}</option>`).join("")}`;
  $("#envBtn").addEventListener("click", () => $("#envPop").classList.toggle("hidden"));
  $("#envUseLoc").textContent = "Use My Precise Location";
  $("#envUseLoc").addEventListener("click", requestLocation);
  $("#envCitySel").addEventListener("change", event => { chooseCity(event.target.value).catch(() => toast("Could not load that place right now.")); });
  document.addEventListener("click", event => {
    if (!event.target.closest("#envPop, #envBtn")) $("#envPop").classList.add("hidden");
  }, true);

  mountWeatherMeta();
  onPrefs(applyAtmosphere);

  tickClock();
  setInterval(tickClock, 1000);
  setInterval(() => refreshWeather(false), RECHECK);

  // Automatic multi-level detection (never prompts GPS on initial load!).
  loc = await resolveBestLocation();
  if (loc?.lat != null) {
    paintPlace();
    paintWeather();
    refreshWeather(false);
  } else {
    showNoPlace();
  }
}

function localNowDate() {
  return new Date();
}

function tickClock() {
  const now = localNowDate();
  const tz = loc?.timezone || undefined;
  try {
    $("#envTime").textContent = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", timeZone: tz });
    $("#envDate").textContent = now.toLocaleDateString([], { weekday: "long", day: "numeric", month: "short", year: "numeric", timeZone: tz });
  } catch {
    $("#envTime").textContent = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    $("#envDate").textContent = now.toLocaleDateString([], { weekday: "long", day: "numeric", month: "short", year: "numeric" });
  }
  const phase = dayPhase(now, currentSunTimes());
  if (phase !== lastPhase) {
    lastPhase = phase;
    paintWeather();
  }
  applyAtmosphere();
}

function currentSunTimes() {
  if (!weather?.sunrise && !weather?.sunset) return null;
  return { sunrise: weather.sunrise, sunset: weather.sunset };
}

function applyAtmosphere() {
  const root = document.documentElement;
  const now = localNowDate();
  const sunTimes = currentSunTimes();
  const family = weather ? describeWeather(weather.code, isNightNow(now, sunTimes, weather.isDay)).family : "clear";
  const enabled = getPref("envTheme") && getPref("theme") === "weather";
  const next = enabled ? atmosphereClasses(now, family, sunTimes, loc?.lat) : [];
  if (next.join(" ") === lastClasses.join(" ")) return;
  lastClasses.forEach(name => root.classList.remove(name));
  next.forEach(name => root.classList.add(name));
  lastClasses = next;
}

function paintPlace() {
  const label = shortPlaceLabel(loc);
  $("#envCity").innerHTML = `${icon("pin")}${esc(label)}`;
  const acc = $("#envAccuracy");
  if (acc) {
    acc.textContent = loc ? `Weather for ${label} · ${accuracyLabel(loc.source)}` : "";
  }
}

function showNoPlace() {
  const now = localNowDate();
  const phase = dayPhase(now, null);
  const night = phase === "night" || phase === "evening";
  const d = describeWeather(0, night, phase);
  $("#envIcon").innerHTML = icon(d.icon);
  $("#envBar")?.setAttribute("data-phase", phase);
  $("#envCity").innerHTML = `${icon("pin")}Choose a city`;
  $("#envCond").textContent = night ? "Clear night · Select location" : "Select your location";
  $("#envTemp").textContent = "--°C";
  $("#envHum").innerHTML = "";
  $("#envWind").innerHTML = "";
}

function paintWeather() {
  const now = localNowDate();
  const sunTimes = currentSunTimes();
  const phase = dayPhase(now, sunTimes);
  const night = isNightNow(now, sunTimes, weather?.isDay);
  const bar = $("#envBar");
  if (bar) {
    bar.setAttribute("data-phase", phase);
    bar.setAttribute("data-season", seasonOf(now));
  }
  if (!weather) {
    showNoPlace();
    return;
  }
  const unit = loc?.unit || "metric";
  const d = describeWeather(weather.code, night, phase);
  const ic = $("#envIcon");
  ic.innerHTML = icon(d.icon);
  ic.classList.toggle("is-night", night);
  ic.classList.toggle("is-sun", !night && (d.icon === "sun" || d.icon === "sunrise" || d.icon === "sunset"));
  if (bar) bar.setAttribute("data-wx", d.family);
  renderWeatherFX(d.family, night, phase);
  $("#envTemp").textContent = fmtTemp(weather.tempC, unit);
  const southern = Number(loc?.lat) < 0;
  const seasonNote = seasonOf(now, loc?.lat) === "winter" && d.family === "clear" && (phase === "morning" || night)
    ? (southern ? " · Southern winter" : " · Cool winter") : "";
  $("#envCond").textContent = `${d.label}${seasonNote}`;
  $("#envHum").innerHTML = `${icon("droplet")}${weather.hum}%`;
  const gustTxt = Number.isFinite(weather.gustKmh) && weather.gustKmh > weather.windKmh + 5 ? ` · gusts ${fmtWind(weather.gustKmh, unit)}` : "";
  $("#envWind").innerHTML = `${icon("wind")}${fmtWind(weather.windKmh, unit)}${weather.windDir != null ? " " + windCompass(weather.windDir) : ""}${gustTxt}`;

  const det = $("#envDetails");
  if (det) {
    const bits = [];
    if (weather.feelsC != null) bits.push(`Feels like ${fmtTemp(weather.feelsC, unit)}`);
    if (weather.clouds != null) bits.push(`Clouds ${weather.clouds}%`);
    if (weather.precipProb != null) bits.push(`Rain ${weather.precipProb}%`);
    if (weather.uv != null) bits.push(`UV ${weather.uv}`);
    if (Number.isFinite(weather.visM)) bits.push(weather.visM >= 9000 ? "Excellent visibility" : `Visibility ${(weather.visM / 1000).toFixed(1)} km`);
    det.textContent = bits.join(" · ");
  }
  renderForecast(unit);

  const upd = $("#envUpdated");
  if (upd) {
    const rise = weather.sunrise ? weather.sunrise.split("T")[1] : "";
    const set = weather.sunset ? weather.sunset.split("T")[1] : "";
    const sunLine = rise && set ? `<span>Sunrise ${esc(rise)} · Sunset ${esc(set)}</span>` : "";
    const stale = Date.now() - (weather.at || 0) > WEATHER_TTL * 2 ? " (cached)" : "";
    upd.innerHTML = `${sunLine}<span>Updated ${esc(timeOf(weather.at || Date.now()))}${stale}</span>`;
  }
}

function placeKey() {
  return loc?.lat != null && loc?.lon != null ? `${loc.lat.toFixed(2)},${loc.lon.toFixed(2)}` : "";
}

async function refreshWeather(force) {
  if (!loc || loc.lat == null || loc.lon == null) return;
  const pk = placeKey();
  const cached = weather && weather.place === pk && Date.now() - weather.at < WEATHER_TTL;
  if (!force && cached) {
    paintWeather();
    applyAtmosphere();
    return;
  }
  try {
    const url = [
      "https://api.open-meteo.com/v1/forecast",
      `?latitude=${loc.lat}&longitude=${loc.lon}`,
      "&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,cloud_cover,wind_speed_10m,wind_direction_10m,wind_gusts_10m,visibility,is_day",
      "&hourly=temperature_2m,weather_code,precipitation_probability",
      "&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,wind_speed_10m_max,sunrise,sunset,uv_index_max",
      "&timezone=auto&forecast_days=3"
    ].join("");
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Weather service replied ${res.status}`);
    const data = await res.json();
    const c = data.current || {};
    const daily = data.daily || {};
    const hourly = data.hourly || {};

    // Next 12 hourly steps (every 2 hours) for the quick strip.
    let hourlyStrip = [];
    if (Array.isArray(hourly.time) && hourly.time.length) {
      const nowMs = Date.now();
      let startIdx = hourly.time.findIndex(t => new Date(t).getTime() >= nowMs - 3600_000);
      if (startIdx < 0) startIdx = 0;
      for (let i = startIdx; i < Math.min(startIdx + 24, hourly.time.length); i += 2) {
        hourlyStrip.push({
          time: hourly.time[i],
          temp: Number(hourly.temperature_2m?.[i]),
          code: Number(hourly.weather_code?.[i] ?? 0),
          precip: Math.round(Number(hourly.precipitation_probability?.[i] ?? 0))
        });
      }
    }

    // Three-day daily forecast.
    let dailyForecast = [];
    if (Array.isArray(daily.time) && daily.time.length) {
      dailyForecast = daily.time.map((date, i) => ({
        date,
        code: Number(daily.weather_code?.[i] ?? 0),
        tmax: Number(daily.temperature_2m_max?.[i]),
        tmin: Number(daily.temperature_2m_min?.[i]),
        precip: Number(daily.precipitation_sum?.[i] ?? 0),
        wind: Number(daily.wind_speed_10m_max?.[i])
      }));
    }

    weather = {
      at: Date.now(),
      place: pk,
      code: c.weather_code ?? 0,
      tempC: Number.isFinite(Number(c.temperature_2m)) ? Number(c.temperature_2m) : null,
      feelsC: Number.isFinite(Number(c.apparent_temperature)) ? Number(c.apparent_temperature) : null,
      hum: Math.round(c.relative_humidity_2m ?? 0),
      clouds: Number.isFinite(Number(c.cloud_cover)) ? Math.round(c.cloud_cover) : null,
      windKmh: Number.isFinite(Number(c.wind_speed_10m)) ? Number(c.wind_speed_10m) : 0,
      gustKmh: Number.isFinite(Number(c.wind_gusts_10m)) ? Number(c.wind_gusts_10m) : null,
      windDir: Number.isFinite(Number(c.wind_direction_10m)) ? Number(c.wind_direction_10m) : null,
      visM: Number.isFinite(Number(c.visibility)) ? Number(c.visibility) : null,
      isDay: typeof c.is_day === "number" ? c.is_day : null,
      sunrise: Array.isArray(daily.sunrise) ? daily.sunrise[0] : null,
      sunset: Array.isArray(daily.sunset) ? daily.sunset[0] : null,
      uv: Array.isArray(daily.uv_index_max) ? Math.round(daily.uv_index_max[0] ?? 0) : null,
      precipProb: Array.isArray(daily.precipitation_sum) ? Math.round(Number(daily.precipitation_sum[0] ?? 0) * 10) : null,
      hourly: hourlyStrip,
      daily: dailyForecast
    };
    if (data.timezone && loc && (!loc.timezone || loc.timezone === "UTC")) {
      loc = saveLocation({ ...loc, timezone: data.timezone });
    }
    const retryBtn = $("#envRetry");
    if (retryBtn) retryBtn.hidden = true;
    writeJSON(WEATHER_KEY, weather);
    paintWeather();
    applyAtmosphere();
  } catch {
    const retryBtn = $("#envRetry");
    if (retryBtn) retryBtn.hidden = false;
    if (weather) paintWeather();
    else {
      $("#envCond").textContent = "Weather information is temporarily unavailable.";
      $("#envDetails").textContent = "Check your connection, then press Retry.";
    }
  }
}

async function reverseName(lat, lon) {
  const res = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=en`);
  if (!res.ok) throw new Error("Place lookup failed");
  const d = await res.json();
  return {
    city: d.city || d.locality || d.principalSubdivision || "Your area",
    region: d.principalSubdivision || "",
    country: d.countryName || "",
    countryCode: d.countryCode || ""
  };
}

async function chooseCity(codeOrName) {
  let ct = searchCountries().find(c => (c.code || "") === codeOrName || (!c.code && c.name === codeOrName))
    || COUNTRIES.find(c => c.code === codeOrName);
  if (ct) {
    // Expanded dataset entries may lack coordinates; geocode the capital once via the public API.
    if (ct.lat == null) {
      const hits = await searchGlobalPlaces(ct.capital || ct.name, ct.code || "");
      if (hits[0]) ct = { ...ct, lat: hits[0].lat, lon: hits[0].lon, region: hits[0].region, timezone: hits[0].timezone };
    }
    $("#envPop").classList.add("hidden");
    const contName = CONTINENTS.find(x => x.code === ct.continent)?.name || ct.continentName || "";
    loc = saveLocation({
      source: "manual",
      mode: "manual",
      continent: contName,
      country: ct.name,
      countryCode: ct.code,
      city: ct.capital || ct.name,
      region: ct.region || "",
      area: "",
      street: "",
      building: "",
      postalCode: "",
      lat: ct.lat ?? null,
      lon: ct.lon ?? null,
      timezone: ct.timezone || ct.tz || "",
      unit: ct.unit || loc?.unit || "metric"
    });
    paintPlace();
    refreshWeather(true);
    toast.success(`Weather updated for ${loc.city}, ${loc.country}.`);
    return;
  }
  const city = CITIES.find(c => c.name === codeOrName);
  if (!city) return;
  const fallback = countryByCode(loc?.countryCode || "BD") || COUNTRIES.find(c => c.code === "BD");
  $("#envPop").classList.add("hidden");
  loc = saveLocation({
    source: "manual",
    mode: "manual",
    continent: loc?.continent || fallback?.continent || "Asia",
    country: loc?.country || fallback?.name || "Bangladesh",
    countryCode: loc?.countryCode || fallback?.code || "BD",
    city: city.name,
    region: "",
    area: "",
    lat: city.lat,
    lon: city.lon,
    timezone: loc?.timezone || fallback?.tz || "Asia/Dhaka",
    unit: loc?.unit || fallback?.unit || "metric"
  });
  paintPlace();
  refreshWeather(true);
  toast.success(`Weather updated for ${city.name}, ${loc.country}.`);
}

// Explicit user-triggered precise GPS location.
export function requestLocation() {
  $("#envPop").classList.add("hidden");
  if (!navigator.geolocation) {
    toast.warning("This browser cannot share location. Please select your location manually.");
    return;
  }
  toast.loading("Requesting your precise location…");
  navigator.geolocation.getCurrentPosition(
    async pos => {
      let info = { city: "Your area", region: "", country: "", countryCode: "" };
      try { info = await reverseName(pos.coords.latitude, pos.coords.longitude); } catch {}
      loc = saveLocation({
        source: "device",
        mode: "device",
        city: info.city,
        region: info.region,
        country: info.country,
        countryCode: info.countryCode,
        lat: pos.coords.latitude,
        lon: pos.coords.longitude,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
        unit: info.countryCode === "US" ? "imperial" : (loc?.unit || "metric")
      });
      paintPlace();
      refreshWeather(true);
      toast.success("Precise location enabled for weather.");
    },
    err => {
      toast.warning(
        err.code === 1
          ? "Location permission was denied. Weather will continue using your approximate location."
          : "Could not find your exact location. Please select your location manually."
      );
      if (loc?.lat != null) paintWeather();
      else showNoPlace();
    },
    { timeout: 12000, maximumAge: 600000 }
  );
}

// ---------- Global cascading location selector: Continent → Country → City/Region → Details ----------
export function openGlobalLocationModal() {
  $("#xmLocModal")?.remove();
  const dlg = document.createElement("dialog");
  dlg.id = "xmLocModal";
  dlg.style.cssText = "padding:0;border:1px solid var(--line,rgba(148,163,184,0.3));border-radius:18px;background:var(--panel,#fff);color:var(--text,#0f172a);max-width:560px;width:94vw;max-height:88vh;box-shadow:0 24px 60px rgba(0,0,0,0.42);";
  document.body.appendChild(dlg);

  let level = loc?.countryCode ? "details" : loc?.continent ? "country" : "continent";
  let picked = loc ? { ...loc } : {
    source: "manual", mode: "manual", continent: "", continentCode: "", country: "", countryCode: "",
    region: "", city: "", area: "", street: "", building: "", postalCode: "", lat: null, lon: null, timezone: ""
  };
  let cityResults = [];
  let searchTimer = 0;

  const css = {
    head: "display:flex;align-items:center;gap:8px;justify-content:space-between;padding:16px 18px 10px;",
    title: "margin:0;font-size:17px;font-weight:700;",
    crumb: "font-size:11.5px;opacity:.7;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:380px;",
    body: "padding:4px 18px 18px;display:grid;gap:12px;max-height:62vh;overflow-y:auto;",
    search: "width:100%;padding:9px 12px;border-radius:12px;border:1px solid var(--line,rgba(148,163,184,.3));background:var(--bg2,transparent);color:var(--text,#0f172a);font-size:13px;",
    card: "display:flex;align-items:center;gap:10px;padding:11px 12px;border-radius:13px;border:1px solid var(--line,rgba(148,163,184,.25));background:var(--glass,rgba(148,163,184,.06));cursor:pointer;text-align:left;font-size:13px;color:var(--text,#0f172a);",
    row: "display:flex;align-items:center;gap:10px;width:100%;padding:9px 11px;border-radius:11px;border:1px solid var(--line,rgba(148,163,184,.22));background:transparent;cursor:pointer;text-align:left;color:var(--text,#0f172a);font-size:13px;",
    chip: "padding:7px 11px;border-radius:999px;border:1px solid var(--line,rgba(148,163,184,.25));background:transparent;color:var(--text,#0f172a);font-size:12px;cursor:pointer;display:inline-flex;align-items:center;gap:5px;",
    field: "display:grid;gap:4px;font-size:12px;opacity:.9;",
    input: "padding:9px 11px;border-radius:11px;border:1px solid var(--line,rgba(148,163,184,.25));background:var(--bg2,transparent);color:var(--text,#0f172a);font-size:13px;width:100%;box-sizing:border-box;",
    actions: "display:flex;gap:8px;flex-wrap:wrap;justify-content:space-between;margin-top:4px;"
  };

  const contName = code => CONTINENTS.find(c => c.code === code)?.name || "";

  function shell(inner) {
    dlg.innerHTML = `
      <div style="${css.head}">
        <div style="display:grid;gap:2px;min-width:0;">
          <h3 style="${css.title}">Global Location Selector</h3>
          <div id="xmCrumb" style="${css.crumb}">${esc(formatBreadcrumb(picked))}</div>
        </div>
        <button type="button" id="xmClose" style="${css.chip}" aria-label="Close">${icon("x")}</button>
      </div>
      <div id="xmBody" style="${css.body}">${inner}</div>`;
    $("#xmClose", dlg).onclick = () => dlg.close();
    const crumb = $("#xmCrumb", dlg);
    if (crumb) crumb.textContent = formatBreadcrumb(picked);
  }

  function renderContinent() {
    const cards = CONTINENTS.map(c => `
      <button type="button" class="xm-cont" data-cont="${c.code}" style="${css.card}">
        <span style="font-size:15px;">${icon("pin")}</span>
        <span style="flex:1;font-weight:600;">${esc(c.name)}</span>
        <span style="opacity:.55;font-size:11px;">${c.code}</span>
      </button>`).join("");
    shell(`<div><small style="font-size:12px;opacity:.75;">Step 1 of 4 — Choose a continent. Your exact address stays private and is never published.</small></div>
      <div style="display:grid;gap:8px;grid-template-columns:1fr 1fr;">${cards}</div>`);
    dlg.querySelectorAll(".xm-cont").forEach(b => b.onclick = () => {
      picked = {
        source: "manual", mode: "manual", continent: contName(b.dataset.cont), continentCode: b.dataset.cont,
        country: "", countryCode: "", region: "", city: "", area: "", street: "", building: "", postalCode: "",
        lat: null, lon: null, timezone: ""
      };
      level = "country";
      renderCountry();
    });
  }

  function renderCountry() {
    shell(`<button type="button" id="xmBack" style="${css.chip}">${icon("back")} Back</button>
    <div style="display:grid;gap:6px;">
      <small style="font-size:12px;opacity:.75;">Step 2 of 4 — Country${picked.continent ? ` in ${esc(picked.continent)}` : " worldwide"}.</small>
      <input id="xmQ" type="search" placeholder="Search country name or ISO code (e.g. BD, JP, DE, US)" style="${css.search}" autocomplete="off">
    </div>
    <div id="xmRows" style="display:grid;gap:6px;max-height:260px;overflow-y:auto;"></div>`);
    const rows = $("#xmRows", dlg);
    const draw = q => {
      const items = searchCountries(q, picked.continentCode).slice(0, 80);
      rows.innerHTML = items.length
        ? items.map(c => `<button type="button" class="xm-country" data-code="${c.code || ""}" style="${css.row}">
            <code style="min-width:38px;text-align:left;font-size:11px;opacity:.65;">${esc(c.code || "--")}</code>
            <span style="flex:1;text-align:left;">${esc(c.name)}</span>
            ${c.capital ? `<small style="font-size:11px;opacity:.6;">${esc(c.capital)}</small>` : ""}</button>`).join("")
        : `<p style="font-size:12px;opacity:.7;padding:8px 2px;margin:0;">No matching country. Use the worldwide city search on the next step.</p>`;
      rows.querySelectorAll(".xm-country").forEach(b => b.onclick = () => {
        const c = countryByCode(b.dataset.code);
        if (!c) return;
        picked = {
          ...picked, source: "manual", mode: "manual",
          continent: contName(c.continent) || picked.continent, continentCode: c.continent,
          country: c.name, countryCode: c.code, region: "", city: c.capital || c.name, area: "",
          street: "", building: "", postalCode: "", lat: c.lat, lon: c.lon, timezone: c.tz, unit: c.unit
        };
        level = "city";
        renderCity();
      });
    };
    draw("");
    $("#xmQ", dlg).addEventListener("input", e => {
      clearTimeout(searchTimer);
      const q = e.target.value;
      searchTimer = setTimeout(() => draw(q), 180);
    });
    $("#xmBack", dlg).onclick = () => { level = "continent"; renderContinent(); };
  }

  function renderCity() {
    shell(`<button type="button" id="xmBack" style="${css.chip}">${icon("back")} Back</button>
    <div style="display:grid;gap:6px;">
      <small style="font-size:12px;opacity:.75;">Step 3 of 4 — Search any city, town, prefecture or region worldwide (Unicode / local spellings supported).</small>
      <input id="xmQ" type="search" placeholder="e.g. London, Tokyo, Dhaka, New York, Paris, São Paulo…" style="${css.search}" autocomplete="off">
      <button type="button" id="xmUseCapital" style="${css.chip};justify-self:start;">${icon("check")} Use ${esc(picked.city || picked.country + " capital")}</button>
    </div>
    <div id="xmRows" style="display:grid;gap:6px;max-height:260px;overflow-y:auto;"></div>`);
    const rows = $("#xmRows", dlg);
    const draw = async q => {
      if (q.length < 2) {
        rows.innerHTML = `<p style="font-size:12px;opacity:.7;padding:8px 2px;margin:0;">Type at least 2 characters to search worldwide places.</p>`;
        return;
      }
      rows.innerHTML = `<span style="font-size:12px;opacity:.7;">Searching worldwide…</span>`;
      try {
        cityResults = await searchGlobalPlaces(q, picked.countryCode);
      } catch { cityResults = []; }
      rows.innerHTML = cityResults.length
        ? cityResults.map((r, i) => `<button type="button" data-i="${i}" style="${css.row}">
            <span style="flex:1;text-align:left;">${esc([r.city, r.region, r.country].filter(Boolean).join(", "))}</span>
            <code style="font-size:11px;opacity:.6;">${esc(r.countryCode)}</code></button>`).join("")
        : `<p style="font-size:12px;opacity:.7;padding:8px 2px;margin:0;">No places found for “${esc(q)}”.</p>`;
      rows.querySelectorAll("[data-i]").forEach(b => b.onclick = () => {
        const r = cityResults[Number(b.dataset.i)];
        if (!r) return;
        picked = {
          ...picked, source: "manual", mode: "manual",
          city: r.city, region: r.region || picked.region, area: r.area || "",
          country: r.country || picked.country, countryCode: r.countryCode || picked.countryCode,
          continent: r.continent || picked.continent, lat: r.lat, lon: r.lon, timezone: r.timezone || picked.timezone
        };
        level = "details";
        renderDetails();
      });
    };
    let t = 0;
    $("#xmQ", dlg).addEventListener("input", e => {
      clearTimeout(t);
      const q = e.target.value.trim();
      t = setTimeout(() => draw(q), 320);
    });
    $("#xmUseCapital", dlg).onclick = () => { level = "details"; renderDetails(); };
    $("#xmBack", dlg).onclick = () => { level = "country"; renderCountry(); };
  }

  function renderDetails() {
    const reliability = locationReliability(picked.source || "manual");
    const recent = getRecentLocations();
    const favs = getFavoriteLocations();
    shell(`
    <div style="display:grid;gap:4px;">
      <small style="font-size:12px;opacity:.75;">Step 4 of 4 — Optional address details. Stored only on this device; never shown to other users.</small>
      <div style="font-size:11.5px;opacity:.75;">Source: ${esc(accuracyLabel(picked.source || "manual"))} · ${esc(reliability)}</div>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
      <label style="${css.field}">Area / District<input id="xmArea" list="xmAreaList" style="${css.input}" value="${esc(picked.area || "")}" placeholder="e.g. Dhanmondi, Westminster"></label>
      <label style="${css.field}">State / Province / Region<input id="xmRegion" list="xmRegionList" style="${css.input}" value="${esc(picked.region || "")}" placeholder="e.g. Ontario, England, Bavaria"></label>
      <datalist id="xmAreaList">${(picked.countryCode === "BD" ? BANGLADESH.divisions.flatMap(d => d.districts) : []).map(d => `<option value="${esc(d)}">`).join("")}</datalist>
      <datalist id="xmRegionList">${(picked.countryCode === "BD" ? BANGLADESH.divisions.map(d => d.name + " Division") : []).map(d => `<option value="${esc(d)}">`).join("")}</datalist>
      <label style="${css.field}">Street / Road<input id="xmStreet" style="${css.input}" value="${esc(picked.street || "")}" placeholder="Optional"></label>
      <label style="${css.field}">Building / House / Apt<input id="xmBuilding" style="${css.input}" value="${esc(picked.building || "")}" placeholder="Optional"></label>
      <label style="${css.field}">Postal / ZIP code<input id="xmPostal" style="${css.input}" value="${esc(picked.postalCode || "")}" placeholder="Optional"></label>
    </div>
    ${recent.length ? `<div><small style="font-size:11px;opacity:.7;">Recent locations</small><div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:4px;">${recent.map((r, i) => `<button type="button" class="xm-recent" data-i="${i}" style="${css.chip}">${icon("pin")} ${esc([r.city, r.country].filter(Boolean).join(", "))}</button>`).join("")}</div></div>` : ""}
    ${favs.length ? `<div><small style="font-size:11px;opacity:.7;">Saved favorites</small><div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:4px;">${favs.map((r, i) => `<button type="button" class="xm-fav" data-i="${i}" style="${css.chip}">${icon("heart")} ${esc([r.city, r.country].filter(Boolean).join(", "))}</button>`).join("")}</div></div>` : ""}
    <div style="${css.actions}">
      <div style="display:flex;gap:6px;flex-wrap:wrap;">
        <button type="button" id="xmAutoIp" style="${css.chip}">${icon("bolt")} Auto IP</button>
        <button type="button" id="xmGps" style="${css.chip}">${icon("pin")} Precise GPS</button>
        <button type="button" id="xmFav" style="${css.chip}">${icon("heart")} Favorite</button>
        <button type="button" id="xmClear" style="${css.chip};color:#fb7185;border-color:rgba(251,113,133,.4);">Clear</button>
      </div>
      <div style="display:flex;gap:6px;align-items:center;">
        <button type="button" id="xmBackC" style="${css.chip}">${icon("back")} Back</button>
        <button type="button" id="xmSave" style="padding:9px 16px;border-radius:11px;border:0;background:var(--accent,#ef4444);color:#fff;font-weight:600;font-size:13px;cursor:pointer;">Save location</button>
      </div>
    </div>
    <p style="font-size:10.5px;opacity:.65;margin:0;line-height:1.5;">Street, building and apartment fields stay on your device. IP location is approximate and can be wrong on VPN, proxy or corporate networks — choose manually when it disagrees. Permission for precise GPS is requested only when you tap “Precise GPS”.</p>`);

    $("#xmBackC", dlg).onclick = () => { level = "city"; renderCity(); };
    dlg.querySelectorAll(".xm-recent").forEach(b => b.onclick = () => {
      const r = recent[Number(b.dataset.i)];
      if (!r) return;
      picked = { ...picked, ...r, source: "manual", mode: "manual" };
      renderDetails();
    });
    dlg.querySelectorAll(".xm-fav").forEach(b => b.onclick = () => {
      const r = favs[Number(b.dataset.i)];
      if (!r) return;
      picked = { ...picked, ...r, source: "manual", mode: "manual" };
      renderDetails();
    });
    $("#xmFav", dlg).onclick = () => { toggleFavoriteLocation(picked); toast.success("Favorite updated."); };
    $("#xmAutoIp", dlg).onclick = async () => {
      toast.loading("Detecting approximate location…");
      const ip = await detectIpLocation();
      if (ip) {
        loc = ip;
        paintPlace();
        refreshWeather(true);
        toast.success(`Location updated to ${shortPlaceLabel(ip)}.`);
        dlg.close();
      } else {
        toast.warning("Could not detect your approximate location. Please choose manually.");
      }
    };
    $("#xmGps", dlg).onclick = () => { dlg.close(); requestLocation(); };
    $("#xmClear", dlg).onclick = async () => {
      await clearSavedLocation();
      loc = await resolveBestLocation();
      paintPlace();
      refreshWeather(true);
      toast.info("Saved location cleared.");
      dlg.close();
    };
    $("#xmSave", dlg).onclick = () => {
      picked.area = $("#xmArea", dlg).value.trim();
      picked.region = $("#xmRegion", dlg).value.trim();
      picked.street = $("#xmStreet", dlg).value.trim();
      picked.building = $("#xmBuilding", dlg).value.trim();
      picked.postalCode = $("#xmPostal", dlg).value.trim();
      picked.source = "manual";
      picked.mode = "manual";
      if (!picked.city && !picked.country) {
        toast.warning("Choose a country or city first.");
        return;
      }
      loc = saveLocation(picked);
      paintPlace();
      refreshWeather(true);
      toast.success("Your location settings have been updated.");
      dlg.close();
    };
  }

  dlg.addEventListener("close", () => dlg.remove());
  if (level === "continent") renderContinent();
  else if (level === "country") renderCountry();
  else renderDetails();
  dlg.showModal();
}


let lastFxKey = "";
function renderWeatherFX(family, isNight, phase) {
  let layer = $("#xmWxFx");
  if (!layer) {
    layer = document.createElement("div");
    layer.id = "xmWxFx";
    layer.className = "xm-wx-fx";
    layer.setAttribute("aria-hidden", "true");
    document.body.appendChild(layer);
  }
  const activeFamily = family || "clear";
  // Visual effects are optional and tied to the actual weather code; never decorative snow in
  // warm climates. When disabled, the layer is cleared rather than left stale.
  const fxEnabled = getPref("wxFx") !== false;
  const fxKey = `${activeFamily}|${isNight ? "n" : "d"}|${phase}|${fxEnabled}`;
  if (fxKey === lastFxKey) return;
  lastFxKey = fxKey;
  layer.dataset.wx = activeFamily;
  layer.dataset.night = isNight ? "1" : "0";
  layer.innerHTML = "";
  if (!fxEnabled) return;

  if (activeFamily === "snow") {
    // Light snow confined to the two side edges and the top band; the conversation area stays clear.
    for (let i = 0; i < 30; i++) {
      const f = document.createElement("i");
      f.className = "xm-flake edge";
      const leftBand = i % 2 === 0;
      f.style.left = leftBand ? `${1.5 + (i % 4) * 1.3}%` : `${98.5 - (i % 4) * 1.3}%`;
      f.style.animationDuration = `${5.5 + (i % 5) * 1.2}s`;
      f.style.animationDelay = `-${(i * 0.55) % 7}s`;
      f.style.opacity = `${0.4 + (i % 4) * 0.13}`;
      const sz = 3 + (i % 4) * 1.6;
      f.style.width = f.style.height = `${sz}px`;
      layer.appendChild(f);
    }
  } else if (activeFamily === "rain" || activeFamily === "storm") {
    // Rain reads as glass droplets and short streaks on the left/right edge bands, not a full screen.
    const count = activeFamily === "storm" ? 34 : 24;
    for (let i = 0; i < count; i++) {
      const r = document.createElement("i");
      r.className = "xm-drop edge";
      const leftBand = i % 2 === 0;
      r.style.left = leftBand ? `${2 + (i % 5) * 1.4}%` : `${98 - (i % 5) * 1.4}%`;
      r.style.animationDuration = `${activeFamily === "storm" ? 0.75 : 1.05}s`;
      r.style.animationDelay = `-${(i * 0.21) % 2.4}s`;
      r.style.opacity = `${0.3 + (i % 3) * 0.13}`;
      layer.appendChild(r);
    }
    if (activeFamily === "storm") {
      // Subtle corner lightning glow (two corners), brief and low brightness; no full-screen flash.
      ["tl", "tr"].forEach(corner => {
        const flash = document.createElement("div");
        flash.className = `xm-flash ${corner}`;
        layer.appendChild(flash);
      });
      if (getPref("wxSound") === true) playThunderRumble();
    }
  } else if (activeFamily === "fog") {
    for (let i = 0; i < 3; i++) {
      const m = document.createElement("div");
      m.className = "xm-mist";
      m.style.top = `${15 + i * 28}%`;
      m.style.animationDuration = `${22 + i * 8}s`;
      layer.appendChild(m);
    }
  } else if (activeFamily === "cloud") {
    for (let i = 0; i < 4; i++) {
      const cl = document.createElement("div");
      cl.className = "xm-cloud";
      cl.style.top = `${6 + i * 14}%`;
      cl.style.animationDuration = `${28 + i * 10}s`;
      cl.style.animationDelay = `-${i * 7}s`;
      layer.appendChild(cl);
    }
  } else if (isNight) {
    for (let i = 0; i < 28; i++) {
      const s = document.createElement("i");
      s.className = "xm-star";
      s.style.left = `${(i * 29) % 100}%`;
      s.style.top = `${(i * 19) % 62}%`;
      s.style.animationDelay = `-${(i * 0.6) % 4}s`;
      layer.appendChild(s);
    }
  }
}

// Optional, off-by-default soft thunder rumble generated with WebAudio (no audio asset needed).
// Fails silently when the browser blocks autoplay before a user gesture.
let thunderCtx = null;
function playThunderRumble() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    thunderCtx = thunderCtx || new Ctx();
    if (thunderCtx.state === "suspended") thunderCtx.resume().catch(() => {});
    const dur = 1.6;
    const buffer = thunderCtx.createBuffer(1, Math.floor(thunderCtx.sampleRate * dur), thunderCtx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) {
      const t = i / data.length;
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, 2.2) * 0.22;
    }
    const src = thunderCtx.createBufferSource();
    src.buffer = buffer;
    const filter = thunderCtx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 180;
    const gain = thunderCtx.createGain();
    gain.gain.value = 0.5;
    src.connect(filter).connect(gain).connect(thunderCtx.destination);
    src.start();
  } catch { /* audio unavailable; visuals continue */ }
}
