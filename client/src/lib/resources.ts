import type { RowDataPacket } from "mysql2";

import { peakUse } from "@/lib/resources.logic";
import type {
  IResResource,
  IResResourceWithShifts,
} from "@/components/types/resources";
import { pool } from "lib/database";

const minute = (t: unknown) => String(t ?? "").slice(0, 16);

// a request body as a resource, or what is wrong with it
export const parseResource = (
  body: string
): Omit<IResResource, "id"> | string => {
  const input = JSON.parse(body || "{}");
  const name = String(input.name ?? "").trim();
  const type = String(input.type ?? "").trim();
  const quantity = Number(input.quantity);
  if (!name || name.length > 128) return "A name of up to 128 characters.";
  if (type.length > 64) return "A type of up to 64 characters.";
  if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 10_000) {
    return "How many there are, 1 or more.";
  }
  return { name, notes: String(input.notes ?? "").trim(), quantity, type };
};

export const loadResources = async (): Promise<IResResource[]> => {
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT resource_id, name, type, quantity, notes FROM op_resources
     WHERE deleted_at IS NULL ORDER BY type, name`
  );
  return rows.map((r) => ({
    id: Number(r.resource_id),
    name: r.name,
    notes: r.notes ?? "",
    quantity: r.quantity,
    type: r.type,
  }));
};

// every resource with its shifts; canceled and removed shifts hold nothing
export const resourcesWithShifts = async (): Promise<
  IResResourceWithShifts[]
> => {
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT rs.resource_id, rs.quantity, st.shift_times_id, st.start_time,
       st.end_time, sn.shift_name, d.date, d.datename
     FROM op_resource_shifts AS rs
     JOIN op_shift_times AS st ON st.shift_times_id = rs.shift_times_id
       AND st.remove_shift_time = false AND st.canceled = false
     JOIN op_shift_name AS sn ON sn.shift_name_id = st.shift_name_id
       AND sn.delete_shift = false
     LEFT JOIN op_dates AS d ON d.date_id = st.start_date_id
     WHERE rs.removed_at IS NULL
     ORDER BY st.start_time, sn.shift_name`
  );
  const [out] = await pool.query<RowDataPacket[]>(
    `SELECT c.checkout_id, c.resource_id, c.quantity, c.out_at, v.playa_name
     FROM op_resource_checkouts AS c
     JOIN op_volunteers AS v ON v.shiftboard_id = c.shiftboard_id
     WHERE c.returned_at IS NULL
     ORDER BY c.out_at, c.checkout_id`
  );
  return (await loadResources()).map((resource) => {
    const mine = rows.filter((r) => Number(r.resource_id) === resource.id);
    const bookings = mine.map((r) => ({
      end: minute(r.end_time),
      quantity: r.quantity,
      start: minute(r.start_time),
    }));
    return {
      ...resource,
      out: out
        .filter((r) => Number(r.resource_id) === resource.id)
        .map((r) => ({
          checkoutId: Number(r.checkout_id),
          playaName: r.playa_name,
          quantity: r.quantity,
          since: minute(r.out_at),
        })),
      shifts: mine.map((r, i) => ({
        date: r.date ?? "",
        dateName: r.datename ?? "",
        endTime: r.end_time ?? "",
        inUse: peakUse(bookings[i], bookings),
        quantity: r.quantity,
        shiftName: r.shift_name,
        startTime: r.start_time ?? "",
        timeId: Number(r.shift_times_id),
      })),
    };
  });
};
