const express = require('express');
const crypto = require('crypto');
const path = require('path');

const app = express();
const PORT = 3006;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// In-memory store for issued OAuth-style access tokens
const activeTokens = new Map();

// 1. OAUTH-STYLE TOKEN ENDPOINT (Client Credentials / Demo Auth Flow)
app.post('/oauth/token', (req, res) => {
  const { client_id, client_secret } = req.body || {};

  if (client_id !== 'cognifyz-demo-client' || client_secret !== 'task7-secret-key') {
    return res.status(401).json({
      error: 'invalid_client',
      message: 'Invalid OAuth client_id or client_secret.'
    });
  }

  const accessToken = crypto.randomBytes(24).toString('hex');
  const expiresIn = 3600; // 1 hour
  activeTokens.set(accessToken, {
    clientId: client_id,
    expiresAt: Date.now() + expiresIn * 1000
  });

  res.json({
    access_token: accessToken,
    token_type: 'Bearer',
    expires_in: expiresIn,
    scope: 'weather:read'
  });
});

// Middleware: Verify Bearer OAuth Token
function requireOAuthToken(req, res, next) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      error: 'missing_token',
      message: 'Provide an Authorization: Bearer <token> header.'
    });
  }

  const token = authHeader.slice(7).trim();
  const record = activeTokens.get(token);

  if (!record || Date.now() > record.expiresAt) {
    activeTokens.delete(token);
    return res.status(401).json({
      error: 'invalid_or_expired_token',
      message: 'OAuth access token is invalid or expired. Request a new one.'
    });
  }

  next();
}

// 2. RATE LIMITING MIDDLEWARE (Max 5 API requests per 30 seconds per IP)
const rateBuckets = new Map();
const WINDOW_MS = 30 * 1000;
const MAX_REQUESTS = 5;

function apiRateLimiter(req, res, next) {
  const ip = req.ip || 'local';
  const now = Date.now();
  const bucket = rateBuckets.get(ip) || [];

  // Keep only timestamps inside the active 30s window
  const recent = bucket.filter((ts) => now - ts < WINDOW_MS);

  if (recent.length >= MAX_REQUESTS) {
    const retryAfterSec = Math.ceil((WINDOW_MS - (now - recent[0])) / 1000);
    res.set('Retry-After', String(retryAfterSec));
    res.set('X-RateLimit-Limit', String(MAX_REQUESTS));
    res.set('X-RateLimit-Remaining', '0');
    return res.status(429).json({
      error: 'rate_limit_exceeded',
      message: `Too many requests (max ${MAX_REQUESTS} per 30s). Try again in ${retryAfterSec}s.`
    });
  }

  recent.push(now);
  rateBuckets.set(ip, recent);

  res.set('X-RateLimit-Limit', String(MAX_REQUESTS));
  res.set('X-RateLimit-Remaining', String(MAX_REQUESTS - recent.length));
  next();
}

// 3. EXTERNAL API INTEGRATION (Open-Meteo Geocoding + Live Weather) + ERROR HANDLING
app.get('/api/weather', requireOAuthToken, apiRateLimiter, async (req, res) => {
  const city = (req.query.city || '').trim();
  if (!city) {
    return res.status(400).json({ error: 'bad_request', message: 'Please provide a city name.' });
  }

  try {
    // Step A: Look up city coordinates from Open-Meteo Geocoding API
    const geoRes = await fetch(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1`
    );
    if (!geoRes.ok) {
      throw new Error(`Geocoding service responded with ${geoRes.status}`);
    }
    const geoData = await geoRes.json();

    if (!geoData.results || geoData.results.length === 0) {
      return res.status(404).json({
        error: 'city_not_found',
        message: `Could not find coordinates for "${city}".`
      });
    }

    const place = geoData.results[0];

    // Step B: Fetch current weather for those coordinates
    const weatherRes = await fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&current=temperature_2m,wind_speed_10m,relative_humidity_2m`
    );
    if (!weatherRes.ok) {
      throw new Error(`Weather service responded with ${weatherRes.status}`);
    }
    const weatherData = await weatherRes.json();

    res.json({
      location: `${place.name}, ${place.country}`,
      coordinates: { lat: place.latitude, lon: place.longitude },
      current: weatherData.current,
      rateLimitRemaining: res.get('X-RateLimit-Remaining')
    });
  } catch (err) {
    res.status(502).json({
      error: 'external_api_error',
      message: `Upstream API failure: ${err.message}`
    });
  }
});

app.listen(PORT, () => {
  console.log(`Task 7 server running at http://localhost:${PORT}`);
});