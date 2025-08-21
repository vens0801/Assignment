const fs = require('fs');
const db = require('./database');

// Convert any input to a valid nullable number
function toNullableNumber(val) {
  if (val === null || val === undefined) return null;

  // if already number
  if (typeof val === 'number') {
    return isNaN(val) ? null : val;
  }

  // if string but possibly empty or invalid
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (trimmed === '' || trimmed.toLowerCase() === 'nan') {
      return null;
    }
    const parsed = Number(trimmed);
    return isNaN(parsed) ? null : parsed;
  }

  // other types (boolean, object, array) should not be coerced
  return null;
}

// Clean nutrients and stringify safely
function cleanNutrients(nutrients) {
  if (!nutrients || typeof nutrients !== 'object') {
    return JSON.stringify({});
  }

  const clean = {};
  for (const [k, v] of Object.entries(nutrients)) {
    // Try to make nutrients a consistent nullable number
    const num = toNullableNumber(v);
    clean[k] = num !== null ? String(num) : null; // store as string or null
  }
  return JSON.stringify(clean);
}

function seed() {
  const content = fs.readFileSync('./recipes.json', 'utf-8');
  let recipes;

  try {
    recipes = JSON.parse(content);
    if (!Array.isArray(recipes)) {
      throw new Error('recipes.json does not contain an array');
    }
  } catch (err) {
    console.error('Error parsing recipes.json:', err.message);
    process.exit(1);
  }

  const insert = db.prepare(`
    INSERT INTO recipes
    (cuisine, title, rating, prep_time, cook_time, total_time, description, nutrients, serves)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertMany = db.transaction((recipes) => {
    for (const r of recipes) {
      try {
        insert.run(
          r.cuisine?.trim() || null,
          r.title?.trim() || null,
          toNullableNumber(r.rating),
          toNullableNumber(r.prep_time),
          toNullableNumber(r.cook_time),
          toNullableNumber(r.total_time),
          r.description?.trim() || null,
          cleanNutrients(r.nutrients),
          r.serves?.toString().trim() || null
        );
      } catch (err) {
        console.error('Failed to insert recipe:', r.title, err.message);
      }
    }
  });

  insertMany(recipes);
  console.log(`Inserted ${recipes.length} recipe records.`);
}

seed();