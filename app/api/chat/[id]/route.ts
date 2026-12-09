import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/session";
import { conversationFor, loadMessages } from "@/lib/chat";

/** Polling endpoint for the chat thread (every few seconds while open). Participants only. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const c = await conversationFor(user.id, (await params).id);
  if (!c) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const after = new URL(req.url).searchParams.get("after");
  const messages = await loadMessages(user.id, c, after);
  return NextResponse.json({ messages }, { headers: { "Cache-Control": "no-store" } });
}
