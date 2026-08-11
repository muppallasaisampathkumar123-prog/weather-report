(() => {
  'use strict';

  // =========================================================================
  // CONFIG — the only block you need to touch to go from demo to live data
  // =========================================================================
  const CONFIG = {
    // Paste an OpenWeatherMap API key here (free tier: https://openweathermap.org/api)
    // Leave it as '' to run entirely in demo mode.
    API_KEY: '',
    BASE_URL: 'https://api.openweathermap.org/data/2.5',
    UNITS: 'metric', // 'metric' = °C, km/h-equivalent; 'imperial' = °F, mph
  };

  // ---------- Element refs ----------
  const searchForm = document.getElementById('searchForm');
  const placeInput = document.getElementById('placeInput');
  const useLocationBtn = document.getElementById('useLocationBtn');
  const locateStatus = document.getElementById('locateStatus');
  const modeBadge = document.getElementById('modeBadge');

  const currentPanel = document.getElementById('currentPanel');
  const placeName = document.getElementById('placeName');
  const tempNow = document.getElementById('tempNow');
  const conditionText = document.getElementById('conditionText');
  const statHumidity = document.getElementById('statHumidity');
  const statRainProb = document.getElementById('statRainProb');
  const statWind = document.getElementById('statWind');
  const rainAlert = document.getElementById('rainAlert');
  const forecastStrip = document.getElementById('forecastStrip');
  const dataUpdated = document.getElementById('dataUpdated');
  const weatherError = document.getElementById('weatherError');

  const glyphSun = document.getElementById('glyphSun');
  const glyphRays = document.getElementById('glyphRays');
  const glyphCloud = document.getElementById('glyphCloud');
  const glyphDrops = document.getElementById('glyphDrops');

  // =========================================================================
  // WEATHER API INTEGRATION
  // Everything a different provider would touch lives in this block.
  // To swap providers: rewrite fetchCurrentWeather / fetchForecast to call
  // the new endpoints, and update normalizeLiveData to map their response
  // fields onto the same shape the app already renders (see the object
  // returned below). Nothing outside this block needs to change.
  // =========================================================================

  async function fetchCurrentWeather(lat, lon) {
    const url = `${CONFIG.BASE_URL}/weather?lat=${lat}&lon=${lon}&units=${CONFIG.UNITS}&appid=${CONFIG.API_KEY}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Current weather request failed (${res.status})`);
    return res.json();
  }

  async function fetchForecast(lat, lon) {
    const url = `${CONFIG.BASE_URL}/forecast?lat=${lat}&lon=${lon}&units=${CONFIG.UNITS}&appid=${CONFIG.API_KEY}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Forecast request failed (${res.status})`);
    return res.json();
  }

  function iconFor(owmMain) {
    const key = (owmMain || '').toLowerCase();
    if (key.includes('rain') || key.includes('drizzle')) return 'rain';
    if (key.includes('thunderstorm')) return 'rain';
    if (key.includes('snow')) return 'cloud';
    if (key.includes('cloud')) return 'cloud';
    return 'sun';
  }

  function emojiFor(owmMain) {
    const key = (owmMain || '').toLowerCase();
    if (key.includes('thunderstorm')) return '⛈️';
    if (key.includes('drizzle') || key.includes('rain')) return '🌧️';
    if (key.includes('snow')) return '❄️';
    if (key.includes('mist') || key.includes('fog') || key.includes('haze')) return '🌫️';
    if (key.includes('cloud')) return '☁️';
    return '☀️';
  }

  // Maps raw provider JSON onto the normalized shape the render layer expects.
  function normalizeLiveData(currentJson, forecastJson) {
    const list = forecastJson.list || [];
    const nowPop = list.length ? Math.round(list[0].pop * 100) : 0;

    const forecast = list.slice(0, 6).map((slot) => ({
      timeLabel: slot.dt_txt.slice(11, 16),
      tempC: Math.round(slot.main.temp),
      condition: slot.weather[0]?.main || '',
      emoji: emojiFor(slot.weather[0]?.main),
      popPercent: Math.round((slot.pop || 0) * 100),
    }));

    const nextRain = list.find((slot) => (slot.rain && slot.rain['3h'] > 0) || slot.pop >= 0.5);
    const upcomingRain = nextRain
      ? {
          whenText: nextRain.dt_txt.slice(11, 16),
          amountMm: nextRain.rain ? (nextRain.rain['3h'] || 0).toFixed(1) : null,
          popPercent: Math.round((nextRain.pop || 0) * 100),
        }
      : null;

    return {
      current: {
        tempC: Math.round(currentJson.main.temp),
        condition: currentJson.weather[0]?.description || currentJson.weather[0]?.main || '—',
        icon: iconFor(currentJson.weather[0]?.main),
        humidityPercent: currentJson.main.humidity,
        windKph: Math.round(currentJson.wind.speed * 3.6),
        rainProbPercent: nowPop,
      },
      upcomingRain,
      forecast,
      updatedAt: new Date(),
    };
  }

  async function fetchLiveWeather(lat, lon) {
    const [current, forecast] = await Promise.all([
      fetchCurrentWeather(lat, lon),
      fetchForecast(lat, lon),
    ]);
    return normalizeLiveData(current, forecast);
  }

  // =========================================================================
  // DEMO / MOCK MODE
  // Used automatically when CONFIG.API_KEY is empty, or if the live request
  // fails for any reason (bad key, quota, offline). Produces the exact same
  // data shape as normalizeLiveData() so the render layer never needs to
  // know which source it's looking at.
  // =========================================================================

  function seededRandom(seed) {
    let s = Math.sin(seed) * 10000;
    return s - Math.floor(s);
  }

  function generateMockWeather(lat, lon) {
    const seed = (lat + 90) * 1000 + (lon + 180) + Date.now() / 3600000;
    const r = (n) => seededRandom(seed + n);

    const conditions = [
      { name: 'Clear sky', icon: 'sun', emoji: '☀️' },
      { name: 'Partly cloudy', icon: 'cloud', emoji: '⛅' },
      { name: 'Overcast', icon: 'cloud', emoji: '☁️' },
      { name: 'Light rain', icon: 'rain', emoji: '🌧️' },
    ];
    const baseCond = conditions[Math.floor(r(1) * conditions.length)];
    const baseTemp = Math.round(14 + r(2) * 18); // 14–32°C
    const baseHumidity = Math.round(35 + r(3) * 55); // 35–90%
    const baseWind = Math.round(4 + r(4) * 26); // 4–30 km/h
    const baseRainProb = Math.round(r(5) * 100);

    const forecast = Array.from({ length: 6 }, (_, i) => {
      const hour = (new Date().getHours() + (i + 1) * 3) % 24;
      const pop = Math.round(r(10 + i) * 100);
      const cond = pop > 55 ? conditions[3] : conditions[Math.floor(r(20 + i) * 3)];
      return {
        timeLabel: `${String(hour).padStart(2, '0')}:00`,
        tempC: Math.round(baseTemp + (r(30 + i) - 0.5) * 6),
        condition: cond.name,
        emoji: cond.emoji,
        popPercent: pop,
      };
    });

    const rainSlot = forecast.find((f) => f.popPercent >= 55);
    const upcomingRain = rainSlot
      ? { whenText: rainSlot.timeLabel, amountMm: (1 + r(40) * 4).toFixed(1), popPercent: rainSlot.popPercent }
      : null;

    return {
      current: {
        tempC: baseTemp,
        condition: baseCond.name,
        icon: baseCond.icon,
        humidityPercent: baseHumidity,
        windKph: baseWind,
        rainProbPercent: baseRainProb,
      },
      upcomingRain,
      forecast,
      updatedAt: new Date(),
    };
  }

  // =========================================================================
  // SOURCE SELECTOR — tries live data first, falls back to demo mode
  // =========================================================================

  async function getWeather(lat, lon) {
    if (!CONFIG.API_KEY) {
      return { ...generateMockWeather(lat, lon), source: 'demo' };
    }
    try {
      const data = await fetchLiveWeather(lat, lon);
      return { ...data, source: 'live' };
    } catch (err) {
      console.warn('Live weather request failed, switching to demo mode:', err.message);
      return { ...generateMockWeather(lat, lon), source: 'demo' };
    }
  }

  // =========================================================================
  // LOCATION LOOKUP (separate from the weather API — used only to turn a
  // typed place name into coordinates, and coordinates into a display name)
  // =========================================================================

  async function geocodeSearch(query) {
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=1&language=en&format=json`;
    const res = await fetch(url);
    if (!res.ok) throw new Error('Location search unavailable');
    const data = await res.json();
    if (!data.results || data.results.length === 0) throw new Error(`No location found for "${query}"`);
    const r = data.results[0];
    return {
      name: [r.name, r.admin1, r.country].filter(Boolean).join(', '),
      lat: r.latitude,
      lon: r.longitude,
    };
  }

  async function reverseGeocode(lat, lon) {
    try {
      const url = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=en`;
      const res = await fetch(url);
      if (!res.ok) throw new Error('reverse lookup failed');
      const data = await res.json();
      const parts = [data.locality || data.city, data.principalSubdivision, data.countryName].filter(Boolean);
      return parts.length ? parts.join(', ') : 'Current location';
    } catch {
      return 'Current location';
    }
  }

  // ---------- Render ----------
  function setStatus(msg, tone) {
    locateStatus.textContent = msg;
    if (tone) locateStatus.setAttribute('data-tone', tone);
    else locateStatus.removeAttribute('data-tone');
  }

  function setGlyph(icon) {
    const isSun = icon === 'sun';
    const isRain = icon === 'rain';
    glyphSun.parentElement.querySelectorAll('.glyph__sun, .glyph__rays').forEach((el) => {
      el.style.display = isSun ? '' : 'none';
    });
    glyphCloud.hidden = isSun;
    glyphCloud.style.display = isSun ? 'none' : '';
    glyphDrops.hidden = !isRain;
    glyphDrops.style.display = isRain ? '' : 'none';
  }

  function renderWeather(data) {
    weatherError.hidden = true;
    currentPanel.hidden = false;

    modeBadge.hidden = data.source !== 'demo';

    const c = data.current;
    tempNow.textContent = `${c.tempC}°`;
    conditionText.textContent = c.condition;
    statHumidity.textContent = `${c.humidityPercent}%`;
    statRainProb.textContent = `${c.rainProbPercent}%`;
    statWind.textContent = `${c.windKph} km/h`;
    setGlyph(c.icon);

    if (data.upcomingRain) {
      rainAlert.hidden = false;
      const amount = data.upcomingRain.amountMm ? ` (~${data.upcomingRain.amountMm} mm)` : '';
      rainAlert.textContent = `Rain likely around ${data.upcomingRain.whenText} — ${data.upcomingRain.popPercent}% chance${amount}.`;
    } else {
      rainAlert.hidden = true;
    }

    forecastStrip.innerHTML = '';
    data.forecast.forEach((slot) => {
      const item = document.createElement('div');
      item.className = 'forecast__item';
      item.innerHTML = `
        <span class="forecast__time">${slot.timeLabel}</span>
        <span class="forecast__icon">${slot.emoji}</span>
        <span class="forecast__temp">${slot.tempC}°</span>
        <span class="forecast__pop">${slot.popPercent}%</span>
      `;
      forecastStrip.appendChild(item);
    });

    const stamp = data.updatedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    dataUpdated.textContent = `${data.source === 'demo' ? 'Demo data' : 'Live data'} · updated ${stamp}`;
  }

  async function loadWeatherFor(lat, lon) {
    try {
      const data = await getWeather(lat, lon);
      renderWeather(data);
    } catch (err) {
      currentPanel.hidden = true;
      weatherError.hidden = false;
      weatherError.textContent = `Couldn't load weather: ${err.message}`;
    }
  }

  // ---------- Events ----------
  searchForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const query = placeInput.value.trim();
    if (!query) {
      setStatus('Enter a place name first.', 'error');
      return;
    }
    setStatus('Searching…');
    try {
      const { name, lat, lon } = await geocodeSearch(query);
      setStatus(`Showing weather for ${name}`, 'ok');
      placeName.textContent = name;
      loadWeatherFor(lat, lon);
    } catch (err) {
      setStatus(err.message, 'error');
    }
  });

  useLocationBtn.addEventListener('click', () => {
    if (!('geolocation' in navigator)) {
      setStatus('Geolocation is not supported by this browser.', 'error');
      return;
    }
    useLocationBtn.disabled = true;
    setStatus('Requesting your location…');

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lon = pos.coords.longitude;
        placeName.textContent = 'Locating…';
        currentPanel.hidden = false;
        const name = await reverseGeocode(lat, lon);
        placeName.textContent = name;
        setStatus('Using your current location.', 'ok');
        useLocationBtn.disabled = false;
        loadWeatherFor(lat, lon);
      },
      (err) => {
        useLocationBtn.disabled = false;
        const messages = {
          1: 'Location permission denied. Enable it in your browser settings to use this.',
          2: 'Location unavailable right now. Try again in a moment.',
          3: 'Location request timed out. Try again.',
        };
        setStatus(messages[err.code] || 'Could not get your location.', 'error');
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  });
})();
