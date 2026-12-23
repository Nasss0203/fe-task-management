"use client";

import { ChevronRight } from "lucide-react";
import { type ReactNode, useRef, useState } from "react";

interface CollapsibleBlockProps {
	isOpen: boolean;
	expandLabel: string;
	onExpand?: () => void;
	title: ReactNode;
	children: ReactNode;
}

export function CollapsibleBlock({
	isOpen,
	expandLabel,
	onExpand,
	title,
	children,
}: CollapsibleBlockProps) {
	const containerRef = useRef<HTMLDivElement>(null);
	const [isOpenedHere, setIsOpenedHere] = useState(false);

	const expand = () => {
		containerRef.current?.focus({ preventScroll: true });
		if (onExpand) onExpand();
		else setIsOpenedHere(true);
	};

	return (
		<div
			ref={containerRef}
			tabIndex={-1}
			className='w-full min-w-0 max-w-full outline-none'
		>
			{isOpen || isOpenedHere ? (
				children
			) : (
				<div className='flex min-w-0 items-start gap-1'>
					<button
						type='button'
						aria-expanded={false}
						aria-label={expandLabel}
						onClick={expand}
						className='mt-1 flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none'
					>
						<ChevronRight className='size-4' />
					</button>
					<div className='min-w-0 flex-1'>{title}</div>
				</div>
			)}
		</div>
	);
}
