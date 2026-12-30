import { it, expect } from "vitest";
import { inspect } from "./inspectPackage";

// A generic ZIP with a lookalike title must not pass through the AAT branch.
it("rejects an unpinned package claiming the AAT candidate title", async () => {
  const raw = Uint8Array.from(atob("UEsDBBQAAAAAAKpGnl3NSJw5OAEAADgBAAAPAAAAaW1zbWFuaWZlc3QueG1sPG1hbmlmZXN0IGlkZW50aWZpZXI9ImxvY2FsIj48bWV0YWRhdGE+PHNjaGVtYXZlcnNpb24+MS4yPC9zY2hlbWF2ZXJzaW9uPjwvbWV0YWRhdGE+PG9yZ2FuaXphdGlvbnM+PG9yZ2FuaXphdGlvbj48dGl0bGU+VW5pUGF0aHdheSDCtyBBQVQtUjItOS1VMyDCtyBUcmlhbDwvdGl0bGU+PGl0ZW0gaWRlbnRpZmllcnJlZj0ieCIvPjwvb3JnYW5pemF0aW9uPjwvb3JnYW5pemF0aW9ucz48cmVzb3VyY2VzPjxyZXNvdXJjZSBpZGVudGlmaWVyPSJ4IiBzY29ybXR5cGU9InNjbyIgaHJlZj0iaW5kZXguaHRtbCIvPjwvcmVzb3VyY2VzPjwvbWFuaWZlc3Q+UEsDBBQAAAAAAKpGnl2GphA2BQAAAAUAAAAKAAAAaW5kZXguaHRtbGhlbGxvUEsBAhQDFAAAAAAAqkaeXc1InDk4AQAAOAEAAA8AAAAAAAAAAAAAAIABAAAAAGltc21hbmlmZXN0LnhtbFBLAQIUAxQAAAAAAKpGnl2GphA2BQAAAAUAAAAKAAAAAAAAAAAAAACAAWUBAABpbmRleC5odG1sUEsFBgAAAAACAAIAdQAAAJIBAAAAAA=="), (x) => x.charCodeAt(0));
  const file = new File([raw], "candidate.zip");
  await expect(inspect(file, "UniPathway")).rejects.toThrow();
});
