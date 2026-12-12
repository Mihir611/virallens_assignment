import { useState } from "react";
import { FileText, LoaderCircle, Trash2 } from "lucide-react";

import type { UserDocument } from "@/types";

interface DocumentItemProps {
    doc: UserDocument;
    selected: boolean;
    deleting: boolean;
    onSelect: (id: string) => void;
    onDelete: (id: string) => void;
}

function statusColor(status: UserDocument["status"]) {
    if (status === "ready") return "text-green-400";
    if (status === "failed") return "text-red-400";
    return "text-yellow-400";
}

export default function DocumentItem({ doc, selected, deleting, onSelect, onDelete }: DocumentItemProps) {
    const [confirming, setConfirming] = useState(false);
    return (
        <div className={`rounded-xl border transition ${selected
                ? "bg-orange-500/10 border-orange-500/40"
                : "bg-white/[0.02] border-transparent hover:bg-white/[0.05]"
            } ${deleting ? "opacity-50" : ""}`}>
            <div className="flex items-start gap-2 p-3">
                <button
                    onClick={() => onSelect(doc.id)}
                    className={`w-full text-left p-3 rounded-xl border transition ${selected
                        ? "bg-orange-500/10 border-orange-500/40"
                        : "bg-white/[0.02] border-transparent hover:bg-white/[0.05]"
                        }`}
                >
                    <div className="flex items-start gap-3">
                        <FileText size={19} className="text-orange-400 mt-0.5 shrink-0" />
                        <div className="min-w-0 flex-1">
                            <p className="text-sm truncate">{doc.originalName}</p>
                            <div className="flex items-center gap-2 mt-1">
                                <span className={`text-xs ${statusColor(doc.status)}`}>
                                    {doc.status}
                                </span>
                                <span className="text-xs text-gray-600">v{doc.version}</span>
                            </div>
                        </div>
                    </div>
                </button>
                <button
                    onClick={() => setConfirming(true)}
                    disabled={deleting}
                    title="Delete document"
                    className="icon-button shrink-0"
                >
                    {deleting ? (
                        <LoaderCircle className="animate-spin" size={15} />
                    ) : (
                        <Trash2 size={15} />
                    )}
                </button>
            </div>
            {confirming && !deleting && (
                <div className="border-t border-white/10 px-3 py-2">
                    <p className="text-xs text-gray-400">
                        This permanently removes the PDF and everything extracted from it.
                    </p>
                    <div className="flex justify-end gap-3 mt-2">
                        <button
                            onClick={() => setConfirming(false)}
                            className="text-xs text-gray-400 hover:text-white"
                        >
                            Cancel
                        </button>
                        <button
                            onClick={() => {
                                setConfirming(false);
                                onDelete(doc.id);
                            }}
                            className="text-xs text-red-400 hover:text-red-300"
                        >
                            Delete
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
