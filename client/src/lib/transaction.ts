import type { PoolConnection } from "mysql2/promise";

import { pool } from "lib/database";

// Run fn's queries on one connection: all of them, or none. Send email after
// it returns, not inside (fn's writes aren't visible to other queries yet).
export async function inTransaction<T>(
  fn: (db: PoolConnection) => Promise<T>
): Promise<T> {
  const db = await pool.getConnection();
  try {
    await db.beginTransaction();
    const result = await fn(db);
    await db.commit();
    return result;
  } catch (err) {
    await db.rollback();
    throw err;
  } finally {
    db.release();
  }
}
