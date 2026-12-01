import { z } from "zod";

type SignInMessageKey = "invalidEmail" | "emailMin" | "emailMax" | "passwordMin" | "passwordMax";

export const createSignInSchema = (t: (key: SignInMessageKey) => string) => z.object({
	email: z
		.string()
		.email(t("invalidEmail"))
		.min(5, t("emailMin"))
		.max(255, t("emailMax")),
	password: z
		.string()
		.min(6, t("passwordMin"))
		.max(100, t("passwordMax")),
});
