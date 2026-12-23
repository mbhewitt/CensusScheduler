import type { Server as HTTPServer } from "http";
import type { Socket as NetSocket } from "net";

import type { NextApiRequest, NextApiResponse } from "next";
import { Server } from "socket.io";

import { isProvisionedDevice } from "@/lib/device";
import { readSessionFromCookies } from "@/lib/session";
import type { Server as IOServer } from "socket.io";

import {
  CLEAR_CANVAS_REQ,
  CLEAR_CANVAS_RES,
  DRAW_MOVE_REQ,
  DRAW_MOVE_RES,
  REMOVE_SHIFT_VOLUNTEER_REQ,
  REMOVE_SHIFT_VOLUNTEER_RES,
  TOGGLE_CHECK_IN_REQ,
  TOGGLE_CHECK_IN_RES,
  UPDATE_REVIEW_REQ,
  UPDATE_REVIEW_RES,
} from "@/constants";

interface ISocketServer extends HTTPServer {
  io?: IOServer | undefined;
}
interface ISocketWithIO extends NetSocket {
  server: ISocketServer;
}
interface INextApiResponseWithSocket extends NextApiResponse {
  socket: ISocketWithIO;
}

const socket = (_req: NextApiRequest, res: INextApiResponseWithSocket) => {
  if (!res.socket.server.io) {
    const io = new Server(res.socket.server);
    // #852: live updates are for signed-in people and provisioned tablets
    // (who the roster is for); anyone else can still reload the page
    io.use((socket, next) => {
      const cookies = Object.fromEntries(
        (socket.handshake.headers.cookie ?? "")
          .split(/;\s*/)
          .filter(Boolean)
          .map((kv) => {
            const i = kv.indexOf("=");
            return [kv.slice(0, i), decodeURIComponent(kv.slice(i + 1))];
          })
      );
      socket.data.signedIn = Boolean(readSessionFromCookies(cookies));
      next(
        socket.data.signedIn || isProvisionedDevice(cookies)
          ? undefined
          : new Error("unauthorized")
      );
    });

    io.on("connection", (socket) => {
      const relay = (request: string, response: string) =>
        socket.on(request, (data) => socket.broadcast.emit(response, data));

      // a tablet with nobody signed in only checks people in
      relay(TOGGLE_CHECK_IN_REQ, TOGGLE_CHECK_IN_RES);
      if (!socket.data.signedIn) return;

      relay(CLEAR_CANVAS_REQ, CLEAR_CANVAS_RES);
      relay(DRAW_MOVE_REQ, DRAW_MOVE_RES);
      relay(REMOVE_SHIFT_VOLUNTEER_REQ, REMOVE_SHIFT_VOLUNTEER_RES);
      // update shift volunteer review
      // #940: never the review itself (everyone with the roster open hears
      // this); clients refetch, and the server filters what each may see
      socket.on(UPDATE_REVIEW_REQ, (data) => {
        socket.broadcast.emit(UPDATE_REVIEW_RES, {
          shiftboardId: Number(data?.shiftboardId),
        });
      });
    });

    res.socket.server.io = io;
  }
  res.end();
};

export default socket;
