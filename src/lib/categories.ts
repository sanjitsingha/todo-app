/**
 * Categories, as in the web app (lib/categories.ts there): a name, which can have emoji in it,
 * what it's for if the person said, and a color. The same presets and rules, so the two read
 * alike. Both keep them in the account (src/store/categories.ts, src/lib/categorySync.ts).
 */

import type { CategoryInsert, CategoryRow } from '@/lib/database.types';

/** The colors a category can have, in mid tones. The values are what's saved, so keep them. */
export const CATEGORY_COLORS = [
  { value: 'orange', label: 'Orange', hex: '#fc5c2c' },
  { value: 'red', label: 'Red', hex: '#e11d48' },
  { value: 'amber', label: 'Amber', hex: '#d97706' },
  { value: 'green', label: 'Green', hex: '#16a34a' },
  { value: 'teal', label: 'Teal', hex: '#0d9488' },
  { value: 'blue', label: 'Blue', hex: '#2563eb' },
  { value: 'purple', label: 'Purple', hex: '#9333ea' },
  { value: 'pink', label: 'Pink', hex: '#db2777' },
  { value: 'gray', label: 'Gray', hex: '#64748b' },
] as const satisfies readonly { value: string; label: string; hex: string }[];

export type CategoryPresetColor = (typeof CATEGORY_COLORS)[number]['value'];

/** A preset's name, or a custom color as #rrggbb. */
export type CategoryColor = CategoryPresetColor | `#${string}`;

const HEX_COLOR = /^#[0-9a-f]{6}$/i;

/** Presets since taken out, so a category saved with one keeps its color, as a custom one. */
const RETIRED_COLORS: Record<string, `#${string}`> = { indigo: '#4f46e5' };

export function isCustomColor(color: CategoryColor): color is `#${string}` {
  return color.startsWith('#');
}

export type Category = {
  id: string;
  name: string;
  /** What the category is for, if the person said. Empty when they didn't. */
  description: string;
  color: CategoryColor;
  createdAt: number;
};

export const MAX_CATEGORY_NAME_LENGTH = 30;
export const MAX_CATEGORY_DESCRIPTION_LENGTH = 200;

export function categoryHex(value: CategoryColor): string {
  if (isCustomColor(value)) return HEX_COLOR.test(value) ? value : CATEGORY_COLORS[0].hex;
  return (CATEGORY_COLORS.find((option) => option.value === value) ?? CATEGORY_COLORS[0]).hex;
}

function channels(hex: string): [number, number, number] {
  return [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16)) as [
    number,
    number,
    number,
  ];
}

function toHex(values: readonly number[]): `#${string}` {
  return `#${values
    .map((value) => Math.round(Math.min(Math.max(value, 0), 255)).toString(16).padStart(2, '0'))
    .join('')}`;
}

/**
 * A category's color for text on a soft wash of itself, like a priority pill's: mixed 30% of the
 * way to the look's text color (`textColor`, #rrggbb), so deeper in light and lighter in dark,
 * as the web app does with color-mix().
 */
export function categoryInk(value: CategoryColor, textColor: string): string {
  const color = channels(categoryHex(value));
  const text = channels(HEX_COLOR.test(textColor) ? textColor : '#000000');
  return toHex(color.map((channel, index) => channel * 0.7 + text[index] * 0.3));
}

/** The soft wash behind a category chip: its color at 12% (`1f` of `ff`). */
export function categoryWash(value: CategoryColor): string {
  return `${categoryHex(value)}1f`;
}

