/**
 * Pdun.Foto - Smart Weather Forecast & Rescheduling Algorithm Service
 * Tích hợp Open-Meteo API (miễn phí, không cần API key), nhận diện Giờ Vàng (Golden Hour)
 * và thuật toán chấm điểm đa nhân tố để đề xuất ngày nắng + khung giờ thợ rảnh tối ưu nhất.
 */

const CANDIDATE_SLOTS = ["08:00", "09:30", "11:00", "13:30", "15:00", "16:30", "18:00"];
const CACHE_TTL_MS = 30 * 60 * 1000;

const geocodeCache = new Map();
const forecastCache = new Map();
let customWeatherProvider = null;

function setCustomWeatherProvider(providerFn) {
  customWeatherProvider = typeof providerFn === "function" ? providerFn : null;
}

function normalizeVietnamese(str) {
  return String(str || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim();
}

const KNOWN_LOCATIONS = [
  // Các địa danh & di tích biểu tượng cụ thể
  { keywords: ["van mieu", "quoc tu giam"], name: "Văn Miếu - Quốc Tử Giám", lat: 21.0288, lon: 105.8360 },
  { keywords: ["hoang thanh thang long"], name: "Hoàng Thành Thăng Long", lat: 21.0348, lon: 105.8402 },
  { keywords: ["lang bac", "chua mot cot"], name: "Lăng Bác & Chùa Một Cột", lat: 21.0358, lon: 105.8344 },
  { keywords: ["nha tho lon", "st joseph"], name: "Nhà Thờ Lớn Hà Nội", lat: 21.0288, lon: 105.8495 },
  { keywords: ["nha hat lon ha noi", "trang tien"], name: "Nhà Hát Lớn Hà Nội", lat: 21.0245, lon: 105.8574 },
  { keywords: ["chua tran quoc", "thanh nien"], name: "Chùa Trấn Quốc", lat: 21.0478, lon: 105.8369 },
  { keywords: ["cho ben thanh"], name: "Chợ Bến Thành", lat: 10.7725, lon: 106.6980 },
  { keywords: ["dinh doc lap", "dinh thong nhat"], name: "Dinh Độc Lập", lat: 10.7770, lon: 106.6953 },
  { keywords: ["nha tho tan dinh"], name: "Nhà Thờ Tân Định", lat: 10.7885, lon: 106.6905 },
  { keywords: ["pho di bo nguyen hue"], name: "Phố Đi Bộ Nguyễn Huệ", lat: 10.7743, lon: 106.7036 },
  { keywords: ["thao cam vien"], name: "Thảo Cầm Viên", lat: 10.7876, lon: 106.7051 },
  { keywords: ["cau rong"], name: "Cầu Rồng Đà Nẵng", lat: 16.0611, lon: 108.2208 },
  { keywords: ["chua linh ung"], name: "Chùa Linh Ứng Sơn Trà", lat: 16.1001, lon: 108.2770 },
  { keywords: ["quang truong lam vien", "nu hoa atiso"], name: "Quảng Trường Lâm Viên", lat: 11.9360, lon: 108.4447 },
  { keywords: ["ga da lat"], name: "Ga Đà Lạt", lat: 11.9416, lon: 108.4554 },
  { keywords: ["thung lung tinh yeu"], name: "Thung Lũng Tình Yêu", lat: 11.9782, lon: 108.4503 },
  { keywords: ["chua cau"], name: "Chùa Cầu Hội An", lat: 15.8771, lon: 108.3260 },
  { keywords: ["dai noi hue"], name: "Đại Nội Huế", lat: 16.4697, lon: 107.5786 },

  // Các tỉnh thành và khu vực hành chính
  { keywords: ["ha noi", "ho tay", "pho co", "long bien", "hoan kiem", "ba dinh", "cau giay", "tay ho", "my dinh", "dong da", "hai ba trung", "ha dong", "tu liem", "thanh xuan"], name: "Hà Nội", lat: 21.0285, lon: 105.8542 },
  { keywords: ["ho chi minh", "sai gon", "tphcm", "tp hcm", "hcm", "quan 1", "quan 2", "quan 3", "quan 7", "thu duc", "binh thanh", "landmark", "phu my hung"], name: "TP. Hồ Chí Minh", lat: 10.8231, lon: 106.6297 },
  { keywords: ["da lat", "lam dong", "tuyen lam", "xuan huong"], name: "Đà Lạt", lat: 11.9404, lon: 108.4583 },
  { keywords: ["da nang", "my khe", "son tra", "ba na"], name: "Đà Nẵng", lat: 16.0544, lon: 108.2022 },
  { keywords: ["hoi an", "quang nam", "cu lao cham"], name: "Hội An", lat: 15.8801, lon: 108.338 },
  { keywords: ["hue", "thua thien"], name: "Huế", lat: 16.4637, lon: 107.5909 },
  { keywords: ["nha trang", "khanh hoa", "cam ranh"], name: "Nha Trang", lat: 12.2388, lon: 109.1967 },
  { keywords: ["phu quoc", "kien giang"], name: "Phú Quốc", lat: 10.2899, lon: 103.984 },
  { keywords: ["sapa", "sa pa", "lao cai", "fansipan"], name: "Sa Pa", lat: 22.3364, lon: 103.8438 },
  { keywords: ["ha long", "quang ninh", "bai chay"], name: "Hạ Long", lat: 20.9517, lon: 107.0748 },
  { keywords: ["ninh binh", "trang an", "tam coc", "hang mua"], name: "Ninh Bình", lat: 20.2506, lon: 105.9745 },
  { keywords: ["moc chau", "son la"], name: "Mộc Châu", lat: 20.8489, lon: 104.6406 },
  { keywords: ["vung tau", "ba ria"], name: "Vũng Tàu", lat: 10.4114, lon: 107.1362 },
  { keywords: ["mui ne", "phan thiet", "binh thuan"], name: "Phan Thiết", lat: 10.9289, lon: 108.1021 },
  { keywords: ["can tho", "ninh kieu"], name: "Cần Thơ", lat: 10.0452, lon: 105.7469 },
  { keywords: ["hai phong", "do son", "cat ba"], name: "Hải Phòng", lat: 20.8449, lon: 106.6881 },
  { keywords: ["quy nhon", "binh dinh", "eo gio"], name: "Quy Nhơn", lat: 13.7829, lon: 109.2197 },
  { keywords: ["tam dao", "vinh phuc"], name: "Tam Đảo", lat: 21.4547, lon: 105.6439 },
  { keywords: ["bac ninh", "ha nam", "hai duong", "nam dinh", "thai binh", "hung yen"], name: "Miền Bắc", lat: 21.0285, lon: 105.8542 },
];

async function resolveLocationCoordinates(locationText) {
  const raw = String(locationText || "").trim();
  const normalized = normalizeVietnamese(raw);

  for (const loc of KNOWN_LOCATIONS) {
    if (loc.keywords.some((kw) => normalized.includes(kw))) {
      return { name: loc.name, lat: loc.lat, lon: loc.lon, matchedBy: "dictionary" };
    }
  }

  if (normalized && geocodeCache.has(normalized)) {
    const cached = geocodeCache.get(normalized);
    if (Date.now() - cached.ts < CACHE_TTL_MS) return cached.data;
  }

  const isTestEnv = Boolean(
    process.env.NODE_ENV === "test" ||
    process.env.NODE_TEST_CONTEXT ||
    process.execArgv.includes("--test"),
  );

  if (raw && !isTestEnv && typeof fetch === "function") {
    // 1. Thử phân giải chi tiết bằng OpenStreetMap Nominatim
    try {
      const nominatimUrl = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(raw)}&countrycodes=vn&limit=1`;
      const res = await fetch(nominatimUrl, {
        headers: { "User-Agent": "PdunFotoApp/1.0 (contact@pdunfoto.vn)" },
        signal: AbortSignal.timeout(3500)
      });
      if (res.ok) {
        const hits = await res.json();
        if (Array.isArray(hits) && hits.length > 0) {
          const h = hits[0];
          const lat = parseFloat(h.lat);
          const lon = parseFloat(h.lon);
          if (Number.isFinite(lat) && Number.isFinite(lon)) {
            const resolved = {
              name: h.name || raw,
              displayName: h.display_name,
              lat,
              lon,
              matchedBy: "nominatim"
            };
            geocodeCache.set(normalized, { ts: Date.now(), data: resolved });
            return resolved;
          }
        }
      }
    } catch {}

    // 2. Thử phân giải qua Open-Meteo Geocoding
    try {
      const searchName = raw.split(/[,\-–]/).pop().trim() || raw;
      const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(searchName)}&count=1&language=vi&format=json`;
      const res = await fetch(url, { signal: AbortSignal.timeout(3500) });
      if (res.ok) {
        const json = await res.json();
        const hit = json?.results?.[0];
        if (hit && Number.isFinite(hit.latitude) && Number.isFinite(hit.longitude)) {
          const resolved = {
            name: hit.name || raw,
            lat: Number(hit.latitude),
            lon: Number(hit.longitude),
            matchedBy: "open_meteo_geocoding",
          };
          geocodeCache.set(normalized, { ts: Date.now(), data: resolved });
          return resolved;
        }
      }
    } catch {
      // Fallback gracefully when offline
    }
  }

  // 3. Fallback thông minh theo vùng miền, tránh nhảy sai vào TP.HCM
  if (normalized.includes("ha noi") || normalized.includes("van mieu") || normalized.includes("quoc tu giam") || normalized.includes("tay ho") || normalized.includes("dong da") || normalized.includes("hoan kiem") || normalized.includes("ba dinh")) {
    return { name: raw || "Hà Nội", lat: 21.0285, lon: 105.8542, matchedBy: "region_fallback" };
  }
  if (normalized.includes("da nang") || normalized.includes("cau rong")) {
    return { name: raw || "Đà Nẵng", lat: 16.0544, lon: 108.2022, matchedBy: "region_fallback" };
  }
  if (normalized.includes("da lat") || normalized.includes("lam dong")) {
    return { name: raw || "Đà Lạt", lat: 11.9404, lon: 108.4583, matchedBy: "region_fallback" };
  }
  if (normalized.includes("hoi an") || normalized.includes("quang nam")) {
    return { name: raw || "Hội An", lat: 15.8801, lon: 108.3380, matchedBy: "region_fallback" };
  }
  if (normalized.includes("hue") || normalized.includes("thua thien")) {
    return { name: raw || "Huế", lat: 16.4637, lon: 107.5909, matchedBy: "region_fallback" };
  }

  return { name: raw || "TP. Hồ Chí Minh", lat: 10.8231, lon: 106.6297, matchedBy: "default" };
}

