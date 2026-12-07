const express = require('express');
const path = require('path');
const app = express();
const PORT = 3004;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// In-memory store for task/project items
let items = [
  { id: 1, title: 'Build Express REST API', category: 'Backend', status: 'In Progress' },
  { id: 2, title: 'Connect Fetch UI to Endpoints', category: 'Frontend', status: 'Pending' }
];
let nextId = 3;

// READ all items
app.get('/api/items', (req, res) => {
  res.json(items);
});

// CREATE a new item
app.post('/api/items', (req, res) => {
  const title = (req.body.title || '').trim();
  const category = (req.body.category || 'Full Stack').trim();
  const status = (req.body.status || 'Pending').trim();

  if (!title) {
    return res.status(400).json({ error: 'Title is required.' });
  }

  const newItem = { id: nextId++, title, category, status };
  items.push(newItem);
  res.status(201).json(newItem);
});

// UPDATE an existing item
app.put('/api/items/:id', (req, res) => {
  const id = Number(req.params.id);
  const item = items.find((entry) => entry.id === id);

  if (!item) {
    return res.status(404).json({ error: 'Item not found.' });
  }

  if (typeof req.body.title === 'string' && req.body.title.trim()) {
    item.title = req.body.title.trim();
  }
  if (typeof req.body.category === 'string' && req.body.category.trim()) {
    item.category = req.body.category.trim();
  }
  if (typeof req.body.status === 'string' && req.body.status.trim()) {
    item.status = req.body.status.trim();
  }

  res.json(item);
});

// DELETE an item
app.delete('/api/items/:id', (req, res) => {
  const id = Number(req.params.id);
  const exists = items.some((entry) => entry.id === id);

  if (!exists) {
    return res.status(404).json({ error: 'Item not found.' });
  }

  items = items.filter((entry) => entry.id !== id);
  res.json({ deletedId: id });
});

app.listen(PORT, () => {
  console.log(`Task 5 server running at http://localhost:${PORT}`);
});