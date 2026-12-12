import { Bot, User as UserIcon } from "lucide-react";

import CitationList from "@/components/CitationList";
import type { ChatMessage } from "@/types";

export default function MessageBubble({ message }: { message: ChatMessage }) {
    const isUser = message.role === "user";

    return (
        <div className={`flex gap-3 ${isUser ? "justify-end" : "justify-start"}`}>
            {!isUser && (
                <div className="w-8 h-8 rounded-lg bg-orange-500/15 flex items-center justify-center shrink-0">
                    <Bot size={18} className="text-orange-400" />
                </div>
            )}

            <div className="max-w-[85%]">
                <div
                    className={`rounded-2xl p-4 text-sm leading-7 whitespace-pre-wrap ${
                        isUser
                            ? "bg-orange-500 text-white rounded-tr-sm"
                            : "bg-[#1a1d24] border border-white/10 text-gray-200 rounded-tl-sm"
                    }`}
                >
                    {message.content}
                </div>

                {message.citations && message.citations.length > 0 && (
                    <CitationList citations={message.citations} />
                )}
            </div>

            {isUser && (
                <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center shrink-0">
                    <UserIcon size={17} />
                </div>
            )}
        </div>
    );
}
