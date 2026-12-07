const fetchAnalyticsBtn = document.getElementById('fetchAnalyticsBtn');
const clearCacheBtn = document.getElementById('clearCacheBtn');
const analyticsBox = document.getElementById('analyticsBox');
const cacheBadge = document.getElementById('cacheBadge');
const jobForm = document.getElementById('jobForm');
const jobsList = document.getElementById('jobsList');
const logsBody = document.getElementById('logsBody');

// 1. Test Server Cache (MISS vs HIT timing)
fetchAnalyticsBtn.addEventListener('click', async () => {
  const t0 = performance.now();
  analyticsBox.innerHTML = 'Loading from server...';

  const res = await fetch('/api/analytics');
  const payload = await res.json();
  const elapsed = (performance.now() - t0).toFixed(1);
  const isHit = res.headers.get('X-Cache') === 'HIT';

  cacheBadge.textContent = `${isHit ? 'CACHE HIT' : 'CACHE MISS'} (${elapsed} ms)`;
  cacheBadge.className = isHit ? 'badge bg-success' : 'badge bg-warning text-dark';

  analyticsBox.className = 'p-3 bg-white rounded-3 border';
  analyticsBox.innerHTML = `
    <div class="d-flex justify-content-between mb-2">
      <strong>${payload.source}</strong>
      <span class="text-muted small">TTL left: ${payload.ttlRemainingSec}s</span>
    </div>
    <div class="row text-center g-2">
      <div class="col-4"><div class="p-2 bg-light rounded"><strong>${payload.data.activeStudents}</strong><div class="small text-muted">Students</div></div></div>
      <div class="col-4"><div class="p-2 bg-light rounded"><strong>${payload.data.completionRate}</strong><div class="small text-muted">Completion</div></div></div>
      <div class="col-4"><div class="p-2 bg-light rounded"><strong>${payload.data.avgApiLatencyMs}ms</strong><div class="small text-muted">Avg Latency</div></div></div>
    </div>
  `;
  loadLogs();
});

clearCacheBtn.addEventListener('click', async () => {
  await fetch('/api/cache', { method: 'DELETE' });
  cacheBadge.textContent = 'Cache Cleared';
  cacheBadge.className = 'badge bg-secondary';
  loadLogs();
});

// 2. Dispatch & Poll Background Jobs
jobForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const type = document.getElementById('jobType').value;
  const payload = document.getElementById('jobPayload').value.trim();

  await fetch('/api/jobs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ type, payload })
  });

  loadJobs();
  loadLogs();
});

async function loadJobs() {
  const res = await fetch('/api/jobs');
  const jobs = await res.json();

  if (jobs.length === 0) {
    jobsList.innerHTML = '<div class="text-muted small text-center p-3 bg-light rounded">No background jobs queued yet.</div>';
    return;
  }

  jobsList.innerHTML = jobs
    .map((job) => {
      const badge =
        job.status === 'completed'
          ? 'bg-success'
          : job.status === 'processing'
          ? 'bg-warning text-dark'
          : 'bg-secondary';
      return `
        <div class="p-2 border rounded bg-white small">
          <div class="d-flex justify-content-between align-items-center mb-1">
            <strong>#${job.id} ${job.type} (${job.payload})</strong>
            <span class="badge ${badge}">${job.status} (${job.progress}%)</span>
          </div>
          <div class="text-muted">${job.result || 'Waiting in background queue...'}</div>
        </div>
      `;
    })
    .join('');
}

// 3. Load Middleware Logs
async function loadLogs() {
  const res = await fetch('/api/logs');
  const logs = await res.json();

  logsBody.innerHTML = logs
    .map(
      (log) => `
      <tr>
        <td><code>${log.id}</code></td>
        <td><span class="badge bg-dark">${log.method}</span></td>
        <td><code>${log.path}</code></td>
        <td>${log.status}</td>
        <td>${log.cacheState}</td>
        <td><strong>${log.durationMs} ms</strong></td>
        <td class="text-muted">${log.time}</td>
      </tr>
    `
    )
    .join('');
}

document.getElementById('refreshLogsBtn').addEventListener('click', loadLogs);

// Poll background job progress every second
setInterval(loadJobs, 1000);
loadJobs();
loadLogs();