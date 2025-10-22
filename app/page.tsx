// app/page.tsx
"use client";
import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";

type User = { id: string; name?: string | null; email: string; image?: string | null };

export default function UsersPage() {
  const { data: session } = useSession();
  const router = useRouter();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/users") // you should create a simple users route or adapt
      .then((r) => r.json())
      .then((data) => {
        setUsers(data || []);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const handleChat = async (targetId: string) => {
    try {
      const res = await fetch("/api/chat/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Failed");
      const roomId = data.room?.id;
      router.push(`/chat/${roomId}`);
    } catch (err: any) {
      alert(err.message || "Could not start chat");
    }
  };

  if (!session) return <div className="p-6">Please sign in to see users.</div>;
  if (loading) return <div className="p-6">Loading users...</div>;

  return (
    <div className="p-6 max-w-3xl mx-auto">
      <h1 className="text-xl font-bold mb-4">All Users</h1>
      <ul className="space-y-2">
        {users.map((u) => (
          <li key={u.id} className="py-2 px-3 bg-white rounded shadow flex items-center justify-between">
            <div>
              <div className="font-medium">{u.name ?? u.email}</div>
              <div className="text-xs text-gray-500">{u.email}</div>
            </div>
            <button onClick={() => handleChat(u.id)} className="bg-blue-600 text-white px-3 py-1 rounded">
              Message
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
