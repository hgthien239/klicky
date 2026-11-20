"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { usePathname } from "next/navigation";

type LoadingProgressUpdater = (id: symbol, loading: boolean) => void;

const LoadingProgressContext = createContext<LoadingProgressUpdater | null>(
  null,
);
const LoadingProgressActiveContext = createContext(false);

export function LoadingProgressProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [tasks, setTasks] = useState<Set<symbol>>(() => new Set());
  const [navigating, setNavigating] = useState(false);
  const pathname = usePathname();
  const previousPathname = useRef(pathname);
  const navigationTimer = useRef<number | null>(null);

  const updateTask = useCallback((id: symbol, loading: boolean) => {
    setTasks((current) => {
      if (current.has(id) === loading) return current;
      const next = new Set(current);
      if (loading) next.add(id);
      else next.delete(id);
      return next;
    });
  }, []);

  const startNavigation = useCallback(() => {
    setNavigating(true);
    if (navigationTimer.current !== null) {
      window.clearTimeout(navigationTimer.current);
    }
    navigationTimer.current = window.setTimeout(() => {
      setNavigating(false);
      navigationTimer.current = null;
    }, 1500);
  }, []);

  useEffect(() => {
    if (previousPathname.current === pathname) return;
    previousPathname.current = pathname;
    if (navigationTimer.current !== null) {
      window.clearTimeout(navigationTimer.current);
    }
    navigationTimer.current = window.setTimeout(() => {
      setNavigating(false);
      navigationTimer.current = null;
    }, 120);
  }, [pathname]);

  useEffect(() => {
    const handleClick = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }

      const target = event.target;
      if (!(target instanceof Element)) return;
      const link = target.closest("a");
      if (!link || link.hasAttribute("download") || link.target === "_blank") {
        return;
      }

      const nextUrl = new URL(link.href, window.location.href);
      if (
        nextUrl.origin !== window.location.origin ||
        (nextUrl.pathname === window.location.pathname &&
          nextUrl.search === window.location.search)
      ) {
        return;
      }
      startNavigation();
    };

    document.addEventListener("click", handleClick, true);
    window.addEventListener("popstate", startNavigation);
    return () => {
      document.removeEventListener("click", handleClick, true);
      window.removeEventListener("popstate", startNavigation);
      if (navigationTimer.current !== null) {
        window.clearTimeout(navigationTimer.current);
      }
    };
  }, [startNavigation]);

  const active = navigating || tasks.size > 0;

  return (
    <LoadingProgressContext.Provider value={updateTask}>
      <LoadingProgressActiveContext.Provider value={active}>
        {children}
      </LoadingProgressActiveContext.Provider>
    </LoadingProgressContext.Provider>
  );
}

export function LoadingProgressBar() {
  const active = useContext(LoadingProgressActiveContext);

  return (
    <div
      className={`loading-progress${active ? " is-active" : ""}`}
      role={active ? "progressbar" : undefined}
      aria-label={active ? "Tiến trình tải trang" : undefined}
      aria-hidden={!active}
    >
      <span />
    </div>
  );
}

export function useLoadingProgress(loading: boolean) {
  const updateTask = useContext(LoadingProgressContext);
  const id = useRef(Symbol("loading-progress-task"));

  useEffect(() => {
    if (!updateTask) return;
    updateTask(id.current, loading);
    return () => updateTask(id.current, false);
  }, [loading, updateTask]);
}
