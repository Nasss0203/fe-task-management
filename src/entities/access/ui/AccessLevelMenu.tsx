// entities/access/ui/AccessLevelMenu.tsx

import { useTranslations } from "next-intl";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@/shared/ui/dropdown-menu";

import { Check, ChevronDown, Trash2 } from "lucide-react";

export type AccessLevel = "full" | "edit" | "comment" | "view";

interface AccessOption {
	value: AccessLevel;
}

const ACCESS_OPTIONS: AccessOption[] = [
	{
		value: "full",
	},
	{
		value: "edit",
	},
	{
		value: "comment",
	},
	{
		value: "view",
	},
];

interface AccessLevelMenuProps {
	currentLevel: AccessLevel;
	allowedLevels?: AccessLevel[];
	inheritedFrom?: string;
	onChange?: (level: AccessLevel) => void;
	onRemove?: () => void;
	overrideWarning?: string;
	triggerLabel?: string;
	disabled?: boolean;
	readOnly?: boolean;
}

export function AccessLevelMenu({
	currentLevel,
	allowedLevels,
	inheritedFrom,
	onChange,
	onRemove,
	overrideWarning,
	triggerLabel,
	disabled = false,
	readOnly = false,
}: AccessLevelMenuProps) {
	const t = useTranslations("accessMenu");
	const current = ACCESS_OPTIONS.find(
		(option) => option.value === currentLevel,
	);

	const availableOptions = allowedLevels
		? ACCESS_OPTIONS.filter((option) =>
				allowedLevels.includes(option.value),
			)
		: ACCESS_OPTIONS;

	const handleChange = (level: AccessLevel) => {
		if (disabled || readOnly) {
			return;
		}

		if (level === currentLevel) {
			return;
		}

		onChange?.(level);
	};

	const handleRemove = () => {
		if (disabled) {
			return;
		}

		onRemove?.();
	};

	return (
		<DropdownMenu>
			<DropdownMenuTrigger asChild>
				<button
					type='button'
					disabled={disabled}
					className='flex h-7 items-center gap-1 rounded-md px-2 text-[12.5px] text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50'
				>
					{triggerLabel ?? (current ? t(`levels.${current.value}`) : t("access"))}

					<ChevronDown className='size-3' />
				</button>
			</DropdownMenuTrigger>

			<DropdownMenuContent align='end' className='w-64 p-3'>
				{/* Current access */}
				<DropdownMenuLabel className='px-0 py-0 text-[11px] font-normal text-muted-foreground'>
					{t("current")}
				</DropdownMenuLabel>

				<div className='px-0 py-1.5'>
					<p className='text-xs font-medium'>
						{current ? t(`levels.${current.value}`) : t("unknown")}
					</p>

					{inheritedFrom && (
						<p className='text-[11px] text-muted-foreground'>
							{inheritedFrom}
						</p>
					)}
				</div>

				{!readOnly && <>
				<DropdownMenuSeparator />

				{/* User access */}
				<DropdownMenuLabel className='px-0 py-0 text-[11px] font-normal text-muted-foreground'>
					{t("userAccess")}
				</DropdownMenuLabel>

				{availableOptions.map((option) => {
					const isCurrent = option.value === currentLevel;

					return (
						<DropdownMenuItem
							key={option.value}
							disabled={disabled}
							onClick={() => handleChange(option.value)}
							className='flex cursor-pointer items-start justify-between rounded-[4px] px-1.5 py-1.5'
						>
							<div className='min-w-0'>
								<p className='text-xs font-medium'>
									{t(`levels.${option.value}`)}
								</p>

								<p className='text-[11px] text-muted-foreground'>
									{t(`descriptions.${option.value}`)}
								</p>
							</div>

							{isCurrent && (
								<Check className='mt-0.5 size-3.5 shrink-0' />
							)}
						</DropdownMenuItem>
					);
				})}
				</>}

				{/* Remove access */}
				{!readOnly && onRemove && (
					<>
						<DropdownMenuSeparator />

						<DropdownMenuItem
							disabled={disabled}
							onClick={handleRemove}
							className='flex cursor-pointer items-center gap-2 px-0 py-1.5 text-xs'
						>
							<Trash2 className='size-3.5' />
							{t("remove")}
						</DropdownMenuItem>
					</>
				)}

				{/* Effective access warning */}
				{overrideWarning && (
					<>
						<DropdownMenuSeparator />

						<p className='px-0 pt-1 text-[11px] leading-relaxed text-muted-foreground'>
							{overrideWarning}
						</p>
					</>
				)}
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
