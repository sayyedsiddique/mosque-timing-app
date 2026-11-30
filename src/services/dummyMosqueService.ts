import type { MosqueSeed } from '../database/mosqueRepository';

const NETWORK_SIMULATION_MS = 350;

/** Replace this adapter with Google Places when that integration is approved. */
export async function fetchNearbyMosques(
  latitude: number,
  longitude: number,
  radius: number,
): Promise<MosqueSeed[]> {
  await new Promise<void>(resolve => setTimeout(resolve, NETWORK_SIMULATION_MS));

  const areaKey = `${latitude.toFixed(3)}_${longitude.toFixed(3)}`;
  const offsets = [
    [0.12, 0.08],
    [-0.28, 0.2],
    [0.42, -0.12],
    [-0.55, -0.3],
    [0.08, 0.65],
    [-0.82, 0.12],
    [0.74, 0.48],
    [0.36, -0.82],
  ];
  const longitudeScale = Math.max(0.1, Math.cos((latitude * Math.PI) / 180));

  const mosques = offsets.map(([east, north], index) => ({
    id: `demo_${areaKey}_${index + 1}`,
    name: `Masjid ${['Al-Noor', 'Bilal', 'Rahman', 'Ibrahim', 'Usman', 'Fatima', 'Aqsa', 'Umar'][index]}`,
    latitude: latitude + (north * radius) / 111.32,
    longitude: longitude + (east * radius) / (111.32 * longitudeScale),
    address: `Demo location ${index + 1}`,
  }));

  console.info(
    `[MosqueFetch] Dummy handler generated ${mosques.length} mosques within ${radius} km.`,
  );
  return mosques;
}
