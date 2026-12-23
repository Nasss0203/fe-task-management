import { describe, expect, it } from "vitest";

import {
	decodeInline,
	decodePastedText,
	diffTyping,
	encodeInline,
	formatTypedMark,
	getLinkRange,
	getRunsText,
	getSharedStyle,
	getTypingStyle,
	type InlineRun,
	type InlineStyle,
	normalizeLinkHref,
	replaceRuns,
	setStyle,
	sliceRuns,
} from "@/entities/page-block/lib/inline-runs";

const LAN = "@[Lan](user:11111111-1111-4111-8111-111111111111)";
const PLAN_ID = "33333333-3333-4333-8333-333333333333";
const PLAN = `@[page](page:${PLAN_ID})`;

const visible = (source: string) => getRunsText(decodeInline(source));

function style(source: string, selection: string, patch: InlineStyle) {
	const runs = decodeInline(source);
	const start = getRunsText(runs).indexOf(selection);
	return encodeInline(setStyle(runs, start, start + selection.length, patch));
}

describe("decodeInline", () => {
	it("splits a stored text into what is read and how it looks", () => {
		expect(visible("***~~`[Giới thiệu](bg:gray)`~~***")).toBe(
			"[Giới thiệu](bg:gray)",
		);
		expect(decodeInline("***~~[`Giới thiệu`](bg:gray)~~***")).toEqual([
			{
				text: "Giới thiệu",
				style: {
					bold: true,
					italic: true,
					strike: true,
					code: true,
					background_color: "gray",
				},
			},
		]);
	});

	it("shows mentions by name and keeps their token", () => {
		const runs = decodeInline(`Hỏi **${LAN}** về ${PLAN}`, {
			[PLAN_ID]: "Kế hoạch",
		});
		expect(getRunsText(runs)).toBe("Hỏi @Lan về @Kế hoạch");
		expect(encodeInline(runs)).toBe(`Hỏi **${LAN}** về ${PLAN}`);
		expect(visible(PLAN)).toBe("@…");
	});

	it("keeps a bare URL as text and a labelled one as a link", () => {
		expect(decodeInline("https://x.dev")).toEqual([
			{ text: "https://x.dev", style: {} },
		]);
		expect(decodeInline("[https://x.dev](https://y.dev)")[0].style.link).toBe(
			"https://y.dev",
		);
	});
});

describe("setStyle", () => {
	it("adds code to a colored text without exposing the color syntax", () => {
		const source = style("[Giới thiệu](bg:gray)", "Giới thiệu", { code: true });
		expect(source).toBe("[`Giới thiệu`](bg:gray)");
		expect(visible(source)).toBe("Giới thiệu");
	});

	it("removes bold under other marks instead of adding it again", () => {
		expect(style("**~~Giới thiệu~~**", "Giới thiệu", { bold: undefined })).toBe(
			"~~Giới thiệu~~",
		);
	});

	it("keeps bold and italic apart when they touch", () => {
		const boldThenItalic = style("**a**b", "b", { italic: true });
		expect(decodeInline(boldThenItalic)).toEqual(
			decodeInline("**a**").concat(decodeInline("*b*")),
		);
		const italicThenBold = style("*a*b", "b", { bold: true });
		expect(decodeInline(italicThenBold)).toEqual(
			decodeInline("*a*").concat(decodeInline("**b**")),
		);
	});

	it("colors, recolors and clears a part of a text", () => {
		expect(style("GET /users", "GET", { text_color: "green" })).toBe(
			"[GET](color:green) /users",
		);
		expect(
			style("[GET /users now](color:green)", "/users", { text_color: "red" }),
		).toBe("[GET ](color:green)[/users](color:red)[ now](color:green)");
		expect(style("[GET](color:green) /users", "GET", { text_color: undefined })).toBe(
			"GET /users",
		);
		expect(
			style("[GET](color:green)", "GET", { background_color: "yellow" }),
		).toBe("[[GET](color:green)](bg:yellow)");
		expect(style("DELETE /users/[id]", "[id", { text_color: "red" })).toBe(
			"DELETE /users/[\\[id](color:red)\\]",
		);
	});

	it("takes the whole mention and never puts it in code or a link", () => {
		expect(style(`Hỏi ${LAN} nhé`, "i @La", { bold: true })).toBe(
			`Hỏ**i ${LAN}** nhé`,
		);
		expect(style(`gọi ${LAN} nhé`, `gọi @Lan nhé`, { code: true })).toBe(
			`\`gọi \`${LAN}\` nhé\``,
		);
	});
});