function describeWmoCode(code) {
  const c = Number(code);
  if (c === 0) return { label: "Trời quang, nắng đẹp", icon: "☀️", isRainy: false };
  if (c === 1 || c === 2) return { label: "Ít mây, nắng dịu", icon: "🌤️", isRainy: false };
  if (c === 3) return { label: "Nhiều mây nhẹ", icon: "☁️", isRainy: false };
  if (c === 45 || c === 48) return { label: "Có sương mù nhẹ", icon: "🌫️", isRainy: false };
  if (c >= 51 && c <= 57) return { label: "Mưa phùn / Mưa nhỏ", icon: "🌦️", isRainy: true };
  if (c >= 61 && c <= 67) return { label: c >= 65 ? "Mưa to" : "Có mưa rào", icon: "🌧️", isRainy: true };
  if (c >= 71 && c <= 77) return { label: "Mưa tuyết / Lạnh buốt", icon: "🌨️", isRainy: true };
  if (c >= 80 && c <= 82) return { label: c >= 81 ? "Mưa rào nặng hạt" : "Mưa rào rải rác", icon: "⛈️", isRainy: true };
  if (c >= 95) return { label: "Giông bão / Sấm sét", icon: "🌩️", isRainy: true };
  return { label: "Thời tiết ổn định", icon: "⛅", isRainy: false };
}

