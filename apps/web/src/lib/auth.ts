import NextAuth from "next-auth";
import GitHub from "next-auth/providers/github";
import Credentials from "next-auth/providers/credentials";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { prisma } from "@/lib/db";
import { hasGitHubOAuth, isDevBypassAuth } from "@/lib/env";

/**
 * Auth.js (NextAuth v5) configuration.
 * GitHub OAuth provides both identity and API access tokens for sync.
 * Tokens are stored in the Account table via Prisma adapter — not plain client storage.
 */
const providers = [];

if (hasGitHubOAuth()) {
  providers.push(
    GitHub({
      clientId: process.env.GITHUB_CLIENT_ID!,
      clientSecret: process.env.GITHUB_CLIENT_SECRET!,
      authorization: {
        params: {
          // repo: read private repos; read:user for profile
          scope: "read:user user:email repo",
        },
      },
    })
  );
}

// Dev-only credentials provider so Auth.js always has at least one provider
if (isDevBypassAuth() || process.env.NODE_ENV === "development") {
  providers.push(
    Credentials({
      id: "dev",
      name: "Dev User",
      credentials: {},
      async authorize() {
        if (!isDevBypassAuth()) return null;
        const user = await prisma.user.upsert({
          where: { email: "dev@life-dash.local" },
          update: {},
          create: {
            email: "dev@life-dash.local",
            name: "Dev User",
          },
        });
        return {
          id: user.id,
          email: user.email,
          name: user.name,
          image: user.image,
        };
      },
    })
  );
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(prisma),
  providers,
  // Credentials requires JWT; GitHub OAuth works with either.
  // When only GitHub is configured, database sessions store tokens for API sync.
  session: {
    strategy: hasGitHubOAuth() && !isDevBypassAuth() ? "database" : "jwt",
  },
  pages: {
    signIn: "/login",
    error: "/login",
  },
  callbacks: {
    async jwt({ token, user }) {
      if (user?.id) token.sub = user.id;
      return token;
    },
    async session({ session, user, token }) {
      if (session.user) {
        session.user.id = user?.id ?? token.sub ?? "";
      }
      return session;
    },
  },
  trustHost: true,
  secret: process.env.AUTH_SECRET,
});

/**
 * Resolve the current user id for server components / actions.
 * In development with DEV_BYPASS_AUTH=true, falls back to the seed user.
 */
export async function requireUserId(): Promise<string> {
  const session = await auth();
  if (session?.user?.id) {
    return session.user.id;
  }

  if (isDevBypassAuth()) {
    const seed = await prisma.user.findUnique({
      where: { email: "dev@life-dash.local" },
    });
    if (seed) return seed.id;

    const created = await prisma.user.create({
      data: {
        email: "dev@life-dash.local",
        name: "Dev User",
      },
    });
    return created.id;
  }

  throw new AuthRequiredError();
}

export async function getOptionalUserId(): Promise<string | null> {
  try {
    return await requireUserId();
  } catch {
    return null;
  }
}

export class AuthRequiredError extends Error {
  constructor() {
    super("Authentication required");
    this.name = "AuthRequiredError";
  }
}
