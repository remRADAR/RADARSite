import assert from "node:assert/strict";
import { applyBulkAction } from "@/app/api/studio/bulk/route";
import type { CmsRecord } from "@/lib/content-server";

process.env.DATABASE_URL = "";

const fixture: CmsRecord[] = [
  { id: "press-1", slug: "zeta-release", title: "Zeta Release", status: "draft", editorialType: "Press", date: "2026-09-01", featuredImage: "https://cdn.example.com/zeta.webp" },
  { id: "spotlight-1", slug: "alpha-spotlight", title: "Alpha Spotlight", status: "published", editorialType: "Spotlight", date: "2026-09-12", featuredImage: "https://cdn.example.com/alpha.webp" },
  { id: "magazine-1", slug: "beta-special", title: "Beta Special", status: "draft", editorialType: "Magazine", date: "2026-09-20" },
  { id: "press-2", slug: "delta-news", title: "Delta News", status: "archived", editorialType: "Press", date: "2026-08-01" },
  { id: "broken-1", slug: "", title: "", status: "draft", editorialType: "Press", date: "2026-08-02" },
  { id: "temp-image-1", slug: "temp-image", title: "Temp Image", status: "draft", editorialType: "Press", date: "2026-08-03", featuredImage: "https://prod-files-secure.s3.us-west-2.amazonaws.com/notion/abc.png?X-Amz-Expires=3600" },
];

/* ---- publish: only valid records go live, the rest are reported ---- */
const publish = applyBulkAction(fixture, ["press-1", "broken-1", "temp-image-1"], "publish");
assert.equal(publish.results.length, 3);
assert.equal(publish.results.filter((item) => item.ok).length, 1);
const published = publish.next.find((item) => item.id === "press-1");
assert.equal(published?.status, "published");
assert.ok(published?.publishedAt, "publish must stamp publishedAt");
const broken = publish.results.find((item) => item.id === "broken-1");
assert.equal(broken?.ok, false);
assert.match(String(broken?.reason), /title and a permalink/i);
const tempImage = publish.results.find((item) => item.id === "temp-image-1");
assert.equal(tempImage?.ok, false);
assert.ok(tempImage?.reason, "temporary image must carry a reason");
assert.equal(publish.next.find((item) => item.id === "temp-image-1")?.status, "draft", "blocked publish must not change status");
assert.equal(publish.next.length, fixture.length, "publish must never drop records");

/* ---- archive: status flips, record stays ---- */
const archive = applyBulkAction(fixture, ["spotlight-1", "magazine-1"], "archive");
assert.equal(archive.results.filter((item) => item.ok).length, 2);
assert.equal(archive.next.find((item) => item.id === "spotlight-1")?.status, "archived");
assert.equal(archive.next.find((item) => item.id === "magazine-1")?.status, "archived");
assert.equal(archive.next.length, fixture.length);

/* ---- delete: records removed, others untouched ---- */
const remove = applyBulkAction(fixture, ["press-2", "magazine-1"], "delete");
assert.equal(remove.results.filter((item) => item.ok).length, 2);
assert.equal(remove.next.length, fixture.length - 2);
assert.equal(remove.next.some((item) => item.id === "press-2"), false);
assert.equal(remove.next.some((item) => item.id === "magazine-1"), false);
assert.equal(remove.next.some((item) => item.id === "press-1"), true);

/* ---- unknown ids are reported, never silently ignored ---- */
const missing = applyBulkAction(fixture, ["does-not-exist"], "archive");
assert.equal(missing.results.length, 1);
assert.equal(missing.results[0]?.ok, false);
assert.match(String(missing.results[0]?.reason), /no longer exists/i);
assert.equal(missing.next.length, fixture.length);

/* ---- duplicate ids are applied once ---- */
const duplicate = applyBulkAction(fixture, ["press-1", "press-1"], "archive");
assert.equal(duplicate.results.length, 1);
assert.equal(duplicate.next.filter((item) => item.id === "press-1").length, 1);

/* ---- empty selection is a no-op ---- */
const empty = applyBulkAction(fixture, [], "delete");
assert.equal(empty.results.length, 0);
assert.equal(empty.next.length, fixture.length);

console.log(
  JSON.stringify(
    {
      validation: "PASS",
      databaseContacted: false,
      fixtureRecords: fixture.length,
      checks: [
        "publishValidRecord",
        "publishStampsPublishedAt",
        "publishBlocksMissingTitleOrSlug",
        "publishBlocksTemporaryImage",
        "publishKeepsRecordCount",
        "archiveFlipsStatus",
        "deleteRemovesRecords",
        "deleteLeavesOthersIntact",
        "unknownIdReported",
        "duplicateIdsAppliedOnce",
        "emptySelectionNoOp",
      ],
    },
    null,
    2,
  ),
);
