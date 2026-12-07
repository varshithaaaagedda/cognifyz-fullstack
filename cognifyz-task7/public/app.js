let accessToken = '';

const getTokenBtn = document.getElementById('getTokenBtn');
const tokenDisplay = document.getElementById('tokenDisplay');
const weatherForm = document.getElementById('weatherForm');
const cityInput = document.getElementById('cityInput');
const weatherResult = document.getElementById('weatherResult');
const apiError = document.getElementById('apiError');
const quotaBadge = document.getElementById('quotaBadge');

function showError(msg) {
  apiError.textContent = msg;
  apiError.classList.remove('d-none');
}

function hideError() {
  apiError.classList.add('d-none');
}

// 1. Request OAuth Bearer token
getTokenBtn.addEventListener('click', async () => {
  hideError();
  try {
    const res = await fetch('/oauth/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_id: 'cognifyz-demo-client',
        client_secret: 'task7-secret-key'
      })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'OAuth token request failed.');

    accessToken = data.access_token;
    tokenDisplay.textContent = `${accessToken.slice(0, 24)}... (Scope: ${data.scope})`;
    tokenDisplay.className = 'text-break text-success fw-semibold mt-1';
  } catch (err) {
    showError(err.message);
  }
});

// 2. Call protected, rate-limited external weather endpoint
weatherForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  hideError();

  const city = cityInput.value.trim();

  try {
    const res = await fetch(`/api/weather?city=${encodeURIComponent(city)}`, {
      headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {}
    });
    const data = await res.json();

    if (!res.ok) {
      if (res.status === 429) {
        quotaBadge.textContent = 'Quota: 0 / 5 (Rate Limited!)';
        quotaBadge.className = 'badge bg-danger';
      }
      throw new Error(`HTTP ${res.status}: ${data.message}`);
    }

    quotaBadge.textContent = `Quota: ${data.rateLimitRemaining} / 5 left`;
    quotaBadge.className = 'badge bg-success';

    weatherResult.className = 'p-4 bg-white rounded-4 border';
    weatherResult.innerHTML = `
      <h4 class="fw-bold mb-1">${data.location}</h4>
      <p class="text-muted small mb-3">Lat: ${data.coordinates.lat}, Lon: ${data.coordinates.lon}</p>
      <div class="row g-3 text-center">
        <div class="col-4">
          <div class="p-3 bg-light rounded-3">
            <div class="small text-muted">Temperature</div>
            <div class="fs-5 fw-bold text-primary">${data.current.temperature_2m} °C</div>
          </div>
        </div>
        <div class="col-4">
          <div class="p-3 bg-light rounded-3">
            <div class="small text-muted">Humidity</div>
            <div class="fs-5 fw-bold text-success">${data.current.relative_humidity_2m}%</div>
          </div>
        </div>
        <div class="col-4">
          <div class="p-3 bg-light rounded-3">
            <div class="small text-muted">Wind Speed</div>
            <div class="fs-5 fw-bold text-dark">${data.current.wind_speed_10m} km/h</div>
          </div>
        </div>
      </div>
    `;
  } catch (err) {
    showError(err.message);
  }
});