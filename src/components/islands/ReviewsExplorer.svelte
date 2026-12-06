  
<script lang="ts">
  import { tick } from 'svelte';
  import {
    BOOK_TAG,
    BOOK_TAGS,
    DEFAULT_FORMAT_TAG,
    DEFAULT_PROTAGONIST_TAG,
    DEFAULT_STATUS_TAG,
    FORMAT_LABELS,
    FORMAT_TAGS,
    LINK_TAG_MAP,
    PROGRESSION_LABELS,
    PROGRESSION_TAGS,
    PROTAGONIST_LABELS,
    PROTAGONIST_TAGS,
    SERIES_TAG,
    SOURCE_LABELS,
    SOURCE_TAGS,
    STATUS_TAGS,
    type BookTag,
    type FormatTag,
    type ProgressionTag,
    type ProtagonistTag,
    type SourceTag,
    type StatusTag,
  } from '../../lib/review-tags';
  import ReviewCard from '../ReviewCard.svelte';
  import { SvelteSet } from 'svelte/reactivity';
  import { captureElement } from '../../lib/screenshot';
	import { formatWordCount } from '../../lib/wordcount';

  type Layout = 'wide' | 'cover' | 'tier';
	type SortOrder = 'rank' | 'recent' | 'oldest' | 'wordcount-desc' | 'wordcount-asc';

  type Props = {
    posts: Post[];
    totalReviews: number;
  };

  type BookFilter = 'all' | BookTag;
  type CompletionFilter = 'all' | 'completed' | 'ongoing';

  const allAvailableSourceTags = $derived(
    Array.from(
      new Set(
        augmentedPosts
          .flatMap((p) => p.tags)
          .filter((tag): tag is SourceTag => SOURCE_TAGS.includes(tag as SourceTag))
      )
    ).sort()
  );

  const availableSourceTags = $derived.by(() => {
    const relevantPosts = augmentedPosts.filter(
      (post) =>
        (bookFilter === 'all' || post.tags.includes(bookFilter)) &&
        (completionFilter === 'all' || post.tags.includes(completionFilter)) &&
        (!selectedYear ||
          String(new Date(post.date).getFullYear()) === selectedYear)
    );

    return Array.from(
      new Set(
        relevantPosts
          .flatMap((post) => post.tags)
          .filter((tag): tag is SourceTag => SOURCE_TAGS.includes(tag as SourceTag))
      )
    ).sort();
  });

  const availableProgressionTags = $derived(
    Array.from(
      new Set(
        augmentedPosts
          .flatMap((p) => p.tags)
          .filter((tag): tag is ProgressionTag =>
            PROGRESSION_TAGS.includes(tag as ProgressionTag)
          )
      )
    ).sort()
  );

  const availableYearTags = $derived.by(() =>
    Array.from(
      new Set(
        augmentedPosts.flatMap((post) => {
          const stamp = new Date(post.date);
          const year = Number(stamp.getFullYear());
          return Number.isFinite(year) ? [String(year)] : [];
        })
      )
    ).sort((a, b) => Number(b) - Number(a))
  );

  const allAvailableFormatTags = $derived(
    Array.from(
      new Set(
        augmentedPosts
          .flatMap((p) => p.tags)
          .filter((tag): tag is FormatTag => FORMAT_TAGS.includes(tag as FormatTag))
      )
    ).sort()
  );

	const availableFormatTags = $derived.by(() => {
    const relevantPosts = augmentedPosts.filter(
      (post) =>
        (bookFilter === 'all' || post.tags.includes(bookFilter)) &&
        (completionFilter === 'all' || post.tags.includes(completionFilter)) &&
        (!selectedYear ||
          String(new Date(post.date).getFullYear()) === selectedYear)
    );

    return Array.from(
      new Set(
        relevantPosts
          .flatMap((post) => post.tags)
          .filter((tag): tag is FormatTag => FORMAT_TAGS.includes(tag as FormatTag))
      )
    ).sort();
  });

  const availableProtagonistTags = $derived(
    Array.from(
      new Set(
        augmentedPosts
          .flatMap((p) => p.tags)
          .filter((tag): tag is ProtagonistTag =>
            PROTAGONIST_TAGS.includes(tag as ProtagonistTag)
          )
      )
   ).sort()
  );
  
  // single source of truth for the layout options used by the template
  const LAYOUT_OPTIONS: Layout[] = ['cover', 'tier', 'wide'];
  
  let { posts, totalReviews }: Props = $props();

  const TIER_DESCRIPTIONS: Record<ReviewTier, string> = {
    'π': 'I wrote this. Opinion is biased',
    S: 'Adore. Caused severe book hangover, scratched almost every itch!',
    A: 'Amazing! Usually have one or two things that did not land perfectly',
    B: 'Enjoyed, decent to pass the time :)',
    C: 'Kinda meh. Future works might be better with experience',
    D: 'Tried but not for me',
    E: 'Was great, but halfway through, it got questionable',
    F: 'Expectations was not met so dropped with some resentment',
    G: 'On My Radar',
  };

  // Labels reuse the card glow gradients (--grad-* in styling.css, applied
  // by .tier-label in fancy.css). The raw gradients range from near-white
  // (B's silver) to near-black (D's dark red), so each tier also tunes the
  // dark scrim laid over its gradient to keep the white text readable.
  const TIER_LABEL_STYLES: Record<ReviewTier, { grad: string; scrim: number }> = {
    'π': { grad: 'var(--grad-m)', scrim: 0.5 },
    S: { grad: 'var(--grad-s)', scrim: 0.5 },
    A: { grad: 'var(--grad-a)', scrim: 0.5 },
    B: { grad: 'var(--grad-b)', scrim: 0.5 },
    C: { grad: 'var(--grad-c)', scrim: 0.5 },
    D: { grad: 'var(--grad-d)', scrim: 0.5 },
    E: { grad: 'var(--grad-e)', scrim: 0.5 },
    F: { grad: 'var(--grad-f)', scrim: 0.5 },
    G: { grad: 'var(--grad-g)', scrim: 0.5 },
  };

  // Augment posts with derived tags (extra link-derived tags + 'completed').
  function withDefaultBookTag(post: Post) {
    return post.tags.includes(BOOK_TAG) ? [] : [BOOK_TAG];
  }

  function withDefaultFormatTag(post: Post) {
    return post.tags.some((tag) => FORMAT_TAGS.includes(tag as FormatTag))
      ? []
      : [DEFAULT_FORMAT_TAG];
  }

  function withDefaultYearTag(post: Post) {
    const date = new Date(post.date);
    const year = Number.isNaN(date.getTime()) ? null : String(date.getFullYear());
    if (!year) return [];
    return post.tags.includes(year) ? [] : [year];
  }

  function withDefaultProtagonistTag(post: Post) {
    return post.tags.some((tag) =>
      PROTAGONIST_TAGS.includes(tag as ProtagonistTag)
    )
      ? []
      : [DEFAULT_PROTAGONIST_TAG];
  }
  
  const augmentedPosts = $derived.by(() => {
    return posts.map((post) => {
      const extras: string[] = [];
      for (const link of post.links) {
        const t = LINK_TAG_MAP[link.name];
        if (t) extras.push(t);
      }
  
      const defaultBookTag = withDefaultBookTag(post);
      const defaultFormatTag = withDefaultFormatTag(post);
      const defaultProtagonistTag = withDefaultProtagonistTag(post);
      const defaultYearTag = withDefaultYearTag(post);
  
      const completed =
        !STATUS_TAGS.some((tag) => post.tags.includes(tag))
        ? [DEFAULT_STATUS_TAG]
          : [];
  
      return {
        ...post,
        tags: [
          ...post.tags,
          ...extras,
          ...defaultBookTag,
          ...defaultFormatTag,
          ...defaultYearTag,
          ...defaultProtagonistTag,
          ...completed,
        ],
      };
    });
  });

  /*const allTags = $derived(
    Array.from(new Set(augmentedPosts.flatMap((p) => p.tags))).sort()
  );*/
  const SPECIAL_TAGS = [
    ...STATUS_TAGS,
    ...SOURCE_TAGS,
    ...FORMAT_TAGS,
    ...PROTAGONIST_TAGS,
    ...PROGRESSION_TAGS,
    ...availableYearTags,
    ...BOOK_TAGS,
  ] as const;
  
  const allTags = $derived(
    Array.from(
      new Set(
        augmentedPosts
          .flatMap((p) => p.tags)
          .filter((tag) => !SPECIAL_TAGS.includes(tag as (typeof SPECIAL_TAGS)[number]))
      )
    ).sort()
  );

	// Match the explorer's alternating default colors. The first (odd) item
  // in each filter group is dark; the second (even) item is light.
  const reviewTagColorClasses = $derived.by(() => {
    const classes: Record<string, string> = {};
    const assignColors = (tags: readonly string[]) => {
      tags.forEach((tag, index) => {
        classes[tag] = index % 2 === 0 ? 'review-tag-dark' : 'review-tag-light';
      });
    };

    assignColors(allTags);
    assignColors(availableProgressionTags);
    assignColors(availableProtagonistTags);
    return classes;
  });

  // Initial layout default depends on screen width — guard for SSR.
  const defaultLayout: Layout =
    typeof globalThis !== 'undefined' &&
    (globalThis as { screen?: { width: number } }).screen?.width !== undefined &&
    (globalThis as { screen: { width: number } }).screen.width > 1280
      ? 'wide'
      : 'cover';

  function slugFromAbslink(abslink: string): string {
    return abslink.replace(/\/$/, '').split('/').pop() ?? abslink;
  }

	function parseWordCount(value: string): number | null {
    if (!value.trim()) return null;
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
  }

  // Read URL state synchronously so we don't flash unfiltered cards on mount.
  function readInitialState(): {
    layout: Layout;
    sortOrder: SortOrder;
    activations: Record<string, boolean>;
    formatActivations: Record<FormatTag, boolean>;
    protagonistActivations: Record<ProtagonistTag, boolean>;
    progressionActivations: Record<ProgressionTag, boolean>;
    yearActivations: Record<string, boolean>;
    searchTerm: string;
    readingList: SvelteSet<string>;
    showReadingList: boolean;
    completionFilter: CompletionFilter;
    sourceActivations: Record<SourceTag, boolean>;
    bookFilter: BookFilter;
		minWordCount: string;
    maxWordCount: string;
  } {
    const out = {
      layout: defaultLayout,
      sortOrder: 'rank' as SortOrder,
      activations: {} as Record<string, boolean>,
      formatActivations: {} as Record<FormatTag, boolean>,
      protagonistActivations: {} as Record<ProtagonistTag, boolean>,
      progressionActivations: {} as Record<ProgressionTag, boolean>,
      yearActivations: {} as Record<string, boolean>,
      searchTerm: '',
      readingList: new SvelteSet<string>(),
      showReadingList: false,
      completionFilter: 'all' as CompletionFilter,
			formatActivations: {} as Record<FormatTag, boolean>,
      sourceActivations: {} as Record<SourceTag, boolean>,
      bookFilter: 'series' as BookFilter,
			minWordCount: '',
      maxWordCount: '',
    };
    if (typeof window === 'undefined') return out;
    const params = new URLSearchParams(window.location.search);
    if (params.has('source')) out.sourceActivations = {};
		if (params.has('o')) {
      const order = params.get('o');
      out.sortOrder = order === '1' ? 'rank' : order === 'oldest' ? 'oldest' : 'recent';
    }
    const wordCountSort = params.get('sort');
		if (wordCountSort === 'wordcount-asc') {
      out.sortOrder = 'wordcount-asc';
    } else if (
      wordCountSort === 'wordcount-desc' ||
      wordCountSort === 'wordcount'
    ) {
      out.sortOrder = 'wordcount-desc';
    }
    if (params.has('l')) out.layout = params.get('l') as Layout;
    if (params.has('status')) {
      const status = params.get('status');
      if (STATUS_TAGS.includes(status as StatusTag)) {
        out.completionFilter = status as StatusTag;
      }
    }
    if (params.has('source')) {
      for (const t of params.get('source')!.split('_').filter(Boolean)) {
        if (SOURCE_TAGS.includes(t as SourceTag)) {
          out.sourceActivations[t as SourceTag] = true;
        }
      }
    }
    if (params.has('source-exclude')) {
      for (const t of params.get('source-exclude')!.split('_').filter(Boolean)) {
        if (SOURCE_TAGS.includes(t as SourceTag)) {
          out.sourceActivations[t as SourceTag] = false;
        }
      }
    }
    if (params.has('format')) {
			out.formatActivations = {};
      for (const t of params.get('format')!.split('_').filter(Boolean)) {        
        if (FORMAT_TAGS.includes(t as FormatTag)) {
          out.formatActivations[t as FormatTag] = true;
        }
      }
    }
    if (params.has('protagonist')) {
      for (const t of params.get('protagonist')!.split('_').filter(Boolean)) {
        if (PROTAGONIST_TAGS.includes(t as ProtagonistTag)) {
          out.protagonistActivations[t as ProtagonistTag] = true;
        }
      }
    }
    if (params.has('progression')) {
      for (const t of params.get('progression')!.split('_').filter(Boolean)) {
        if (PROGRESSION_TAGS.includes(t as ProgressionTag)) {
          out.progressionActivations[t as ProgressionTag] = true;
        }
      }
    }
    if (params.has('year')) {
      const year = params
        .get('year')!
        .split('_')
        .find((tag) => availableYearTags.includes(tag));
      if (year) out.yearActivations[year] = true;
    }    
    if (params.has('book')) {
      const book = params.get('book');
      if (book === BOOK_TAG || book === SERIES_TAG) {
        out.bookFilter = book;
      }
    }
    const minWordCount = params.get('min-words') ?? '';
    const maxWordCount = params.get('max-words') ?? '';
    if (parseWordCount(minWordCount) !== null) out.minWordCount = minWordCount;
    if (parseWordCount(maxWordCount) !== null) out.maxWordCount = maxWordCount;
    if (params.has('include')) {
      for (const t of params.get('include')!.split('_').filter(Boolean)) {
        out.activations[t] = true;
      }
    }
    if (params.has('exclude')) {
      for (const t of params.get('exclude')!.split('_').filter(Boolean)) {
        out.activations[t] = false;
      }
    }
    if (params.has('reading-list')) {
      const slugs = params.get('reading-list')!.split('~').filter(Boolean);
      out.readingList = new SvelteSet(slugs);
      if (slugs.length > 0) out.showReadingList = true;
    } else if (typeof localStorage !== 'undefined') {
      // Fall back to localStorage if no URL param
      try {
        const stored = localStorage.getItem('reading-list');
        if (stored) {
          out.readingList = new SvelteSet(JSON.parse(stored) as string[]);
        }
      } catch {
        // ignore parse errors
      }
    }
    return out;
  }
  const initial = readInitialState();

  let layout = $state<Layout>(initial.layout);
  let sortOrder = $state<SortOrder>(initial.sortOrder);
  let tagActivations = $state<Record<string, boolean>>({ ...initial.activations });
  let formatActivations = $state<Record<FormatTag, boolean>>({ ...initial.formatActivations });
  let protagonistActivations = $state<Record<ProtagonistTag, boolean>>({
    ...initial.protagonistActivations,
  });
  let progressionActivations = $state<Record<ProgressionTag, boolean>>({
    ...initial.progressionActivations,
  });
  let yearActivations = $state<Record<string, boolean>>({ ...initial.yearActivations });
  let yearDropdownOpen = $state(false);
  const selectedYear = $derived(
    Object.entries(yearActivations).find(([, active]) => active)?.[0] ?? ''
  );
	const currentYear = String(new Date().getFullYear());
  let searchTerm = $state(initial.searchTerm);
  let readingList = $state<SvelteSet<string>>(initial.readingList);
  let showReadingList = $state(initial.showReadingList);
  let completionFilter = $state<CompletionFilter>(initial.completionFilter);
  let sourceActivations = $state<Record<SourceTag, boolean>>({ ...initial.sourceActivations });
  let bookFilter = $state<BookFilter>(initial.bookFilter);
  let minWordCount = $state(initial.minWordCount);
  let maxWordCount = $state(initial.maxWordCount);
	let minWordCountInput: HTMLInputElement;
  let maxWordCountInput: HTMLInputElement;

  // Sync state → URL whenever any of these change.
  $effect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams();
    if (sortOrder === 'recent') params.set('o', '0');
    if (sortOrder === 'oldest') params.set('o', 'oldest');
    if (sortOrder === 'wordcount-desc') params.set('sort', 'wordcount-desc');
    if (sortOrder === 'wordcount-asc') params.set('sort', 'wordcount-asc');
    if (layout !== defaultLayout) params.set('l', layout);
    if (completionFilter !== 'all') params.set('status', completionFilter);
    if (bookFilter !== 'all') params.set('book', bookFilter);
  	const minWords = parseWordCount(minWordCount);
    const maxWords = parseWordCount(maxWordCount);
    if (minWords !== null) params.set('min-words', String(minWords));
    if (maxWords !== null) params.set('max-words', String(maxWords));

    const sourceInclude: string[] = [];
    const sourceExclude: string[] = [];
    for (const [k, v] of Object.entries(sourceActivations)) {
      if (v === true) sourceInclude.push(k);
      else if (v === false) sourceExclude.push(k);
    }
    if (sourceInclude.length) params.set('source', sourceInclude.join('_'));
    if (sourceExclude.length) params.set('source-exclude', sourceExclude.join('_'));

    const activeFormats = Object.entries(formatActivations)
      .filter(([, active]) => active)
      .map(([tag]) => tag);

    if (activeFormats.length) params.set('format', activeFormats.join('_'));

    const include: string[] = [];
    const exclude: string[] = [];
    for (const [k, v] of Object.entries(tagActivations)) {
      if (v === true) include.push(k);
      else if (v === false) exclude.push(k);
    }
    if (include.length) params.set('include', include.join('_'));
    if (exclude.length) params.set('exclude', exclude.join('_'));

   const activeProtagonists = Object.entries(protagonistActivations)
      .filter(([, active]) => active)
      .map(([tag]) => tag);
    if (activeProtagonists.length) {
      params.set('protagonist', activeProtagonists.join('_'));
    }

    const activeProgressions = Object.entries(progressionActivations)
      .filter(([, active]) => active)
      .map(([tag]) => tag);
    if (activeProgressions.length) params.set('progression', activeProgressions.join('_'));

    const activeYears = Object.entries(yearActivations)
      .filter(([, active]) => active)
      .map(([tag]) => tag);
    if (activeYears.length) params.set('year', activeYears.join('_'));

    const rlSlugs = Array.from(readingList);
    if (rlSlugs.length) params.set('reading-list', rlSlugs.join('~'));
    const args = params.toString();
    const newUrl = `${location.origin}${location.pathname}${args ? '?' + args : ''}`;
    history.pushState({ path: newUrl }, '', newUrl);
  
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem('reading-list', JSON.stringify(rlSlugs));
      } catch {
        // ignore storage errors
      }
    }
  });

  function toggleBookmark(slug: string) {
    if (readingList.has(slug)) {
      readingList.delete(slug);
      // Un-bookmarking the last book hides the reading-list toggle, so drop
      // the filter too or the user is stranded on an empty, unescapable view.
      if (readingList.size === 0) showReadingList = false;
    } else {
      readingList.add(slug);
    }
  }

  function clearReadingList() {
    readingList.clear();
    showReadingList = false;
  }

  function clickTag(tag: string) {
    if (tag in tagActivations) {
      if (tagActivations[tag] === true) {
        tagActivations = { ...tagActivations, [tag]: false };
      } else {
        const next = { ...tagActivations };
        delete next[tag];
        tagActivations = next;
      }
    } else {
      tagActivations = { ...tagActivations, [tag]: true };
    }
  }

  function clickProtagonistTag(tag: ProtagonistTag) {
    if (tag in protagonistActivations) {
      if (protagonistActivations[tag] === true) {
        protagonistActivations = { ...protagonistActivations, [tag]: false };
      } else {
        const next = { ...protagonistActivations };
        delete next[tag];
        protagonistActivations = next;
      }
    } else {
      protagonistActivations = { ...protagonistActivations, [tag]: true };
    }
  }

  function clickProgressionTag(tag: ProgressionTag) {
    if (tag in progressionActivations) {
      if (progressionActivations[tag] === true) {
        progressionActivations = { ...progressionActivations, [tag]: false };
      } else {
        const next = { ...progressionActivations };
        delete next[tag];
        progressionActivations = next;
      }
    } else {
      progressionActivations = { ...progressionActivations, [tag]: true };
    }
  }

  function clickFormatTag(tag: FormatTag) {
    if (tag in formatActivations) {
      if (formatActivations[tag] === true) {
        formatActivations = { ...formatActivations, [tag]: false };
      } else {
        const next = { ...formatActivations };
        delete next[tag];
        formatActivations = next;
      }
    } else {
      formatActivations = { ...formatActivations, [tag]: true };
    }
  }

  function clickSourceTag(tag: SourceTag) {
    if (tag in sourceActivations) {
      if (sourceActivations[tag] === true) {
        sourceActivations = { ...sourceActivations, [tag]: false };
      } else {
        const next = { ...sourceActivations };
        delete next[tag];
        sourceActivations = next;
      }
    } else {
      sourceActivations = { ...sourceActivations, [tag]: true };
    }
  }

  async function reset() {
    tagActivations = {};
    protagonistActivations = {};
    progressionActivations = {};
    yearActivations = {};
	minWordCount = '';
    maxWordCount = '';
    searchTerm = '';
    layout = defaultLayout;
    sortOrder = 'rank';
    showReadingList = false;
    completionFilter = 'all';
    formatActivations = {};
    sourceActivations = {};
    bookFilter = SERIES_TAG;
		await tick();
    minWordCountInput.value = '';
    maxWordCountInput.value = '';
  }

  // Screenshot export: capture the whole card list (not just the viewport)
  // and download it as webp. Heavy lifting lives in lib/screenshot.ts, which
  // dynamic-imports snapdom on first use (ADR-011).
  let capturing = $state(false);
  let captureFailed = $state(false);

  async function screenshot() {
    if (capturing || visiblePosts.length === 0) return;
    capturing = true;
    captureFailed = false;
    // Flush the DOM (spinner + .screenshotting neutralization class) and let
    // it paint before capture blocks the main thread.
    await tick();
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    try {
      // Tier needs the wrapper (all tier rows); wide/cover capture the inner
      // grid to skip the side gutters and the grid's collapsed-out mt-20,
      // which would otherwise misalign the clone.
      const root = document.querySelector<HTMLElement>(
        layout === 'tier' ? '#all-card-wrapper' : '[data-capture-root]'
      );
      if (root) await captureElement(root, layout);
    } catch (err) {
      console.error('Screenshot failed:', err);
      captureFailed = true;
      setTimeout(() => (captureFailed = false), 4000);
    } finally {
      capturing = false;
    }
  }

  const visiblePosts = $derived.by(() => {
    const term = searchTerm.toLowerCase();
    const words = term ? term.split(/\s+/).filter(Boolean) : [];
    return augmentedPosts
      .filter((post) => {
        // Reading list filter
        if (showReadingList && !readingList.has(slugFromAbslink(post.abslink))) {
          return false;
        }
        if (completionFilter === 'completed' && !post.tags.includes('completed')) {
          return false;
        }
        if (completionFilter === 'ongoing' && !post.tags.includes('ongoing')) {
          return false;
        }
        if (bookFilter === BOOK_TAG && !post.tags.includes(BOOK_TAG)) {
          return false;
        }
        if (bookFilter === SERIES_TAG && !post.tags.includes(SERIES_TAG)) {
          return false;
        }
				const minWords = parseWordCount(minWordCount);
        const maxWords = parseWordCount(maxWordCount);
        if (minWords !== null || maxWords !== null) {
          const wordCount = post.serieswordcount;
          if (wordCount == null) return false;
          if (minWords !== null && wordCount < minWords) return false;
          if (maxWords !== null && wordCount > maxWords) return false;
        }
        const includedSources = Object.entries(sourceActivations)
          .filter(
            ([tag, active]) =>
              active === true && availableSourceTags.includes(tag as SourceTag)
          )
          .map(([tag]) => tag);

        for (const [tag, active] of Object.entries(sourceActivations)) {
		  if (!availableSourceTags.includes(tag as SourceTag)) continue;
          if (active === false && post.tags.includes(tag)) return false;
        }
        if (
          includedSources.length > 0 &&
          !includedSources.some((tag) => post.tags.includes(tag))
        ) {
          return false;
        }
        
		const includedFormats = Object.entries(formatActivations)
          .filter(
            ([tag, active]) =>
              active === true && availableFormatTags.includes(tag as FormatTag)
          )
          .map(([tag]) => tag);

        for (const [tag, active] of Object.entries(formatActivations)) {
          if (!availableFormatTags.includes(tag as FormatTag)) continue;
          if (active === false && post.tags.includes(tag)) return false;
        }

        if (
          includedFormats.length > 0 &&
          !includedFormats.some((tag) => post.tags.includes(tag))
        ) {
          return false;
        }
        for (const [tag, active] of Object.entries(tagActivations)) {
          if (active === true && !post.tags.includes(tag)) return false;
          if (active === false && post.tags.includes(tag)) return false;
        }
        for (const [tag, active] of Object.entries(protagonistActivations)) {
          if (active === true && !post.tags.includes(tag)) return false;
          if (active === false && post.tags.includes(tag)) return false;
        }
        for (const [tag, active] of Object.entries(progressionActivations)) {
          if (active === true && !post.tags.includes(tag)) return false;
          if (active === false && post.tags.includes(tag)) return false;
        }
        for (const [tag, active] of Object.entries(yearActivations)) {
          const year = String(new Date(post.date).getFullYear());
          if (active === true && year !== tag) return false;
          if (active === false && year === tag) return false;
        }
        if (words.length) {
					const reviewDate = new Date(post.date);
          const dateSearchText = Number.isNaN(reviewDate.getTime())
            ? post.date
            : [
                post.date,
                String(reviewDate.getFullYear()),
                reviewDate.toLocaleDateString('en', {
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric',
                }),
              ].join(' ');
          const searchableText = `${post.search_term} ${dateSearchText}`.toLowerCase();

          for (const w of words) {
            if (!searchableText.includes(w)) return false;
          }
        }
        return true;
      })
      .sort((a, b) => {
        if (layout === 'tier' || sortOrder === 'rank') {
          return a.weight - b.weight;
        }
        if (sortOrder === 'wordcount-desc' || sortOrder === 'wordcount-asc') {
          const aCount = a.serieswordcount ?? 0;
          const bCount = b.serieswordcount ?? 0;
          const wordCountDiff =
            sortOrder === 'wordcount-desc' ? bCount - aCount : aCount - bCount;
          return wordCountDiff || a.weight - b.weight || b.date.localeCompare(a.date);
        }
        return sortOrder === 'oldest'
          ? a.date.localeCompare(b.date)
          : b.date.localeCompare(a.date);
      });
  });

  const groupedPosts = $derived.by(() => {
    if (layout !== 'tier') return [{ tier: null as ReviewTier | null, posts: visiblePosts }];
    const groups: { tier: ReviewTier; posts: Post[] }[] = [];
    let current: { tier: ReviewTier; posts: Post[] } | null = null;
    for (const post of visiblePosts) {
      if (!current || current.tier !== post.review) {
        current = { tier: post.review, posts: [] };
        groups.push(current);
      }
      current.posts.push(post);
    }
    return groups;
  });

  const compactTierRows = $derived(
    layout === 'tier' && groupedPosts.every((group) => group.posts.length <= 4)
  );

  function activeClass(tag: string): string {
    if (Object.keys(tagActivations).length === 0) return 'active-nan';
    if (tagActivations[tag] === true) return 'active-true';
    if (tagActivations[tag] === false) return 'active-false';
    return 'active-undefined';
  }

  function protagonistChipState(tag: ProtagonistTag): ChipState {
    if (Object.keys(protagonistActivations).length === 0) return 'active-nan';
    if (protagonistActivations[tag] === true) return 'active-true';
    if (protagonistActivations[tag] === false) return 'active-false';
    return 'active-undefined';
  }

  function progressionChipState(tag: ProgressionTag): ChipState {
    if (Object.keys(progressionActivations).length === 0) return 'active-nan';
    if (progressionActivations[tag] === true) return 'active-true';
    if (progressionActivations[tag] === false) return 'active-false';
    return 'active-undefined';
  }

  function yearChipState(tag: string): ChipState {
    if (Object.keys(yearActivations).length === 0) return 'active-nan';
    if (yearActivations[tag] === true) return 'active-true';
    if (yearActivations[tag] === false) return 'active-false';
    return 'active-undefined';
  }

  // Clipboard shortcuts: c, C, x, X — different summary verbosities.
  function shortSummary(post: Post): string {
    let sb = `* **${post.name}**: ([review](${post.abslink}), `;
    for (const link of post.links) sb += `[${link.name}](${link.link}), `;
    return sb.slice(0, -2) + `): ${post.description}\n`;
  }
  function longSummary(post: Post): string {
    let sb = `### **${post.name}** ｜  by *${post.author}*\n\n**Links:** [review](${post.abslink}), `;
    for (const link of post.links) sb += `[${link.name}](${link.link}), `;
    sb = sb.slice(0, -2) + '\n\n';
    sb += `**Summary:** ${post.description}\n\n`;
    sb += `**Hook:** ${post.sentence}\n\n*********\n`;
    return sb;
  }
  function superShortSummary(post: Post): string {
    let sb = `* **${post.name}**: [review](${post.abslink}), `;
    for (const link of post.links) sb += `[${link.name}](${link.link}), `;
    return sb.slice(0, -2) + '\n';
  }
  function superDuperShortSummary(post: Post): string {
    return `* [**${post.name}**](${post.abslink}) by ${post.author}\n`;
  }

  $effect(() => {
    if (typeof window === 'undefined') return;
    const handler = (e: KeyboardEvent) => {
      // Don't hijack modifier combos (Cmd+S = save page) or typing in the
      // search box / other fields.
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === 's' || e.key === 'S') {
        void screenshot();
        return;
      }
      const fns: Record<string, (post: Post) => string> = {
        c: shortSummary,
        C: longSummary,
        x: superShortSummary,
        X: superDuperShortSummary,
      };
      const fn = fns[e.key];
      if (!fn) return;
      const content = visiblePosts.map(fn).join('');
      navigator.clipboard?.writeText(content).catch(() => {});
    };
    window.addEventListener('keypress', handler);
    return () => window.removeEventListener('keypress', handler);
  });

  type ChipState = 'active-true' | 'active-false' | 'active-undefined' | 'active-nan';

  function chipState(active: boolean, anySelected: boolean): ChipState {
    if (active) return 'active-true';
    return anySelected ? 'active-undefined' : 'active-false';
  }
  
  function sourceChipState(tag: SourceTag): ChipState {
    if (Object.keys(sourceActivations).length === 0) return 'active-undefined';
    if (sourceActivations[tag] === true) return 'active-true';
    if (sourceActivations[tag] === false) return 'active-false';
    return 'active-undefined';
  }

  function formatChipState(tag: FormatTag): ChipState {
    if (Object.keys(formatActivations).length === 0) return 'active-undefined';
    if (formatActivations[tag] === true) return 'active-true';
    if (formatActivations[tag] === false) return 'active-false';
    return 'active-undefined';
  }
  
  function completionChipState(value: CompletionFilter): ChipState {
    return chipState(completionFilter === value, completionFilter !== 'all');
  }
  
  function bookChipState(value: BookFilter): ChipState {
    return chipState(bookFilter === value, bookFilter !== 'all');
  }

	function seriesWordCountLabel(post: Post): string {
    return post.serieswordcount == null
      ? ''
      : `${formatWordCount(post.serieswordcount)} words`;
  }
