// Training specs: a course's completion role, optionally as recorded in an
// earlier year (system-versioned rows take the session's clock).
import { getPool } from "./db";

// The lane/CI database has no course trainings of its own; add one if so.
export const giveCompletion = async (
  shiftboardId: number,
  code: string,
  date?: string // "2025-08-15"; omitted = now
) => {
  const db = await getPool().getConnection();
  try {
    // not "E2E ...": cleanupAllTestData deletes those roles, and the training
    // row still points here
    const role = `Trained E2E ${code}`;
    await db.query("INSERT IGNORE INTO op_roles (role) VALUES (?)", [role]);
    await db.query(
      `INSERT IGNORE INTO op_trainings (training_name, role_id, code)
      SELECT ?, role_id, ? FROM op_roles WHERE role = ?`,
      [`E2E Course ${code}`, code, role]
    );
    const [[training]] = (await db.query(
      "SELECT role_id FROM op_trainings WHERE code = ?",
      [code]
    )) as unknown as [{ role_id: number }[]];
    if (date)
      await db.query("SET @@timestamp = UNIX_TIMESTAMP(?)", [
        `${date} 12:00:00`,
      ]);
    await db.query(
      `INSERT INTO op_volunteer_roles (shiftboard_id, role_id, add_role, remove_role)
      VALUES (?, ?, true, false)`,
      [shiftboardId, training.role_id]
    );
  } finally {
    await db.query("SET @@timestamp = DEFAULT");
    db.release();
  }
};

// Call BEFORE cleanupAllTestData: it deletes test roles by id range, which can
// include this one, and the training row would still point at it.
export const removeTraining = async () => {
  await getPool().query(
    `DELETE FROM op_volunteer_roles WHERE role_id IN
    (SELECT role_id FROM op_roles WHERE role LIKE 'Trained E2E %')`
  );
  await getPool().query(
    "DELETE FROM op_trainings WHERE training_name LIKE 'E2E Course %'"
  );
  await getPool().query("DELETE FROM op_roles WHERE role LIKE 'Trained E2E %'");
};

// a volunteer who hasn't signed the Behavioral Standards is sent there first
export const agreeToStandards = async (shiftboardId: number) => {
  await getPool().query(
    `INSERT IGNORE INTO op_volunteer_roles (shiftboard_id, role_id, add_role, remove_role)
    VALUES (?, 1000012, true, false)`,
    [shiftboardId]
  );
};

// history outlives deletes, so each run gets its own test volunteer
export const freshId = () => 9_200_000 + (Date.now() % 100_000);