function formatDateIso(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, "0");
  const d = String(dateObj.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function addDaysToIso(dateIso, deltaDays) {
  const [y, m, d] = String(dateIso).slice(0, 10).split("-").map(Number);
  const dt = new Date(y, m - 1, d + deltaDays);
  return formatDateIso(dt);
}

function dateDiffDays(aIso, bIso) {
  const [ay, am, ad] = String(aIso).slice(0, 10).split("-").map(Number);
  const [by, bm, bd] = String(bIso).slice(0, 10).split("-").map(Number);
  const aMs = Date.UTC(ay, am - 1, ad);
  const bMs = Date.UTC(by, bm - 1, bd);
  return Math.round((bMs - aMs) / 86400000);
}

function parseTimeToMinutes(timeStr) {
  const [h, m] = String(timeStr || "09:00").slice(0, 5).split(":").map(Number);
  return (Number.isFinite(h) ? h : 9) * 60 + (Number.isFinite(m) ? m : 0);
}

function minutesToHhMm(mins) {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(mins)));
  const h = String(Math.floor(clamped / 60)).padStart(2, "0");
  const m = String(clamped % 60).padStart(2, "0");
  return `${h}:${m}`;
}

function extractTimeFromIso(isoStr, fallbackHhMm) {
  if (!isoStr || typeof isoStr !== "string") return fallbackHhMm;
  const idx = isoStr.indexOf("T");
  if (idx !== -1 && isoStr.length >= idx + 6) {
    return isoStr.slice(idx + 1, idx + 6);
  }
  return fallbackHhMm;
}

