import type { NextAuthConfig } from "next-auth";

/** Shared Auth.js options (no database / bcrypt imports here). */
export const authConfig = {
  pages: { signIn: "/login" },
  session: { strategy: "jwt", maxAge: 60 * 60 * 24 * 30 },
  trustHost: true,
  providers: [],
  callbacks: {
    session({ session, token }) {
      if (token.id) {
        session.user.id = token.id;
        session.user.role = token.role!;
        session.user.status = token.status!;
      }
      return session;
    },
  },
} satisfies NextAuthConfig;
