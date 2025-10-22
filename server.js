// server.js
const { createServer } = require("http");
const next = require("next");
const { Server } = require("socket.io");
const { PrismaClient } = require("@prisma/client");

const dev = process.env.NODE_ENV !== "production";
const app = next({ dev });
const handle = app.getRequestHandler();
const prisma = new PrismaClient();

app.prepare().then(() => {
  const httpServer = createServer((req, res) => handle(req, res));
  const io = new Server(httpServer, {
    cors: { origin: "*", credentials: true },
  });

  io.on("connection", (socket) => {
    console.log("⚡ socket connected:", socket.id);

    socket.on("join-room", (roomId) => {
      console.log("📥 join-room event received:", { socketId: socket.id, roomId });
      if (!roomId) {
        console.log("❌ join-room: no roomId provided");
        return;
      }
      socket.join(roomId);
      console.log("✅ Socket", socket.id, "joined room", roomId);
    });

    // Client sends the already-saved message; server just relays it
    socket.on("broadcast-message", (msg) => {
      console.log("📥 broadcast-message event received:", { socketId: socket.id, msg });
      try {
        if (!msg) {
          console.log("❌ broadcast-message: no message provided");
          return;
        }
        if (!msg.roomId) {
          console.log("❌ broadcast-message: no roomId in message");
          return;
        }
        if (!msg.content) {
          console.log("❌ broadcast-message: no content in message");
          return;
        }
        
        console.log("📤 Broadcasting message to room:", msg.roomId);
        io.to(msg.roomId).emit("receive-message", msg);
        console.log("✅ Message broadcasted successfully");
      } catch (err) {
        console.error("❌ socket broadcast-message error:", err);
        socket.emit("error", { message: "Failed to broadcast message" });
      }
    });

    socket.on("disconnect", () => {
      console.log("⚠ socket disconnected:", socket.id);
    });
  });

  const PORT = process.env.PORT || 3000;
  httpServer.listen(PORT, () => {
    console.log(`✅ Server listening on http://localhost:${PORT}`);
  });
});