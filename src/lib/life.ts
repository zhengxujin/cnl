import { getCollection } from "astro:content";

export const PAGE_SIZE = 10;

export async function getLifePosts() {
  return (await getCollection("life"))
    .filter((post) => !post.data.draft)
    .sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());
}

export function fmtDate(date: Date) {
  return date.toISOString().slice(0, 10);
}