function buildFallbackSlotForecast(dateIso, timeHhMm, lat) {
  // Deterministic fallback when external weather API is unreachable or date is beyond 16-day horizon
  const seedStr = `${dateIso}-${timeHhMm}-${Math.round(lat || 10)}`;
  let hash = 0;
  for (let i = 0; i < seedStr.length; i += 1) {
    hash = (hash * 31 + seedStr.charCodeAt(i)) % 10007;
  }
  const hour = Number(String(timeHhMm).slice(0, 2)) || 9;
  const month = Number(String(dateIso).slice(5, 7)) || 6;
  const isRainySeason = month >= 5 && month <= 10;
  const baseRain = isRainySeason ? 25 : 10;
  const afternoonBump = hour >= 14 && hour <= 17 ? 15 : 0;
  const rainProbability = Math.min(62, baseRain + afternoonBump + (hash % 24));
  const weatherCode = rainProbability >= 50 ? 61 : (rainProbability >= 35 ? 2 : 1);
  const wmo = describeWmoCode(weatherCode);

  return {
    date: dateIso,
    time: timeHhMm,
    temperature: (lat > 17 ? 24 : 28) + (hour >= 11 && hour <= 14 ? 4 : 0) + (hash % 3),
    rainProbability,
    precipitationMm: rainProbability >= 50 ? 2.4 : 0,
    windSpeed: 8 + (hash % 11),
    cloudCover: weatherCode === 1 ? 20 : 48,
    weatherCode,
    conditionLabel: wmo.label,
    conditionIcon: wmo.icon,
    sunrise: "05:45",
    sunset: "17:45",
    source: "seasonal_estimate",
  };
}

async function fetchOpenMeteoForecast(lat, lon) {
  if (customWeatherProvider) {
    return customWeatherProvider(lat, lon);
  }

  const cacheKey = `${lat.toFixed(2)},${lon.toFixed(2)}`;
  const cached = forecastCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    return cached.data;
  }

  const isTestEnv = Boolean(
    process.env.NODE_ENV === "test" ||
    process.env.NODE_TEST_CONTEXT ||
    process.execArgv.includes("--test"),
  );
  if (isTestEnv || typeof fetch !== "function") {
    return null;
  }

  try {
    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
      `&hourly=temperature_2m,precipitation_probability,precipitation,weather_code,wind_speed_10m,cloud_cover` +
      `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset` +
      `&timezone=Asia%2FBangkok&forecast_days=16`;
    const res = await fetch(url, { signal: AbortSignal.timeout(4500) });
    if (!res.ok) return null;
    const json = await res.json();
    if (!json?.hourly?.time) return null;
    forecastCache.set(cacheKey, { ts: Date.now(), data: json });
    return json;
  } catch {
    return null;
  }
}

