import { create } from "zustand";

import type { PlanLimitNotice } from "../lib/plan-limit";

interface PlanLimitDialogState {
	notice: PlanLimitNotice | null;
	workspaceId: string | null;
	show: (notice: PlanLimitNotice, workspaceId?: string) => void;
	close: () => void;
}

export const usePlanLimitDialog = create<PlanLimitDialogState>((set) => ({
	notice: null,
	workspaceId: null,
	show: (notice, workspaceId) => set({ notice, workspaceId: workspaceId ?? null }),
	close: () => set({ notice: null, workspaceId: null }),
}));
