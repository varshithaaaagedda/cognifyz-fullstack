const express = require('express');
const app = express();
const PORT = 3002;

app.set('view engine', 'ejs');
app.use(express.urlencoded({ extended: true }));

// Serve CSS files from the "public" folder
app.use(express.static('public'));

const submissions = [];

app.get('/', (req, res) => {
  res.render('index', { errorMessage: null, submissions });
});

app.post('/submit', (req, res) => {
  const name = (req.body.name || '').trim();
  const email = (req.body.email || '').trim();
  const track = (req.body.track || '').trim();

  if (!name || !email || !email.includes('@')) {
    return res.status(400).render('index', {
      errorMessage: 'Please enter a valid name and email address.',
      submissions
    });
  }

  submissions.push({ name, email, track });
  res.redirect('/#entries');
});

app.listen(PORT, () => {
  console.log(`Task 3 server running at http://localhost:${PORT}`);
});