import { useTranslations } from "next-intl";
import { LocaleSwitcher } from "@/features/locale-switch";
import { SettingsGroup, SettingsHeader, SettingsRow } from "./settings-layout";

export default function PreferencesSection() {
	const t = useTranslations("settings.preferences");
	return (
		<div>
			<SettingsHeader title={t("title")} description={t("description")} />
			<SettingsGroup title={t("group")}>
				<SettingsRow label={t("language")} description={t("languageDescription")}>
					<LocaleSwitcher variant='default' />
				</SettingsRow>
			</SettingsGroup>
		</div>
	);
}
