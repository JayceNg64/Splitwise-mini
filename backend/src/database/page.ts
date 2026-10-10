import type { Collection, Filter, Sort } from "mongodb";
import { transaction, type Database } from "./client.js";
import { publicDoc } from "../shared/serialize.js";

export async function page<T extends { _id: string }>(
  db: Database,
  collection: Collection<T>,
  filter: Filter<T>,
  sort: Sort,
  options: { limit: number; offset: number },
) {
  return transaction(db, async (session) => {
    const total = await collection.countDocuments(filter, { session });
    const items = await collection
      .find(filter, { session })
      .sort(sort)
      .skip(options.offset)
      .limit(options.limit)
      .toArray();
    return {
      items: items.map((item) => publicDoc(item as T)),
      ...options,
      total,
      hasMore: options.offset + items.length < total,
    };
  });
}