function getSlotWeatherFromData(forecastJson, dateIso, timeHhMm, lat, options = {}) {
  const cleanTime = String(timeHhMm || "09:00").slice(0, 5);
  if (
    options.demoScenario === "storm" &&
    (!options.demoTargetDate || options.demoTargetDate === dateIso)
  ) {
    const wmo = describeWmoCode(95);
    return {
      date: dateIso,
      time: cleanTime,
      temperature: 24,
      rainProbability: 88,
      precipitationMm: 14.5,
      windSpeed: 28,
      cloudCover: 95,
      weatherCode: 95,
      conditionLabel: `${wmo.label} (Mô phỏng Demo)`,
      conditionIcon: wmo.icon,
      sunrise: "05:45",
      sunset: "17:45",
      source: "demo_simulation",
    };
  }

  if (forecastJson?.hourly?.time) {
    const hourNum = Number(cleanTime.slice(0, 2));
    const hourPrefix = `${dateIso}T${String(hourNum).padStart(2, "0")}:00`;
    const hIdx = forecastJson.hourly.time.findIndex((t) => t === hourPrefix);

    const dailyTimes = forecastJson.daily?.time || [];
    const dIdx = dailyTimes.indexOf(dateIso);
    const sunrise = dIdx !== -1 ? extractTimeFromIso(forecastJson.daily?.sunrise?.[dIdx], "05:45") : "05:45";
    const sunset = dIdx !== -1 ? extractTimeFromIso(forecastJson.daily?.sunset?.[dIdx], "17:45") : "17:45";

    if (hIdx !== -1) {
      const weatherCode = Number(forecastJson.hourly.weather_code?.[hIdx] ?? 1);
      const wmo = describeWmoCode(weatherCode);
      return {
        date: dateIso,
        time: cleanTime,
        temperature: Math.round(Number(forecastJson.hourly.temperature_2m?.[hIdx] ?? 27)),
        rainProbability: Math.round(Number(forecastJson.hourly.precipitation_probability?.[hIdx] ?? 0)),
        precipitationMm: Number((forecastJson.hourly.precipitation?.[hIdx] ?? 0).toFixed(1)),
        windSpeed: Math.round(Number(forecastJson.hourly.wind_speed_10m?.[hIdx] ?? 8)),
        cloudCover: Math.round(Number(forecastJson.hourly.cloud_cover?.[hIdx] ?? 25)),
        weatherCode,
        conditionLabel: wmo.label,
        conditionIcon: wmo.icon,
        sunrise,
        sunset,
        source: "open_meteo",
      };
    }

    if (dIdx !== -1) {
      const weatherCode = Number(forecastJson.daily.weather_code?.[dIdx] ?? 1);
      const wmo = describeWmoCode(weatherCode);
      const maxT = Number(forecastJson.daily.temperature_2m_max?.[dIdx] ?? 30);
      const minT = Number(forecastJson.daily.temperature_2m_min?.[dIdx] ?? 22);
      return {
        date: dateIso,
        time: cleanTime,
        temperature: Math.round((maxT + minT) / 2),
        rainProbability: Math.round(Number(forecastJson.daily.precipitation_probability_max?.[dIdx] ?? 15)),
        precipitationMm: 0,
        windSpeed: 10,
        cloudCover: 30,
        weatherCode,
        conditionLabel: wmo.label,
        conditionIcon: wmo.icon,
        sunrise,
        sunset,
        source: "open_meteo",
      };
    }
  }

  return buildFallbackSlotForecast(dateIso, cleanTime, lat);
}

function detectOutdoorShoot({ location, notes, packageName, title, description }) {
  const combined = normalizeVietnamese([location, notes, packageName, title, description].filter(Boolean).join(" "));
  const indoorKeywords = ["trong nha", "studio kin", "phong chup", "can ho", "indoor", "tai nha"];
  const outdoorKeywords = [
    "ngoai canh", "ngoai troi", "cong vien", "ho tay", "bo ho", "pho co", "cau long bien",
    "bien", "vuon hoa", "doi", "ngoai thanh", "quang truong", "pho di bo", "outdoor",
    "da lat", "hoi an", "phu quoc", "ha long", "ba na", "trang an", "bai da",
  ];

  const hasOutdoor = outdoorKeywords.some((kw) => combined.includes(kw));
  const hasIndoor = indoorKeywords.some((kw) => combined.includes(kw));

  if (hasIndoor && !hasOutdoor) {
    return { isOutdoor: false, label: "Chụp trong nhà / Studio" };
  }
  return { isOutdoor: true, label: "Chụp ngoại cảnh" };
}

