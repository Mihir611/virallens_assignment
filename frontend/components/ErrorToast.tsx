interface ErrorToastProps {
    message: string;
    onDismiss: () => void;
}

export default function ErrorToast({ message, onDismiss }: ErrorToastProps) {
    return (
        <button
            onClick={onDismiss}
            title="Dismiss"
            className="fixed bottom-5 right-5 text-left bg-red-950 border border-red-500/30 text-red-200 rounded-xl px-4 py-3 text-sm"
        >
            {message}
        </button>
    );
}
