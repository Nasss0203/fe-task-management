import { DEFAULT_PLAN_DESCRIPTIONS } from "@/entities/billing/lib/plan-display";
import type { BillingFeature, BillingPlan, BillingPrice } from "@/entities/billing/model/billing.types";

export interface FeatureItem {
	id: string;
	iconName:
		| "file-text"
		| "database"
		| "users"
		| "shield"
		| "globe"
		| "layout-template"
		| "sparkles";
	capabilities: string[];
}

export const CORE_FEATURES: FeatureItem[] = [
	{
		id: "pages-notes",
		iconName: "file-text",
		capabilities: [
			"Block-based editor with markdown formatting shortcuts",
			"Infinite nested page hierarchy and knowledge trees",
			"Syntax-highlighted code blocks, tables, and callouts",
			"Comments and discussions on pages and blocks",
		],
	},
	{
		id: "database-views",
		iconName: "database",
		capabilities: [
			"Custom property types: Status, Select, Date, Number",
			"Multi-view switches: Table, Board, List, and Calendar",
			"Dynamic multi-condition filtering, sorting, and grouping",
			"Relational page linking between databases and documents",
		],
	},
	{
		id: "workspace-teamspaces",
		iconName: "users",
		capabilities: [
			"Dedicated teamspaces for company departments",
			"Workspace switcher with member directory management",
			"Centralized notifications and workspace inbox updates",
			"Customizable sidebar favorites and pinned pages",
		],
	},
	{
		id: "sharing-permissions",
		iconName: "shield",
		capabilities: [
			"Workspace roles: owner, member and guest",
			"Private personal drafts alongside shared spaces",
			"Page access from view to full access",
			"Workspace invitation tokens and access requests",
		],
	},
	{
		id: "publish-to-web",
		iconName: "globe",
		capabilities: [
			"One-click public site publishing with custom subdomain",
			"Optional inclusion of nested child pages and links",
			"Read-only global access with fast edge caching",
			"Instant republish updates with live synchronization",
		],
	},
	{
		id: "ai-assistant",
		iconName: "sparkles",
		capabilities: [
			"Draft product specifications and engineering RFCs",
			"Summarize extensive meeting notes into action items",
			"Brainstorm ideas and organize workspace data",
			"Contextual Q&A on your internal documentation",
		],
	},
];

export type TemplatePreviewType =
	| "wiki"
	| "notes"
	| "knowledge"
	| "database-calendar"
	| "crm"
	| "handbook"
	| "research"
	| "planner"
	| "reading-list"
	| "directory";

export interface MarketingTemplate {
	id: string;
	slug: string;
	name: string;
	title: string;
	description: string;
	category: "Documentation" | "Knowledge Base" | "Database" | "Team" | "Personal";
	tags: string[];
	icon: string;
	previewType: TemplatePreviewType;
	variant?: string;
	featured?: boolean;
	popular?: boolean;
	included: string[];
	features: string[];
}

