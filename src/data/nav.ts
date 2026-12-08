import { withBase } from '../config';

export const nav = [
  { label: 'Book Reviews', link: withBase('/reviews/') },
  { label: 'All Posts', link: withBase('/blogs/') },
  { label: 'About Me', link: withBase('/about/') },
] as const;

export type NavItem = (typeof nav)[number];
