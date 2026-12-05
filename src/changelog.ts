/**
 * What changed in each release, newest first. Add a new entry at the TOP for every release.
 * The top entry's version is the app's current version: it decides when the "What's new"
 * pop-up shows again, and it is the version printed in Settings.
 *
 * Write for beginners: say what is new and where to find it. `to` adds a "Try it" link.
 */
export type ChangelogItem = { title: string; text: string; to?: string }
export type ChangelogEntry = { version: string; date: string; items: ChangelogItem[] }

export const changelog: ChangelogEntry[] = [
  {
    version: '0.2.0',
    date: '2026-12-05',
    items: [
      {
        title: 'Multiple businesses',
        text: 'Keep each business apart. Pick one at the top of the screen, and add more in Settings.',
        to: '/settings',
      },
      {
        title: 'Price history',
        text: 'Every item now keeps a trail of its price and cost changes. Open an item and tap History. Green and red arrows show what went up or down.',
        to: '/products',
      },
      {
        title: 'Snapshots',
        text: 'Save a snapshot before you change your prices, then compare it with today.',
        to: '/history',
      },
      {
        title: 'Saved scenarios and “Apply to item”',
        text: 'In the Simulator, save a “what if” and apply the new price to your item. If a shared expense is involved, you will see which other items it affects.',
        to: '/simulator',
      },
      {
        title: 'A new dashboard',
        text: 'See what needs attention, your items with the thinnest profit, and the latest changes.',
        to: '/',
      },
    ],
  },
]

export const CURRENT_VERSION = changelog[0].version
