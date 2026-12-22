import { RowDataPacket } from "mysql2";

import { pool } from "lib/database";
import { randomId } from "@/utils/randomId";

const randomNum = () => randomId(0, 1_000_000);

const checkIsIdExists = async (query: string, id: number) => {
  const [dbIdList] = await pool.query<RowDataPacket[]>(query, [id]);
  const [dbIdFirst] = dbIdList;

  return Boolean(dbIdFirst);
};

// #271: re-roll until the id is unused, and only then return it.
// ponytail: still check-then-insert, so two concurrent requests can pick the
// same free id; a DB AUTO_INCREMENT would close that (needs a migration).
export const generateId = async (query: string) => {
  // the query is called with the candidate id, so it must filter on it — an
  // unfiltered SELECT always finds a row and this would never return
  if (!query.includes("?")) {
    throw new Error("generateId: query needs WHERE <id column>=?");
  }
  let idNew = randomNum();

  while (await checkIsIdExists(query, idNew)) idNew = randomNum();

  return idNew;
};
