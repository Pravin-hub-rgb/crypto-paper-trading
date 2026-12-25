import z from "zod";

/**
 * Sign-up rules (SRS AUTH-1): no email, username 3–20, password 6+,
 * nickname 3–16 letters/numbers/underscore. Lives in its own file so tests
 * can check the rules directly without importing a component. Names are
 * stored/displayed exactly as typed — the case-insensitive uniqueness
 * comparison happens in the store.
 */
export const signupSchema = z.object({
  nickname: z
    .string()
    .min(3, "Nickname must be at least 3 characters")
    .max(16, "Nickname must be at most 16 characters")
    .regex(
      /^[A-Za-z0-9_]+$/,
      "Nickname can only use letters, numbers and underscore",
    ),
  username: z
    .string()
    .min(3, "Username must be at least 3 characters")
    .max(20, "Username must be at most 20 characters"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export type SignupFields = z.infer<typeof signupSchema>;
