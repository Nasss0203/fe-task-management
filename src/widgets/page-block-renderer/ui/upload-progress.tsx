export function uploadButtonLabel(isUploading: boolean, percent: number): string {
	if (!isUploading) return "Upload";
	return percent < 100 ? `Uploading ${percent}%` : "Processing...";
}

export function UploadProgressBar({ percent }: { percent: number }) {
	return (
		<div
			role='progressbar'
			aria-label='Upload progress'
			aria-valuemin={0}
			aria-valuemax={100}
			aria-valuenow={percent}
			className='h-1 w-full overflow-hidden rounded-full bg-muted'
		>
			<div
				className='h-full rounded-full bg-primary transition-[width] duration-200'
				style={{ width: `${percent}%` }}
			/>
		</div>
	);
}
