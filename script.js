/**
 * AeroSky - High Performance Weather & Climate Engine
 * Production Ready for Amazon AWS S3 Static Website Hosting
 */

document.addEventListener('DOMContentLoaded', () => {
  
  // State Management
  const state = {
    city: 'London',
    unit: 'C', // 'C' or 'F'
    weatherData: null,
    airQualityData: null,
    currentCoords: { lat: 51.5074, lon: -0.1278 }
  };

  // DOM Elements
  const searchForm = document.getElementById('search-form');
  const cityInput = document.getElementById('city-input');
  const clearSearchBtn = document.getElementById('clear-search-btn');
  const locationBtn = document.getElementById('location-btn');
  const unitCBtn = document.getElementById('unit-c');
  const unitFBtn = document.getElementById('unit-f');
  const errorBanner = document.getElementById('error-banner');
  const errorMessage = document.getElementById('error-message');
  const closeErrorBtn = document.getElementById('close-error-btn');
  
  const skeletonLoader = document.getElementById('skeleton-loader');
  const weatherContent = document.getElementById('weather-content');

  // Weather Display Elements
  const cityNameEl = document.getElementById('city-name');
  const currentDateEl = document.getElementById('current-date');
  const weatherConditionEl = document.getElementById('weather-condition');
  const weatherIconContainer = document.getElementById('weather-icon-container');
  const currentTempEl = document.getElementById('current-temp');
  const feelsLikeEl = document.getElementById('feels-like');
  const tempMaxEl = document.getElementById('temp-max');
  const tempMinEl = document.getElementById('temp-min');

  // Metrics Elements
  const hourlyContainer = document.getElementById('hourly-forecast-container');
  const dailyContainer = document.getElementById('daily-forecast-container');
  const aqiVal = document.getElementById('aqi-value');
  const aqiStatus = document.getElementById('aqi-status');
  const aqiBar = document.getElementById('aqi-bar');
  const humidityVal = document.getElementById('humidity-val');
  const humidityBar = document.getElementById('humidity-bar');
  const dewPointEl = document.getElementById('dew-point');
  const windSpeedVal = document.getElementById('wind-speed-val');
  const windDirectionText = document.getElementById('wind-direction-text');
  const compassArrow = document.getElementById('wind-compass-arrow');
  const uvVal = document.getElementById('uv-val');
  const uvStatus = document.getElementById('uv-status');
  const uvBar = document.getElementById('uv-bar');
  const sunriseVal = document.getElementById('sunrise-val');
  const sunsetVal = document.getElementById('sunset-val');
  const visibilityVal = document.getElementById('visibility-val');
  const visibilityStatus = document.getElementById('visibility-status');
  const pressureVal = document.getElementById('pressure-val');

  // Particle Engine Canvas Overlay
  const canvas = document.getElementById('weather-canvas');
  const ctx = canvas.getContext('2d');
  let animationFrameId = null;
  let particles = [];
  let currentEffect = 'clear';

  // --- Initialize Application ---
  init();

  function init() {
    setupCanvas();
    setupEventListeners();
    loadCachedSettings();
    fetchWeatherByCity(state.city);
  }

  function setupCanvas() {
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);
  }

  function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }

  function setupEventListeners() {
    searchForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const query = cityInput.value.trim();
      if (query) {
        fetchWeatherByCity(query);
      }
    });

    cityInput.addEventListener('input', () => {
      if (cityInput.value.length > 0) {
        clearSearchBtn.classList.remove('hidden');
      } else {
        clearSearchBtn.classList.add('hidden');
      }
    });

    clearSearchBtn.addEventListener('click', () => {
      cityInput.value = '';
      clearSearchBtn.classList.add('hidden');
      cityInput.focus();
    });

    locationBtn.addEventListener('click', getUserLocation);

    unitCBtn.addEventListener('click', () => setUnit('C'));
    unitFBtn.addEventListener('click', () => setUnit('F'));

    closeErrorBtn.addEventListener('click', hideError);

    // Quick City Chips
    document.querySelectorAll('.chip-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const city = btn.getAttribute('data-city');
        fetchWeatherByCity(city);
      });
    });
  }

  function loadCachedSettings() {
    const savedUnit = localStorage.getItem('aerosky_unit');
    if (savedUnit) {
      state.unit = savedUnit;
      updateUnitButtons();
    }
  }

  function setUnit(newUnit) {
    if (state.unit === newUnit) return;
    state.unit = newUnit;
    localStorage.setItem('aerosky_unit', newUnit);
    updateUnitButtons();
    if (state.weatherData) {
      renderCurrentWeather();
      renderHourlyForecast();
      renderDailyForecast();
    }
  }

  function updateUnitButtons() {
    if (state.unit === 'C') {
      unitCBtn.classList.add('active');
      unitFBtn.classList.remove('active');
    } else {
      unitFBtn.classList.add('active');
      unitCBtn.classList.remove('active');
    }
  }

  // --- API Fetching Engine (Open-Meteo REST API) ---
  async function fetchWeatherByCity(cityName) {
    showLoading();
    hideError();
    try {
      // 1. Geocoding Query
      const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(cityName)}&count=1&language=en&format=json`;
      const geoRes = await fetch(geoUrl);
      const geoData = await geoRes.json();

      if (!geoData.results || geoData.results.length === 0) {
        throw new Error(`Location "${cityName}" not found.`);
      }

      const location = geoData.results[0];
      state.city = `${location.name}${location.admin1 ? ', ' + location.admin1 : ''}, ${location.country_code.toUpperCase()}`;
      state.currentCoords = { lat: location.latitude, lon: location.longitude };

      await fetchWeatherData(location.latitude, location.longitude);
    } catch (err) {
      showError(err.message);
      hideLoading();
    }
  }

  function getUserLocation() {
    if (!navigator.geolocation) {
      showError('Geolocation is not supported by your browser.');
      return;
    }

    showLoading();
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords;
        state.currentCoords = { lat: latitude, lon: longitude };
        state.city = 'Current Location';
        await fetchWeatherData(latitude, longitude);
      },
      () => {
        showError('Unable to retrieve your location permission.');
        hideLoading();
      }
    );
  }

  async function fetchWeatherData(lat, lon) {
    try {
      // 2. Multi-metric Weather API
      const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,surface_pressure,wind_speed_10m,wind_direction_10m&hourly=temperature_2m,relative_humidity_2m,dew_point_2m,precipitation_probability,weather_code,visibility,uv_index&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_probability_max&timezone=auto`;
      const airQualityUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&current=european_aqi,us_aqi`;

      const [weatherRes, aqiRes] = await Promise.all([
        fetch(weatherUrl),
        fetch(airQualityUrl)
      ]);

      if (!weatherRes.ok) throw new Error('Failed to fetch weather data.');

      state.weatherData = await weatherRes.json();
      state.airQualityData = await aqiRes.json();

      renderDashboard();
      hideLoading();
    } catch (err) {
      showError('Failed to fetch weather forecast data.');
      hideLoading();
    }
  }

  // --- UI Renderers ---
  function renderDashboard() {
    renderCurrentWeather();
    renderHourlyForecast();
    renderDailyForecast();
    renderMetrics();
    updateBackgroundEffects();
  }

  function convertTemp(celsiusVal) {
    if (state.unit === 'F') {
      return Math.round((celsiusVal * 9) / 5 + 32);
    }
    return Math.round(celsiusVal);
  }

  function renderCurrentWeather() {
    const current = state.weatherData.current;
    const daily = state.weatherData.daily;
    const codeInfo = getWeatherInfoByCode(current.weather_code, current.is_day);

    cityNameEl.textContent = state.city;
    currentDateEl.textContent = new Date().toLocaleDateString('en-US', {
      weekday: 'long', month: 'short', day: 'numeric', year: 'numeric'
    });

    weatherConditionEl.textContent = codeInfo.description;
    weatherIconContainer.innerHTML = `<i class="${codeInfo.icon}"></i>`;
    
    currentTempEl.textContent = convertTemp(current.temperature_2m);
    feelsLikeEl.textContent = `${convertTemp(current.apparent_temperature)}°${state.unit}`;
    
    tempMaxEl.textContent = `${convertTemp(daily.temperature_2m_max[0])}°`;
    tempMinEl.textContent = `${convertTemp(daily.temperature_2m_min[0])}°`;
  }

  function renderHourlyForecast() {
    hourlyContainer.innerHTML = '';
    const hourly = state.weatherData.hourly;
    const currentHour = new Date().getHours();

    for (let i = currentHour; i < currentHour + 24; i++) {
      if (!hourly.time[i]) break;

      const timeStr = new Date(hourly.time[i]).toLocaleTimeString('en-US', { hour: 'numeric', hour12: true });
      const temp = convertTemp(hourly.temperature_2m[i]);
      const pop = hourly.precipitation_probability[i] || 0;
      const codeInfo = getWeatherInfoByCode(hourly.weather_code[i], 1);

      const card = document.createElement('div');
      card.className = 'hourly-card';
      card.innerHTML = `
        <span class="time">${timeStr}</span>
        <i class="${codeInfo.icon} icon"></i>
        <span class="temp">${temp}°</span>
        <span class="pop"><i class="fa-solid fa-droplet"></i> ${pop}%</span>
      `;
      hourlyContainer.appendChild(card);
    }
  }

  function renderDailyForecast() {
    dailyContainer.innerHTML = '';
    const daily = state.weatherData.daily;

    for (let i = 0; i < 7; i++) {
      if (!daily.time[i]) break;

      const dateObj = new Date(daily.time[i] + 'T00:00:00');
      const dayName = i === 0 ? 'Today' : dateObj.toLocaleDateString('en-US', { weekday: 'short' });
      const minTemp = convertTemp(daily.temperature_2m_min[i]);
      const maxTemp = convertTemp(daily.temperature_2m_max[i]);
      const codeInfo = getWeatherInfoByCode(daily.weather_code[i], 1);

      const item = document.createElement('div');
      item.className = 'daily-item';
      item.innerHTML = `
        <span class="day-name">${dayName}</span>
        <i class="${codeInfo.icon} daily-icon"></i>
        <div class="daily-temp-bar">
          <span>${minTemp}°</span>
          <div class="range-bar-bg"><div class="range-bar-fill" style="left:20%; width:60%;"></div></div>
          <span>${maxTemp}°</span>
        </div>
        <span class="daily-hi-lo">${maxTemp}° / ${minTemp}°</span>
      `;
      dailyContainer.appendChild(item);
    }
  }

  function renderMetrics() {
    const current = state.weatherData.current;
    const hourly = state.weatherData.hourly;
    const daily = state.weatherData.daily;
    const aqi = state.airQualityData?.current?.us_aqi || 25;

    // AQI
    aqiVal.textContent = aqi;
    const aqiInfo = getAQIStatus(aqi);
    aqiStatus.textContent = aqiInfo.label;
    aqiStatus.style.color = aqiInfo.color;
    aqiStatus.style.background = aqiInfo.bgColor;
    aqiBar.style.width = `${Math.min((aqi / 300) * 100, 100)}%`;

    // Humidity
    humidityVal.textContent = `${current.relative_humidity_2m}%`;
    humidityBar.style.width = `${current.relative_humidity_2m}%`;
    const dewPoint = hourly.dew_point_2m[0] || 10;
    dewPointEl.textContent = `Dew Point: ${convertTemp(dewPoint)}°${state.unit}`;

    // Wind
    windSpeedVal.textContent = `${Math.round(current.wind_speed_10m)} km/h`;
    const deg = current.wind_direction_10m;
    compassArrow.style.transform = `rotate(${deg}deg)`;
    windDirectionText.textContent = `Direction: ${getWindCardinal(deg)}`;

    // UV Index
    const uv = Math.round(hourly.uv_index[0] || 0);
    uvVal.textContent = uv;
    const uvInfo = getUVStatus(uv);
    uvStatus.textContent = uvInfo.label;
    uvBar.style.width = `${Math.min((uv / 11) * 100, 100)}%`;

    // Sunrise / Sunset
    if (daily.sunrise[0] && daily.sunset[0]) {
      sunriseVal.textContent = new Date(daily.sunrise[0]).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
      sunsetVal.textContent = new Date(daily.sunset[0]).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
    }

    // Visibility
    const visKm = Math.round((hourly.visibility[0] || 10000) / 1000);
    visibilityVal.textContent = `${visKm} km`;
    visibilityStatus.textContent = visKm > 8 ? 'Clear View' : 'Reduced Visibility';

    // Pressure
    pressureVal.textContent = `${Math.round(current.surface_pressure)} hPa`;
  }

  // --- Weather Code Mapping ---
  function getWeatherInfoByCode(code, isDay) {
    if (code === 0) return { description: 'Clear Sky', icon: isDay ? 'fa-solid fa-sun' : 'fa-solid fa-moon', effect: 'clear' };
    if ([1, 2, 3].includes(code)) return { description: 'Partly Cloudy', icon: isDay ? 'fa-solid fa-cloud-sun' : 'fa-solid fa-cloud-moon', effect: 'clouds' };
    if ([45, 48].includes(code)) return { description: 'Foggy', icon: 'fa-solid fa-smog', effect: 'fog' };
    if ([51, 53, 55, 61, 63, 65].includes(code)) return { description: 'Rainy', icon: 'fa-solid fa-cloud-showers-heavy', effect: 'rain' };
    if ([71, 73, 75, 77, 85, 86].includes(code)) return { description: 'Snowy', icon: 'fa-solid fa-snowflake', effect: 'snow' };
    if ([95, 96, 99].includes(code)) return { description: 'Thunderstorm', icon: 'fa-solid fa-cloud-bolt', effect: 'thunder' };
    return { description: 'Overcast', icon: 'fa-solid fa-cloud', effect: 'clouds' };
  }

  function getAQIStatus(aqi) {
    if (aqi <= 50) return { label: 'Good', color: '#38ef7d', bgColor: 'rgba(56,239,125,0.2)' };
    if (aqi <= 100) return { label: 'Moderate', color: '#facc15', bgColor: 'rgba(250,204,21,0.2)' };
    if (aqi <= 150) return { label: 'Unhealthy (Sensitive)', color: '#fb923c', bgColor: 'rgba(251,146,60,0.2)' };
    return { label: 'Unhealthy', color: '#f43f5e', bgColor: 'rgba(244,63,94,0.2)' };
  }

  function getUVStatus(uv) {
    if (uv <= 2) return { label: 'Low Risk' };
    if (uv <= 5) return { label: 'Moderate Risk' };
    if (uv <= 7) return { label: 'High Risk' };
    return { label: 'Very High / Extreme' };
  }

  function getWindCardinal(deg) {
    const directions = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    return directions[Math.round(deg / 45) % 8];
  }

  // --- Canvas Animation Particle Engine ---
  function updateBackgroundEffects() {
    const code = state.weatherData.current.weather_code;
    const isDay = state.weatherData.current.is_day;
    const info = getWeatherInfoByCode(code, isDay);

    document.body.className = `theme-${info.effect}`;
    initParticles(info.effect);
  }

  function initParticles(effect) {
    currentEffect = effect;
    particles = [];
    if (animationFrameId) cancelAnimationFrame(animationFrameId);

    const count = effect === 'rain' || effect === 'thunder' ? 120 : effect === 'snow' ? 80 : 30;

    for (let i = 0; i < count; i++) {
      particles.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        length: Math.random() * 20 + 10,
        speed: Math.random() * 10 + 5,
        radius: Math.random() * 3 + 1,
        opacity: Math.random() * 0.7 + 0.3
      });
    }

    animateCanvas();
  }

  function animateCanvas() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (currentEffect === 'rain' || currentEffect === 'thunder') {
      ctx.strokeStyle = 'rgba(174, 194, 224, 0.6)';
      ctx.lineWidth = 1.5;
      particles.forEach(p => {
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.speed * 0.2, p.y + p.length);
        ctx.stroke();

        p.y += p.speed;
        p.x -= p.speed * 0.2;
        if (p.y > canvas.height) {
          p.y = -20;
          p.x = Math.random() * canvas.width;
        }
      });
    } else if (currentEffect === 'snow') {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
      particles.forEach(p => {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();

        p.y += p.speed * 0.3;
        p.x += Math.sin(p.y * 0.02);
        if (p.y > canvas.height) {
          p.y = -10;
          p.x = Math.random() * canvas.width;
        }
      });
    }

    animationFrameId = requestAnimationFrame(animateCanvas);
  }

  // --- Utility Helpers ---
  function showLoading() {
    skeletonLoader.classList.remove('hidden');
    weatherContent.classList.add('hidden');
  }

  function hideLoading() {
    skeletonLoader.classList.add('hidden');
    weatherContent.classList.remove('hidden');
  }

  function showError(msg) {
    errorMessage.textContent = msg;
    errorBanner.classList.remove('hidden');
  }

  function hideError() {
    errorBanner.classList.add('hidden');
  }
});