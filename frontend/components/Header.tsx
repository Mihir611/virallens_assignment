import { BookOpen, LogOut } from "lucide-react";

import type { User } from "@/types";

interface HeaderProps {
    user: User;
    onLogout: () => void;
}

export default function Header({ user, onLogout }: HeaderProps) {
    return (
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
                <button onClick={onLogout} title="Sign out" className="icon-button">
                    <LogOut size={18} />
                </button>
            </div>
        </header>
    );
}