function evaluateSlotWeather({ weather, time, durationMinutes = 90, isOutdoor = true }) {
  const rainProb = Number(weather.rainProbability) || 0;
  const precipMm = Number(weather.precipitationMm) || 0;
  const wind = Number(weather.windSpeed) || 0;
  const temp = Number(weather.temperature) || 26;
  const cloud = Number(weather.cloudCover) || 25;
  const wmoCode = Number(weather.weatherCode) || 0;

  let score = 81;
  const breakdown = [];

  // 1. Rain & Storm factor (highest priority for photography)
  const rainMultiplier = isOutdoor ? 1 : 0.25;
  let rainPenalty = 0;
  if (wmoCode >= 95 || rainProb >= 70 || precipMm >= 5) {
    rainPenalty = Math.round((52 + Math.min(20, precipMm)) * rainMultiplier);
  } else if (rainProb >= 45 || wmoCode >= 51) {
    rainPenalty = Math.round((24 + (rainProb - 40) * 0.45) * rainMultiplier);
  } else if (rainProb > 15) {
    rainPenalty = Math.round(((rainProb - 15) * 0.3) * rainMultiplier);
  }
  score -= rainPenalty;
  breakdown.push({
    factor: "Xác suất mưa",
    impact: -rainPenalty,
    detail: `${rainProb}% khả năng mưa${precipMm > 0 ? ` (${precipMm}mm)` : ""}`,
  });

  // 2. Golden Hour Lighting Bonus
  const slotStartMin = parseTimeToMinutes(time);
  const slotMidMin = slotStartMin + Math.round((Number(durationMinutes) || 90) / 2);
  const sunriseMin = parseTimeToMinutes(weather.sunrise || "05:45");
  const sunsetMin = parseTimeToMinutes(weather.sunset || "17:45");

  const morningGoldenStart = sunriseMin + 15;
  const morningGoldenEnd = sunriseMin + 125;
  const eveningGoldenStart = sunsetMin - 110;
  const eveningGoldenEnd = sunsetMin - 5;

  const isMorningGolden = slotMidMin >= morningGoldenStart && slotMidMin <= morningGoldenEnd;
  const isEveningGolden = slotMidMin >= eveningGoldenStart && slotMidMin <= eveningGoldenEnd;
  const isGoldenHour = isOutdoor && rainProb < 45 && (isMorningGolden || isEveningGolden);

  let lightingImpact = 0;
  let lightingDetail = "Ánh sáng tự nhiên cân bằng";
  if (isGoldenHour) {
    lightingImpact = 12;
    lightingDetail = isMorningGolden
      ? `✨ Giờ Vàng bình minh (${minutesToHhMm(morningGoldenStart)}–${minutesToHhMm(morningGoldenEnd)})`
      : `✨ Giờ Vàng hoàng hôn (${minutesToHhMm(eveningGoldenStart)}–${minutesToHhMm(eveningGoldenEnd)})`;
  } else if (isOutdoor && cloud <= 30 && slotMidMin >= 11 * 60 && slotMidMin <= 13 * 60 + 45) {
    lightingImpact = -8;
    lightingDetail = "☀️ Nắng gắt giữa trưa (dễ tạo bóng đổ cứng)";
  }
  score += lightingImpact;
  breakdown.push({
    factor: "Ánh sáng & Giờ Vàng",
    impact: lightingImpact,
    detail: lightingDetail,
  });

  // 3. Temperature & Wind Comfort
  let comfortImpact = 0;
  if (temp >= 18 && temp <= 31) comfortImpact += 4;
  else if (temp >= 35 || temp < 12) comfortImpact -= 8;

  if (wind >= 30) comfortImpact -= 12;
  else if (wind >= 20) comfortImpact -= 5;
  else if (wind < 15) comfortImpact += 3;

  score += comfortImpact;
  breakdown.push({
    factor: "Nhiệt độ & Gió",
    impact: comfortImpact,
    detail: `${temp}°C · Gió ${wind} km/h`,
  });

  const finalScore = Math.max(0, Math.min(100, Math.round(score)));

  let riskLevel = "low";
  let riskLabel = "Thời tiết lý tưởng để chụp";
  let shouldReschedule = false;

  if (isOutdoor && (rainProb >= 70 || wmoCode >= 80 || precipMm >= 5)) {
    riskLevel = "high";
    riskLabel = `Cảnh báo mưa bão (${rainProb}% mưa) — Nên dời lịch`;
    shouldReschedule = true;
  } else if (isOutdoor && (rainProb >= 45 || wmoCode >= 51)) {
    riskLevel = "medium";
    riskLabel = `Có nguy cơ mưa (${rainProb}%) — Cân nhắc dời giờ đẹp hơn`;
    shouldReschedule = rainProb >= 55;
  } else if (!isOutdoor && rainProb >= 70) {
    riskLevel = "medium";
    riskLabel = `Ngoài trời có mưa (${rainProb}%), studio vẫn chụp bình thường`;
    shouldReschedule = false;
  }

  return {
    weatherScore: finalScore,
    riskLevel,
    riskLabel,
    shouldReschedule,
    isGoldenHour,
    goldenHourWindows: {
      morning: `${minutesToHhMm(morningGoldenStart)} - ${minutesToHhMm(morningGoldenEnd)}`,
      evening: `${minutesToHhMm(eveningGoldenStart)} - ${minutesToHhMm(eveningGoldenEnd)}`,
    },
    breakdown,
  };
}