describe("getSharedStyle", () => {
	it("tells only what the whole selection shares", () => {
		const runs = decodeInline("**a*b***c [d](https://x.dev)");
		expect(getSharedStyle(runs, 0, 2)).toEqual({ bold: true });
		expect(getSharedStyle(runs, 1, 2)).toEqual({ bold: true, italic: true });
		expect(getSharedStyle(runs, 0, 3)).toEqual({});
		expect(getSharedStyle(runs, 4, 5)).toEqual({ link: "https://x.dev" });
	});

	it("ignores a mention for code, which it cannot hold", () => {
		const runs = decodeInline(`\`a \`${LAN}\` b\``);
		expect(getSharedStyle(runs, 0, 8).code).toBe(true);
	});
});

describe("typing", () => {
	const type = (source: string, at: number, text: string) => {
		const runs = decodeInline(source);
		return encodeInline(
			replaceRuns(runs, at, at, [{ text, style: getTypingStyle(runs, at) }]),
		);
	};

	it("continues the mark on the left, but not a link or a mention", () => {
		expect(type("**ab** c", 1, "x")).toBe("**axb** c");
		expect(type("**ab** c", 2, "x")).toBe("**abx** c");
		expect(type("a **b**", 2, "x")).toBe("a x**b**");
		expect(type("**ab**", 0, "x")).toBe("**xab**");
		expect(type("[ab](https://x.dev)", 1, "x")).toBe("[axb](https://x.dev)");
		expect(type("[ab](https://x.dev)", 2, "x")).toBe("[ab](https://x.dev)x");
		expect(type(`**${LAN}**`, 4, "x")).toBe(`**${LAN}x**`);
	});

	it("turns an edited mention into text", () => {
		const runs = decodeInline(`Hỏi ${LAN}`);
		expect(encodeInline(replaceRuns(runs, 7, 8, []))).toBe("Hỏi @La");
	});

	it("keeps the marks on both sides of a split", () => {
		const runs = decodeInline("**Giới thiệu**");
		expect(encodeInline(sliceRuns(runs, 0, 4))).toBe("**Giới**");
		expect(encodeInline(sliceRuns(runs, 4))).toBe("** thiệu**");
	});

	it("finds what changed next to equal letters", () => {
		expect(diffTyping("aab", "aaab", 1)).toEqual({ from: 0, to: 0, inserted: "a" });
		expect(diffTyping("aaa", "aa", 1)).toEqual({ from: 1, to: 2, inserted: "" });
		expect(diffTyping("viet", "việt", 3)).toEqual({ from: 2, to: 3, inserted: "ệ" });
		expect(diffTyping("one two", "two", 0)).toEqual({ from: 0, to: 4, inserted: "" });
		expect(diffTyping("ab", "xyab", 4)).toEqual({ from: 0, to: 0, inserted: "xy" });
	});
});

describe("formatTypedMark", () => {
	const finish = (text: string) => {
		const result = formatTypedMark([{ text, style: {} }], text.length);
		return result && [encodeInline(result.runs), result.caret];
	};

	it("formats on the closing marker", () => {
		expect(finish("một **chữ**")).toEqual(["một **chữ**", 7]);
		expect(finish("*chữ*")).toEqual(["*chữ*", 3]);
		expect(finish("***chữ***")).toEqual(["***chữ***", 3]);
		expect(finish("~~chữ~~")).toEqual(["~~chữ~~", 3]);
		expect(finish("gọi `a*b*`")).toEqual(["gọi `a*b*`", 8]);
		expect(finish("xem [tài liệu](https://x.dev/a)")).toEqual([
			"xem [tài liệu](https://x.dev/a)",
			12,
		]);
	});

	it.each(["2 * 3 *", "a*b*", "**chữ*", "** a**", "``", "****", "[a](b)", "C**"])(
		"leaves %s as typed",
		(text) => {
			expect(finish(text)).toBeNull();
			expect(visible(encodeInline([{ text, style: {} }]))).toBe(text);
		},
	);

	it("does nothing inside code", () => {
		expect(formatTypedMark(decodeInline("`*a*`"), 3)).toBeNull();
	});
});

