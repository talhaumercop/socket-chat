import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { db } from "@/lib/db";

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    const email = session?.user?.email ?? null;

    if (!email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const me = await db.user.findUnique({
      where: { email },
      select: { id: true, name: true },
    });
    if (!me) {
      return NextResponse.json({ error: "User not found" }, { status: 401 });
    }

    const { content, roomId } = await req.json();
    if (!content || typeof content !== "string") {
      return NextResponse.json({ error: "Invalid content" }, { status: 400 });
    }
    if (!roomId || typeof roomId !== "string") {
      return NextResponse.json({ error: "Invalid roomId" }, { status: 400 });
    }

    // Optional: validate the room exists
    const room = await db.chatRoom.findUnique({ where: { id: roomId } });
    if (!room) {
      return NextResponse.json({ error: "Room not found" }, { status: 404 });
    }

    const saved = await db.message.create({
      data: {
        content,
        roomId,
        senderId: me.id,
      },
      include: { sender: true },
    });

    return NextResponse.json(saved, { status: 201 });
  } catch (err) {
    console.error("message POST error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}