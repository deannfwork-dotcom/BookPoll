const express = require('express');
const { DatabaseSync } = require('node:sqlite');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const DB_PATH = process.env.DB_PATH || path.join(__dirname, 'votes.db');

// Init DB
const db = new DatabaseSync(DB_PATH);
db.exec(`
  CREATE TABLE IF NOT EXISTS votes (
    book_id   INTEGER PRIMARY KEY,
    count     INTEGER NOT NULL DEFAULT 0
  )
`);

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// GET all vote counts  →  { "0": 3, "2": 1, ... }
app.get('/api/votes', (req, res) => {
  const rows = db.prepare('SELECT book_id, count FROM votes').all();
  const result = {};
  for (const row of rows) {
    if (row.count > 0) result[row.book_id] = row.count;
  }
  res.json(result);
});

// POST /api/votes/:bookId  — toggle: body { action: "add" | "remove" }
app.post('/api/votes/:bookId', (req, res) => {
  const bookId = parseInt(req.params.bookId, 10);
  if (isNaN(bookId) || bookId < 0) return res.status(400).json({ error: 'Invalid book id' });

  const { action } = req.body;
  if (action !== 'add' && action !== 'remove') {
    return res.status(400).json({ error: 'action must be "add" or "remove"' });
  }

  db.prepare(`INSERT INTO votes (book_id, count) VALUES (?, 0) ON CONFLICT(book_id) DO NOTHING`).run(bookId);

  if (action === 'add') {
    db.prepare('UPDATE votes SET count = count + 1 WHERE book_id = ?').run(bookId);
  } else {
    db.prepare('UPDATE votes SET count = MAX(0, count - 1) WHERE book_id = ?').run(bookId);
  }

  const row = db.prepare('SELECT count FROM votes WHERE book_id = ?').get(bookId);
  res.json({ book_id: bookId, count: row.count });
});

app.listen(PORT, () => console.log(`Book Club Vote running on http://localhost:${PORT}`));
