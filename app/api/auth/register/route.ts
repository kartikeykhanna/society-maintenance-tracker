import { prisma } from "@/lib/prisma";
import { hashPassword, signSession, setSessionCookie } from "@/lib/auth";
import { registerSchema } from "@/lib/validation";
import { handle, ok, fail } from "@/lib/api";

// POST /api/auth/register
// Creates a RESIDENT account and signs them straight in.
// Note the role is hard-coded server-side: a signup form can never make itself
// an admin. Admins are created by the seed script or promoted in the database.
export async function POST(req: Request) {
  return handle(async () => {
    const input = registerSchema.parse(await req.json());

    const existing = await prisma.user.findUnique({ where: { email: input.email } });
    if (existing) return fail("That email is already registered.", 409);

    const user = await prisma.user.create({
      data: {
        name: input.name,
        email: input.email.toLowerCase(),
        flatNumber: input.flatNumber,
        passwordHash: await hashPassword(input.password),
        role: "RESIDENT",
      },
    });

    setSessionCookie(
      await signSession({ userId: user.id, role: user.role, name: user.name, email: user.email }),
    );
    return ok({ id: user.id, name: user.name, role: user.role }, 201);
  });
}
