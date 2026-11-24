"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  signOut,
  sendEmailVerification,
  updateProfile,
  type User as FirebaseUser,
} from "firebase/auth";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { auth, db, googleProvider, isFirebaseConfigured } from "@/lib/firebase";
import { demoStore } from "@/lib/demo-store";
import type { UserProfile, UserRole } from "@/types";

type AuthContextValue = {
  user: UserProfile | null;
  loading: boolean;
  isDemo: boolean;
  signIn: (email: string, password: string) => Promise<UserProfile>;
  signUp: (
    name: string,
    email: string,
    password: string,
  ) => Promise<UserProfile>;
  signInGoogle: () => Promise<UserProfile>;
  updateUserProfile: (data: Partial<UserProfile>) => Promise<void>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

async function saveChatProfile(
  uid: string,
  profile: Partial<{ name: string; avatarUrl: string }>,
) {
  if (!db) return;
  try {
    await setDoc(doc(db, "chatProfiles", uid), profile, { merge: true });
  } catch {
    // Chat profile sync must not prevent sign-in or saving the private profile.
  }
}

function profileFromFirebaseUser(firebaseUser: FirebaseUser): UserProfile {
  return {
    uid: firebaseUser.uid,
    email: firebaseUser.email ?? "",
    emailVerified: firebaseUser.emailVerified,
    fullName:
      firebaseUser.displayName ??
      firebaseUser.email?.split("@")[0] ??
      "Klicky member",
    avatarUrl: firebaseUser.photoURL ?? undefined,
    role: "CLIENT",
    isProfileCompleted: false,
  };
}

async function ensureProfile(
  uid: string,
  email: string,
  fullName: string,
  avatarUrl?: string,
): Promise<UserProfile> {
  if (!db) {
    throw new Error(
      "Firebase Firestore chưa được khởi tạo. Kiểm tra cấu hình NEXT_PUBLIC_FIREBASE trong .env.local rồi khởi động lại server.",
    );
  }

  const userRef = doc(db, "users", uid);
  const snapshot = await getDoc(userRef);
  let profile: UserProfile;

  if (snapshot.exists()) {
    const saved = snapshot.data() as Partial<UserProfile>;
    const role: UserRole = saved.role === "ARTIST" ? "ARTIST" : "CLIENT";

    profile = {
      ...saved,
      uid,
      email: saved.email || email,
      emailVerified: saved.emailVerified ?? false,
      fullName: saved.fullName || fullName,
      avatarUrl: saved.avatarUrl ?? avatarUrl,
      role,
      isProfileCompleted: saved.isProfileCompleted === true,
    };
  } else {
    profile = {
      uid,
      email,
      emailVerified: false,
      fullName,
      ...(avatarUrl ? { avatarUrl } : {}),
      role: "CLIENT",
      isProfileCompleted: false,
    };
    await setDoc(userRef, profile);
  }

  if (profile.role === "ARTIST") {
    const artistSnapshot = await getDoc(doc(db, "artists", uid));
    const artist = artistSnapshot.data();
    await saveChatProfile(uid, {
      name: typeof artist?.stageName === "string" ? artist.stageName : profile.fullName,
      avatarUrl: typeof artist?.avatarUrl === "string" ? artist.avatarUrl : profile.avatarUrl ?? "",
    });
  } else {
    await saveChatProfile(uid, {
      name: profile.fullName,
      avatarUrl: profile.avatarUrl ?? "",
    });
  }
  return profile;
}

async function isExistingArtistProfile(uid: string): Promise<boolean> {
  if (!db) {
    throw new Error(
      "Firebase Firestore chưa được khởi tạo. Kiểm tra cấu hình NEXT_PUBLIC_FIREBASE trong .env.local rồi khởi động lại server.",
    );
  }

  const snapshot = await getDoc(doc(db, "users", uid));
  return snapshot.exists() && snapshot.data().role === "ARTIST";
}

const USER_CACHE_KEY = "klicky:user_cache";

function readUserCache(): UserProfile | null {
  try {
    const raw = localStorage.getItem(USER_CACHE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as UserProfile;
  } catch {
    return null;
  }
}

function writeUserCache(profile: UserProfile | null) {
  try {
    if (profile) {
      localStorage.setItem(USER_CACHE_KEY, JSON.stringify(profile));
    } else {
      localStorage.removeItem(USER_CACHE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  // Bắt đầu với null — khớp với SSR. Cache được apply sau hydration qua useEffect.
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [isDemo, setIsDemo] = useState(!isFirebaseConfigured);

  // Wrapper để đồng thời cập nhật state và localStorage
  const setUserWithCache = useCallback((profile: UserProfile | null) => {
    setUser(profile);
    writeUserCache(profile);
  }, []);

  useEffect(() => {
    if (!auth) {
      // Demo mode: đọc cache ngay khi mount
      const session = demoStore.getSession() ?? readUserCache();
      setUserWithCache(session);
      setIsDemo(true);
      setLoading(false);
      return;
    }

    // Firebase mode: pre-populate từ cache ngay để không flash "Đăng nhập"
    // rồi onAuthStateChanged sẽ ghi đè bằng dữ liệu thật
    const cached = readUserCache();
    if (cached) setUser(cached);

    let active = true;
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!active) return;
      setLoading(true);

      try {
        if (!firebaseUser) {
          const demoUser = demoStore.getSession();
          if (!active) return;
          setUserWithCache(demoUser);
          setIsDemo(Boolean(demoUser?.uid.startsWith("demo-")));
          return;
        }

        if (
          !firebaseUser.emailVerified &&
          !(await isExistingArtistProfile(firebaseUser.uid))
        ) {
          if (auth) await signOut(auth);
          if (!active) return;
          setUserWithCache(null);
          setIsDemo(false);
          return;
        }

        const profile = await ensureProfile(
          firebaseUser.uid,
          firebaseUser.email ?? "",
          firebaseUser.displayName ?? "Klicky member",
          firebaseUser.photoURL ?? undefined,
        );

        if (!active) return;
        setUserWithCache({ ...profile, emailVerified: firebaseUser.emailVerified });
        setIsDemo(false);
      } catch (error) {
        console.error("[Klicky Auth] Không thể tải hồ sơ người dùng:", error);
        // Firebase Authentication đã xác thực user. Giữ trạng thái đăng nhập
        // để giao diện không bị kẹt loading; thao tác cần Firestore vẫn báo lỗi.
        if (!active) return;
        setUserWithCache(null);
        setIsDemo(!isFirebaseConfigured);
      } finally {
        if (active) setLoading(false);
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [setUserWithCache]);

  const signIn = useCallback(async (email: string, password: string) => {
    if (auth) {
      const credential = await signInWithEmailAndPassword(
        auth,
        email,
        password,
      );
      if (
        !credential.user.emailVerified &&
        !(await isExistingArtistProfile(credential.user.uid))
      ) {
        try {
          await sendEmailVerification(credential.user);
        } finally {
          await signOut(auth);
        }
        throw Object.assign(
          new Error("Email chưa được xác thực."),
          { code: "auth/email-not-verified" },
        );
      }
      const profile = await ensureProfile(
        credential.user.uid,
        credential.user.email ?? email,
        credential.user.displayName ?? email.split("@")[0],
        credential.user.photoURL ?? undefined,
      );
      const verifiedProfile = {
        ...profile,
        emailVerified: credential.user.emailVerified,
      };
      setUserWithCache(verifiedProfile);
      setIsDemo(false);
      return verifiedProfile;
    }

    const profile = demoStore
      .getUsers()
      .find((item) => item.email.toLowerCase() === email.toLowerCase());
    if (!profile) {
      throw new Error("Tài khoản chưa tồn tại.");
    }
    demoStore.setSession(profile);
    setUserWithCache(profile);
    setIsDemo(true);
    return profile;
  }, [setUserWithCache]);

  const signUp = useCallback(
    async (name: string, email: string, password: string) => {
      if (auth) {
        const credential = await createUserWithEmailAndPassword(
          auth,
          email,
          password,
        );
        await updateProfile(credential.user, { displayName: name });
        try {
          await sendEmailVerification(credential.user);
        } finally {
          await signOut(auth);
          setUserWithCache(null);
          setIsDemo(false);
        }
        throw Object.assign(
          new Error("Tài khoản đã được tạo."),
          { code: "auth/verification-email-sent" },
        );
      }

      const existing = demoStore
        .getUsers()
        .some((item) => item.email.toLowerCase() === email.toLowerCase());
      if (existing) throw new Error("Email này đã được đăng ký.");

      const profile: UserProfile = {
        uid: `demo-${crypto.randomUUID()}`,
        email,
        fullName: name,
        role: "CLIENT",
        isProfileCompleted: false,
      };
      demoStore.saveUser(profile);
      demoStore.setSession(profile);
      setUserWithCache(profile);
      setIsDemo(true);
      return profile;
    },
    [setUserWithCache],
  );

  const signInGoogle = useCallback(async () => {
    if (!auth) {
      throw new Error(
        "Google Sign-In cần cấu hình Firebase trong file .env.local.",
      );
    }

    const result = await signInWithPopup(auth, googleProvider);

    const fallbackProfile = profileFromFirebaseUser(result.user);
    setUserWithCache(fallbackProfile);
    setIsDemo(false);

    void ensureProfile(
      result.user.uid,
      result.user.email ?? "",
      result.user.displayName ?? "Klicky member",
      result.user.photoURL ?? undefined,
    )
      .then((profile) => setUserWithCache(profile))
      .catch((error) => {
        console.error(
          "[Klicky Auth] Không thể đồng bộ hồ sơ sau Google Sign-In:",
          error,
        );
      });

    return fallbackProfile;
  }, [setUserWithCache]);

  const updateUserProfile = useCallback(
    async (data: Partial<UserProfile>) => {
      if (!user) throw new Error("Vui lòng đăng nhập lại.");
      const updated: UserProfile = { ...user, ...data };

      if (auth) {
        if (!db) {
          throw new Error(
            "Firestore chưa được khởi tạo. Kiểm tra cấu hình Firebase rồi khởi động lại ứng dụng.",
          );
        }
        await setDoc(doc(db, "users", user.uid), updated, { merge: true });
        if (user.role === "CLIENT") {
          await saveChatProfile(user.uid, {
            ...(data.fullName !== undefined ? { name: data.fullName } : {}),
            ...(data.avatarUrl !== undefined ? { avatarUrl: data.avatarUrl } : {}),
          });
        } else if (data.avatarUrl !== undefined) {
          await saveChatProfile(user.uid, {
            name: data.fullName ?? user.fullName,
            avatarUrl: data.avatarUrl,
          });
        }
        if (
          auth.currentUser &&
          (data.fullName !== undefined || data.avatarUrl !== undefined)
        ) {
          await updateProfile(auth.currentUser, {
            ...(data.fullName !== undefined
              ? { displayName: data.fullName }
              : {}),
            ...(data.avatarUrl !== undefined
              ? { photoURL: data.avatarUrl || null }
              : {}),
          });
        }
      } else {
        demoStore.saveUser(updated);
      }

      setUserWithCache(updated);
    },
    [user, setUserWithCache],
  );

  const logout = useCallback(async () => {
    if (auth) await signOut(auth);
    demoStore.setSession(null);
    setUserWithCache(null);
    // Xoá toàn bộ klicky: cache khi đăng xuất
    try {
      const keysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key?.startsWith("klicky:")) keysToRemove.push(key);
      }
      keysToRemove.forEach((k) => localStorage.removeItem(k));
    } catch {
      /* ignore */
    }
    setIsDemo(!isFirebaseConfigured);
  }, [setUserWithCache]);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isDemo,
        signIn,
        signUp,
        signInGoogle,
        updateUserProfile,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside AuthProvider");
  return value;
}
