import type { Metadata } from "next";
import { ChatView } from "@/components/views/ChatView";

export const metadata: Metadata = { title: "Conversation" };

export default function ChatPage() {
  return <ChatView />;
}