export const MARKETING_TEMPLATES: MarketingTemplate[] = [
	{
		id: "team-wiki",
		slug: "team-wiki",
		name: "Team Wiki",
		title: "Team Wiki",
		description:
			"Centralize team knowledge, guidelines, links, and shared documentation.",
		category: "Knowledge Base",
		tags: ["Team", "Documentation", "Wiki"],
		icon: "BookOpen",
		previewType: "wiki",
		featured: true,
		popular: true,
		included: [
			"Structured team pages",
			"Knowledge categories",
			"Quick navigation",
			"Reusable documentation sections",
		],
		features: [
			"Structured team pages",
			"Knowledge categories",
			"Quick navigation",
			"Reusable documentation sections",
		],
	},
	{
		id: "meeting-notes",
		slug: "meeting-notes",
		name: "Meeting Notes",
		title: "Meeting Notes",
		description:
			"Capture agendas, decisions, notes, and follow-up items in one place.",
		category: "Documentation",
		tags: ["Meetings", "Team", "Notes"],
		icon: "NotebookPen",
		previewType: "notes",
		featured: true,
		popular: true,
		included: [
			"Meeting agenda",
			"Discussion notes",
			"Decisions log",
			"Follow-up items",
		],
		features: [
			"Meeting agenda",
			"Discussion notes",
			"Decisions log",
			"Follow-up items",
		],
	},
	{
		id: "knowledge-base",
		slug: "knowledge-base",
		name: "Knowledge Base",
		title: "Knowledge Base",
		description:
			"Build an organized internal knowledge hub using pages and structured content.",
		category: "Knowledge Base",
		tags: ["Documentation", "Workspace", "Guides"],
		icon: "Library",
		previewType: "knowledge",
		featured: true,
		popular: true,
		included: [
			"Nested pages hierarchy",
			"Documentation structure",
			"Reference sections",
			"Team knowledge organization",
		],
		features: [
			"Nested pages hierarchy",
			"Documentation structure",
			"Reference sections",
			"Team knowledge organization",
		],
	},
	{
		id: "content-calendar",
		slug: "content-calendar",
		name: "Content Calendar",
		title: "Content Calendar",
		description:
			"Plan and organize content using structured database views.",
		category: "Database",
		tags: ["Content", "Database", "Calendar"],
		icon: "CalendarDays",
		previewType: "database-calendar",
		featured: false,
		popular: false,
		included: [
			"Content database",
			"Status properties",
			"Calendar view",
			"Content metadata",
		],
		features: [
			"Content database",
			"Status properties",
			"Calendar view",
			"Content metadata",
		],
	},
	{
		id: "crm",
		slug: "crm",
		name: "Simple CRM",
		title: "Simple CRM",
		description:
			"Track contacts and relationship information with a flexible database.",
		category: "Database",
		tags: ["Database", "Team", "Sales"],
		icon: "ContactRound",
		previewType: "crm",
		featured: false,
		popular: false,
		included: [
			"Contact database",
			"Custom properties",
			"Multiple views",
			"Structured notes",
		],
		features: [
			"Contact database",
			"Custom properties",
			"Multiple views",
			"Structured notes",
		],
	},
	{
		id: "company-handbook",
		slug: "company-handbook",
		name: "Company Handbook",
		title: "Company Handbook",
		description:
			"Create a shared home for company policies, culture, and team information.",
		category: "Team",
		tags: ["Team", "Documentation", "Culture"],
		icon: "Building2",
		previewType: "handbook",
		featured: false,
		popular: false,
		included: [
			"Company overview",
			"Policies & benefits",
			"Team guidelines",
			"Nested documentation",
		],
		features: [
			"Company overview",
			"Policies & benefits",
			"Team guidelines",
			"Nested documentation",
		],
	},
	{
		id: "research-notes",
		slug: "research-notes",
		name: "Research Notes",
		title: "Research Notes",
		description:
			"Organize sources, findings, notes, and references in a structured workspace.",
		category: "Personal",
		tags: ["Research", "Notes", "Personal"],
		icon: "Search",
		previewType: "research",
		featured: false,
		popular: false,
		included: [
			"Research pages",
			"Source tracking",
			"Structured notes",
			"Reference database",
		],
		features: [
			"Research pages",
			"Source tracking",
			"Structured notes",
			"Reference database",
		],
	},
	{
		id: "personal-planner",
		slug: "personal-planner",
		name: "Personal Planner",
		title: "Personal Planner",
		description:
			"Organize plans, notes, priorities, and personal information in one workspace.",
		category: "Personal",
		tags: ["Personal", "Productivity", "Planner"],
		icon: "LayoutDashboard",
		previewType: "planner",
		featured: false,
		popular: false,
		included: [
			"Personal dashboard",
			"Notes area",
			"Planning database",
			"Quick links",
		],
		features: [
			"Personal dashboard",
			"Notes area",
			"Planning database",
			"Quick links",
		],
	},
	{
		id: "reading-list",
		slug: "reading-list",
		name: "Reading List",
		title: "Reading List",
		description:
			"Track books, articles, notes, and reading progress with a simple database.",
		category: "Database",
		tags: ["Personal", "Database", "Reading"],
		icon: "BookMarked",
		previewType: "reading-list",
		featured: false,
		popular: false,
		included: [
			"Reading database",
			"Status tracking",
			"Notes & quotes",
			"Multiple views",
		],
		features: [
			"Reading database",
			"Status tracking",
			"Notes & quotes",
			"Multiple views",
		],
	},
	{
		id: "team-directory",
		slug: "team-directory",
		name: "Team Directory",
		title: "Team Directory",
		description:
			"Keep useful team information organized in a shared structured database.",
		category: "Team",
		tags: ["Team", "Database", "Directory"],
		icon: "Users",
		previewType: "directory",
		featured: false,
		popular: false,
		included: [
			"Member directory",
			"Roles and information",
			"Structured properties",
			"Team reference view",
		],
		features: [
			"Member directory",
			"Roles and information",
			"Structured properties",
			"Team reference view",
		],
	},
];

