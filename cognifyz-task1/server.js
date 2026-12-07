const express = require('express');
const app = express();
const PORT = 3000;

// Tell Express to use EJS as the view engine
app.set('view engine', 'ejs');

// Parse HTML form submissions
app.use(express.urlencoded({ extended: true }));

// Show the home form page
app.get('/', (req, res) => {
  res.render('index', { errorMessage: null });
});

// Handle form submission
app.post('/submit', (req, res) => {
  const username = (req.body.username || '').trim();
  const topic = req.body.topic;

  if (!username) {
    return res.status(400).render('index', {
      errorMessage: 'Oops! Please type your name before sending.'
    });
  }

  res.render('result', { username, topic });
});

app.listen(PORT, () => {
  console.log(`Server is running! Open http://localhost:${PORT} in your browser.`);
});