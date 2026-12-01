import { withBase } from '../config';

export const nav = [
  { label: 'Book Reviews', link: withBase('/reviews/') },
  { label: 'All Posts', link: withBase('/blogs/') },
] as const;

export type NavItem = (typeof nav)[number];
