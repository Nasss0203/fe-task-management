import { Globe } from "lucide-react";
import Image from "next/image";

import facebookIcon from "@/shared/assets/facebook.svg";
import githubIcon from "@/shared/assets/github.svg";
import linkedinIcon from "@/shared/assets/linkedin.svg";
import xIcon from "@/shared/assets/x.svg";
import youtubeIcon from "@/shared/assets/youtube.svg";
import { cn } from "@/shared/lib/utils";

import type { CreatorLinkKey } from "../model/creator.types";

const BRAND_ICONS: Record<Exclude<CreatorLinkKey, "website">, string> = {
	x: xIcon,
	github: githubIcon,
	linkedin: linkedinIcon,
	youtube: youtubeIcon,
	facebook: facebookIcon,
};

export function CreatorLinkIcon({ linkKey }: { linkKey: CreatorLinkKey }) {
	if (linkKey === "website") return <Globe className='size-3.5 shrink-0' aria-hidden />;

	return (
		<Image
			src={BRAND_ICONS[linkKey]}
			alt=''
			width={14}
			height={14}
			className={cn(
				"size-3.5 shrink-0 object-contain",
				(linkKey === "x" || linkKey === "github") && "dark:invert",
			)}
		/>
	);
}
