import { io, type Socket } from "socket.io-client";

const sockets: Socket[] = [];

export const liveSocket = () => {
  const socket = io();
  sockets.push(socket);
  return socket;
};

// The server decides what a connection may send from the cookies it connected
// with, so a sign-in or sign-out without a page load connects again.
export const reconnectLiveSockets = () =>
  sockets.forEach((socket) => socket.disconnect().connect());
