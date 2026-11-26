import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import type { TemplatePreview } from "@/entities/template/model/template.types";

import { type SandboxState, snapshotToSandbox } from "./snapshot-to-sandbox";

interface TemplateSandboxStore {
	sessionKey: string | null;
	initial: SandboxState | null;
	current: SandboxState | null;
	initialize: (templateId: string, versionId: string, snapshot: TemplatePreview) => void;
	replace: (state: SandboxState) => void;
	reset: () => void;
	clear: () => void;
}

export const useTemplateSandboxStore = create<TemplateSandboxStore>()(
	persist(
		(set, get) => ({
			sessionKey: null,
			initial: null,
			current: null,
			initialize: (templateId, versionId, snapshot) => {
				const sessionKey = `${templateId}:${versionId}`;
				const initial = snapshotToSandbox(templateId, versionId, snapshot);
				const sameSession = get().sessionKey === sessionKey && get().current;
				set({
					sessionKey,
					initial,
					current: sameSession ? get().current : initial,
				});
			},
			replace: (state) => set({ current: state }),
			reset: () => set({ current: get().initial }),
			clear: () => set({ sessionKey: null, initial: null, current: null }),
		}),
		{
			name: "template-demo-sandbox",
			storage: createJSONStorage(() => sessionStorage),
		},
	),
);
