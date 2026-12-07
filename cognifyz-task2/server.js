const express = require('express');
const app = express();
const PORT = 3001;

app.set('view engine', 'ejs');
app.use(express.urlencoded({ extended: true }));

// Temporary server-side storage (resets when server restarts)
const submissions = [];

app.get('/', (req, res) => {
  res.render('index', {
    errorMessage: null,
    formData: {},
    count: submissions.length
  });
});

app.post('/submit', (req, res) => {
  const name = (req.body.name || '').trim();
  const email = (req.body.email || '').trim();
  const age = Number(req.body.age);
  const track = (req.body.track || '').trim();
  const note = (req.body.note || '').trim();

  const allowedTracks = ['Frontend', 'Backend', 'Full Stack'];

  // Server-side validation
  if (!name) {
    return res.status(400).render('index', {
      errorMessage: 'Server check: Name is required.',
      formData: { name, email, age: req.body.age, track, note },
      count: submissions.length
    });
  }

  if (!email || !email.includes('@')) {
    return res.status(400).render('index', {
      errorMessage: 'Server check: Please enter a valid email address.',
      formData: { name, email, age: req.body.age, track, note },
      count: submissions.length
    });
  }

  if (!age || age < 10 || age > 100) {
    return res.status(400).render('index', {
      errorMessage: 'Server check: Age must be a number between 10 and 100.',
      formData: { name, email, age: req.body.age, track, note },
      count: submissions.length
    });
  }

  if (!allowedTracks.includes(track)) {
    return res.status(400).render('index', {
      errorMessage: 'Server check: Please choose a valid track.',
      formData: { name, email, age: req.body.age, track, note },
      count: submissions.length
    });
  }

  // Save validated data in temporary server-side storage
  submissions.push({
    name,
    email,
    age,
    track,
    note,
    createdAt: new Date().toLocaleString()
  });

  res.redirect('/submissions');
});

app.get('/submissions', (req, res) => {
  res.render('submissions', { submissions });
});

app.listen(PORT, () => {
  console.log(`Task 2 server running at http://localhost:${PORT}`);
});