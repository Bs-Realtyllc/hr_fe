"use client";

import ErrorPage from "@/components/ui/ErrorPage";
import { useEffect } from "react";

export default function AppError({
    error,
    reset,
}: {
    error: Error & { digest?: string };
    reset: () => void;
}) {
    useEffect(() => {
        console.error("[app error boundary]", error);
    }, [error]);

    return (
        <div className="flex h-full flex-col items-center justify-center gap-4">
            <ErrorPage />
            <button
                onClick={reset}
                className="text-sm text-(--blue-sky-hover) underline"
            >
                Try again
            </button>
        </div>
    );
}
