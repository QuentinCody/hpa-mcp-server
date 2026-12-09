import { McpServer } from "@bio-mcp/shared/mcp";
import { afterEach, describe, expect, it, vi } from "vitest";
import { registerGeneLookup } from "./gene-lookup";
import { registerSearch } from "./search";

type ToolResult = {
	isError?: boolean;
	content: Array<{ type: "text"; text: string }>;
	structuredContent: Record<string, unknown>;
};

function getHandlers() {
	const server = new McpServer({ name: "hpa-test", version: "1.0.0" });
	registerSearch(server, {});
	registerGeneLookup(server, {});
	const registered = (
		server as unknown as {
			_registeredTools: Record<string, { handler: (args: unknown, extra?: unknown) => Promise<ToolResult> }>;
		}
	)._registeredTools;
	return {
		search: registered.hpa_gene_search.handler,
		lookup: registered.hpa_gene_lookup.handler,
	};
}

describe("HPA gene search & lookup JSON payload validation", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it.each([null, {}, [null], "string", 42])(
		"hpa_gene_search rejects malformed HTTP 200 payload %j with isError: true",
		async (payload) => {
			vi.stubGlobal(
				"fetch",
				vi.fn(async () => new Response(JSON.stringify(payload), { status: 200, headers: { "content-type": "application/json" } })),
			);
			const result = await getHandlers().search({ search: "breast cancer" }, {});
			expect(result.isError).toBe(true);
			expect(result.structuredContent.success).toBe(false);
		},
	);

	it.each([null, {}, [], "string", 42])(
		"hpa_gene_lookup rejects malformed HTTP 200 payload %j with isError: true",
		async (payload) => {
			vi.stubGlobal(
				"fetch",
				vi.fn(async () => new Response(JSON.stringify(payload), { status: 200, headers: { "content-type": "application/json" } })),
			);
			const result = await getHandlers().lookup({ ensembl_id: "ENSG00000141510" }, {});
			expect(result.isError).toBe(true);
			expect(result.structuredContent.success).toBe(false);
		},
	);

	it("accepts valid array results on hpa_gene_search and valid object on hpa_gene_lookup", async () => {
		vi.stubGlobal(
			"fetch",
			vi.fn(async () => Response.json([{ Gene: "TP53", Ensembl: "ENSG00000141510" }])),
		);
		const searchRes = await getHandlers().search({ search: "TP53" }, {});
		expect(searchRes.isError).toBeUndefined();
		expect(searchRes.structuredContent.success).toBe(true);

		vi.stubGlobal(
			"fetch",
			vi.fn(async () => Response.json({ Gene: "TP53", Ensembl: "ENSG00000141510" })),
		);
		const lookupRes = await getHandlers().lookup({ ensembl_id: "ENSG00000141510" }, {});
		expect(lookupRes.isError).toBeUndefined();
		expect(lookupRes.structuredContent.success).toBe(true);
	});
});
