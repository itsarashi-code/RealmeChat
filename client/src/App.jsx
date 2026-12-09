import { useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";
import "./App.css";

const socket = io("http://localhost:5000", {
  autoConnect: false,
});

const ROOMS = ["General", "Tech Support"];

function App() {
  const [username, setUsername] = useState("");
  const [joined, setJoined] = useState(false);
  const [room, setRoom] = useState("General");
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState([]);
  const [typingUsers, setTypingUsers] = useState([]);
  const [error, setError] = useState("");

  const typingTimer = useRef(null);

  useEffect(() => {
    socket.connect();

    socket.on("receive_message", (data) => {
      setMessages((prev) => [...prev, data]);
    });

    socket.on("user_typing", (name) => {
      setTypingUsers((prev) =>
        prev.includes(name) ? prev : [...prev, name]
      );
    });

    socket.on("user_stop_typing", (name) => {
      setTypingUsers((prev) =>
        prev.filter((user) => user !== name)
      );
    });

    socket.on("username_error", (errorMessage) => {
      setError(errorMessage);
      setJoined(false);
    });

    return () => {
      socket.off("receive_message");
      socket.off("user_typing");
      socket.off("user_stop_typing");
      socket.off("username_error");
      clearTimeout(typingTimer.current);
      socket.disconnect();
    };
  }, []);

  const joinChat = () => {
    const cleanName = username.trim();

    if (!cleanName) {
      setError("Please enter your name!");
      return;
    }

    setError("");

    socket.emit("join_room", {
      username: cleanName,
      room,
    });

    setUsername(cleanName);
    setJoined(true);
  };

  const changeRoom = (newRoom) => {
    if (newRoom === room) return;

    socket.emit("stop_typing");
    socket.emit("leave_room", room);

    socket.emit("join_room", {
      username,
      room: newRoom,
    });

    setRoom(newRoom);
    setMessages([]);
    setTypingUsers([]);
    setMessage("");
  };

  const handleTyping = (value) => {
    setMessage(value);

    if (value.trim()) {
      socket.emit("typing");

      clearTimeout(typingTimer.current);

      typingTimer.current = setTimeout(() => {
        socket.emit("stop_typing");
      }, 1200);
    } else {
      clearTimeout(typingTimer.current);
      socket.emit("stop_typing");
    }
  };

  const sendMessage = () => {
    if (!message.trim()) return;

    socket.emit("send_message", {
      username,
      message: message.trim(),
      room,
    });

    setMessage("");
    clearTimeout(typingTimer.current);
    socket.emit("stop_typing");
  };

  if (!joined) {
    return (
      <div className="login-screen">
        <div className="login-card">
          <div className="brand-icon">💬</div>
          <h1>RealmeChat</h1>
          <p>Connect. Communicate. In Real Time.</p>

          <label>Your Name</label>

          <input
            type="text"
            placeholder="Enter your name"
            value={username}
            onChange={(e) => {
              setUsername(e.target.value);
              setError("");
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") joinChat();
            }}
          />

          <label>Select Chat Room</label>

          <select
            value={room}
            onChange={(e) => setRoom(e.target.value)}
          >
            {ROOMS.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>

          {error && (
            <p className="error-message">{error}</p>
          )}

          <button className="join-btn" onClick={joinChat}>
            Join Chat →
          </button>

          <span className="secure-text">
            ● Real-time communication powered by Socket.io
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="app-layout">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <span>💬</span>
          <h2>RealmeChat</h2>
        </div>

        <p className="sidebar-label">CHAT ROOMS</p>

        {ROOMS.map((item) => (
          <button
            key={item}
            className={`room-btn ${room === item ? "active" : ""}`}
            onClick={() => changeRoom(item)}
          >
            <span>{item === "General" ? "🌐" : "🛠️"}</span>
            {item}
          </button>
        ))}

        <div className="user-profile">
          <div className="avatar">
            {username.charAt(0).toUpperCase()}
          </div>
          <div>
            <strong>{username}</strong>
            <small>Online</small>
          </div>
          <span className="online-dot"></span>
        </div>
      </aside>

      <main className="chat-main">
        <header className="chat-header">
          <div>
            <h2>{room}</h2>
            <p>Welcome to the {room} room</p>
          </div>

          <span className="connection-status">
            ● Connected
          </span>
        </header>

        <section className="messages-area">
          {messages.length === 0 && (
            <div className="empty-state">
              <div>👋</div>
              <h3>Welcome to {room}!</h3>
              <p>Start a conversation with your community.</p>
            </div>
          )}

          {messages.map((msg, index) => (
            <div
              className={`message-row ${
                msg.username === username ? "own-message" : ""
              }`}
              key={`${msg.time}-${index}`}
            >
              <div className="message-content">
                <div className="message-meta">
                  <strong>[{msg.username}]</strong>
                  <small>{msg.time}</small>
                </div>

                <div className="message-bubble">
                  {msg.message}
                </div>
              </div>
            </div>
          ))}
        </section>

        <div className="typing-area">
          {typingUsers
            .filter((name) => name !== username)
            .map((name) => (
              <span key={name}>{name} is typing...</span>
            ))}
        </div>

        <footer className="input-area">
          <input
            type="text"
            placeholder={`Message in ${room}...`}
            value={message}
            onChange={(e) => handleTyping(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") sendMessage();
            }}
          />

          <button
            onClick={sendMessage}
            disabled={!message.trim()}
          >
            Send ➤
          </button>
        </footer>
      </main>
    </div>
  );
}

export default App;