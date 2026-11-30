import { open, NitroSQLiteConnection } from 'react-native-nitro-sqlite';

const DATABASE_NAME = 'chat_mosque_cache.sqlite';
let database: NitroSQLiteConnection | null = null;
let initialization: Promise<NitroSQLiteConnection> | null = null;

export function initializeDatabase(): Promise<NitroSQLiteConnection> {
  if (initialization) return initialization;

  initialization = (async () => {
    const connection = open({ name: DATABASE_NAME });
    try {
      await connection.executeAsync('PRAGMA journal_mode = WAL');
      await connection.executeAsync('PRAGMA foreign_keys = ON');
      await connection.executeAsync('PRAGMA busy_timeout = 3000');
      await connection.executeBatchAsync([
        {
          query: `CREATE TABLE IF NOT EXISTS area_cache (
            area_id TEXT PRIMARY KEY NOT NULL,
            center_latitude REAL NOT NULL,
            center_longitude REAL NOT NULL,
            radius REAL NOT NULL,
            last_fetched_at TEXT NOT NULL,
            is_complete INTEGER NOT NULL DEFAULT 0
          )`,
        },
        {
          query: `CREATE TABLE IF NOT EXISTS mosques (
            id TEXT PRIMARY KEY NOT NULL,
            name TEXT NOT NULL,
            latitude REAL NOT NULL,
            longitude REAL NOT NULL,
            address TEXT NOT NULL,
            area_id TEXT NOT NULL,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL,
            FOREIGN KEY (area_id) REFERENCES area_cache(area_id) ON DELETE CASCADE
          )`,
        },
        {
          query: 'CREATE INDEX IF NOT EXISTS idx_mosques_area_id ON mosques(area_id)',
        },
        {
          query: 'CREATE INDEX IF NOT EXISTS idx_mosques_coordinates ON mosques(latitude, longitude)',
        },
        {
          query: 'CREATE INDEX IF NOT EXISTS idx_area_cache_fetched ON area_cache(last_fetched_at)',
        },
      ]);
      database = connection;
      console.info('[MosqueDB] SQLite initialized; schema is ready.');
      return connection;
    } catch (error) {
      try {
        connection.close();
      } catch {
        // The native connection may not have opened successfully.
      }
      initialization = null;
      console.error('[MosqueDB] SQLite initialization failed.', error);
      throw error;
    }
  })();

  return initialization;
}

export async function getDatabase(): Promise<NitroSQLiteConnection> {
  return database ?? initializeDatabase();
}
