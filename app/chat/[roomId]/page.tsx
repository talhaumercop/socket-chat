"use client";
import React, { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { io, Socket } from "socket.io-client";

const page = () => {
  // ... existing code ...
  const params = useParams() as { roomId?: string };
  const roomId = params?.roomId ?? "unknown";
  const { data: session } = useSession();

  const [messages, setMessages] = useState<
    { id: string | number; author: string; content: string; timestamp?: string; isMe?: boolean }[]
  >([]);
  const [input, setInput] = useState("");
  const [socket, setSocket] = useState<Socket | null>(null);
  const seenIdsRef = useRef<Set<string | number>>(new Set());
  const chatEndRef = useRef<HTMLDivElement>(null);

  // Load previous messages on mount and when roomId changes
  useEffect(() => {
    if (!roomId || roomId === "unknown") return;
    fetch(`/api/chat/messages?roomId=${roomId}`)
      .then((res) => res.json())
      .then((data) => {
        if (!Array.isArray(data)) return;
        const loaded = data.map((msg: any) => {
          const isMe = msg.senderId && session?.user?.id && msg.senderId === session.user.id;
          return {
            id: msg.id,
            author: isMe ? "You" : msg.sender?.name || "Anon",
            content: msg.content,
            timestamp: msg.createdAt ? new Date(msg.createdAt).toLocaleTimeString() : undefined,
            isMe,
          };
        });
        setMessages(loaded);
        // Seed seen IDs to avoid duplicates when socket echoes
        loaded.forEach((m) => seenIdsRef.current.add(m.id));
      })
      .catch((err) => console.error("❌ Failed to load previous messages:", err));
  }, [roomId, session?.user?.id]);

  useEffect(() => {
    console.log("🔌 Initializing Socket.IO connection to:", window.location.origin);
    const s = io(window.location.origin, { transports: ["websocket"], withCredentials: true });
    setSocket(s);

    s.on("connect", () => {
      console.log("✅ socket connected:", s.id);
      console.log("📤 Emitting join-room:", roomId);
      s.emit("join-room", roomId);
      console.log("➡️ join-room emitted for room:", roomId);
    });

    s.on("receive-message", (msg: any) => {
      if (msg?.id && seenIdsRef.current.has(msg.id)) return;
      if (msg?.id) seenIdsRef.current.add(msg.id);

      const isMe = msg.senderId && session?.user?.id && msg.senderId === session.user.id;

      setMessages((prev) => [
        ...prev,
        {
          id: msg.id ?? Date.now(),
          author:
            isMe
              ? "You"
              : msg.sender?.name || "Anon",
          content: msg.content,
          timestamp: msg.createdAt ? new Date(msg.createdAt).toLocaleTimeString() : undefined,
          isMe,
        },
      ]);
    });

    s.on("connect_error", (err) => {
      console.error("❌ socket connect_error:", err);
    });
    
    s.on("error", (err) => {
      console.error("❌ socket error event:", err);
    });

    s.on("disconnect", (reason) => {
      console.log("⚠️ socket disconnected:", reason);
    });

    return () => {
      s.off("receive-message");
      s.off("connect");
      s.off("connect_error");
      s.off("error");
      s.off("disconnect");
      s.disconnect();
    };
  }, [roomId, session?.user?.id]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const sendMessage = async () => {
    const trimmed = input.trim();
    if (!trimmed || !socket) return;

    try {
      // Persist via API
      const res = await fetch("/api/chat/message", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: trimmed, roomId }),
      });
      const saved = await res.json();
      if (!res.ok) {
        throw new Error(saved?.error || "Failed to save message");
      }
      console.log("💬 POST /api/chat/message response:", res.status, saved);

      // Append locally (avoid waiting for echo)
      if (saved?.id && !seenIdsRef.current.has(saved.id)) {
        seenIdsRef.current.add(saved.id);
        setMessages((prev) => [
          ...prev,
          {
            id: saved.id,
            author: "You",
            content: saved.content,
            timestamp: saved.createdAt ? new Date(saved.createdAt).toLocaleTimeString() : undefined,
            isMe: true,
          },
        ]);
      }

      // Broadcast to peers
      console.log("📤 Emitting broadcast-message:", saved);
      socket.emit("broadcast-message", saved);
      console.log("✅ broadcast-message emitted");
    } catch (err) {
      console.error("sendMessage error:", err);
      // Optional: show a toast/UI error
    } finally {
      setInput("");
    }
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") sendMessage();
  };

  return (
    <div className="flex flex-col h-[calc(100vh-4rem)] max-w-3xl mx-auto p-4">
      <header className="flex items-center justify-between border-b pb-2 mb-2">
        <h1 className="text-lg font-semibold">Room: {roomId}</h1>
        <span className="text-xs text-gray-500">Socket + API</span>
      </header>

      <div className="flex-1 overflow-y-auto space-y-2 bg-gray-50 p-3 rounded">
        {messages.length === 0 ? (
          <div className="text-center text-sm text-gray-500 py-8">
            No messages yet. Say hi!
          </div>
        ) : (
          messages.map((m) => (
            <div
              key={m.id}
              className={`max-w-[80%] rounded shadow p-2 ${
                m.isMe ? "bg-blue-100 ml-auto" : "bg-white"
              }`}
            >
              <div className="text-xs text-gray-500">
                {m.author} {m.timestamp ? `• ${m.timestamp}` : null}
              </div>
              <div className="text-sm">{m.content}</div>
            </div>
          ))
        )}
        <div ref={chatEndRef} />
      </div>

      <div className="mt-3 flex gap-2">
        <input
          className="flex-1 border rounded px-3 py-2 outline-none focus:ring"
          placeholder="Type a message..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={onKeyDown}
        />
        <button
          className="bg-blue-600 text-white px-4 py-2 rounded disabled:opacity-50"
          onClick={sendMessage}
          disabled={!input.trim()}
        >
          Send
        </button>
      </div>
    </div>
  );
  // ... existing code ...
}

export default page