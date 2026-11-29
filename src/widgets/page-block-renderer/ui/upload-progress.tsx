import { useTranslations } from "next-intl";
export function uploadButtonLabel(
	isUploading: boolean,
	percent: number,
	labels = {
		upload: "Upload",
		uploading: (value: number) => `Uploading ${value}%`,
		processing: "Processing...",
	},
): string {
	if (!isUploading) return labels.upload;
	return percent < 100 ? labels.uploading(percent) : labels.processing;
}

export function useUploadButtonLabel() {
	const t = useTranslations("blocks");

	return (isUploading: boolean, percent: number) =>
		uploadButtonLabel(isUploading, percent, {
			upload: t("upload"),
			uploading: (value) => t("uploadingPercent", { percent: value }),
			processing: t("processing"),
		});
}

export function UploadProgressBar({ percent }: { percent: number }) {
	const t = useTranslations("blocks");
	return (
		<div
			role='progressbar'
			aria-label={t("uploadProgress")}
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
