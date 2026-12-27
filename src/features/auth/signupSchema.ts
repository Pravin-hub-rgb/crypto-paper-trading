import z from "zod";

/**
 * Sign-up rules (SRS AUTH-1): no email, username 3–20, password 6+,
 * nickname 3–16 letters/numbers/underscore. Lives in its own file so tests
 * can check the rules directly without importing a component. Names are
 * stored/displayed exactly as typed — the case-insensitive uniqueness
 * comparison happens in the store.
 */
const NICKNAME_PATTERN = /^[A-Za-z0-9_]+$/;

/** Signup rules (SRS AUTH-1) — reused by TR-19 (NFR-4) so the store and
 * the form never disagree about what a nickname may be. */
export const isValidNickname = (nickname: string) =>
  NICKNAME_PATTERN.test(nickname) &&
  nickname.length >= 3 &&
  nickname.length <= 16;

export const signupSchema = z.object({
  nickname: z
    .string()
    .min(3, "Nickname must be at least 3 characters")
    .max(16, "Nickname must be at most 16 characters")
    .regex(
      NICKNAME_PATTERN,
      "Nickname can only use letters, numbers and underscore",
    ),
  username: z
    .string()
    .min(3, "Username must be at least 3 characters")
    .max(20, "Username must be at most 20 characters"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export type SignupFields = z.infer<typeof signupSchema>;
