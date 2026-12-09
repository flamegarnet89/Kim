import type { CollectionEntry } from 'astro:content';

type ReviewEntry = CollectionEntry<'reviews'>;

/**
 * For sequel entries, use the series_order 1 entry as the fallback source
 * for inheritable fields that were omitted from the sequel's front matter.
 */
export function resolveSeriesReviewData(
  entry: ReviewEntry,
  allEntries: ReviewEntry[],
) {
  const firstBook =
    entry.data.series_order != null && entry.data.series_order > 1
      ? allEntries.find(
          (candidate) =>
            candidate.data.series_name === entry.data.series_name &&
            candidate.data.series_order === 1,
       )
      : undefined;

  const inherited = entry.data._seriesInheritedFields;
  const first = firstBook?.data;

  return {
    ...entry.data,
    description:
      inherited.description && first ? first.description : entry.data.description,
    review: inherited.review && first ? first.review : entry.data.review,
    serieswordcount:
      inherited.serieswordcount && first
        ? first.serieswordcount
        : entry.data.serieswordcount,
    tags: inherited.tags && first 
      ? first.tags.filter((tag) => tag !== 'series')
      : entry.data.tags,
    search_terms:
      inherited.search_terms && first ? first.search_terms : entry.data.search_terms,
    read_through:
      inherited.read_through && first ? first.read_through : entry.data.read_through,
  };
}
