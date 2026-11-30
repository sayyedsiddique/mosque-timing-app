import { getDatabase } from './database';

export type AreaCache = {
  area_id: string;
  center_latitude: number;
  center_longitude: number;
  radius: number;
  last_fetched_at: string;
  is_complete: number;
};

export async function listCachedAreas(): Promise<AreaCache[]> {
  const db = await getDatabase();
  const result = await db.executeAsync<AreaCache>(
    `SELECT area_id, center_latitude, center_longitude, radius,
            last_fetched_at, is_complete
       FROM area_cache`,
  );
  return result.rows._array;
}
