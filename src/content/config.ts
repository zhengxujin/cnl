import { defineCollection, z } from "astro:content";

// 生活帖的固定格式：标题、摘要、日期、分类必填，缺一构建就报错，不会再漏。
const life = defineCollection({
  type: "content",
  schema: z.object({
    title: z.string(),
    description: z.string(),
    date: z.coerce.date(),
    tag: z.string(),
    image: z.string().optional(),
    imageAlt: z.string().optional(),
    draft: z.boolean().optional(),
  }),
});

export const collections = { life };
