"use client";

import { useTranslations } from "next-intl";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowRight, FileText, Table2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { toast } from "sonner";

import { databaseApi } from "@/entities/database/api/database.api";
import { databaseKeys } from "@/entities/database/model/database.queries";
import {
	NEW_DATABASE_TITLE_PROPERTY_ID,
	PropertyType,
	type Database,
	type ImportColumnMapping,
	type ImportCsvAsDatabaseResult,
	type ImportCsvTarget,
	type ImportDatabaseRowsResult,
} from "@/entities/database/model/database.types";
import {
	PropertyIcon,
	PropertyOptionBadge,
} from "@/entities/database/ui/database-visuals";
import { pageBlockKeys } from "@/entities/page-block/model/page-block.queries";
import {
	isDatabaseListQuery,
	pageKeys,
} from "@/entities/page/model/page.queries";
import type { Page } from "@/entities/page/model/page.types";
import { getApiErrorMessage } from "@/shared/lib/api-error-message";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from "@/shared/ui/dialog";
import { NativeCheckbox } from "@/shared/ui/native-checkbox";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/shared/ui/select";

import { PROPERTY_GROUPS } from "./add-property-popover";

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const IMPORT_CHECK_DELAY_MS = 800;
const SKIP = "__skip__";
const NEW_PROPERTY = "__new__";
const MAX_OPTIONS_SHOWN = 6;
const CHECKED_WORDS = new Set(["true", "1", "yes", "x"]);
const PROPERTY_TYPE_OPTIONS = PROPERTY_GROUPS.flatMap((group) => group.items);
const UNMAPPABLE_TYPES = new Set<PropertyType>([
	PropertyType.FILE,
	PropertyType.CREATED_TIME,
	PropertyType.UPDATED_TIME,
	PropertyType.CREATED_BY,
]);

type Step = "file" | "setup";
type PreviewOption = { name: string; color: string | null };

type ImportTarget = Pick<Database, "name" | "properties">;
type ImportOptions = { mapping: ImportColumnMapping[] | null; dryRun: boolean };

interface CsvImportDialogProps<Result extends ImportDatabaseRowsResult> {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	description: string;
	getTarget: (mapping: ImportColumnMapping[], result: Result | null) => ImportTarget;
	importFile: (file: File, options: ImportOptions) => Promise<Result>;
	onImported: (result: Result) => Promise<void> | void;
}

function PreviewCell({
	type,
	text,
	options,
}: {
	type: PropertyType;
	text: string;
	options: PreviewOption[];
}) {
	const badge = (name: string) => (
		<PropertyOptionBadge
			key={name}
			name={name}
			color={
				options.find(
					(option) => option.name.toLowerCase() === name.toLowerCase(),
				)?.color
			}
		/>
	);

	if (!text) return null;
	switch (type) {
		case PropertyType.TITLE:
			return (
				<span className='flex items-center gap-1.5 font-medium'>
					<FileText className='size-3.5 shrink-0 text-muted-foreground' />
					<span className='truncate'>{text}</span>
				</span>
			);
		case PropertyType.SELECT:
		case PropertyType.STATUS:
			return badge(text);
		case PropertyType.MULTI_SELECT:
			return (
				<span className='flex gap-1'>
					{text
						.split(",")
						.map((part) => part.trim())
						.filter(Boolean)
						.map(badge)}
				</span>
			);
		case PropertyType.CHECKBOX:
			return (
				<NativeCheckbox
					readOnly
					checked={CHECKED_WORDS.has(text.toLowerCase())}
					aria-label={text}
				/>
			);
		default:
			return <span className='block truncate'>{text}</span>;
	}
}

