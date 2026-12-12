import { useState } from "react";
import { Send } from "lucide-react";

interface ChatInputProps {
    onSend: (question: string) => void;
    disabled: boolean;
}

export default function ChatInput({ onSend, disabled }: ChatInputProps) {
    const [value, setValue] = useState("");

    function submit() {
        const question = value.trim();
        if (!question || disabled) return;

        onSend(question);
        setValue("");
    }

    return (
        <form
            onSubmit={(e) => {
                e.preventDefault();
                submit();
            }}
            className="flex items-end gap-3 bg-[#1a1d24] border border-white/10 rounded-2xl p-3 focus-within:border-orange-500/50"
        >
            <textarea
                value={value}
                onChange={(e) => setValue(e.target.value)}
                onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        submit();
                    }
                }}
                placeholder="Ask a question about this document..."
                rows={1}
                maxLength={2000}
                className="flex-1 bg-transparent resize-none outline-none text-sm text-white placeholder:text-gray-500 py-2 max-h-32"
            />
            <button
                type="submit"
                disabled={!value.trim() || disabled}
                className="bg-orange-500 hover:bg-orange-400 disabled:opacity-40 disabled:cursor-not-allowed text-white p-3 rounded-xl transition"
            >
                <Send size={17} />
            </button>
        </form>
    );
}
