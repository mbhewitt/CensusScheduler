import { RowDataPacket } from "mysql2";
import type { PoolConnection } from "mysql2/promise";

import { pool } from "lib/database";

// inside a transaction, pass its connection: no second one from the pool
type Db = Pick<PoolConnection, "query">;

const randomNum = () => Math.floor(Math.random() * 1000000 + 1);

const checkIsIdExists = async (query: string, id: number, db: Db) => {
  const [dbIdList] = await db.query<RowDataPacket[]>(query, [id]);
  const [dbIdFirst] = dbIdList;

  return Boolean(dbIdFirst);
};

// #271: re-roll until the id is unused, and only then return it.
// ponytail: still check-then-insert, so two concurrent requests can pick the
// same free id; a DB AUTO_INCREMENT would close that (needs a migration).
export const generateId = async (query: string, db: Db = pool) => {
  // the query is called with the candidate id, so it must filter on it — an
  // unfiltered SELECT always finds a row and this would never return
  if (!query.includes("?")) {
    throw new Error("generateId: query needs WHERE <id column>=?");
  }
  let idNew = randomNum();

  while (await checkIsIdExists(query, idNew, db)) idNew = randomNum();

  return idNew;
};