</script>

<div id="preamble">
  <p>
	Welcome to 📖 My Reading Nook 😊!
	<br /><br />
    Total of {totalReviews} reviews with <em>my</em> rankings based on what I usually enjoy
    reading, slice-of-life with some progression. I have a ton of filters based on what I usually look for to limit the many options. 
	<br /><br />
	If you want to chat about these books or have any recommendations based on what I have reviewed, I'm <a
      href="https://www.reddit.com/user/Confident_Mulberry29/"
      class="font-bold"
      style="color: #ff8b60"
    >Confident_Mulberry29</a> on reddit, talk to meee :D Just uhh, any authors of books I complain about, 
	it's all just my personal feelings to the books and not you as a person! 
	<br /><br />
	So some disclaimers and my background and how it affects my preferences and what I find relatable and thus, how high I rate something. 
	I am millenial, female and Asian. I work in IT only because my parents didn't want me doing art as my main sour
  </p>
</div>

<div id="toggle-input" class="max-w-7xl mx-auto">
  <div class="justify-center flex flex-wrap items-center">
    {#each LAYOUT_OPTIONS as opt, i (opt)}
      {@const isActive = layout === opt}
      {@const last = LAYOUT_OPTIONS.length - 1}
      {@const rounded = i === 0 ? 'rounded-l-md' : i === last ? 'rounded-r-md' : ''}
      <label
        for={`layout_${opt}`}
        class="inline-flex items-center py-2 rounded-md cursor-pointer"
      >
        <input
          id={`layout_${opt}`}
          checked={isActive}
          name="layout"
          type="radio"
          value={opt}
          class="hidden peer"
          onclick={() => (layout = opt as Layout)}
        />
        <span class="px-4 py-2 text-lg sm:text-base {rounded} {isActive ? 'bg-green-500 text-green-50' : 'bg-green-700 text-green-400 hover:bg-green-500 hover:text-green-50'}"
          >{opt === 'tier' ? 'Tier List' : opt === 'wide' ? 'Card' : opt[0].toUpperCase() + opt.slice(1)}</span
        >
      </label>
    {/each}
   
    <div
      role="group"
      aria-label="Sort reviews"
      class="inline-flex items-center m-2 overflow-hidden rounded-md"
    >
      <button
        type="button"
        aria-pressed={sortOrder === 'rank'}
        class={`px-4 py-2 rounded-l-md text-lg sm:text-base cursor-pointer ${
          sortOrder === 'rank'
            ? 'bg-green-500 text-green-50'
            : 'bg-green-700 text-green-400 hover:bg-green-500 hover:text-green-50'
       }`}
        onclick={() => (sortOrder = 'rank')}
      >
        Rank
      </button>
      <button
        type="button"
        aria-pressed={sortOrder === 'recent' || sortOrder === 'oldest'}
        class={`px-4 py-2 text-lg sm:text-base cursor-pointer ${
          sortOrder === 'recent' || sortOrder === 'oldest'
            ? 'bg-green-500 text-green-50'
            : 'bg-green-700 text-green-400 hover:bg-green-500 hover:text-green-50'
        }`}
        onclick={() => (sortOrder = sortOrder === 'recent' ? 'oldest' : 'recent')}
      >
        {sortOrder === 'oldest'
          ? 'Oldest ↑'
          : sortOrder === 'recent'
            ? 'Recent ↓'
            : 'Recent'}
      </button>
      <button
        type="button"
        aria-pressed={sortOrder === 'wordcount-desc' || sortOrder === 'wordcount-asc'}
				aria-label={
          sortOrder === 'wordcount-asc'
            ? 'Word Count ascending'
            : sortOrder === 'wordcount-desc'
              ? 'Word Count descending'
              : 'Sort by Word Count'
        }
        disabled={layout === 'tier'}
        class={`px-4 py-2 rounded-r-md text-lg sm:text-base ${
          layout === 'tier'
            ? 'cursor-not-allowed opacity-50'
            : 'cursor-pointer'
        } ${
          sortOrder === 'wordcount-desc' || sortOrder === 'wordcount-asc'
            ? 'bg-green-500 text-green-50'
            : 'bg-green-700 text-green-400 hover:bg-green-500 hover:text-green-50'
        }`}
        onclick={() =>
          (sortOrder =
            sortOrder === 'wordcount-desc' ? 'wordcount-asc' : 'wordcount-desc')}
      >
        {sortOrder === 'wordcount-desc'
          ? 'Word Count ↓'
          : sortOrder === 'wordcount-asc'
            ? 'Word Count ↑'
            : 'Word Count'}
      </button>
    </div>

    <div class="inline-flex items-center m-2 overflow-hidden rounded-md">
      <button
        type="button"
        class={`px-4 py-2 rounded-l-md text-lg sm:text-base cursor-pointer ${
          bookFilter === 'series'
            ? 'bg-green-500 text-green-50'
            : 'bg-green-700 text-green-400 hover:bg-green-500 hover:text-green-50'
        }`}
        onclick={() => (bookFilter = 'series')}
      >
        Series
      </button>
      <button
        type="button"
        class={`px-4 py-2 rounded-r-md text-lg sm:text-base cursor-pointer ${
          bookFilter === 'book'
            ? 'bg-green-500 text-green-50'
            : 'bg-green-700 text-green-400 hover:bg-green-500 hover:text-green-50'
        }`}
        onclick={() => (bookFilter = 'book')}
      >
        Book
      </button>
    </div>

    <div class="inline-flex items-center m-2 overflow-hidden rounded-md">
      <button
        type="button"
        class={`px-4 py-2 rounded-l-md text-lg sm:text-base cursor-pointer ${
          completionFilter === 'all'
            ? 'bg-green-500 text-green-50'
            : 'bg-green-700 text-green-400 hover:bg-green-500 hover:text-green-50'
        }`}
        onclick={() => (completionFilter = 'all')}
      >
        All
      </button>
      <button
        type="button"
        class={`px-4 py-2 text-lg sm:text-base cursor-pointer ${
          completionFilter === 'completed'
            ? 'bg-green-500 text-green-50'
            : 'bg-green-700 text-green-400 hover:bg-green-500 hover:text-green-50'
        }`}
        onclick={() =>
          (completionFilter = completionFilter === 'completed' ? 'all' : 'completed')}
      >
        Completed
      </button>
      <button
        type="button"
        class={`px-4 py-2 rounded-r-md text-lg sm:text-base cursor-pointer ${
          completionFilter === 'ongoing'
            ? 'bg-green-500 text-green-50'
            : 'bg-green-700 text-green-400 hover:bg-green-500 hover:text-green-50'
        }`}
        onclick={() =>
          (completionFilter = completionFilter === 'ongoing' ? 'all' : 'ongoing')}
      >
        Ongoing
      </button>
    </div>

   <div class="year-filter-group">
      <button
        type="button"
        class={`year-filter-all ${selectedYear ? '' : 'is-active'}`}
        aria-pressed={!selectedYear}
        onclick={() => {
          yearActivations = {};
          yearDropdownOpen = false;
        }}
      >
        All
      </button>
      <div class="year-dropdown">
      <button
        id="year-filter"
        type="button"
        class={`year-dropdown-trigger inline-flex items-center gap-2 ${selectedYear ? 'is-active' : ''}`}
         aria-haspopup="listbox"
        aria-expanded={yearDropdownOpen}
        onclick={() => {
          if (!yearDropdownOpen && !selectedYear) {
            yearActivations = { [currentYear]: true };
          }
          yearDropdownOpen = !yearDropdownOpen;
        }}
      >
        {selectedYear || currentYear}
        <svg
          class="h-4 w-4"
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      {#if yearDropdownOpen}
        <div class="year-dropdown-options" role="listbox" aria-labelledby="year-filter">          
          {#each availableYearTags as year}
            <button
              type="button"
              role="option"
              aria-selected={selectedYear === year}
              onclick={() => {
                yearActivations = { [year]: true };
                yearDropdownOpen = false;
              }}
            >
              {year}
            </button>
          {/each}
        </div>
      {/if}
     </div>
    </div>
	 <div class="year-filter-group">
		<div class="word-count-control">  		
        <input
					bind:this={minWordCountInput}
          type="number"
          min="0"
          step="10000"
					value={minWordCount}
  				oninput={(event) => (minWordCount = event.currentTarget.value)}
          aria-label="Minimum word count"
    			placeholder="Min"
					class="word-count-input word-count-min"
        />
				<span class="word-count-label">Word Count</span>
        <input
					bind:this={maxWordCountInput}
          type="number"
          min="0"
          step="10000"
					value={maxWordCount}
				  oninput={(event) => (maxWordCount = event.currentTarget.value)}
          aria-label="Maximum word count"
    			placeholder="Max"
          class="word-count-input word-count-max"
        />
      </div>
    </div>

    {#if readingList.size > 0}
      <div class="inline-flex items-center m-2 overflow-hidden rounded-md">
        <button
          type="button"
          class={`inline-flex items-center gap-1 px-4 py-2 cursor-pointer text-lg sm:text-base ${          
            showReadingList
              ? 'bg-green-500 text-green-50'
              : 'bg-green-700 text-green-300 hover:bg-green-500 hover:text-green-50'
          } rounded-l-md`}
          onclick={() => (showReadingList = !showReadingList)}
          title={showReadingList ? 'Show all reviews' : 'Show reading list only'}
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 26"
            width="16"
            height="16"
            fill={showReadingList ? 'currentColor' : 'none'}
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
            class="inline-block"
          >
            <path d="M5 2a2 2 0 0 0-2 2v20l9-4 9 4V4a2 2 0 0 0-2-2H5z" />
          </svg>
          Show TBR List ({readingList.size})
        </button>
    
        <button
          type="button"
          class="inline-flex items-center px-4 py-2 bg-accent-700 text-cream-200 hover:bg-accent-600 cursor-pointer rounded-r-md text-lg sm:text-base"
          onclick={clearReadingList}
          title="Remove all books from your reading list"
        >
          Clear TBR List
        </button>
      </div>
    {/if}
  </div>
</div>

<div id="tags" class="tag-list max-w-7xl mx-auto mb-5">  
  <div class="source-filter-group" role="group" aria-label="Filter by source">
		<button
      type="button"
      class={`filter-chip source-chip ${
        Object.keys(sourceActivations).length === 0
          ? 'active-true'
          : 'active-undefined'
      }`}
      aria-pressed={Object.keys(sourceActivations).length === 0}
      onclick={() => (sourceActivations = {})}
    >
      <span>All</span>
    </button>
    {#each availableSourceTags as tag}
      <button
        type="button"
        class={`filter-chip source-chip ${sourceChipState(tag)}`}
        onclick={() => clickSourceTag(tag)}
      >
        <span>{SOURCE_LABELS[tag]}</span>
      </button>
    {/each}
  </div>

  <div class="format-filter-group" role="group" aria-label="Filter by format">
		<button
      type="button"
      class={`filter-chip format-chip ${
        Object.keys(formatActivations).length === 0
          ? 'active-true'
          : 'active-undefined'
      }`}
      aria-pressed={Object.keys(formatActivations).length === 0}
      onclick={() => (formatActivations = {})}
    >
      <span>All</span>
    </button>
    {#each availableFormatTags as tag}
      <button
        type="button"
        class={`filter-chip format-chip ${formatChipState(tag)} hover:cursor-pointer`}
        onclick={() => clickFormatTag(tag)}
      >
        <span>{FORMAT_LABELS[tag]}</span>
      </button>
    {/each}
  </div>

	<div class="justify-center flex flex-wrap items-center">
		<input
      oninput={(e) => (searchTerm = (e.currentTarget as HTMLInputElement).value)}
      type="text"
      id="search-input"
      name="search"
      bind:value={searchTerm}
      class="bg-green-700 rounded-md text-green-400 m-2 focus:text-green-100 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-green-400"
      placeholder="Search..."
    />

    <button
      type="button"
      class="inline-flex items-center gap-2 m-2 px-4 py-2 h-[38px] sm:h-[38px] bg-green-700 
			hover:bg-green-500 disabled:hover:bg-green-700 !rounded-md cursor-pointer 
			disabled:cursor-default text-green-50 disabled:opacity-50"
      onclick={screenshot}
      disabled={capturing || visiblePosts.length === 0}
      title="Screenshot"
      aria-label="Download a screenshot of the current view"
    >
      {#if capturing}
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          width="16"
          height="16"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          aria-hidden="true"
          class="animate-spin"
        >
          <path d="M21 12a9 9 0 1 1-6.219-8.56" />
        </svg>
        Capturing…
      {:else if captureFailed}
        Failed — retry
      {:else}
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          width="16"
          height="16"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path
            d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"
          />
          <circle cx="12" cy="13" r="4" />
        </svg>
      {/if}
    </button> 

    <button
      type="button"
      class="inline-flex items-center m-2 px-4 py-2 bg-accent-600/90 hover:bg-accent-500 
		!rounded-md cursor-pointer text-cream-200 text-lg sm:text-base"
      onclick={reset}
    >
      Reset
    </button>
	</div>
</div>

<div id="tags" class="tag-list max-w-7xl mx-auto mt-5 ">
  {#each allTags as tag (tag)}
    <button
      type="button"
      class="tag tag-{tag} {activeClass(tag)} hover:cursor-pointer text-base sm:text-sm"
      onclick={() => clickTag(tag)}
    >
      <span>{tag}</span>
    </button>
  {/each}

  {#each availableProgressionTags as tag}
    <button
      type="button"
      class={`filter-chip progression-chip ${progressionChipState(tag)} hover:cursor-pointer text-base sm:text-sm`}
      onclick={() => clickProgressionTag(tag)}
    >
       <span>{PROGRESSION_LABELS[tag]}</span>
    </button>
  {/each}

  {#each availableProtagonistTags as tag}
    <button
       type="button"
       class={`filter-chip protagonist-chip ${protagonistChipState(tag)} hover:cursor-pointer text-base sm:text-sm`}
       onclick={() => clickProtagonistTag(tag)}
     >
       <span>{PROTAGONIST_LABELS[tag]}</span>
     </button>
  {/each}
</div>

{#snippet cards(posts: Post[])}
  {#each posts as post (post.link)}
    <!-- No bookmark button in tier mode: the 150px tiles are too small
         for the overlay and the board should read as covers only. -->
    <ReviewCard
      {post}
      {layout}
			tagColorClasses={reviewTagColorClasses}
      isBookmarked={readingList.has(slugFromAbslink(post.abslink))}
      onToggleBookmark={layout === 'tier' ? undefined : toggleBookmark}
    />
  {/each}
{/snippet}

<div
  id="all-card-wrapper"
  class="{layout === 'tier' ? 'mt-8 flex flex-col gap-1' : ''}
         {capturing ? 'screenshotting' : ''}"
>
  {#each groupedPosts as group, gi (group.tier ?? gi)}
    {#if layout === 'tier' && group.tier}
      <!-- overflow-clip (not -hidden) so the sticky label still works:
           overflow:hidden makes this row the sticky element's scroll
           container, which never scrolls, so the label would never stick. -->
      <section
        class="tier-row flex rounded-md overflow-clip bg-green-800/50"
		class:tier-row--compact={compactTierRows}
        aria-label="Tier {group.tier}"
      >
        <div
          class="tier-label flex-none w-16 sm:w-28 flex flex-col justify-center"
          style:--tier-grad={TIER_LABEL_STYLES[group.tier].grad}
          style:--tier-scrim={TIER_LABEL_STYLES[group.tier].scrim}
        >
          <!-- Sticky keeps the tier letter visible while scrolling tall
               tiers (C spans several screens). Both insets matter: bottom-4
               pins the (flex-centered, so initially below the fold) label
               near the viewport bottom while entering a tall row, top-4
               takes over when scrolling past. Small offsets only — a large
               one (e.g. 40vh) shoves the label of short rows that sit above
               the line to the cell bottom instead of centering. -->
          <div class="sticky top-4 bottom-4 flex flex-col items-center gap-1 p-2 text-center">
            <span class="text-3xl sm:text-5xl font-bold text-green-50">{group.tier}</span>
            <span class="sr-only sm:not-sr-only text-sm leading-tight text-green-50/80">
              {TIER_DESCRIPTIONS[group.tier]}
            </span>
          </div>
        </div>
        <div
          class="tier-grid grow grid content-start gap-1 px-1
                 grid-cols-3 sm:grid-cols-cover-cards-tier"
        >
          {@render cards(group.posts)}
        </div>
      </section>
    {:else}
      {@const cols =
        layout === 'wide'
          ? 'sm:grid-cols-wide-cards grid-cols-wide-cards-mobile'
          : 'grid-cols-cover-cards-mobile sm:grid-cols-cover-cards'}
      <div
        data-capture-root
        class="container mx-auto justify-center grid mt-20 gap-4 sm:gap-12 {cols}"
      >
        {@render cards(group.posts)}
      </div>
    {/if}
  {/each}
</div>
