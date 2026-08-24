import { prisma } from "@/lib/prisma";
import { verifyPassword, signSession, setSessionCookie } from "@/lib/auth";
import { loginSchema } from "@/lib/validation";
import { handle, ok, fail } from "@/lib/api";

// POST /api/auth/login
// Deliberately returns the same message whether the email is unknown or the
// password is wrong. Distinguishing them tells an attacker which emails exist.
export async function POST(req: Request) {
  return handle(async () => {
    const { email, password } = loginSchema.parse(await req.json());
    const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    if (!user || !(await verifyPassword(password, user.passwordHash)))
      return fail("Email or password is incorrect.", 401);

    setSessionCookie(
      await signSession({ userId: user.id, role: user.role, name: user.name, email: user.email }),
    );
    return ok({ id: user.id, name: user.name, role: user.role });
  });
}
