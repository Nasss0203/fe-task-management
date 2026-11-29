"use server";

import { cookies } from "next/headers";
import { isLocale, LOCALE_COOKIE_NAME } from "@/i18n/config";

export async function setLocale(value: string) {
	if (!isLocale(value)) return;
	const store = await cookies();
	store.set(LOCALE_COOKIE_NAME, value, {
		path: "/",
		maxAge: 60 * 60 * 24 * 365,
		sameSite: "lax",
	});
}
