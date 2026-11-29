import { useTranslations } from "next-intl";

const CATEGORY_KEYS = {
	Education: "education",
	Esports: "esports",
	Gaming: "gaming",
	Business: "business",
	Productivity: "productivity",
	Finance: "finance",
	Technology: "technology",
	Design: "design",
	Marketing: "marketing",
	Personal: "personal",
	"Project Management": "projectManagement",
	"Health & Fitness": "healthFitness",
	Events: "events",
	"Human Resources": "humanResources",
	"Content Creation": "contentCreation",
} as const;

function isSeededName(name: string): name is keyof typeof CATEGORY_KEYS {
	return Object.hasOwn(CATEGORY_KEYS, name);
}

export function useCategoryName() {
	const t = useTranslations("marketplace.categories");
	return (name: string) => (isSeededName(name) ? t(CATEGORY_KEYS[name]) : name);
}
