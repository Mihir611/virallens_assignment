import { useState, type FormEvent } from "react";
import { BookOpen, LoaderCircle, ShieldCheck } from "lucide-react";

import type { AuthFields, AuthMode } from "@/types";

interface AuthFormProps {
    onAuthenticate: (mode: AuthMode, fields: AuthFields) => Promise<void>;
}

export default function AuthForm({ onAuthenticate }: AuthFormProps) {
    const [mode, setMode] = useState<AuthMode>("login");
    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setError("");
        setLoading(true);

        try {
            await onAuthenticate(mode, { name, email, password });
        } catch (err) {
            setError(err instanceof Error ? err.message : "Authentication failed");
        } finally {
            setLoading(false);
        }
    }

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
                            {mode === "login" ? "Welcome back" : "Create your account"}
                        </h1>
                        <p className="text-gray-400 text-sm mt-2">
                            Chat with your documents. Get answers with sources.
                        </p>
                    </div>

                    <form onSubmit={handleSubmit} className="space-y-4">
                        {mode === "register" && (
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
                            ) : mode === "login" ? (
                                "Sign in"
                            ) : (
                                "Create account"
                            )}
                        </button>
                    </form>

                    <p className="text-center text-sm text-gray-400 mt-6">
                        {mode === "login"
                            ? "Don't have an account?"
                            : "Already have an account?"}
                        <button
                            type="button"
                            onClick={() => {
                                setMode(mode === "login" ? "register" : "login");
                                setError("");
                            }}
                            className="text-orange-400 ml-2 hover:text-orange-300"
                        >
                            {mode === "login" ? "Sign up" : "Sign in"}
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
