import { render, type RenderOptions } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import type { ReactElement } from "react";
import en from "../../messages/en.json";
import vi from "../../messages/vi.json";
import type { Locale } from "@/i18n/config";

export function renderWithIntl(
	ui: ReactElement,
	{ locale = "en", wrapper: Wrapper, ...options }: RenderOptions & { locale?: Locale } = {},
) {
	return render(ui, {
		...options,
		wrapper: ({ children }) => (
			<NextIntlClientProvider locale={locale} messages={locale === "vi" ? vi : en} timeZone='Asia/Ho_Chi_Minh'>
				{Wrapper ? <Wrapper>{children}</Wrapper> : children}
			</NextIntlClientProvider>
		),
	});
}
