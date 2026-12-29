import pg from "pg";

const DATABASE = process.env.DATABASE || "postgresql://localhost:5432/bestcarprice";

const pool = new pg.Pool({ connectionString: DATABASE, connectionTimeoutMillis: 10_000 });

async function migrate() {
  const client = await pool.connect();
  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS cars (
        id SERIAL PRIMARY KEY,
        make TEXT NOT NULL,
        model TEXT NOT NULL,
        version TEXT,
        mileage INTEGER NOT NULL,
        fuel TEXT NOT NULL,
        transmission TEXT NOT NULL,
        power INTEGER NOT NULL,
        displacement INTEGER,
        color TEXT NOT NULL,
        seats INTEGER NOT NULL,
        body_type TEXT NOT NULL,
        price INTEGER NOT NULL,
        description TEXT,
        features TEXT[] NOT NULL DEFAULT '{}',
        images TEXT[] NOT NULL DEFAULT '{}',
        featured BOOLEAN NOT NULL DEFAULT false,
        sold BOOLEAN NOT NULL DEFAULT false,
        registration_date TEXT,
        origin TEXT CHECK (origin IN ('Nacional', 'Importado')),
        created_at TIMESTAMP NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMP NOT NULL DEFAULT NOW()
      )
    `);

    await client.query(`ALTER TABLE cars ADD COLUMN IF NOT EXISTS registration_date TEXT`);
    await client.query(`ALTER TABLE cars ADD COLUMN IF NOT EXISTS origin TEXT CHECK (origin IN ('Nacional', 'Importado'))`);
    await client.query(`ALTER TABLE cars ADD COLUMN IF NOT EXISTS sold BOOLEAN NOT NULL DEFAULT false`);
    await client.query(`ALTER TABLE cars ALTER COLUMN sold SET DEFAULT false`);
    await client.query(`UPDATE cars SET sold = false WHERE sold IS NULL`);
    await client.query(`ALTER TABLE cars ALTER COLUMN sold SET NOT NULL`);

    await client.query(`
      DROP TABLE IF EXISTS session
    `);

    await client.query(`
      DROP TABLE IF EXISTS users
    `);

    console.log("Database migration complete");
  } finally {
    client.release();
    await pool.end();
  }
}

migrate().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