function CsvImportDialog<Result extends ImportDatabaseRowsResult>({
	open,
	onOpenChange,
	description,
	getTarget,
	importFile,
	onImported,
}: CsvImportDialogProps<Result>) {
	const t = useTranslations("db.import");
	const tTypes = useTranslations("db.propertyTypes");
	const [step, setStep] = useState<Step>("file");
	const [file, setFile] = useState<File | null>(null);
	const [mapping, setMapping] = useState<ImportColumnMapping[]>([]);
	const [result, setResult] = useState<Result | null>(null);
	const [isPending, setIsPending] = useState(false);
	const [isChecking, setIsChecking] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const checkTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
	const checkId = useRef(0);

	useEffect(
		() => () => {
			if (checkTimer.current) clearTimeout(checkTimer.current);
		},
		[],
	);

	const database = getTarget(mapping, result);
	const properties = database.properties.filter(
		(property) => !UNMAPPABLE_TYPES.has(property.type),
	);
	const findProperty = (propertyId: string) =>
		database.properties.find((property) => property.id === propertyId);
	const columnName = (index: number) => {
		const entry = mapping[index];
		if (typeof entry === "string") return findProperty(entry)?.name ?? "";
		return (
			result?.newProperties.find((property) => property.column === index)
				?.name ??
			result?.headers[index] ??
			""
		);
	};
	const columnType = (index: number) => {
		const entry = mapping[index];
		if (typeof entry === "string")
			return findProperty(entry)?.type ?? PropertyType.TEXT;
		return entry?.type ?? PropertyType.TEXT;
	};
	const columnOptions = (index: number): PreviewOption[] => {
		const entry = mapping[index];
		const propertyId =
			typeof entry === "string"
				? entry
				: result?.newProperties.find((property) => property.column === index)
						?.propertyId;
		const existing =
			typeof entry === "string" ? (findProperty(entry)?.options ?? []) : [];
		const added = (result?.newOptions ?? []).filter(
			(option) => option.propertyId === propertyId,
		);
		return [...existing, ...added];
	};
	const mappedColumns = mapping.flatMap((entry, index) =>
		entry === null ? [] : [index],
	);
	const invalidRows = new Set(result?.errors.map((problem) => problem.row));
	const optionGroups = Object.values(
		(result?.newOptions ?? []).reduce<
			Record<
				string,
				{ propertyId: string; propertyName: string; options: PreviewOption[] }
			>
		>((groups, option) => {
			const group = (groups[option.propertyId] ??= {
				propertyId: option.propertyId,
				propertyName:
					findProperty(option.propertyId)?.name ||
					result?.newProperties.find(
						(property) => property.propertyId === option.propertyId,
					)?.name ||
					"",
				options: [],
			});
			group.options.push(option);
			return groups;
		}, {}),
	);

	const cancelCheck = () => {
		if (checkTimer.current) clearTimeout(checkTimer.current);
		checkId.current += 1;
		setIsChecking(false);
	};

	const close = (nextOpen: boolean) => {
		if (isPending) return;
		if (!nextOpen) {
			cancelCheck();
			setStep("file");
			setFile(null);
			setMapping([]);
			setResult(null);
			setError(null);
		}
		onOpenChange(nextOpen);
	};

	const send = async (
		selectedFile: File,
		nextMapping: ImportColumnMapping[] | null,
		dryRun: boolean,
	) => {
		setIsPending(true);
		setError(null);
		try {
			return await importFile(selectedFile, { mapping: nextMapping, dryRun });
		} catch (requestError) {
			setError(getApiErrorMessage(requestError, t("readFailed")));
			return null;
		} finally {
			setIsPending(false);
		}
	};

	const chooseFile = async (event: ChangeEvent<HTMLInputElement>) => {
		const selectedFile = event.target.files?.[0];
		event.target.value = "";
		if (!selectedFile) return;
		if (selectedFile.size > MAX_FILE_SIZE) {
			setError(t("tooLarge"));
			return;
		}

		const analysis = await send(selectedFile, null, true);
		if (!analysis) return;
		setFile(selectedFile);
		setResult(analysis);
		setMapping(analysis.mapping);
		setStep("setup");
	};

	const scheduleCheck = (nextMapping: ImportColumnMapping[]) => {
		cancelCheck();
		setError(null);
		if (!file || nextMapping.every((entry) => entry === null)) return;

		const id = checkId.current;
		setIsChecking(true);
		checkTimer.current = setTimeout(async () => {
			try {
				const checked = await importFile(file, {
					mapping: nextMapping,
					dryRun: true,
				});
				if (id === checkId.current) setResult(checked);
			} catch (requestError) {
				if (id === checkId.current)
					setError(
						getApiErrorMessage(requestError, t("checkFailed")),
					);
			} finally {
				if (id === checkId.current) setIsChecking(false);
			}
		}, IMPORT_CHECK_DELAY_MS);
	};

	const updateColumn = (columnIndex: number, next: ImportColumnMapping) => {
		const nextMapping = mapping.map((entry, index) =>
			index === columnIndex ? next : entry,
		);
		setMapping(nextMapping);
		scheduleCheck(nextMapping);
	};

	const changeMapping = (columnIndex: number, value: string) =>
		updateColumn(
			columnIndex,
			value === SKIP
				? null
				: value === NEW_PROPERTY
					? { type: result?.suggestedTypes[columnIndex] ?? PropertyType.TEXT }
					: value,
		);

	const runImport = async () => {
		if (!file) return;
		cancelCheck();
		const imported = await send(file, mapping, false);
		if (!imported) return;

		await onImported(imported);
		toast.success(
			t("imported", { created: imported.createdRows, skipped: imported.skippedRows }),
		);
		close(false);
	};

	const selectValue = (entry: ImportColumnMapping) =>
		entry === null ? SKIP : typeof entry === "string" ? entry : NEW_PROPERTY;

	const canImport =
		!isPending &&
		!isChecking &&
		!error &&
		mappedColumns.length > 0 &&
		(result?.validRows ?? 0) > 0;

	return (
		<Dialog open={open} onOpenChange={close}>
			<DialogContent
				className={cn(
					step === "setup" &&
						"max-h-[85vh] gap-0 overflow-y-auto p-0 sm:max-w-5xl md:h-[85vh] md:grid-cols-[22rem_minmax(0,1fr)] md:overflow-hidden [&>*]:min-w-0",
				)}
			>
				{step === "file" && (
					<>
						<DialogHeader>
							<DialogTitle>{t("title")}</DialogTitle>
							<DialogDescription>
								{t("limits", { description })}
							</DialogDescription>
						</DialogHeader>
						<label className='flex h-28 cursor-pointer items-center justify-center rounded-lg border border-dashed text-sm text-muted-foreground hover:bg-accent/50'>
							{isPending ? t("reading") : t("choose")}
							<input
								type='file'
								accept='.csv,text/csv,.xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
								className='sr-only'
								aria-label={t("file")}
								disabled={isPending}
								onChange={(event) => void chooseFile(event)}
							/>
						</label>
						{error && (
							<p role='alert' className='text-sm text-destructive'>
								{error}
							</p>
						)}
					</>
				)}

				{step === "setup" && result && (
					<>
						<aside className='flex min-h-0 flex-col gap-4 border-b p-6 md:border-r md:border-b-0'>
							<DialogHeader>
								<DialogTitle>{t("setup")}</DialogTitle>
								<DialogDescription>
									{t("chooseWhere", { file: file?.name ?? t("theFile") })}
								</DialogDescription>
							</DialogHeader>

							<div className='grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1.3fr)] items-center gap-x-2 text-xs text-muted-foreground'>
								<span>{t("csvColumn")}</span>
								<span />
								<span>{t("property")}</span>
							</div>

							<ul className='-mr-2 min-h-0 flex-1 space-y-2 overflow-y-auto pr-2'>
								{result.headers.map((header, index) => {
									const entry = mapping[index] ?? null;
									return (
										<li
											key={`${header}-${index}`}
											className='grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1.3fr)] items-start gap-x-2'
										>
											<span
												title={header}
												className='flex h-8 items-center truncate rounded-md border bg-muted/40 px-2 text-sm text-muted-foreground'
											>
												{header || "(empty)"}
											</span>
											<ArrowRight className='mt-2 size-4 text-muted-foreground' />
											<div className='min-w-0 space-y-1.5'>
												<Select
													value={selectValue(entry)}
													onValueChange={(value) => changeMapping(index, value)}
												>
													<SelectTrigger
														size='sm'
														className='w-full'
														aria-label={t("propertyFor", { header })}
													>
														<SelectValue />
													</SelectTrigger>
													<SelectContent position='popper'>
														<SelectItem value={SKIP}>{t("skip")}</SelectItem>
														<SelectItem value={NEW_PROPERTY}>
															{t("newProperty")}
														</SelectItem>
														{properties.map((property) => (
															<SelectItem
																key={property.id}
																value={property.id}
																disabled={
																	mapping.includes(property.id) &&
																	entry !== property.id
																}
															>
																<PropertyIcon
																	type={property.type}
																	className='size-3.5 text-muted-foreground'
																/>
																{property.name}
															</SelectItem>
														))}
													</SelectContent>
												</Select>
												{entry !== null && typeof entry === "object" && (
													<Select
														value={entry.type}
														onValueChange={(value) =>
															updateColumn(index, { type: value as PropertyType })
														}
													>
														<SelectTrigger
															size='sm'
															className='w-full'
															aria-label={t("typeFor", { header })}
														>
															<SelectValue />
														</SelectTrigger>
														<SelectContent position='popper'>
															{PROPERTY_TYPE_OPTIONS.map((option) => (
																<SelectItem key={option.type} value={option.type}>
																	<PropertyIcon
																		type={option.type}
																		className='size-3.5 text-muted-foreground'
																	/>
																	{tTypes(`${option.type}.label` as "TEXT.label")}
																</SelectItem>
															))}
														</SelectContent>
													</Select>
												)}
											</div>
										</li>
									);
								})}
							</ul>

							<div className='space-y-2'>
								<Button
									className='w-full'
									disabled={!canImport}
									onClick={() => void runImport()}
								>
									{isPending
										? t("importing")
										: isChecking
											? t("checking")
											: t("importRows", { count: result.validRows })}
								</Button>
								<Button
									variant='ghost'
									className='w-full'
									disabled={isPending}
									onClick={() => close(false)}
								>
									{t("cancel")}
								</Button>
							</div>
						</aside>

						<section className='min-h-0 space-y-4 p-6 text-sm md:overflow-y-auto'>
							<div className='space-y-1 pr-6'>
								<h3 className='flex items-center gap-2 text-base font-semibold'>
									<Table2 className='size-4 text-muted-foreground' />
									<span className='truncate'>{database.name}</span>
								</h3>
								<p aria-live='polite' className='text-muted-foreground'>
									{isChecking ? (
										t("checking")
									) : (
										<>
											{t("ready", { valid: result.validRows, total: result.totalRows })}
											{result.skippedRows > 0 && (
												<span className='text-destructive'>
													{t("willSkip", { count: result.skippedRows })}
												</span>
											)}
											.
										</>
									)}
								</p>
							</div>

							{error && (
								<p
									role='alert'
									className='rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-destructive'
								>
									{error}
								</p>
							)}

							{mappedColumns.length === 0 ? (
								<p className='rounded-lg border border-dashed px-3 py-6 text-center text-muted-foreground'>
									{t("chooseColumn")}
								</p>
							) : (
								<div className='overflow-auto rounded-lg border'>
									<table className='w-max min-w-full text-left text-xs'>
										<thead className='sticky top-0 bg-muted'>
											<tr>
												{mappedColumns.map((index) => (
													<th
														key={index}
														className='whitespace-nowrap px-3 py-2 font-medium'
													>
														<span className='flex items-center gap-1.5'>
															<PropertyIcon
																type={columnType(index)}
																className='size-3.5 text-muted-foreground'
															/>
															{columnName(index)}
														</span>
													</th>
												))}
											</tr>
										</thead>
										<tbody>
											{result.preview.map((row, rowIndex) => (
												<tr
													key={rowIndex}
													data-invalid={invalidRows.has(rowIndex + 1) || undefined}
													className='border-t data-invalid:bg-destructive/10 data-invalid:text-destructive'
												>
													{mappedColumns.map((index) => (
														<td
															key={index}
															title={row[index]}
															className='h-9 max-w-56 px-3 py-1.5 whitespace-nowrap'
														>
															<PreviewCell
																type={columnType(index)}
																text={row[index] ?? ""}
																options={columnOptions(index)}
															/>
														</td>
													))}
												</tr>
											))}
										</tbody>
									</table>
								</div>
							)}

							{result.newProperties.length > 0 && (
								<section className='space-y-1.5'>
									<h4 className='text-xs font-medium text-muted-foreground'>
										{t("newProperties")}
									</h4>
									<ul aria-label={t("newProperties")} className='flex flex-wrap gap-1.5'>
										{result.newProperties.map((property) => (
											<li
												key={property.column}
												className='rounded-md border bg-muted/40 px-2 py-0.5 text-xs'
											>
												{property.name}
												<span className='text-muted-foreground'>
													{" · "}
													{tTypes(`${property.type}.label` as "TEXT.label")}
												</span>
											</li>
										))}
									</ul>
								</section>
							)}

							{optionGroups.length > 0 && (
								<section className='space-y-1.5'>
									<h4 className='text-xs font-medium text-muted-foreground'>
										{t("newOptions")}
									</h4>
									<ul aria-label={t("newOptions")} className='space-y-1 text-xs'>
										{optionGroups.map((group) => (
											<li key={group.propertyId} className='flex items-start gap-2'>
												<span className='w-28 shrink-0 truncate py-0.5 text-muted-foreground'>
													{group.propertyName}
												</span>
												<span className='flex min-w-0 flex-1 flex-wrap items-center gap-1'>
													{group.options.slice(0, MAX_OPTIONS_SHOWN).map((option) => (
														<PropertyOptionBadge
															key={option.name}
															name={option.name}
															color={option.color}
														/>
													))}
													{group.options.length > MAX_OPTIONS_SHOWN && (
														<span className='text-muted-foreground'>
															{t("more", { count: group.options.length - MAX_OPTIONS_SHOWN })}
														</span>
													)}
												</span>
											</li>
										))}
									</ul>
								</section>
							)}

							{result.errors.length > 0 && (
								<section className='space-y-1.5'>
									<h4 className='text-xs font-medium text-destructive'>
										{t("skippedRows")}
									</h4>
									<ul
										aria-label={t("problems")}
										className='max-h-48 divide-y divide-destructive/15 overflow-y-auto rounded-lg border border-destructive/30 bg-destructive/5 text-xs'
									>
										{result.errors.map((problem) => (
											<li
												key={`${problem.row}-${problem.column}`}
												className='flex gap-2 px-3 py-1.5'
											>
												<span className='w-36 shrink-0 font-medium text-destructive'>
													{t("row")} {problem.row} · {problem.column}
												</span>
												<span className='min-w-0 flex-1 break-words'>
													{problem.message}
												</span>
											</li>
										))}
									</ul>
								</section>
							)}
						</section>
					</>
				)}
			</DialogContent>
		</Dialog>
	);
}

