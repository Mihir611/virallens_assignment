import { useCallback, useEffect, useState } from "react";

import { apiRequest } from "@/lib/api";
import type { AuthFields, AuthMode, AuthResponse, User } from "@/types";

const TOKEN_KEY = "virallens_token";
const USER_KEY = "virallens_user";

export function useAuth() {
    const [initialized, setInitialized] = useState(false);
    const [token, setToken] = useState("");
    const [user, setUser] = useState<User | null>(null);

    // Restore the session when the page loads.
    useEffect(() => {
        try {
            const savedToken = localStorage.getItem(TOKEN_KEY);
            const savedUser = localStorage.getItem(USER_KEY);

            if (savedToken && savedUser) {
                setToken(savedToken);
                setUser(JSON.parse(savedUser) as User);
            }
        } catch (error) {
            console.error("Failed to restore session:", error);
            localStorage.removeItem(TOKEN_KEY);
            localStorage.removeItem(USER_KEY);
        }

        setInitialized(true);
    }, []);

    const authenticate = useCallback(
        async (mode: AuthMode, fields: AuthFields) => {
            const endpoint = mode === "login" ? "/auth/login" : "/auth/register";
            const body =
                mode === "login"
                    ? { email: fields.email, password: fields.password }
                    : fields;

            const result = await apiRequest<AuthResponse>(endpoint, {
                method: "POST",
                body: JSON.stringify(body)
            });

            const { token: authToken, user: authUser } = result.data;

            localStorage.setItem(TOKEN_KEY, authToken);
            localStorage.setItem(USER_KEY, JSON.stringify(authUser));

            setToken(authToken);
            setUser(authUser);
        },
        []
    );

    const logout = useCallback(() => {
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem(USER_KEY);

        setToken("");
        setUser(null);
    }, []);

    return { initialized, token, user, authenticate, logout };
}
