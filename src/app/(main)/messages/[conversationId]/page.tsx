import MessagesView from "@/components/MessagesView";

export default function ConversationPage({
  params,
}: {
  params: { conversationId: string };
}) {
  const { conversationId } = params;
  return <MessagesView selectedConversationId={conversationId} />;
}
