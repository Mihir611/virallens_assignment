import { useState } from "react";
import { FileText } from "lucide-react";

import type { Citation } from "@/types";

function CitationItem({ citation }: { citation: Citation }) {
    const [open, setOpen] = useState(false);

    return (
        <div className="border border-white/10 bg-white/[0.02] rounded-xl p-3">
            <div className="flex items-center gap-2 text-xs text-orange-300 mb-2">
                <FileText size={14} />
                [{citation.ref}] {citation.documentName} · v{citation.version} · Page {citation.pageNumber}
            </div>
            <p className={`text-xs text-gray-400 leading-5 ${open ? "" : "line-clamp-3"}`}>
                {citation.snippet}
            </p>
            {citation.snippet.length > 200 && (
                <button
                    onClick={() => setOpen(!open)}
                    className="text-xs text-orange-400 hover:text-orange-300 mt-1"
                >
                    {open ? "Show less" : "Show full excerpt"}
                </button>
            )}
        </div>
    );
}

export default function CitationList({ citations }: { citations: Citation[] }) {
    return (
        <div className="mt-3 space-y-2">
            <p className="text-xs text-gray-500 font-medium">SOURCES</p>
            {citations.map((citation) => (
                <CitationItem key={`${citation.documentId}-${citation.ref}`} citation={citation} />
            ))}
        </div>
    );
}