/** A color's relative luminance, as WCAG works it out. */
function luminance(hex: string): number {
  const [r, g, b] = channels(hex).map((value) => {
    const channel = value / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * What to draw on a color, like a check mark: white, as on every preset, unless the color is too
 * light for white to stand out (under 3:1), as a custom color can be.
 */
export function colorOnColor(hex: string): string {
  return 1.05 / (luminance(hex) + 0.05) >= 3 ? '#ffffff' : '#171717';
}

/**
 * A custom color from a hue (0 to 360), in the presets' mid tones: full enough to tell apart, and
 * dark enough for a white check mark and for the chip's text.
 */
export function hueColor(hue: number): `#${string}` {
  const h = ((hue % 360) + 360) % 360;
  const saturation = 0.75;
  const lightness = 0.45;
  const chroma = (1 - Math.abs(2 * lightness - 1)) * saturation;
  const x = chroma * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = lightness - chroma / 2;
  const [r, g, b] =
    h < 60
      ? [chroma, x, 0]
      : h < 120
        ? [x, chroma, 0]
        : h < 180
          ? [0, chroma, x]
          : h < 240
            ? [0, x, chroma]
            : h < 300
              ? [x, 0, chroma]
              : [chroma, 0, x];
  return toHex([r, g, b].map((value) => (value + m) * 255));
}

/** A color's hue, 0 to 360, to show where a custom color sits on the rainbow. */
export function hueOf(hex: string): number {
  const [r, g, b] = channels(hex).map((value) => value / 255);
  const max = Math.max(r, g, b);
  const delta = max - Math.min(r, g, b);
  if (delta === 0) return 0;
  const hue =
    max === r ? ((g - b) / delta) % 6 : max === g ? (b - r) / delta + 2 : (r - g) / delta + 4;
  return (hue * 60 + 360) % 360;
}

/**
 * Text in the characters a person sees, so an emoji like 👨‍👩‍👧 is one, not eight. Phones without
 * Intl.Segmenter count by code point, which still keeps an emoji's halves together.
 */
function characters(text: string): string[] {
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    return [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text)].map(
      ({ segment }) => segment,
    );
  }
  return Array.from(text);
}

/** A name typed or pasted, cut to the limit without breaking an emoji in two. */
export function clipCategoryName(text: string): string {
  const all = characters(text);
  return all.length > MAX_CATEGORY_NAME_LENGTH
    ? all.slice(0, MAX_CATEGORY_NAME_LENGTH).join('')
    : text;
}

/** What's wrong with a category's name, or null when it can be used. */
export function categoryNameProblem(name: string, others: readonly Category[]): string | null {
  const trimmed = name.trim();
  if (!trimmed) return 'Give the category a name.';
  if (characters(trimmed).length > MAX_CATEGORY_NAME_LENGTH) {
    return `Keep the name to ${MAX_CATEGORY_NAME_LENGTH} characters or fewer.`;
  }
  const lower = trimmed.toLocaleLowerCase();
  if (others.some((category) => category.name.toLocaleLowerCase() === lower)) {
    return `You already have a category named “${trimmed}”.`;
  }
  return null;
}

/** Saved links from todo ids to category ids, leaving out anything that isn't one. */
export function parseTodoCategories(saved: unknown): Record<string, string> {
  if (typeof saved !== 'object' || saved === null || Array.isArray(saved)) return {};
  return Object.fromEntries(
    Object.entries(saved).filter(
      (entry): entry is [string, string] => typeof entry[1] === 'string',
    ),
  );
}

/** Saved categories, leaving out anything that isn't one, such as a value from an older version. */
export function parseCategories(saved: unknown): Category[] {
  if (!Array.isArray(saved)) return [];
  return saved.flatMap((item): Category[] => {
    if (typeof item !== 'object' || item === null) return [];
    const { id, name, description, color, createdAt } = item as Record<string, unknown>;
    if (typeof id !== 'string' || typeof name !== 'string' || !name.trim()) return [];
    return [
      {
        id,
        name,
        description: typeof description === 'string' ? description : '',
        color:
          typeof color === 'string' && HEX_COLOR.test(color)
            ? (color.toLowerCase() as `#${string}`)
            : CATEGORY_COLORS.some((option) => option.value === color)
              ? (color as CategoryPresetColor)
              : typeof color === 'string' && Object.hasOwn(RETIRED_COLORS, color)
                ? RETIRED_COLORS[color]
                : 'orange',
        createdAt: typeof createdAt === 'number' ? createdAt : 0,
      },
    ];
  });
}

/** For matching categories by name, the way a name is checked for being taken. */
export function categoryNameKey(name: string): string {
  return name.trim().toLocaleLowerCase();
}

/** The account's categories as the app shows them, any odd color made safe. */
export function fromCategoryRows(rows: readonly CategoryRow[]): Category[] {
  return parseCategories(
    rows.map((row) => ({
      id: row.id,
      name: row.name,
      description: row.description,
      color: row.color,
      createdAt: Date.parse(row.created_at),
    })),
  );
}

/** A category as the account keeps it, cut to what the database takes. */
export function toCategoryRow(category: Category, userId: string): CategoryInsert {
  return {
    id: category.id,
    user_id: userId,
    name: category.name.trim(),
    // By code point, as the database counts, so an emoji isn't cut in two.
    description: Array.from(category.description.trim())
      .slice(0, MAX_CATEGORY_DESCRIPTION_LENGTH)
      .join(''),
    color: category.color,
    created_at: new Date(category.createdAt > 0 ? category.createdAt : Date.now()).toISOString(),
    deleted_at: null,
  };
}

/** Stands for the todos in no category in Reporting's Category filter. Not a category id. */
export const NO_CATEGORY = 'none';
export const NO_CATEGORY_LABEL = 'No category';

/**
 * What Reporting's Category filter lets through, as on the web app: the ticked categories' ids,
 * to match todos against, and their names, for the PDF. Null lets every todo through: nothing
 * ticked, or everything. A category deleted since it was ticked drops out.
 */
export function categoryChoice(
  selected: readonly string[],
  categories: readonly Category[],
): { ids: ReadonlySet<string>; names: string[] } | null {
  const none = selected.includes(NO_CATEGORY);
  const chosen = categories.filter(({ id }) => selected.includes(id));
  const count = chosen.length + (none ? 1 : 0);
  if (count === 0 || count === categories.length + 1) return null;
  return {
    ids: new Set([...(none ? [NO_CATEGORY] : []), ...chosen.map(({ id }) => id)]),
    names: [...(none ? [NO_CATEGORY_LABEL] : []), ...chosen.map(({ name }) => name)],
  };
}

/** "All Categories", the one picked, or e.g. "2 selected", for the filter's button. */
export function categoriesSummary(choice: ReturnType<typeof categoryChoice>): string {
  if (!choice) return 'All Categories';
  return choice.names.length === 1 ? choice.names[0] : `${choice.names.length} selected`;
}