async function getWeatherAssessment({
  date,
  time = "09:00",
  location = "",
  durationMinutes = 90,
  isOutdoor = true,
  demoScenario = null,
}) {
  const coords = await resolveLocationCoordinates(location);
  const forecastJson = await fetchOpenMeteoForecast(coords.lat, coords.lon);
  const weather = getSlotWeatherFromData(forecastJson, date, time, coords.lat, {
    demoScenario,
    demoTargetDate: date,
  });
  const evaluation = evaluateSlotWeather({ weather, time, durationMinutes, isOutdoor });
  return {
    locationResolved: coords.name,
    coordinates: { lat: coords.lat, lon: coords.lon, matchedBy: coords.matchedBy },
    weather,
    ...evaluation,
  };
}

async function findSmartRescheduleSlots({
  photographerId,
  excludeBookingId = null,
  currentDate,
  currentTime = "09:00",
  durationMinutes = 90,
  location = "",
  isOutdoor = true,
  demoScenario = null,
  conflictChecker = null,
  maxSuggestions = 5,
  scanDays = 14,
}) {
  const coords = await resolveLocationCoordinates(location);
  const forecastJson = await fetchOpenMeteoForecast(coords.lat, coords.lon);

  const currentWeather = getSlotWeatherFromData(forecastJson, currentDate, currentTime, coords.lat, {
    demoScenario,
    demoTargetDate: currentDate,
  });
  const currentEvaluation = evaluateSlotWeather({
    weather: currentWeather,
    time: currentTime,
    durationMinutes,
    isOutdoor,
  });

  const todayIso = formatDateIso(new Date());
  const nowMinutes = new Date().getHours() * 60 + new Date().getMinutes();
  const preferredStartIso = currentDate >= todayIso ? currentDate : todayIso;
  const startScanIso = preferredStartIso;

  let checkedSlots = 0;
  let skippedConflicts = 0;
  let skippedBadWeather = 0;
  const allCandidates = [];

  for (let d = 0; d < scanDays; d += 1) {
    const dateIso = addDaysToIso(startScanIso, d);

    for (const slotTime of CANDIDATE_SLOTS) {
      if (dateIso === currentDate && slotTime === String(currentTime).slice(0, 5)) {
        continue;
      }
      if (dateIso === todayIso && parseTimeToMinutes(slotTime) <= nowMinutes + 60) {
        continue;
      }

      checkedSlots += 1;

      if (photographerId && typeof conflictChecker === "function") {
        const conflict = await conflictChecker(photographerId, dateIso, slotTime, durationMinutes, excludeBookingId);
        if (conflict) {
          skippedConflicts += 1;
          continue;
        }
      }

      // Skip demo storm override when searching future alternatives unless explicitly targeting that date
      const slotWeather = getSlotWeatherFromData(forecastJson, dateIso, slotTime, coords.lat, {
        demoScenario,
        demoTargetDate: currentDate,
      });
      const evalRes = evaluateSlotWeather({
        weather: slotWeather,
        time: slotTime,
        durationMinutes,
        isOutdoor,
      });

      if (evalRes.riskLevel === "high" || slotWeather.rainProbability >= 50) {
        skippedBadWeather += 1;
        continue;
      }

      const dayDiff = Math.abs(dateDiffDays(currentDate, dateIso));
      const timeDiffHours = Math.abs(parseTimeToMinutes(slotTime) - parseTimeToMinutes(currentTime)) / 60;
      const proximityScore = Math.max(20, 100 - dayDiff * 5 - timeDiffHours * 2);
      const recommendScore = Math.round(0.75 * evalRes.weatherScore + 0.25 * proximityScore);

      allCandidates.push({
        date: dateIso,
        time: slotTime,
        recommendScore,
        weatherScore: evalRes.weatherScore,
        proximityScore: Math.round(proximityScore),
        riskLevel: evalRes.riskLevel,
        isGoldenHour: evalRes.isGoldenHour,
        rainProbability: slotWeather.rainProbability,
        temperature: slotWeather.temperature,
        windSpeed: slotWeather.windSpeed,
        conditionLabel: slotWeather.conditionLabel,
        conditionIcon: slotWeather.conditionIcon,
        goldenHourWindows: evalRes.goldenHourWindows,
        breakdown: evalRes.breakdown,
        reasonSummary: evalRes.isGoldenHour
          ? `${slotWeather.conditionIcon} ${slotWeather.conditionLabel} (${slotWeather.rainProbability}% mưa) · ✨ Giờ Vàng ánh sáng đẹp`
          : `${slotWeather.conditionIcon} ${slotWeather.conditionLabel} (${slotWeather.rainProbability}% mưa) · ${slotWeather.temperature}°C`,
      });
    }
  }

  allCandidates.sort((a, b) => {
    if (b.recommendScore !== a.recommendScore) return b.recommendScore - a.recommendScore;
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    return a.time.localeCompare(b.time);
  });

  // Diversify top recommendations across multiple days (max 2 slots per day first)
  const picked = [];
  const perDayCount = new Map();
  for (const cand of allCandidates) {
    if (picked.length >= maxSuggestions) break;
    const count = perDayCount.get(cand.date) || 0;
    if (count < 2) {
      picked.push(cand);
      perDayCount.set(cand.date, count + 1);
    }
  }
  if (picked.length < maxSuggestions) {
    for (const cand of allCandidates) {
      if (picked.length >= maxSuggestions) break;
      if (!picked.includes(cand)) picked.push(cand);
    }
  }

  return {
    locationResolved: coords.name,
    coordinates: { lat: coords.lat, lon: coords.lon, matchedBy: coords.matchedBy },
    isOutdoor,
    currentAssessment: {
      date: currentDate,
      time: String(currentTime).slice(0, 5),
      weather: currentWeather,
      ...currentEvaluation,
    },
    algorithmStats: {
      scanDays,
      checkedSlots,
      skippedConflicts,
      skippedBadWeather,
      safeCandidatesFound: allCandidates.length,
    },
    suggestions: picked,
  };
}

