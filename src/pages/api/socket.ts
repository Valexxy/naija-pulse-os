import type { NextApiRequest, NextApiResponse } from "next";
import { Server as SocketIOServer } from "socket.io";
import type { Server as HTTPServer } from "http";
import type { Socket as NetSocket } from "net";

interface SocketServer extends HTTPServer {
  io?: SocketIOServer;
}

interface SocketWithIO extends NetSocket {
  server: SocketServer;
}

interface NextApiResponseWithSocket extends NextApiResponse {
  socket: SocketWithIO;
}

export const config = {
  api: {
    bodyParser: false,
  },
};

export default function handler(_req: NextApiRequest, res: NextApiResponseWithSocket) {
  if (!res.socket.server.io) {
    const io = new SocketIOServer(res.socket.server, {
      path: "/api/socket",
      addTrailingSlash: false,
      cors: { origin: "*" },
    });

    io.on("connection", (socket) => {
      socket.on("join:state", (state: string) => {
        socket.join(`state:${state}`);
      });

      socket.on("explorer:move", (payload: { id: string; username: string; lat: number; lng: number; state: string }) => {
        socket.to(`state:${payload.state}`).emit("explorer:move", payload);
      });

      socket.on("chat:message", (payload: { id: string; username: string; text: string; state: string; ts: number }) => {
        io.to(`state:${payload.state}`).emit("chat:message", payload);
      });

      socket.on("chat:typing", (payload: { username: string; state: string; isTyping: boolean }) => {
        socket.to(`state:${payload.state}`).emit("chat:typing", payload);
      });

      socket.on("drop:new", (payload: { id: string; title: string; lat: number; lng: number; state: string; username: string }) => {
        io.to(`state:${payload.state}`).emit("drop:new", payload);
      });

      socket.on("emoji:react", (payload: { targetId: string; emoji: string; state: string }) => {
        io.to(`state:${payload.state}`).emit("emoji:react", payload);
      });
    });

    res.socket.server.io = io;
  }

  res.status(200).json({ ok: true, engine: "socket.io" });
}
