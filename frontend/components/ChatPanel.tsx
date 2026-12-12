import { Bot, FileText, LoaderCircle, ShieldCheck, Sparkles } from "lucide-react";

import ChatInput from "@/components/ChatInput";
import MessageBubble from "@/components/MessageBubble";
import { useChat } from "@/hooks/useChat";
import type { UserDocument } from "@/types";

interface ChatPanelProps {
    token: string;
    doc: UserDocument;
    onUnauthorized: () => void;
}

// Render this with key={doc.id} so the conversation resets when the document changes.
export default function ChatPanel({ token, doc, onUnauthorized }: ChatPanelProps) {
    const { messages, sending, error, send } = useChat(token, doc.id, onUnauthorized);

    return (
        <>
            <div className="h-16 shrink-0 border-b border-white/10 px-6 flex items-center justify-between">
                <div className="flex items-center gap-3 min-w-0">
                    <FileText className="text-orange-400 shrink-0" size={20} />
                    <div className="min-w-0">
                        <h1 className="text-sm font-medium truncate">{doc.originalName}</h1>
                        <p className="text-xs text-gray-500">
                            Version {doc.version} · {doc.status}
                        </p>
                    </div>
                </div>
                <span className="hidden sm:flex items-center gap-2 text-xs text-green-400">
                    <ShieldCheck size={15} />
                    Private
                </span>
            </div>

            <div className="flex-1 overflow-y-auto p-5 md:p-8">
                <div className="max-w-3xl mx-auto space-y-6">
                    {messages.length === 0 && (
                        <div className="text-center py-20">
                            <div className="mx-auto mb-5 bg-orange-500/10 border border-orange-500/20 w-14 h-14 rounded-2xl flex items-center justify-center">
                                <Sparkles className="text-orange-400" size={25} />
                            </div>
                            <h2 className="text-xl font-semibold">Ask your document anything</h2>
                            <p className="text-gray-500 text-sm mt-2 max-w-md mx-auto">
                                Answers are generated from the selected document. Check the
                                cited pages to verify important details.
                            </p>
                        </div>
                    )}

                    {messages.map((message) => (
                        <MessageBubble key={message.id} message={message} />
                    ))}

                    {sending && (
                        <div className="flex items-center gap-3 text-gray-400 text-sm">
                            <Bot size={18} className="text-orange-400" />
                            <LoaderCircle className="animate-spin" size={16} />
                            Searching your document and generating an answer...
                        </div>
                    )}
                </div>
            </div>

            <div className="shrink-0 border-t border-white/10 p-4 md:p-6">
                <div className="max-w-3xl mx-auto">
                    {error && <p className="text-red-400 text-sm mb-3">{error}</p>}

                    <ChatInput onSend={send} disabled={sending} />

                    <p className="text-center text-xs text-gray-600 mt-3">
                        AI can make mistakes. Verify important answers against the cited pages.
                    </p>
                </div>
            </div>
        </>
    );
}