async function getMultiDayOutlook({ location = "", startDate = null, days = 4 } = {}) {
  const coords = await resolveLocationCoordinates(location);
  const forecastJson = await fetchOpenMeteoForecast(coords.lat, coords.lon);
  const baseDate = startDate && /^\d{4}-\d{2}-\d{2}$/.test(startDate)
    ? startDate
    : formatDateIso(new Date());

  const outlook = [];
  for (let i = 0; i < days; i += 1) {
    const dIso = addDaysToIso(baseDate, i);
    const slotWeather = getSlotWeatherFromData(forecastJson, dIso, "16:30", coords.lat);
    const evalRes = evaluateSlotWeather({
      weather: slotWeather,
      time: "16:30",
      durationMinutes: 90,
      isOutdoor: true,
    });
    outlook.push({
      date: dIso,
      conditionIcon: slotWeather.conditionIcon,
      conditionLabel: slotWeather.conditionLabel,
      temperature: slotWeather.temperature,
      rainProbability: slotWeather.rainProbability,
      windSpeed: slotWeather.windSpeed,
      weatherScore: evalRes.weatherScore,
      riskLevel: evalRes.riskLevel,
      goldenHourWindows: evalRes.goldenHourWindows,
      source: slotWeather.source,
    });
  }

  return {
    locationResolved: coords.name,
    days: outlook,
  };
}

module.exports = {
  CANDIDATE_SLOTS,
  normalizeVietnamese,
  resolveLocationCoordinates,
  describeWmoCode,
  detectOutdoorShoot,
  evaluateSlotWeather,
  getWeatherAssessment,
  findSmartRescheduleSlots,
  getMultiDayOutlook,
  setCustomWeatherProvider,
};
