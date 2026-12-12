import { FileText } from "lucide-react";

import type { Citation } from "@/types";

export default function CitationList({ citations }: { citations: Citation[] }) {
    return (
        <div className="mt-3 space-y-2">
            <p className="text-xs text-gray-500 font-medium">SOURCES</p>

            {citations.map((citation) => (
                <div
                    key={`${citation.documentId}-${citation.ref}`}
                    className="border border-white/10 bg-white/[0.02] rounded-xl p-3"
                >
                    <div className="flex items-center gap-2 text-xs text-orange-300 mb-2">
                        <FileText size={14} />
                        [{citation.ref}] {citation.documentName} · v{citation.version} · Page {citation.pageNumber}
                    </div>
                    <p className="text-xs text-gray-400 leading-5">{citation.snippet}</p>
                </div>
            ))}
        </div>
    );
}
