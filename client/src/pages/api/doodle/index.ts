import { RowDataPacket } from "mysql2";
import { NextApiRequest, NextApiResponse } from "next";

import type { IReqDoodle, IResDoodle } from "@/components/types/doodle";
import { DOODLE_HEIGHT, DOODLE_WIDTH } from "@/constants";
import { withAuth } from "@/lib/withAuth";
import { pool } from "lib/database";

// The PNG header says how big the picture is; the board has one size (#1063).
const isBoardSize = (dataUrl: string) => {
  const head = Buffer.from(dataUrl.slice(22, 54), "base64");
  return (
    head.length === 24 &&
    head.readUInt32BE(16) === DOODLE_WIDTH &&
    head.readUInt32BE(20) === DOODLE_HEIGHT
  );
};

const doodle = async (req: NextApiRequest, res: NextApiResponse) => {
  switch (req.method) {
    // get
    // ------------------------------------------------------------
    case "GET": {
      // get image URL
      const [dbImageUrlList] = await pool.query<RowDataPacket[]>(
        `SELECT
          image_url
        FROM op_doodles`
      );
      const [resImageUrlFirst] = dbImageUrlList.map(({ id, image_url }) => {
        const resImageUrlItem: IResDoodle = {
          id,
          imageUrl: image_url ?? "",
        };

        return resImageUrlItem;
      });

      return res.status(200).json(resImageUrlFirst);
    }

    // patch
    // ------------------------------------------------------------
    case "PATCH": {
      // update image URL
      const { imageUrl }: IReqDoodle = JSON.parse(req.body);
      // #852: what the canvas sends, a PNG data URL (capped at 2 MB)
      if (
        typeof imageUrl !== "string" ||
        !imageUrl.startsWith("data:image/png;base64,") ||
        imageUrl.length > 2_000_000 ||
        !isBoardSize(imageUrl)
      ) {
        return res.status(400).json({ statusCode: 400, message: "Bad image" });
      }

      await pool.query<RowDataPacket[]>(
        `UPDATE op_doodles
        SET
          image_url=?
        WHERE id=1`,
        [imageUrl]
      );

      return res.status(200).json({
        statusCode: 200,
        message: "OK",
      });
    }

    // default
    // ------------------------------------------------------------
    default: {
      // send error message
      return res.status(404).json({
        statusCode: 404,
        message: "Not found",
      });
    }
  }
};

export default withAuth(doodle);