describe("links", () => {
	it("finds the whole link around the caret", () => {
		const runs = decodeInline("xem [tài **liệu**](https://x.dev) nhé");
		expect(getLinkRange(runs, 6, 6)).toEqual({
			start: 4,
			end: 12,
			href: "https://x.dev",
		});
		expect(getLinkRange(runs, 0, 6)).toBeNull();
		expect(getLinkRange(runs, 14, 14)).toBeNull();
	});

	it.each([
		["x.dev/a", "https://x.dev/a"],
		[" https://x.dev/a?b=(c) ", "https://x.dev/a?b=%28c%29"],
		["localhost:3000", "https://localhost:3000"],
		["mailto:a@b.vn", "mailto:a@b.vn"],
		["", null],
		["tài liệu", null],
		["javascript:alert(1)", null],
		["data:text/html,x", null],
		["ftp://x.dev", null],
		["https:x.dev", null],
	])("reads the address %s as %s", (input, href) => {
		expect(normalizeLinkHref(input)).toBe(href);
	});
});

describe("decodePastedText", () => {
	it("formats Markdown but leaves stars used as signs", () => {
		expect(encodeInline(decodePastedText("**Quan trọng**: đọc"))).toBe(
			"**Quan trọng**: đọc",
		);
		const query = "SELECT * FROM a WHERE b * c";
		expect(decodePastedText(query)).toEqual([{ text: query, style: {} }]);
	});
});

describe("round trip", () => {
	const PIECES = [
		"a", "b ", " ", "*", "**", "~", "~~", "`", "[", "]", "(", ")", "\\", "@", "\n",
		"](color:red)", "](https://x.dev)", "https://x.dev/a", "https://x.dev/*b*",
		"mailto:a@b.c", "đậm", "_", ".", LAN,
	];
	const PATCHES: InlineStyle[] = [
		{ bold: true }, { italic: true }, { strike: true }, { code: true },
		{ bold: undefined }, { italic: undefined }, { strike: undefined },
		{ code: undefined }, { text_color: "red" }, { text_color: "blue" },
		{ text_color: undefined }, { background_color: "gray" },
		{ background_color: undefined }, { link: "https://y.dev" },
		{ link: "https://z.dev/b" }, { link: undefined },
	];

	const randomFrom = (seed: number) => {
		let state = seed;
		return (max: number) => {
			state = (state * 1_103_515_245 + 12_345) % 2_147_483_648;
			return Math.floor((state / 2_147_483_648) * max);
		};
	};
	const describeRuns = (runs: InlineRun[]) =>
		JSON.stringify(
			runs.map(({ text, style: used }) => [
				text,
				Object.entries(used)
					.filter(([, value]) => value)
					.sort(),
			]),
		);

	it("reads back exactly what was formatted, whatever the text", () => {
		const failures: string[] = [];
		for (let seed = 1; seed <= 10_000; seed += 1) {
			const random = randomFrom(seed);
			let runs: InlineRun[] = [];
			for (let count = random(6); count >= 0; count -= 1) {
				const piece = PIECES[random(PIECES.length)];
				const length = getRunsText(runs).length;
				runs = replaceRuns(runs, length, length, [
					piece === LAN
						? { text: "@Lan", style: { mention: LAN } }
						: { text: piece, style: {} },
				]);
			}
			const length = getRunsText(runs).length;
			for (let edits = random(5); edits > 0; edits -= 1) {
				const from = random(length);
				const to = from + 1 + random(length - from);
				runs = setStyle(runs, from, to, PATCHES[random(PATCHES.length)]);
			}
			const source = encodeInline(runs);
			if (describeRuns(decodeInline(source)) !== describeRuns(runs)) {
				failures.push(`${describeRuns(runs)} => ${source}`);
			}
		}
		expect(failures.slice(0, 5)).toEqual([]);
	});

	it("keeps the reading of any stored text", () => {
		const failures: string[] = [];
		for (let seed = 1; seed <= 10_000; seed += 1) {
			const random = randomFrom(seed);
			const source = Array.from(
				{ length: 1 + random(9) },
				() => PIECES[random(PIECES.length)],
			).join("");
			const runs = decodeInline(source);
			const again = decodeInline(encodeInline(runs));
			if (describeRuns(again) !== describeRuns(runs)) failures.push(source);
		}
		expect(failures.slice(0, 5)).toEqual([]);
	});
});
