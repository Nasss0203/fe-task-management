import type { ReactNode } from "react";

import { cn } from "@/shared/lib/utils";
import { getTableLayout, type SimpleTable } from "../lib/simple-table";

export function getTableCellClassName(
	table: SimpleTable,
	row: number,
	column: number,
) {
	const isHeaderRow = table.hasHeaderRow && row === 0;
	const isHeader = isHeaderRow || (table.hasHeaderColumn && column === 0);

	return cn(
		"min-w-[160px] border-b border-r border-border text-[13.5px] leading-5 text-foreground last:border-r-0",
		isHeaderRow ? "h-[34px]" : "h-[38px]",
		isHeader && "bg-[#fbfbfa] font-medium dark:bg-muted/40",
	);
}

export function SimpleTableFrame({
	table,
	children,
}: {
	table: SimpleTable;
	children: ReactNode;
}) {
	const { isFixed, style } = getTableLayout(table);

	return (
		<div
			className={cn(
				"min-w-0 overflow-x-auto rounded-lg border border-border",
				isFixed ? "w-fit max-w-full" : "w-full",
			)}
		>
			<table className='w-full border-collapse' style={style}>
				{style && (
					<colgroup>
						{table.columnWidths.map((width, index) => (
							<col key={index} style={width ? { width } : undefined} />
						))}
					</colgroup>
				)}
				<tbody>{children}</tbody>
			</table>
		</div>
	);
}