interface DatabaseViewImportDialogProps {
	database: Database;
	open: boolean;
	onOpenChange: (open: boolean) => void;
}

export function DatabaseViewImportDialog({
	database,
	open,
	onOpenChange,
}: DatabaseViewImportDialogProps) {
	const t = useTranslations("db.import");
	const queryClient = useQueryClient();

	return (
		<CsvImportDialog
			open={open}
			onOpenChange={onOpenChange}
			description={t("addRows", { name: database.name })}
			getTarget={() => database}
			importFile={(file, options) =>
				databaseApi.importRows(database.id, file, options)
			}
			onImported={async () => {
				await Promise.all([
					queryClient.invalidateQueries({
						queryKey: databaseKeys.rows(database.id),
					}),
					queryClient.invalidateQueries({
						queryKey: databaseKeys.detail(database.id),
					}),
					queryClient.invalidateQueries({
						queryKey: databaseKeys.views(database.id),
					}),
				]);
			}}
		/>
	);
}

interface PageCsvImportDialogProps {
	page: Page;
	target: ImportCsvTarget;
	open: boolean;
	onOpenChange: (open: boolean) => void;
}

const newDatabaseTarget = (
	name: string,
	mapping: ImportColumnMapping[],
	result: ImportDatabaseRowsResult | null,
): ImportTarget => ({
	name,
	properties: [
		{
			id: NEW_DATABASE_TITLE_PROPERTY_ID,
			name:
				result?.headers[mapping.indexOf(NEW_DATABASE_TITLE_PROPERTY_ID)]?.trim() ||
				"Name",
			type: PropertyType.TITLE,
			isDefault: true,
			isHideable: false,
			position: "0",
			options: [],
		},
	],
});

