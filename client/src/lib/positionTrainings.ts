import type { RowDataPacket } from "mysql2";

import { actor } from "@/lib/actor";
import { pool } from "lib/database";

// #534: the trainings a position requires (op_position_trainings). A request
// without the field leaves the links alone.
export const isTrainingList = async (ids: unknown) => {
  if (ids === undefined) return true;
  if (!Array.isArray(ids) || !ids.every(Number.isInteger)) return false;
  if (!ids.length) return true;
  const [rows] = await pool.query<RowDataPacket[]>(
    "SELECT training_id FROM op_trainings WHERE training_id IN (?) AND delete_training=false",
    [ids]
  );
  return rows.length === new Set(ids).size;
};

export const savePositionTrainings = async (
  positionId: number | string,
  ids: number[] | undefined
) => {
  if (!ids) return;
  await pool.query(
    `UPDATE op_position_trainings
    SET changed_by = ${actor()}, delete_position_training=true
    WHERE position_type_id=? AND delete_position_training=false
      AND training_id NOT IN (?)`,
    [positionId, ids.length ? ids : [0]]
  );
  for (const trainingId of new Set(ids)) {
    await pool.query(
      `INSERT INTO op_position_trainings
        (changed_by, position_type_id, training_id, create_position_training)
      VALUES (${actor()}, ?, ?, true)
      ON DUPLICATE KEY UPDATE
        changed_by=VALUES(changed_by), delete_position_training=false`,
      [positionId, trainingId]
    );
  }
};
