import type { DbHandle } from "@/server/db/client";
import { getJapaneseDataset } from "@/languages/japanese/content";

export async function prepareDatabase(
  _db: DbHandle,
  _options: { migrate?: boolean; seed?: boolean } = {},
): Promise<void> {
  getJapaneseDataset();
}
