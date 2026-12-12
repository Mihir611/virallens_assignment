import type { ChangeEvent } from "react";
import { FileUp, LoaderCircle, Plus, ShieldCheck } from "lucide-react";

import DocumentItem from "@/components/DocumentItem";
import type { UserDocument } from "@/types";

interface SidebarProps {
    documents: UserDocument[];
    selectedId: string | null;
    uploading: boolean;
    deletingId: string | null;
    onUpload: (file: File) => void;
    onSelect: (id: string) => void;
    onDelete: (id: string) => void;
}

export default function Sidebar({
    documents,
    selectedId,
    uploading,
    deletingId,
    onUpload,
    onSelect,
    onDelete
}: SidebarProps) {
    function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
        const file = event.currentTarget.files?.[0];
        event.currentTarget.value = "";

        if (file) onUpload(file);
    }

    return (
        <aside className="w-72 shrink-0 border-r border-white/10 p-5 flex flex-col gap-5 overflow-y-auto">
            <div>
                <div className="flex items-center justify-between mb-4">
                    <h2 className="text-sm font-semibold text-gray-300">
                        YOUR DOCUMENTS
                    </h2>
                    <span className="text-xs text-gray-500">{documents.length}</span>
                </div>

                <label className="primary-button w-full cursor-pointer">
                    {uploading ? (
                        <LoaderCircle className="animate-spin" size={17} />
                    ) : (
                        <Plus size={17} />
                    )}
                    {uploading ? "Processing PDF..." : "Upload PDF"}
                    <input
                        type="file"
                        accept="application/pdf,.pdf"
                        className="hidden"
                        disabled={uploading}
                        onChange={handleFileChange}
                    />
                </label>

                <p className="text-xs text-gray-500 mt-2">
                    PDF files only · Maximum 50 MB
                </p>
            </div>

            <div className="space-y-2">
                {documents.map((doc) => (
                    <DocumentItem
                        key={doc.id}
                        doc={doc}
                        selected={selectedId === doc.id}
                        deleting={deletingId === doc.id}
                        onSelect={onSelect}
                        onDelete={onDelete}
                    />
                ))}

                {documents.length === 0 && (
                    <div className="text-center py-8 text-gray-500">
                        <FileUp className="mx-auto mb-3 opacity-50" size={25} />
                        <p className="text-sm">No documents yet</p>
                        <p className="text-xs mt-1">Upload a PDF to get started</p>
                    </div>
                )}
            </div>

            <div className="mt-auto border-t border-white/10 pt-4">
                <div className="flex items-center gap-2 text-xs text-gray-500">
                    <ShieldCheck size={15} className="text-green-500" />
                    Private document workspace
                </div>
            </div>
        </aside>
    );
}
