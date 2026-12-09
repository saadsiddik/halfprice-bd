import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import bcrypt from "bcryptjs";
import { authConfig } from "./auth.config";
import { prisma } from "@/lib/prisma";
import { loginSchema, parseIdentifier } from "@/lib/validators";
import { hit, ipFrom, peek, reset, LOGIN_FAILS_PER_ID, LOGIN_FAILS_PER_IP, LOGIN_WINDOW } from "@/lib/rate-limit";

class BannedError extends CredentialsSignin {
  code = "banned";
}
class RateLimitedError extends CredentialsSignin {
  code = "rateLimited";
}

/** How often the JWT re-reads role/status from the DB, so role changes and bans apply quickly. */
const REFRESH_MS = 60_000;

const googleEnabled = !!(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET);

export const { handlers, auth, signIn, signOut, unstable_update: updateSession } = NextAuth({
  ...authConfig,
  logger: {
    // Wrong passwords / banned logins are expected — don't dump stack traces for them.
    error(error) {
      const name = (error as Error & { type?: string }).type ?? error.name;
      if (name === "CredentialsSignin") return;
      console.error("[auth]", error);
    },
  },
  providers: [
    Credentials({
      credentials: { identifier: {}, password: {} },
      async authorize(raw, request) {
        const parsed = loginSchema.safeParse(raw);
        if (!parsed.success) return null;
        const where = parseIdentifier(parsed.data.identifier);
        if (!where) return null;
        // Same limits as OTP: a few wrong passwords per account, more per IP (shared networks)
        const idKey = `login:id:${Object.values(where)[0]}`;
        const ipKey = `login:ip:${request ? ipFrom(request.headers) : "local"}`;
        const ipKnown = !ipKey.endsWith(":local");
        if ((await peek(idKey)) >= LOGIN_FAILS_PER_ID || (ipKnown && (await peek(ipKey)) >= LOGIN_FAILS_PER_IP)) throw new RateLimitedError();

        const user = await prisma.user.findUnique({ where });
        // Constant-ish time: always run a bcrypt compare.
        const hash = user?.passwordHash ?? "$2a$12$invalidinvalidinvalidinvalidinvalidinvalidinvalidinva";
        const ok = await bcrypt.compare(parsed.data.password, hash);
        if (!user || !ok) {
          await Promise.all([hit(idKey, LOGIN_WINDOW), ipKnown ? hit(ipKey, LOGIN_WINDOW) : null]);
          return null;
        }
        if (user.status === "BANNED" || user.deletedAt) throw new BannedError();
        await reset(idKey);

        return { id: user.id, name: user.name, email: user.email, image: user.avatarUrl, role: user.role, status: user.status };
      },
    }),
    ...(googleEnabled ? [Google] : []),
  ],
  callbacks: {
    ...authConfig.callbacks,
    async signIn({ user, account, profile }) {
      if (account?.provider !== "google") return true;
      const email = profile?.email?.toLowerCase();
      if (!email || !profile?.email_verified) return false;
      const existing = await prisma.user.findUnique({ where: { email } });
      if (existing?.status === "BANNED" || existing?.deletedAt) return false;
      const dbUser =
        existing ??
        (await prisma.user.create({
          data: { email, name: profile.name ?? null, avatarUrl: (profile.picture as string) ?? null, emailVerifiedAt: new Date() },
        }));
      user.id = dbUser.id;
      return true;
    },
    async jwt({ token, user, trigger }) {
      if (trigger === "update") token.refreshedAt = 0; // profile changed: re-read now
      if (user?.id) {
        token.id = user.id;
        token.refreshedAt = 0; // force a DB read below
      }
      if (token.id && Date.now() - (token.refreshedAt ?? 0) > REFRESH_MS) {
        const db = await prisma.user.findUnique({
          where: { id: token.id },
          select: { role: true, status: true, name: true, avatarUrl: true, suspendedUntil: true, deletedAt: true },
        });
        if (!db || db.status === "BANNED" || db.deletedAt) return null; // ends the session
        // a temporary suspension ends by itself
        if (db.status === "SUSPENDED" && db.suspendedUntil && db.suspendedUntil < new Date()) {
          await prisma.user.updateMany({ where: { id: token.id, status: "SUSPENDED" }, data: { status: "ACTIVE", suspendedUntil: null, statusReason: null } });
          db.status = "ACTIVE";
        }
        token.role = db.role;
        token.status = db.status;
        token.name = db.name;
        token.picture = db.avatarUrl;
        token.refreshedAt = Date.now();
      }
      return token;
    },
  },
});

export { googleEnabled };
