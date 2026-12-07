const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcryptjs');
const session = require('express-session');
const path = require('path');

const app = express();
const PORT = 3005;

app.set('view engine', 'ejs');
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

app.use(
  session({
    secret: 'cognifyz-task6-super-secret-key',
    resave: false,
    saveUninitialized: false,
    cookie: { httpOnly: true, maxAge: 1000 * 60 * 60 } // 1 hour
  })
);

// Initialize SQLite database
const db = new sqlite3.Database(path.join(__dirname, 'task6.db'));

db.serialize(() => {
  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `);
});

// Authorization middleware for protected pages & API routes
function requireAuthPage(req, res, next) {
  if (!req.session.userId) {
    return res.redirect('/');
  }
  next();
}

function requireAuthApi(req, res, next) {
  if (!req.session.userId) {
    return res.status(401).json({ error: 'Unauthorized. Please log in first.' });
  }
  next();
}

// Home: Login & Register page
app.get('/', (req, res) => {
  if (req.session.userId) {
    return res.redirect('/dashboard');
  }
  res.render('index', { errorMessage: null, successMessage: null });
});

// Register new user in database
app.post('/auth/register', async (req, res) => {
  const name = (req.body.name || '').trim();
  const email = (req.body.email || '').trim().toLowerCase();
  const password = req.body.password || '';

  if (!name || !email || password.length < 6) {
    return res.status(400).render('index', {
      errorMessage: 'Please enter your name, a valid email, and a password (6+ chars).',
      successMessage: null
    });
  }

  try {
    const passwordHash = await bcrypt.hash(password, 10);
    db.run(
      'INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)',
      [name, email, passwordHash],
      function (err) {
        if (err) {
          return res.status(400).render('index', {
            errorMessage: 'An account with that email already exists.',
            successMessage: null
          });
        }
        req.session.userId = this.lastID;
        req.session.userName = name;
        res.redirect('/dashboard');
      }
    );
  } catch (err) {
    res.status(500).render('index', {
      errorMessage: 'Something went wrong during registration.',
      successMessage: null
    });
  }
});

// Login existing user
app.post('/auth/login', (req, res) => {
  const email = (req.body.email || '').trim().toLowerCase();
  const password = req.body.password || '';

  if (!email || !password) {
    return res.status(400).render('index', {
      errorMessage: 'Please enter both email and password.',
      successMessage: null
    });
  }

  db.get('SELECT * FROM users WHERE email = ?', [email], async (err, user) => {
    if (err || !user) {
      return res.status(401).render('index', {
        errorMessage: 'Invalid email or password.',
        successMessage: null
      });
    }

    const match = await bcrypt.compare(password, user.password_hash);
    if (!match) {
      return res.status(401).render('index', {
        errorMessage: 'Invalid email or password.',
        successMessage: null
      });
    }

    req.session.userId = user.id;
    req.session.userName = user.name;
    res.redirect('/dashboard');
  });
});

// Logout
app.post('/auth/logout', (req, res) => {
  req.session.destroy(() => {
    res.redirect('/');
  });
});

// Protected Dashboard page
app.get('/dashboard', requireAuthPage, (req, res) => {
  db.all(
    'SELECT id, title, content, created_at FROM notes WHERE user_id = ? ORDER BY id DESC',
    [req.session.userId],
    (err, rows) => {
      res.render('dashboard', {
        userName: req.session.userName,
        notes: rows || []
      });
    }
  );
});

// Protected API: GET user's own notes
app.get('/api/notes', requireAuthApi, (req, res) => {
  db.all(
    'SELECT id, title, content, created_at FROM notes WHERE user_id = ? ORDER BY id DESC',
    [req.session.userId],
    (err, rows) => {
      if (err) return res.status(500).json({ error: 'Database error.' });
      res.json(rows);
    }
  );
});

// Protected API: CREATE a note in database
app.post('/api/notes', requireAuthApi, (req, res) => {
  const title = (req.body.title || '').trim();
  const content = (req.body.content || '').trim();

  if (!title || !content) {
    return res.status(400).json({ error: 'Both title and content are required.' });
  }

  db.run(
    'INSERT INTO notes (user_id, title, content) VALUES (?, ?, ?)',
    [req.session.userId, title, content],
    function (err) {
      if (err) return res.status(500).json({ error: 'Failed to save note.' });
      res.status(201).json({ id: this.lastID, title, content });
    }
  );
});

// Protected API: DELETE a note owned by the logged-in user
app.delete('/api/notes/:id', requireAuthApi, (req, res) => {
  const noteId = Number(req.params.id);

  db.run(
    'DELETE FROM notes WHERE id = ? AND user_id = ?',
    [noteId, req.session.userId],
    function (err) {
      if (err) return res.status(500).json({ error: 'Failed to delete note.' });
      if (this.changes === 0) {
        return res.status(404).json({ error: 'Note not found or not yours.' });
      }
      res.json({ deletedId: noteId });
    }
  );
});

app.listen(PORT, () => {
  console.log(`Task 6 server running at http://localhost:${PORT}`);
});