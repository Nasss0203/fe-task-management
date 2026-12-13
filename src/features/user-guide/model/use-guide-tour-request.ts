import { create } from "zustand";

import type { GuideTourId } from "./guide-tours";

interface GuideTourRequestState {
	tourId: GuideTourId | null;
	request: (tourId: GuideTourId) => void;
	clear: () => void;
}

export const useGuideTourRequest = create<GuideTourRequestState>((set) => ({
	tourId: null,
	request: (tourId) => set({ tourId }),
	clear: () => set({ tourId: null }),
}));
