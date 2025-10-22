import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { db } from "@/lib/db";

// ... existing code ...
export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    const sessionEmail = session?.user?.email ?? null;
    const sessionId = session?.user?.id ?? null;

    // Resolve current user to actual DB user id
    let me = null as null | { id: string };
    if (sessionEmail) {
      me = await db.user.findUnique({ where: { email: sessionEmail }, select: { id: true } });
    }
    if (!me && sessionId) {
      // Fallback: if session.id already matches DB id (e.g., when using adapter)
      me = await db.user.findUnique({ where: { id: sessionId }, select: { id: true } });
    }

    if (!me) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { targetId } = await req.json();
    if (!targetId || typeof targetId !== "string") {
      return NextResponse.json({ error: "Invalid targetId" }, { status: 400 });
    }

    if (me.id === targetId) {
      return NextResponse.json({ error: "Cannot chat with yourself" }, { status: 400 });
    }

    // Ensure target user exists
    const targetUser = await db.user.findUnique({
      where: { id: targetId },
      select: { id: true },
    });
    if (!targetUser) {
      return NextResponse.json({ error: "Target user not found" }, { status: 404 });
    }

    // Find existing 1:1 room with both participants
    const existingRoom = await db.chatRoom.findFirst({
      where: {
        isGroup: false,
        AND: [
          { participants: { some: { userId: me.id } } },
          { participants: { some: { userId: targetUser.id } } },
        ],
      },
      include: { participants: true },
    });

    if (existingRoom) {
      return NextResponse.json({ room: existingRoom }, { status: 200 });
    }

    // Create new room + participants in a transaction
    const newRoom = await db.$transaction(async (tx) => {
      const room = await tx.chatRoom.create({
        data: { isGroup: false },
      });

      await tx.participant.createMany({
        data: [
          { userId: me.id, roomId: room.id },
          { userId: targetUser.id, roomId: room.id },
        ],
      });

      return room;
    });

    return NextResponse.json({ room: newRoom }, { status: 201 });
  } catch (err: any) {
    console.error("Chat room creation error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
// ... existing code ...