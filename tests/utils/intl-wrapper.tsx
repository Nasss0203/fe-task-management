import type { RenderOptions } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import en from "../../messages/en.json";

export function withIntl(Wrapper: RenderOptions["wrapper"]) {
	return function IntlWrapper({ children }: { children: ReactNode }) {
		return (
			<NextIntlClientProvider locale='en' messages={en} timeZone='Asia/Ho_Chi_Minh'>
				{Wrapper ? <Wrapper>{children}</Wrapper> : children}
			</NextIntlClientProvider>
		);
	};
}
