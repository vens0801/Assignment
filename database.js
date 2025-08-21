const Database = require('better-sqlite3');
const db = new Database('recipes.db');

// Create table if not exists
const createTable = `
CREATE TABLE IF NOT EXISTS recipes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  cuisine TEXT,
  title TEXT,
  rating REAL,
  prep_time INTEGER,
  cook_time INTEGER,
  total_time INTEGER,
  description TEXT,
  nutrients TEXT,  -- store JSON as string
  serves TEXT
);
`;

db.exec(createTable);

module.exports = db;