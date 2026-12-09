const express = require("express");
const http = require("http");
const cors = require("cors");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);

app.use(cors());
app.use(express.json());

const io = new Server(server, {
  cors: {
    origin: "http://localhost:5173",
    methods: ["GET", "POST"],
  },
});

const PORT = 5000;
const rooms = ["General", "Tech Support"];

// Store currently connected usernames
const activeUsers = new Map();

app.get("/", (req, res) => {
  res.send("RealmeChat Backend is Running!");
});

io.on("connection", (socket) => {
  console.log("User connected:", socket.id);

  socket.on("join_room", ({ username, room }) => {
    if (!username?.trim() || !rooms.includes(room)) return;

    const cleanName = username.trim();
    const normalizedName = cleanName.toLowerCase();

    const alreadyTaken = [...activeUsers.values()].some(
      (name) => name.toLowerCase() === normalizedName
    );

    if (
      alreadyTaken &&
      activeUsers.get(socket.id)?.toLowerCase() !== normalizedName
    ) {
      socket.emit("username_error", "This username is already taken!");
      return;
    }

    const oldRoom = socket.data.room;

    if (oldRoom && oldRoom !== room) {
      socket.leave(oldRoom);
    }

    activeUsers.set(socket.id, cleanName);

    socket.data.username = cleanName;
    socket.data.room = room;

    socket.join(room);

    console.log(`${cleanName} joined ${room}`);
  });

  socket.on("leave_room", (oldRoom) => {
    if (socket.data.room === oldRoom) {
      socket.leave(oldRoom);
      socket.data.room = null;
    }
  });

  socket.on("send_message", (data) => {
    const { message, room } = data;

    if (
      !socket.data.username ||
      !message?.trim() ||
      !rooms.includes(room) ||
      socket.data.room !== room
    ) return;

    io.to(room).emit("receive_message", {
      username: socket.data.username,
      message: message.trim(),
      room,
      time: new Date().toLocaleTimeString(),
    });
  });

  socket.on("typing", () => {
    if (!socket.data.username || !socket.data.room) return;

    socket.to(socket.data.room).emit(
      "user_typing",
      socket.data.username
    );
  });

  socket.on("stop_typing", () => {
    if (!socket.data.username || !socket.data.room) return;

    socket.to(socket.data.room).emit(
      "user_stop_typing",
      socket.data.username
    );
  });

  socket.on("disconnect", () => {
    activeUsers.delete(socket.id);
    console.log("User disconnected:", socket.id);
  });
});

server.listen(PORT, () => {
  console.log(`RealmeChat server running on port ${PORT}`);
});