export function PageCsvImportDialog({
	page,
	target,
	open,
	onOpenChange,
}: PageCsvImportDialogProps) {
	const t = useTranslations("db.import");
	const queryClient = useQueryClient();
	const router = useRouter();
	const [fileName, setFileName] = useState("");

	return (
		<CsvImportDialog<ImportCsvAsDatabaseResult>
			open={open}
			onOpenChange={onOpenChange}
			description={
				target === "child_page"
					? t("createChild", { title: page.title || t("thisPage") })
					: t("appendDatabase")
			}
			getTarget={(mapping, result) =>
				newDatabaseTarget(
					fileName.replace(/\.(csv|xlsx)$/i, "").trim() || t("untitled"),
					mapping,
					result,
				)
			}
			importFile={(file, options) => {
				setFileName(file.name);
				return databaseApi.importCsvAsDatabase(page.id, file, {
					...options,
					target,
				});
			}}
			onImported={async (result) => {
				await Promise.all([
					queryClient.invalidateQueries({
						queryKey: pageKeys.byWorkspace(page.workspace_id),
					}),
					queryClient.invalidateQueries({
						queryKey: pageBlockKeys.byPage(page.id),
					}),
					queryClient.invalidateQueries({ predicate: isDatabaseListQuery }),
				]);
				if (result.pageId && result.pageId !== page.id) {
					router.push(`/page/${result.pageId}`);
				}
			}}
		/>
	);
}

export function usePageCsvImport(target: ImportCsvTarget) {
	const [page, setPage] = useState<Page | null>(null);
	const [open, setOpen] = useState(false);

	return {
		openFor: (nextPage: Page) => {
			setPage(nextPage);
			setOpen(true);
		},
		dialog: page ? (
			<PageCsvImportDialog
				page={page}
				target={target}
				open={open}
				onOpenChange={setOpen}
			/>
		) : null,
	};
}
