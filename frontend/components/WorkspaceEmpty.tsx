import { MessageSquare } from "lucide-react";

export default function WorkspaceEmpty() {
    return (
        <div className="flex-1 flex items-center justify-center p-6">
            <div className="text-center max-w-md">
                <div className="mx-auto mb-5 bg-white/5 w-16 h-16 rounded-2xl flex items-center justify-center">
                    <MessageSquare className="text-orange-400" size={28} />
                </div>
                <h2 className="text-xl font-semibold">Your document workspace</h2>
                <p className="text-gray-500 text-sm mt-2">
                    Select a document from the sidebar or upload a PDF to start a
                    conversation.
                </p>
            </div>
        </div>
    );
}
