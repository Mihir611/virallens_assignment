
"use client";

import { FormEvent, useEffect, useState, ChangeEvent, useCallback } from "react";
import {
  FileText,
  FileUp,
  MessageSquare,
  Send,
  LogOut,
  ShieldCheck,
  Plus,
  LoaderCircle,
  Bot,
  User as UserIcon,
  BookOpen,
  Sparkles
} from "lucide-react";

import { apiRequest } from "@/lib/api";
import type {
  User,
  UserDocument,
  ChatMessage,
  Citation
} from "@/types";

type AuthResponse = {
  message: string;
  data: {
    token: string;
    user: User;
  };
};

type DocumentsResponse = {
  documents: UserDocument[];
};

type ChatResponse = {
  answer: string;
  citations: Citation[];
};

type UploadResponse = {
  message: string;
  document: UserDocument;
};

export default function Home() {
  const [initialized, setInitialized] = useState(false);
  const [token, setToken] = useState("");
  const [user, setUser] = useState<User | null>(null);

  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [documents, setDocuments] = useState<UserDocument[]>([]);
  const [selectedDocument, setSelectedDocument] =
    useState<UserDocument | null>(null);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [question, setQuestion] = useState("");

  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  const loadDocuments = useCallback(async (authToken: string) => {
    try {
      const result = await apiRequest<DocumentsResponse>(
        "/documents",
        {},
        authToken
      );

      setDocuments(result.documents);

      setSelectedDocument((current) => {
        if (!current) return null;

        return (
          result.documents.find((doc) => doc.id === current.id) ?? null
        );
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Could not load documents";

      setError(message);

      // If the backend returns an unauthorized response,
      // clear the expired session.
      if (message.includes("401") || message.toLowerCase().includes("unauthorized")) {
        logout();
      }
    }
  }, []);

  // Restore the session when the page loads.
  useEffect(() => {
    const restoreSession = async () => {
      const savedToken = localStorage.getItem("virallens_token");
      const savedUser = localStorage.getItem("virallens_user");

      if (savedToken && savedUser) {
        try {
          const parsedUser = JSON.parse(savedUser) as User;

          setToken(savedToken);
          setUser(parsedUser);

          await loadDocuments(savedToken);
        } catch (error) {
          console.error("Failed to restore session:", error);

          localStorage.removeItem("token");
          localStorage.removeItem("user");
        }
      }

      setInitialized(true);
    };

    void restoreSession();
  }, [loadDocuments]);

  async function handleAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      const endpoint =
        authMode === "login" ? "/auth/login" : "/auth/register";

      const body =
        authMode === "login"
          ? { email, password }
          : { name, email, password };

      const result = await apiRequest<AuthResponse>(endpoint, {
        method: "POST",
        body: JSON.stringify(body)
      });

      const { token: authToken, user: authUser } = result.data;

      localStorage.setItem("virallens_token", authToken);
      localStorage.setItem(
        "virallens_user",
        JSON.stringify(authUser)
      );

      setToken(authToken);
      setUser(authUser);

      await loadDocuments(authToken);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setLoading(false);
    }
  }

  function logout() {
    localStorage.removeItem("virallens_token");
    localStorage.removeItem("virallens_user");

    setToken("");
    setUser(null);
    setDocuments([]);
    setSelectedDocument(null);
    setMessages([]);
    setError("");
  }

  async function handleUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";

    if (!file || !token) return;

    if (file.type !== "application/pdf") {
      setError("Please select a PDF file.");
      return;
    }

    setUploading(true);
    setError("");

    try {
      const formData = new FormData();
      formData.append("file", file);

      const uploaded = await apiRequest<UploadResponse>(
        "/documents/uploadFiles",
        {
          method: "POST",
          body: formData
        },
        token
      );

      const document = uploaded.document;
      const documentId = uploaded.document.id;

      if (!documentId) {
        throw new Error("Document ID missing from upload response");
      }
      // Extract the PDF.
      await apiRequest(
        `/documents/${documentId}/process`,
        { method: "POST" },
        token
      );

      // Generate and store embeddings.
      await apiRequest(
        `/documents/${documentId}/embed`,
        { method: "POST" },
        token
      );

      await loadDocuments(token);

      const readyDocument = {
        ...document,
        status: "ready" as const
      };

      setSelectedDocument(readyDocument);
      setMessages([]);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Upload or processing failed"
      );

      await loadDocuments(token);
    } finally {
      setUploading(false);
    }
  }

  async function handleSend(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!question.trim() || !selectedDocument || !token || sending) {
      return;
    }

    const currentQuestion = question.trim();

    const userMessage: ChatMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content: currentQuestion
    };

    setMessages((previous) => [...previous, userMessage]);
    setQuestion("");
    setSending(true);
    setError("");

    try {
      const result = await apiRequest<ChatResponse>(
        "/chat",
        {
          method: "POST",
          body: JSON.stringify({
            documentId: selectedDocument.id,
            question: currentQuestion
          })
        },
        token
      );

      const assistantMessage: ChatMessage = {
        id: crypto.randomUUID(),
        role: "assistant",
        content: result.answer,
        citations: result.citations
      };

      setMessages((previous) => [...previous, assistantMessage]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Chat request failed");
    } finally {
      setSending(false);
    }
  }

  function selectDocument(document: UserDocument) {
    setSelectedDocument(document);
    setMessages([]);
    setError("");
  }

  if (!initialized) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0d0f13]">
        <p className="text-gray-400">Restoring your session...</p>
      </div>
    );
  }

  if (!token || !user) {
    return (
      <main className="min-h-screen flex items-center justify-center px-5">
        <div className="w-full max-w-md">
          <div className="flex items-center justify-center gap-3 mb-10">
            <div className="bg-orange-500 p-3 rounded-xl">
              <BookOpen className="text-white" size={25} />
            </div>
            <span className="text-2xl font-bold tracking-wide">
              VIRAL<span className="text-orange-500">LENS</span>
            </span>
          </div>

          <div className="panel p-8">
            <div className="mb-7">
              <h1 className="text-2xl font-semibold">
                {authMode === "login" ? "Welcome back" : "Create your account"}
              </h1>
              <p className="text-gray-400 text-sm mt-2">
                Chat with your documents. Get answers with sources.
              </p>
            </div>

            <form onSubmit={handleAuth} className="space-y-4">
              {authMode === "register" && (
                <div>
                  <label className="field-label">Full name</label>
                  <input
                    className="field"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your name"
                    required
                  />
                </div>
              )}

              <div>
                <label className="field-label">Email address</label>
                <input
                  className="field"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  required
                />
              </div>

              <div>
                <label className="field-label">Password</label>
                <input
                  className="field"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Your password"
                  minLength={8}
                  required
                />
              </div>

              {error && <p className="text-red-400 text-sm">{error}</p>}

              <button className="primary-button w-full" disabled={loading}>
                {loading ? (
                  <LoaderCircle className="animate-spin" size={18} />
                ) : authMode === "login" ? (
                  "Sign in"
                ) : (
                  "Create account"
                )}
              </button>
            </form>

            <p className="text-center text-sm text-gray-400 mt-6">
              {authMode === "login"
                ? "Don't have an account?"
                : "Already have an account?"}
              <button
                onClick={() => {
                  setAuthMode(authMode === "login" ? "register" : "login");
                  setError("");
                }}
                className="text-orange-400 ml-2 hover:text-orange-300"
              >
                {authMode === "login" ? "Sign up" : "Sign in"}
              </button>
            </p>
          </div>

          <div className="flex items-center justify-center gap-2 text-gray-500 text-xs mt-6">
            <ShieldCheck size={14} />
            Your documents are private to your account
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="h-screen flex flex-col overflow-hidden">
      {/* Header */}
      <header className="h-16 shrink-0 border-b border-white/10 flex items-center justify-between px-5 md:px-8">
        <div className="flex items-center gap-3">
          <div className="bg-orange-500 p-2 rounded-lg">
            <BookOpen size={20} className="text-white" />
          </div>
          <span className="font-bold tracking-wide text-lg">
            VIRAL<span className="text-orange-500">LENS</span>
          </span>
          <span className="hidden sm:inline text-xs text-gray-500 border-l border-white/10 pl-3">
            Document intelligence
          </span>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden sm:block text-right">
            <p className="text-sm">{user.name}</p>
            <p className="text-xs text-gray-500">{user.email}</p>
          </div>
          <button
            onClick={logout}
            title="Sign out"
            className="icon-button"
          >
            <LogOut size={18} />
          </button>
        </div>
      </header>

      <div className="flex flex-1 min-h-0">
        {/* Sidebar */}
        <aside className="w-72 shrink-0 border-r border-white/10 p-5 flex flex-col gap-5 overflow-y-auto">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold text-gray-300">
                YOUR DOCUMENTS
              </h2>
              <span className="text-xs text-gray-500">
                {documents.length}
              </span>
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
                onChange={handleUpload}
              />
            </label>

            <p className="text-xs text-gray-500 mt-2">
              PDF files only · Maximum 20 MB
            </p>
          </div>

          <div className="space-y-2">
            {documents.map((document) => (
              <button
                key={document.id}
                onClick={() => selectDocument(document)}
                className={`w-full text-left p-3 rounded-xl border transition ${selectedDocument?.id === document.id
                  ? "bg-orange-500/10 border-orange-500/40"
                  : "bg-white/[0.02] border-transparent hover:bg-white/[0.05]"
                  }`}
              >
                <div className="flex items-start gap-3">
                  <FileText
                    size={19}
                    className="text-orange-400 mt-0.5 shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm truncate">
                      {document.originalName}
                    </p>
                    <div className="flex items-center gap-2 mt-1">
                      <span
                        className={`text-xs ${document.status === "ready"
                          ? "text-green-400"
                          : document.status === "failed"
                            ? "text-red-400"
                            : "text-yellow-400"
                          }`}
                      >
                        {document.status}
                      </span>
                      <span className="text-xs text-gray-600">
                        v{document.version}
                      </span>
                    </div>
                  </div>
                </div>
              </button>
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

        {/* Chat area */}
        <section className="flex-1 min-w-0 flex flex-col">
          {selectedDocument ? (
            <>
              <div className="h-16 shrink-0 border-b border-white/10 px-6 flex items-center justify-between">
                <div className="flex items-center gap-3 min-w-0">
                  <FileText className="text-orange-400 shrink-0" size={20} />
                  <div className="min-w-0">
                    <h1 className="text-sm font-medium truncate">
                      {selectedDocument.originalName}
                    </h1>
                    <p className="text-xs text-gray-500">
                      Version {selectedDocument.version} · {selectedDocument.status}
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
                      <h2 className="text-xl font-semibold">
                        Ask your document anything
                      </h2>
                      <p className="text-gray-500 text-sm mt-2 max-w-md mx-auto">
                        Answers are generated from the selected document.
                        Check the cited pages to verify important details.
                      </p>
                    </div>
                  )}

                  {messages.map((message) => (
                    <div
                      key={message.id}
                      className={`flex gap-3 ${message.role === "user" ? "justify-end" : "justify-start"
                        }`}
                    >
                      {message.role === "assistant" && (
                        <div className="w-8 h-8 rounded-lg bg-orange-500/15 flex items-center justify-center shrink-0">
                          <Bot size={18} className="text-orange-400" />
                        </div>
                      )}

                      <div className="max-w-[85%]">
                        <div
                          className={`rounded-2xl p-4 text-sm leading-7 whitespace-pre-wrap ${message.role === "user"
                            ? "bg-orange-500 text-white rounded-tr-sm"
                            : "bg-[#1a1d24] border border-white/10 text-gray-200 rounded-tl-sm"
                            }`}
                        >
                          {message.content}
                        </div>

                        {message.citations && message.citations.length > 0 && (
                          <div className="mt-3 space-y-2">
                            <p className="text-xs text-gray-500 font-medium">
                              SOURCES
                            </p>

                            {message.citations.map((citation) => (
                              <div
                                key={citation.sourceId}
                                className="border border-white/10 bg-white/[0.02] rounded-xl p-3"
                              >
                                <div className="flex items-center gap-2 text-xs text-orange-300 mb-2">
                                  <FileText size={14} />
                                  {citation.sourceId} · Page {citation.pageNumber}
                                </div>
                                <p className="text-xs text-gray-400 leading-5">
                                  {citation.excerpt}
                                </p>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {message.role === "user" && (
                        <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center shrink-0">
                          <UserIcon size={17} />
                        </div>
                      )}
                    </div>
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
                  {error && (
                    <p className="text-red-400 text-sm mb-3">{error}</p>
                  )}

                  <form
                    onSubmit={handleSend}
                    className="flex items-end gap-3 bg-[#1a1d24] border border-white/10 rounded-2xl p-3 focus-within:border-orange-500/50"
                  >
                    <textarea
                      value={question}
                      onChange={(e) => setQuestion(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !e.shiftKey) {
                          e.preventDefault();
                          e.currentTarget.form?.requestSubmit();
                        }
                      }}
                      placeholder="Ask a question about this document..."
                      rows={1}
                      className="flex-1 bg-transparent resize-none outline-none text-sm text-white placeholder:text-gray-500 py-2 max-h-32"
                    />
                    <button
                      type="submit"
                      disabled={!question.trim() || sending}
                      className="bg-orange-500 hover:bg-orange-400 disabled:opacity-40 disabled:cursor-not-allowed text-white p-3 rounded-xl transition"
                    >
                      <Send size={17} />
                    </button>
                  </form>
                  <p className="text-center text-xs text-gray-600 mt-3">
                    AI can make mistakes. Verify important answers against the cited pages.
                  </p>
                </div>
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center p-6">
              <div className="text-center max-w-md">
                <div className="mx-auto mb-5 bg-white/5 w-16 h-16 rounded-2xl flex items-center justify-center">
                  <MessageSquare className="text-orange-400" size={28} />
                </div>
                <h2 className="text-xl font-semibold">Your document workspace</h2>
                <p className="text-gray-500 text-sm mt-2">
                  Select a document from the sidebar or upload a PDF to start a conversation.
                </p>
              </div>
            </div>
          )}
        </section>
      </div>

      {error && !selectedDocument && (
        <div className="fixed bottom-5 right-5 bg-red-950 border border-red-500/30 text-red-200 rounded-xl px-4 py-3 text-sm">
          {error}
        </div>
      )}
    </main>
  );
}
