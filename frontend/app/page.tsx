"use client";

import AuthForm from "@/components/AuthForm";
import ChatPanel from "@/components/ChatPanel";
import ErrorToast from "@/components/ErrorToast";
import Header from "@/components/Header";
import Sidebar from "@/components/Sidebar";
import WorkspaceEmpty from "@/components/WorkspaceEmpty";
import { useAuth } from "@/hooks/useAuth";
import { useDocuments } from "@/hooks/useDocuments";

export default function Home() {
    const { initialized, token, user, authenticate, logout } = useAuth();
    const {
        documents,
        selectedDocument,
        select,
        upload,
        remove,
        deletingId,
        uploading,
        error,
        clearError
    } = useDocuments(token, logout);

    if (!initialized) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-[#0d0f13]">
                <p className="text-gray-400">Restoring your session...</p>
            </div>
        );
    }

    if (!token || !user) {
        return <AuthForm onAuthenticate={authenticate} />;
    }

    return (
        <main className="h-screen flex flex-col overflow-hidden">
            <Header user={user} onLogout={logout} />

            <div className="flex flex-1 min-h-0">
                <Sidebar
                    documents={documents}
                    selectedId={selectedDocument?.id ?? null}
                    uploading={uploading}
                    deletingId={deletingId}
                    onUpload={upload}
                    onSelect={select}
                    onDelete={remove}
                />

                <section className="flex-1 min-w-0 flex flex-col">
                    {selectedDocument ? (
                        <ChatPanel
                            key={selectedDocument.id}
                            token={token}
                            doc={selectedDocument}
                            onUnauthorized={logout}
                        />
                    ) : (
                        <WorkspaceEmpty />
                    )}
                </section>
            </div>

            {error && <ErrorToast message={error} onDismiss={clearError} />}
        </main>
    );
}