export const AI_CAPABILITY_IDS = [
	"draft-specs",
	"summarize-notes",
	"structure-database",
	"brainstorm-ideas",
	"answer-questions",
];

const fallbackFeatures = (
	plan: string,
	members: number,
	teamspaces: number,
	storageMb: number,
	fileSizeMb: number,
	publicPage: boolean,
): BillingFeature[] => [
	{ id: `${plan}-members`, featureId: "MAX_MEMBERS", code: "MAX_MEMBERS", name: "Members", description: "", valueType: "NUMBER", value: members },
	{ id: `${plan}-teamspaces`, featureId: "MAX_TEAMSPACES", code: "MAX_TEAMSPACES", name: "Teamspaces", description: "", valueType: "NUMBER", value: teamspaces },
	{ id: `${plan}-storage`, featureId: "MAX_STORAGE_MB", code: "MAX_STORAGE_MB", name: "Storage", description: "", valueType: "NUMBER", value: storageMb },
	{ id: `${plan}-file-size`, featureId: "MAX_FILE_SIZE_MB", code: "MAX_FILE_SIZE_MB", name: "Max file size", description: "", valueType: "NUMBER", value: fileSizeMb },
	{ id: `${plan}-public-page`, featureId: "PUBLIC_PAGE", code: "PUBLIC_PAGE", name: "Public page", description: "", valueType: "BOOLEAN", value: publicPage },
];

const fallbackPrices = (plan: string, monthly: number, yearly: number): BillingPrice[] => [
	{ id: `${plan}-monthly`, billingInterval: "MONTHLY", currency: "VND", amount: monthly, provider: "STRIPE" },
	{ id: `${plan}-yearly`, billingInterval: "YEARLY", currency: "VND", amount: yearly, provider: "STRIPE" },
];

export const MARKETING_PRICING_PLANS: BillingPlan[] = [
	{
		id: "plan-free",
		code: "FREE",
		name: "Free",
		description: DEFAULT_PLAN_DESCRIPTIONS.FREE,
		features: fallbackFeatures("free", 5, 5, 2048, 200, false),
		prices: [],
	},
	{
		id: "plan-plus",
		code: "PLUS",
		name: "Plus",
		description: DEFAULT_PLAN_DESCRIPTIONS.PLUS,
		features: fallbackFeatures("plus", 25, 10, 51200, 1024, true),
		prices: fallbackPrices("plus", 99000, 990000),
	},
	{
		id: "plan-business",
		code: "BUSINESS",
		name: "Business",
		description: DEFAULT_PLAN_DESCRIPTIONS.BUSINESS,
		features: fallbackFeatures("business", 100, 50, 204800, 2048, true),
		prices: fallbackPrices("business", 249000, 2490000),
	},
];
export const PRICING_FAQ_IDS = ["tryFree", "publish", "ai", "changePlan", "payment"];
