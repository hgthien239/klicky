"use client";
import { AuthProvider } from "@/context/AuthContext";
import { MessagingProvider } from "@/context/MessagingContext";
import { ThemeProvider } from "@/context/ThemeContext";
import { LoadingProgressProvider } from "@/context/LoadingProgressContext";
export default function Providers({ children }: { children: React.ReactNode }) {
  return (
    <LoadingProgressProvider>
      <ThemeProvider>
        <AuthProvider>
          <MessagingProvider>{children}</MessagingProvider>
        </AuthProvider>
      </ThemeProvider>
    </LoadingProgressProvider>
  );
}
