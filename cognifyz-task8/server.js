const express = require('express');
const crypto = require('crypto');
const path = require('path');

const app = express();
const PORT = 3007;

// ==========================================
// 1. REQUEST PROCESSING & LOGGING MIDDLEWARE
// ==========================================
const requestLogs = [];

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use((req, res, next) => {
  const start = process.hrtime.bigint();
  const reqId = crypto.randomBytes(4).toString('hex');
  req.requestId = reqId;
  res.set('X-Request-Id', reqId);

  res.on('finish', () => {
    const durationMs = Number(process.hrtime.bigint() - start) / 1e6;
    if (req.path.startsWith('/api/')) {
      requestLogs.unshift({
        id: reqId,
        method: req.method,
        path: req.path,
        status: res.statusCode,
        durationMs: durationMs.toFixed(2),
        cacheState: res.get('X-Cache') || 'N/A',
        time: new Date().toLocaleTimeString()
      });
      if (requestLogs.length > 12) requestLogs.pop();
    }
    console.log(`[${reqId}] ${req.method} ${req.originalUrl} -> ${res.statusCode} (${durationMs.toFixed(1)}ms)`);
  });

  next();
});

app.use(express.static(path.join(__dirname, 'public')));

// ==========================================
// 2. BACKGROUND TASK / JOB QUEUE WORKER
// ==========================================
const jobQueue = [];
let isWorkerBusy = false;
let jobCounter = 1;

function enqueueJob(type, payload) {
  const job = {
    id: jobCounter++,
    type,
    payload,
    status: 'queued',
    progress: 0,
    result: null,
    createdAt: new Date().toLocaleTimeString()
  };
  jobQueue.unshift(job);
  processNextJob();
  return job;
}

function processNextJob() {
  if (isWorkerBusy) return;
  const nextJob = [...jobQueue].reverse().find((j) => j.status === 'queued');
  if (!nextJob) return;

  isWorkerBusy = true;
  nextJob.status = 'processing';
  nextJob.progress = 35;

  setTimeout(() => {
    nextJob.progress = 75;
  }, 900);

  setTimeout(() => {
    nextJob.status = 'completed';
    nextJob.progress = 100;
    nextJob.result = `Generated ${nextJob.type} for "${nextJob.payload}" (${Math.floor(Math.random() * 400 + 120)} rows)`;
    isWorkerBusy = false;
    processNextJob();
  }, 2000);
}

app.post('/api/jobs', (req, res) => {
  const type = (req.body.type || 'CSV Report').trim();
  const payload = (req.body.payload || 'All Tracks').trim();
  const job = enqueueJob(type, payload);
  res.status(202).json(job);
});

app.get('/api/jobs', (req, res) => {
  res.json(jobQueue);
});

// ==========================================
// 3. SERVER-SIDE CACHE (15-SECOND TTL)
// ==========================================
const cacheStore = new Map();
const CACHE_TTL_MS = 15 * 1000;

app.get('/api/analytics', (req, res) => {
  const key = 'dashboard_analytics';
  const cached = cacheStore.get(key);
  const now = Date.now();

  if (cached && now < cached.expiresAt) {
    res.set('X-Cache', 'HIT');
    return res.json({
      source: 'SERVER CACHE (HIT)',
      ttlRemainingSec: Math.ceil((cached.expiresAt - now) / 1000),
      data: cached.data
    });
  }

  // Simulate an expensive 1.2s database computation on cache miss
  setTimeout(() => {
    const freshData = {
      activeStudents: Math.floor(Math.random() * 50 + 240),
      completionRate: `${Math.floor(Math.random() * 10 + 88)}%`,
      avgApiLatencyMs: Math.floor(Math.random() * 15 + 18),
      computedAt: new Date().toLocaleTimeString()
    };

    cacheStore.set(key, {
      data: freshData,
      expiresAt: Date.now() + CACHE_TTL_MS
    });

    res.set('X-Cache', 'MISS');
    res.json({
      source: 'FRESH COMPUTATION (MISS)',
      ttlRemainingSec: CACHE_TTL_MS / 1000,
      data: freshData
    });
  }, 1200);
});

app.delete('/api/cache', (req, res) => {
  cacheStore.clear();
  res.json({ cleared: true });
});

app.get('/api/logs', (req, res) => {
  res.json(requestLogs);
});

app.listen(PORT, () => {
  console.log(`Task 8 server running at http://localhost:${PORT}`);
});