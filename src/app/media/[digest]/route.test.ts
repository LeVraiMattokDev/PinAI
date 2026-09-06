import assert from "node:assert/strict";
import { test } from "node:test";
import { isMediaDigest, mediaUrl } from "@/lib/media";

test("une adresse de média ne peut contenir qu'une empreinte SHA-256", () => {
  const digest = "a".repeat(64);
  assert.equal(isMediaDigest(digest), true);
  assert.equal(mediaUrl(digest), `/media/${digest}`);
  assert.equal(isMediaDigest("../televerse/image.png"), false);
  assert.equal(isMediaDigest("10f2dd4c819b14c8.png"), false);
});
