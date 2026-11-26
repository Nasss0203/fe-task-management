import type {
	Database,
	DatabaseRow,
	DatabaseViewDetail,
	DatabaseViewType,
	PropertyType,
} from "@/entities/database/model/database.types";
import type { PageBlock, PageBlockType } from "@/entities/page-block/model/page-block.types";
import type { Page } from "@/entities/page/model/page.types";
import type { TemplatePreview } from "@/entities/template/model/template.types";

export const SANDBOX_USER_ID = "template-demo-user";

export interface SandboxState {
	page: Page;
	blocks: PageBlock[];
	databases: Database[];
	views: DatabaseViewDetail[];
	rows: DatabaseRow[];
}

export function snapshotToSandbox(
	templateId: string,
	versionId: string,
	snapshot: TemplatePreview,
): SandboxState {
	const now = new Date().toISOString();

	const page: Page = {
		id: `template-demo-page-${versionId}`,
		workspace_id: `template-demo-workspace-${templateId}`,
		teamspace_id: null,
		parent_page_id: null,
		public_subdomain: null,
		title: snapshot.template?.name ?? "Untitled",
		slug: null,
		icon: snapshot.template?.icon ?? null,
		cover_url: snapshot.template?.cover_url ?? null,
		is_template: false,
		canEdit: true,
		created_by: SANDBOX_USER_ID,
		createdAt: now,
		updatedAt: now,
		deletedAt: null,
		deletedBy: null,
	};

	const blocks: PageBlock[] = snapshot.blocks.map((block) => ({
		id: block.id,
		page_id: page.id,
		parent_block_id: block.parent_block_id,
		row_id: null,
		type: block.type as PageBlockType,
		title: block.title,
		position_x: block.position_x,
		position_y: block.position_y,
		width: block.width,
		height: block.height,
		order_index: block.order_index,
		content: block.content ?? {},
		style_config: block.style_config ?? {},
		data_config: block.data_config ?? {},
		created_by: SANDBOX_USER_ID,
		is_open: block.is_open,
		created_at: block.created_at,
		updated_at: block.updated_at,
		deleted_at: null,
		deleted_by: null,
	}));

	const databases: Database[] = snapshot.databases.map((database) => ({
		id: database.id,
		pageId: page.id,
		name: database.name,
		properties: database.properties.map((property) => ({
			id: property.id,
			databaseId: database.id,
			name: property.name,
			type: property.type as PropertyType,
			isDefault: property.is_default,
			isHideable: property.is_hideable,
			position: property.position,
			options: property.options.map((option) => ({
				id: option.id,
				name: option.name,
				color: option.color,
				position: option.position,
			})),
		})),
	}));

	const views: DatabaseViewDetail[] = snapshot.databases.flatMap((database) =>
		database.views.map((view) => ({
			id: view.id,
			databaseId: database.id,
			name: view.name,
			type: view.type as DatabaseViewType,
			position: view.position,
			properties: view.properties.map((viewProperty) => ({
				id: viewProperty.id,
				propertyId: viewProperty.template_property_id,
				position: viewProperty.position,
				visible: viewProperty.visible,
				width: viewProperty.width,
			})),
			sorts: [],
			filters: [],
			groupBy: null,
		})),
	);

	const rows: DatabaseRow[] = snapshot.databases.flatMap((database) =>
		database.rows.map((row, index) => ({
			id: row.id,
			databaseId: database.id,
			position: index + 1,
			parentRowId: null,
			values: row.values.map((value) => ({
				id: value.id,
				propertyId: value.template_property_id,
				value: value.value,
			})),
		})),
	);

	return { page, blocks, databases, views, rows };
}
