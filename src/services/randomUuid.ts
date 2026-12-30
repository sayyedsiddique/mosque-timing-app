import { getDatabase } from '../database/database';

export async function randomUuid(): Promise<string> {
  // Use the app's native SQLite random source on both Android and iOS.
  const db = await getDatabase();
  const result = await db.executeAsync(
    'SELECT lower(hex(randomblob(16))) AS randomId',
  );
  const hex = result.rows?.item(0)?.randomId;
  if (typeof hex !== 'string' || !/^[a-f0-9]{32}$/.test(hex)) {
    throw new Error('Could not generate UUID');
  }
  const variant = ((parseInt(hex[16], 16) & 3) | 8).toString(16);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(
    13,
    16,
  )}-${variant}${hex.slice(17, 20)}-${hex.slice(20)}`;
}
