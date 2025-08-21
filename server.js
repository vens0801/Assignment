const express = require('express');
const db = require('./database');
const cors = require('cors');
const bodyParser = require('body-parser');

const app = express();
app.use(cors());
app.use(bodyParser.json());

const PORT = 3000;

// Helper to parse filter queries with operators
function parseFilter(filter) {
  // Example input: ">=4.5", "<=400", "=3"
  // returns { op: '>=', value: 4.5 }
  if (!filter) return null;
  const match = filter.match(/(<=|>=|=|<|>)(.+)/);
  if (!match) return null;
  return { op: match[1], value: Number(match) };
}

// Endpoint 1: Get all recipes paginated sorted by rating desc
app.get('/api/recipes', (req, res) => {
  let page = parseInt(req.query.page) || 1;
  let limit = parseInt(req.query.limit) || 10;
  if (limit < 1) limit = 10;

  const offset = (page - 1) * limit;

  // Get total count
  const total = db.prepare('SELECT COUNT(*) as count FROM recipes').get().count;

  // Get paginated results
  const data = db.prepare(`
    SELECT * FROM recipes
    ORDER BY rating DESC NULLS LAST
    LIMIT ? OFFSET ?
  `).all(limit, offset);

  res.json({
    page,
    limit,
    total,
    data: data.map(r => ({
      ...r,
      nutrients: JSON.parse(r.nutrients)
    }))
  });
});

// Endpoint 2: Search recipes with filters
app.get('/api/recipes/search', (req, res) => {
  const { calories, title, cuisine, total_time, rating } = req.query;

  // Building WHERE clause dynamically and params
  let conditions = [];
  let params = [];

  if (calories) {
    const f = parseFilter(calories);
    if (f) {
      // nutrients.calories stored as string like "389 kcal"
      // Need to extract numeric part to compare
      conditions.push(`CAST(REPLACE(REPLACE(nutrients ->> 'calories', ' kcal', ''), ' ', '') AS INTEGER) ${f.op} ?`);
      params.push(f.value);
    }
  }

  if (title) {
    conditions.push(`title LIKE ?`);
    params.push(`%${title}%`);
  }

  if (cuisine) {
    conditions.push(`cuisine = ?`);
    params.push(cuisine);
  }

  if (total_time) {
    const f = parseFilter(total_time);
    if (f) {
      conditions.push(`total_time ${f.op} ?`);
      params.push(f.value);
    }
  }

  if (rating) {
    const f = parseFilter(rating);
    if (f) {
      conditions.push(`rating ${f.op} ?`);
      params.push(f.value);
    }
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const query = `
    SELECT * FROM recipes
    ${whereClause}
    ORDER BY rating DESC NULLS LAST
    LIMIT 100
  `;

  let data;
  try {
    data = db.prepare(query).all(...params);
  } catch (err) {
    return res.status(400).json({ error: 'Invalid search parameters' });
  }

  res.json({
    data: data.map(r => ({
      ...r,
      nutrients: JSON.parse(r.nutrients)
    }))
  });
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});