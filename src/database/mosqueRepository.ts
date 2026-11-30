import { Mosque } from '../types';
import { distanceBetweenKm } from '../utils/distanceCalculator';
import { Coordinates } from '../services/locationService';
import { getDatabase } from './database';
import { AreaCache } from './areaCacheRepository';

type MosqueRow = {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  address: string;
  area_id: string;
  created_at: string;
  updated_at: string;
};

export type MosqueSeed = Pick<MosqueRow, 'id' | 'name' | 'latitude' | 'longitude' | 'address'>;

export async function saveAreaSnapshot(
  area: Omit<AreaCache, 'is_complete'>,
  mosques: MosqueSeed[],
): Promise<void> {
  const db = await getDatabase();
  const now = new Date().toISOString();

  await db.transaction(async tx => {
    await tx.executeAsync(
      `INSERT INTO area_cache
        (area_id, center_latitude, center_longitude, radius, last_fetched_at, is_complete)
       VALUES (?, ?, ?, ?, ?, 0)
       ON CONFLICT(area_id) DO UPDATE SET
        center_latitude = excluded.center_latitude,
        center_longitude = excluded.center_longitude,
        radius = excluded.radius,
        last_fetched_at = excluded.last_fetched_at,
        is_complete = 0`,
      [
        area.area_id,
        area.center_latitude,
        area.center_longitude,
        area.radius,
        area.last_fetched_at,
      ],
    );
    await tx.executeAsync('DELETE FROM mosques WHERE area_id = ?', [area.area_id]);
    for (const mosque of mosques) {
      await tx.executeAsync(
        `INSERT INTO mosques
          (id, name, latitude, longitude, address, area_id, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
          name = excluded.name,
          latitude = excluded.latitude,
          longitude = excluded.longitude,
          address = excluded.address,
          area_id = excluded.area_id,
          updated_at = excluded.updated_at`,
        [
          mosque.id,
          mosque.name,
          mosque.latitude,
          mosque.longitude,
          mosque.address,
          area.area_id,
          now,
          now,
        ],
      );
    }
    await tx.executeAsync(
      'UPDATE area_cache SET is_complete = 1 WHERE area_id = ?',
      [area.area_id],
    );
  });
  console.info(`[MosqueDB] Saved ${mosques.length} mosques for ${area.area_id}.`);
}

export async function getMosquesForAreas(
  areaIds: string[],
  location: Coordinates,
): Promise<Mosque[]> {
  if (areaIds.length === 0) return [];
  const db = await getDatabase();
  const placeholders = areaIds.map(() => '?').join(', ');
  const result = await db.executeAsync<MosqueRow>(
    `SELECT id, name, latitude, longitude, address, area_id, created_at, updated_at
       FROM mosques
      WHERE area_id IN (${placeholders})
      ORDER BY name COLLATE NOCASE`,
    areaIds,
  );
  const unique = new Map<string, Mosque>();
  for (const row of result.rows._array) {
    if (!unique.has(row.id)) {
      unique.set(row.id, {
        placeId: row.id,
        name: row.name,
        address: row.address,
        latitude: row.latitude,
        longitude: row.longitude,
        distanceKm: distanceBetweenKm(location, row),
        isVerified: false,
        timingAvailable: false,
        lastUpdated: row.updated_at,
        prayerTimings: [],
      });
    }
  }
  return [...unique.values()].sort((left, right) => left.distanceKm - right.distanceKm);
}

export async function getMosqueById(id: string): Promise<Mosque | undefined> {
  const db = await getDatabase();
  const result = await db.executeAsync<MosqueRow>(
    `SELECT id, name, latitude, longitude, address, area_id, created_at, updated_at
       FROM mosques WHERE id = ? LIMIT 1`,
    [id],
  );
  const row = result.rows.item(0);
  if (!row) return undefined;
  return {
    placeId: row.id,
    name: row.name,
    address: row.address,
    latitude: row.latitude,
    longitude: row.longitude,
    distanceKm: 0,
    isVerified: false,
    timingAvailable: false,
    lastUpdated: row.updated_at,
    prayerTimings: [],
  };
}
