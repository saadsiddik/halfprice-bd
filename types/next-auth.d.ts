import type { DefaultSession } from "next-auth";
import type { Role, AccountStatus } from "@/lib/generated/prisma/enums";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role: Role;
      status: AccountStatus;
    } & DefaultSession["user"];
  }
  interface User {
    role?: Role;
    status?: AccountStatus;
  }
}

declare module "@auth/core/jwt" {
  interface JWT {
    id?: string;
    role?: Role;
    status?: AccountStatus;
    refreshedAt?: number;
  }
}
