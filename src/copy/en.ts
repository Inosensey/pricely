/**
 * ALL the words shown in the product editor live here (English).
 *
 * To change wording, edit this file only. Components just read from `copy`.
 * Text that needs a number or a name in the middle is a small function, like
 *   linesNotCounted: (count) => `${count} lines not counted`
 *
 * A second language (e.g. Filipino) is another file with the same shape.
 * TypeScript will point out anything missing.
 *
 * WRITING RULE: a line of text should only exist if it stops a mistake or
 * answers "what do I type here?". If it does neither, delete it.
 */
export const en = {
  appName: 'Pricely',

  editor: {
    backToProducts: '← Items',
    newProductTitle: 'New item',
    saveStatus: {
      idle: '',
      saving: 'Saving…',
      saved: 'Saved ✓',
      error: '✕ Could not save. Please try again.',
    },
    unitsPill: {
      make: (units: number) => `1 batch = ${units} ${units === 1 ? 'unit' : 'units'}`,
      buy: (units: number) => `Bought ${units} ${units === 1 ? 'unit' : 'units'}`,
      notSet: 'Set how many',
      tooltip: 'Change this in Details',
    },
    productNotFound: 'This item could not be found. It may have been removed by restoring a backup.',
    backToList: 'Back to items',
    steps: {
      details: 'Details',
      costs: 'Expenses',
      pricing: 'Pricing',
      missingTooltip: 'Something is still missing here',
      missingLabel: 'has missing items',
    },
    footer: {
      costPerUnit: 'Cost per unit',
      wholeBatch: 'Whole batch',
      unit: 'unit',
      units: 'units',
      linesNotCounted: (count: number) => `⚠ ${count} expense${count > 1 ? 's' : ''} not counted yet`,
      addLine: '+ Add expense',
      back: 'Back',
      next: 'Next',
      done: 'Done',
    },
  },

  details: {
    title: 'Item details',
    autosaveNote: 'Everything saves automatically as you type.',
    name: { label: 'Item name', placeholder: 'What do you sell?', hint: 'Required.' },
    method: {
      label: 'How do you get this item?',
      make: 'I make or do it',
      buy: 'I buy it and resell it',
    },
    yield: {
      makeLabel: 'How many does one batch make?',
      buyLabel: 'How many did you buy?',
      makeHint:
        'The number of finished items from one batch, like 5 pieces or 1 load. Your expenses get divided by this number.',
      buyHint: 'The number of items in your purchase, like 250. The total you paid gets divided by this number.',
    },
    category: { label: 'Category (optional)', placeholder: 'e.g. Best sellers' },
    sku: { label: 'SKU or code (optional)' },
    notes: { label: 'Notes (optional)' },
  },

  costs: {
    title: 'What do you spend?',
    intro:
      'List everything you spend to make or buy this, like supplies, electricity and your own time. Tap an expense to edit it. Pricely adds them up into your cost per unit at the bottom.',
    explanation: '“Whole batch” expenses are shared by all units. “Each unit” expenses are charged for every one.',
    addExpense: '+ Add expense',
    fromShared: {
      button: '+ Add from shared',
      title: 'Pick one from your Shared list',
      emptySupplies: 'No shared supplies yet.',
      emptyBills: 'No shared bills yet.',
      open: 'Open the Shared page',
      cancel: 'Cancel',
    },
    groups: {
      direct: {
        title: 'Goes into the item',
        hint: 'Supplies, packaging, labor',
        empty: 'Nothing yet. Add what goes into every item you make or buy.',
      },
      indirect: {
        title: 'Running the business',
        hint: 'Electricity, rent, delivery',
        empty:
          'Rent, electricity, internet and delivery count too. Leave them out and your price may come out too low.',
      },
    },
  },

  line: {
    unnamed: 'Unnamed expense',
    thisLine: 'this expense',
    wholeBatchShort: 'whole batch',
    eachUnitShort: 'each unit',
    needsAttention: 'needs attention',
    open: 'Edit',
    close: 'Close',
    name: { label: 'What is this expense?', placeholder: 'e.g. Packaging, Electricity, Rent' },
    belongsTo: {
      label: 'Belongs to',
      direct: 'Goes into the item',
      indirect: 'Running the business',
      directHint: 'Supplies, packaging, labor: things each item uses up.',
      indirectHint: 'Rent, electricity, delivery: things that keep the business going.',
      movesNote: (groupName: string) => `Moves to “${groupName}” when you close this.`,
    },
    shared: {
      tag: 'Shared',
      badge: (itemName: string) => `Shared: ${itemName}`,
      supplyNote: 'The price comes from your Shared list. Say here how much of it this item uses.',
      billPerUnit: (amount: string) => `From your Shared list: ${amount} added to every unit.`,
      billPerBatch: (amount: string) => `From your Shared list: ${amount} added to every batch.`,
      edit: 'Edit in Shared',
      unlink: 'Make this expense my own',
    },
    appliesTo: {
      label: 'This expense is for',
      wholeBatch: 'Whole batch',
      eachUnit: 'Each unit',
      wholeBatchHint: 'Shared by all units made.',
      eachUnitHint: 'Charged again for every unit made.',
    },
    howToEnter: {
      label: 'How do you want to enter this expense?',
      exact: 'Exact amount',
      partOfPurchase: 'Part of a purchase',
      exactHint: 'A set peso amount, like labor or rent.',
      partOfPurchaseHint:
        'You paid a price for some amount, and use only part of it. We work out the cost of that part.',
    },
    amount: { label: 'Amount' },
    purchase: {
      exampleTitle: 'Need an example?',
      example:
        'You paid ₱1,000 for a pack of 10, and this item uses 5 of them. Enter 1,000, then 10, then 5, and the cost is ₱500. The app only works out costs. It doesn’t track how much you have left, so the same purchase can be used in as many items as you like.',
      pricePaid: 'Price you paid',
      amountBought: 'Amount you got',
      boughtIn: 'Measured in',
      boughtInPlaceholder: 'e.g. kg, pc, l',
      usedWholeBatch: 'Amount used in the whole batch',
      usedEachUnit: 'Amount used for each unit',
      usedIn: 'Used in',
      usedInPlaceholder: 'e.g. kg, g, pc',
      gramsPerCup: {
        label: 'How many grams does 1 cup weigh?',
        hint: 'Items weigh differently per cup, so we need this to convert between cups and grams.',
      },
    },
    waste: {
      label: 'Waste or spoilage',
      hint: 'Optional. 5 means you lose 5% to spills or trimming, so this expense is 5% higher.',
    },
    done: 'Done',
    remove: 'Remove this expense',
    removeConfirm: (lineName: string) => `Remove ${lineName}? This can’t be undone.`,
  },

  pricing: {
    title: 'What should it sell for?',
    intro: 'Compare three ways to set a price. Choose one, adjust its number, then decide the price you really charge.',
    toFill: {
      title: '⚠ Still to fill in',
      hint: 'Prices below may be wrong until these are done. Tap one to go there.',
    },
    channel: {
      title: 'Where do you sell this?',
      hint: 'Apps and websites take a cut of every sale. Pick where you sell, and the price will cover their cut.',
      pickLabel: 'Sold at',
      inPerson: 'In person (no fees)',
      add: '+ Add a place',
      edit: (placeName: string) => `Edit ${placeName}`,
      feeLine: (placeName: string, percent: string, fixedFee: string | null) =>
        `${placeName} takes ${percent} of each sale${fixedFee ? ` plus ${fixedFee} per item` : ''}.`,
      feesNote: 'Fees come out of your selling price, so suggested prices go up to cover them.',
      form: {
        addTitle: 'Add a place',
        editTitle: (placeName: string) => `Edit ${placeName}`,
        quickAddLabel: 'Quick add',
        quickAddNames: ['Shopee', 'Lazada', 'TikTok Shop'],
        name: { label: 'Name', placeholder: 'e.g. Shopee' },
        fee: {
          label: 'Percent taken from each sale',
          hint: 'Check your seller account for its fees, then add up the commission, payment fee and any other percentages. Type 0 if there are none.',
        },
        fixedFee: {
          label: 'Extra fixed fee per item (optional)',
          hint: 'Some places also charge a set amount per item, like ₱2.',
        },
        save: 'Save place',
        cancel: 'Cancel',
        delete: 'Delete this place',
        deleteConfirm: (placeName: string) =>
          `Delete ${placeName}? Items using it go back to “In person”. Prices you already saved stay the same.`,
        errors: {
          nameRequired: 'Give this place a name.',
          feeRequired: 'Enter the percent they take. Type 0 if there is none.',
          feeTooHigh: 'This must be below 100%.',
        },
      },
    },
    strategies: {
      markup: { title: 'Markup', explanation: 'Add a percentage on top of what it costs you.', field: 'Markup' },
      margin: {
        title: 'Profit margin',
        explanation: 'Keep a percentage of the selling price as profit.',
        field: 'Profit margin',
      },
      fixedProfit: {
        title: 'Fixed profit',
        explanation: 'Add the same peso amount to every unit.',
        field: 'Profit per unit',
      },
      chosen: '● Chosen',
      glanceLabel: 'Suggested price for each way',
      glanceHint: 'Tap one to choose it and see how it works.',
      choose: 'Choose',
    },
    summary: {
      suggestedPrice: 'Suggested price',
      atYourPrice: 'At your price',
      profitPerUnit: 'Profit per unit',
      margin: 'margin',
      noPrice: '⚠ Fill in the costs and check the number above to see a price.',
      marginTooHigh: (margin: string, fee: string | null, placeName: string | undefined) =>
        fee
          ? `⚠ ${placeName ?? 'Fees'} take ${fee} and you want to keep ${margin}. Together that is more than the whole price, so lower the profit margin.`
          : `⚠ A ${margin} profit margin is more than a price can give. Lower it below 100%.`,
      belowCost: '⚠ This price is below your cost.',
      belowMinimum: '⚠ This price is below your lowest accepted price.',
      fees: (placeName: string | undefined) => (placeName ? `Fees taken by ${placeName}` : 'Fees taken'),
    },
    yourPrice: {
      title: 'Your selling price',
      hint: 'The price you actually charge. Suggestions never change it by themselves.',
      label: 'Price you charge',
      useSuggested: (price: string) => `Use the suggested ${price}`,
      differs: (suggested: string, charged: string) =>
        `Your chosen strategy suggests ${suggested}, but you charge ${charged}.`,
    },
    rounding: {
      title: 'Rounding and limits',
      label: 'Round the suggested price',
      hint: 'Profit and margin are always worked out from the rounded price, so the numbers stay true.',
      choices: {
        exact: 'No rounding (exact)',
        nearest100: 'Nearest ₱1',
        nearest500: 'Nearest ₱5',
        nearest1000: 'Nearest ₱10',
        up500: 'Always up to the next ₱5',
        up1000: 'Always up to the next ₱10',
      },
      minPriceLabel: 'Lowest price you will accept (optional)',
      minPriceHint: 'We warn you if a price goes below this.',
    },
    help: {
      button: '? How do these work?',
      title: 'Three ways to set a price',
      intro: 'Here is one item that costs you ₱100, priced three ways with an easy number.',
      close: 'Got it',
      closeLabel: 'Close',
      priceLabel: 'Price',
      markup: {
        title: 'Markup 30%',
        price: '₱130.00',
        body: '30% of your cost is ₱30. Add it on: ₱100 + ₱30 = ₱130. Simple, and based on your cost.',
      },
      margin: {
        title: 'Profit margin 30%',
        price: '₱142.86',
        body: 'Margin is a share of the selling price, not of your cost. So it is not ₱130.',
        keyTitle: 'Explanation',
        keyBody: 'If 30% of the price is your profit, then the other 70% of the price has to cover your ₱100 cost.',
        keyMath: '₱100 ÷ 0.70 = ₱142.86',
        check: 'Check: 30% of ₱142.86 is ₱42.86 profit. ₱142.86 − ₱42.86 = your ₱100 cost.',
      },
      fixedProfit: {
        title: 'Fixed profit ₱40',
        price: '₱140.00',
        body: 'The same peso amount on every item: ₱100 + ₱40 = ₱140. Pick an amount that fits your cost. ₱40 on a ₱7,000 item is a tiny share.',
      },
      fees: 'Selling on an app? Pick the place above and every price goes up a little more, so their cut is covered.',
    },
    template: {
      title: 'Reuse this setup',
      hint: 'Save your expenses and pricing as a template, so the next similar item starts filled in.',
      nameLabel: 'Template name',
      save: 'Save as my template',
      saved: (templateName: string) => `Saved “${templateName}”. Find it when you start a new item.`,
    },
  },

  nav: {
    dashboard: 'Dashboard',
    products: 'Items',
    shared: 'Shared',
    simulator: 'Simulator',
    history: 'History',
    settings: 'Settings',
  },

  dashboard: {
    title: 'Dashboard',
    totalProducts: 'Total items',
    notFinished: (count: number) => `⚠ ${count} not finished yet`,
    averageUnitCost: 'Average cost per unit',
    averageMargin: 'Average profit margin',
    empty: 'No items yet. Add one from the Items page to see numbers here.',
    otherBusinesses: 'Other businesses',
    otherItems: (count: number) => `${count} item${count === 1 ? '' : 's'}`,
    otherAttention: (count: number) => `⚠ ${count} need${count === 1 ? 's' : ''} a look`,
    attention: {
      title: 'Needs attention',
      loss: 'Losing money at your price',
      belowMinimum: 'Below your lowest price',
      noPrice: 'No selling price yet',
      unfinished: 'Not finished',
      more: (count: number) => `and ${count} more`,
    },
    items: {
      title: 'Your items',
      hint: 'Thinnest profit first.',
      seeAll: (count: number) => `See all items (${count})`,
      cost: 'Cost',
      noPrice: 'No price set',
      unfinished: '⚠ Unfinished',
    },
    changes: {
      title: 'Latest changes',
      empty: 'When a price or cost changes, it shows up here.',
      price: 'Price',
      cost: 'Cost',
      shared: 'shared',
      seeAll: 'See all history →',
    },
    snapshot: {
      title: 'Snapshots',
      none: 'No snapshot yet. Save one before you change your prices, so you can compare later.',
      last: (name: string, when: string) => `Last: ${name}, ${when}`,
      today: 'today',
      yesterday: 'yesterday',
      daysAgo: (days: number) => `${days} days ago`,
      old: 'It has been a while. Save a new one before your next price change.',
      compare: 'Compare with now',
      save: 'Save a snapshot',
    },
  },

  products: {
    title: 'Items',
    newProduct: '+ New item',
    empty: 'Nothing here yet. Tap “New item” to work out your first price.',
    untitled: 'Untitled item',
    edit: 'Edit',
    archive: 'Archive',
    restore: 'Restore',
    deleteForever: 'Delete forever',
    deleteConfirm: (productName: string) => `Delete ${productName} forever? This can’t be undone.`,
    archivedDone: (productName: string) => `${productName} archived.`,
    undo: 'Undo',
    view: { label: 'Show', active: 'Active', archived: 'Archived' },
    emptyArchived: 'Nothing archived. Items you archive end up here, and you can bring them back any time.',
    archivedNote: 'Archived items are hidden everywhere else. Restore one to use it again.',
    incomplete: '⚠ Incomplete',
    andMore: (count: number) => ` (and ${count} more)`,
    cannotCalculate: '⚠ These cost details can’t be calculated. Open the item to fix them.',
    rows: {
      costPerUnit: 'Cost per unit',
      yourPrice: 'Your price per unit',
      notSet: 'Not set yet',
      suggestedPrice: 'Suggested price per unit',
      profitPerUnit: 'Profit per unit',
      margin: 'margin',
    },
    batch: {
      title: (units: number) => `Whole batch (${units} ${units === 1 ? 'unit' : 'units'}) at the suggested price`,
      totalCost: 'Total cost',
      totalSales: 'Total sales',
      totalProfit: 'Total profit',
    },
  },

  newProduct: {
    back: '← Items',
    title: 'New item',
    intro: 'Pick a starting point. You can change everything afterwards.',
    kindTitle: 'Start from a kind of business',
    startsWith: (lineNames: string) => `Starts with: ${lineNames}`,
    templatesTitle: 'Your templates',
    lineCount: (count: number) => `${count} expense${count === 1 ? '' : 's'}`,
    use: 'Use',
    delete: 'Delete',
    deleteConfirm: (templateName: string) =>
      `Delete the template “${templateName}”? Items already made from it are not affected.`,
    blankHint:
      'Your kind of business not here? Start blank, fill it in once, then tap “Save as my template” on the Pricing step to reuse it.',
  },

  businesses: {
    title: 'Your businesses',
    intro:
      'Keep each business apart. Every business has its own items, places you sell and shared expenses. Backups include all of them.',
    switcherLabel: 'Business',
    addOption: '+ Add a business…',
    askName: 'What is this business called?',
    nameLabel: 'Business name',
    namePlaceholder: 'e.g. Maria’s Shop',
    open: 'Open',
    openNow: 'Open now',
    delete: 'Delete',
    addTitle: 'Add a business',
    add: 'Add business',
    deleteConfirm: (name: string, items: number, places: number, shared: number) =>
      `Delete “${name}”? This permanently removes its ${items} item${items === 1 ? '' : 's'}, ${places} place${places === 1 ? '' : 's'} you sell and ${shared} shared expense${shared === 1 ? '' : 's'}. Download a backup first if you are not sure.`,
  },

  update: {
    ready: 'A new version is ready.',
    reload: 'Reload',
    later: 'Later',
  },

  whatsNew: {
    title: (version: string) => `What’s new in ${version}`,
    intro: 'Here is what changed since you last opened Pricely.',
    tryIt: 'Try it →',
    gotIt: 'Got it',
    close: 'Close',
    findLater: 'You can read this again any time in Settings, under “What’s new”.',
    settingsTitle: 'What’s new',
    version: (version: string) => `Pricely v${version}`,
  },

  history: {
    title: 'History',
    intro: 'See how your prices and costs changed over time.',
    openItemHistory: 'History',
    back: '← Back',
    noChange: 'No change',
    price: 'Price',
    costPerUnit: 'Cost per unit',
    profitPerUnit: 'Profit per unit',
    noPrice: 'No price set',
    item: {
      title: 'Price history',
      intro:
        'A new entry is added when you leave this item and its price or costs changed. Every change gets its own entry.',
      empty: 'Nothing yet. Fill in the costs, then leave this item and the first entry will appear here.',
      first: 'First record',
      expensesChanged: 'What changed',
      added: 'Added',
      removed: 'Removed',
      delete: 'Delete entry',
      deleteConfirm: 'Delete this entry? The item itself is not changed.',
    },
    snapshots: {
      title: 'Snapshots',
      intro:
        'A snapshot saves how every finished item looks today: price, cost and profit. Take one before you change your prices, then compare it with now.',
      nameLabel: 'Snapshot name (optional)',
      namePlaceholder: 'e.g. Before the rice price hike',
      save: 'Save snapshot',
      saved: (count: number) => `Saved ${count} item${count === 1 ? '' : 's'}.`,
      skipped: (count: number) => `${count} unfinished item${count === 1 ? ' was' : 's were'} left out.`,
      nothingToSave: 'Finish at least one item first. Snapshots only include items with all their costs filled in.',
      empty: 'No snapshots yet.',
      itemCount: (count: number) => `${count} item${count === 1 ? '' : 's'}`,
      compare: 'Compare with now',
      delete: 'Delete',
      deleteConfirm: (name: string) => `Delete the snapshot “${name}”?`,
    },
    expenses: {
      title: 'Expense price changes',
      intro:
        'When you save a new price on a shared expense, it shows up here. This is where you can spot what got more expensive.',
      empty: 'Nothing yet. Add a shared expense, and change its price when it goes up or down.',
      started: 'Added at',
      per: (price: string, per: string) => `${price} per ${per}`,
    },
    compare: {
      title: 'Compare with now',
      then: 'Then',
      now: 'Now',
      costUp: (count: number) => `${count} item${count === 1 ? '' : 's'} cost more`,
      costDown: (count: number) => `${count} item${count === 1 ? '' : 's'} cost less`,
      costSame: 'No cost changes',
      newItems: 'New since this snapshot',
      goneItems: 'No longer counted (archived, deleted or unfinished)',
      legend: 'Green is good for you, red is bad. Higher costs are red, higher prices and profit are green.',
    },
  },

  settings: {
    title: 'Settings',
    backupTitle: 'Backup',
    backupIntro:
      'Your data lives only on this device. Download a backup regularly, so clearing your browser or losing your phone doesn’t lose your items.',
    lastBackup: 'Last backup:',
    never: 'never',
    today: 'today',
    daysAgo: (days: number) => (days === 1 ? '1 day ago' : `${days} days ago`),
    download: 'Download backup',
    restore: 'Restore from file',
    downloaded: 'Backup downloaded. Keep the file somewhere safe, like Google Drive.',
    restoreConfirm: 'Restoring replaces ALL current data with the backup. Continue?',
    restored: (count: number, businesses: number) =>
      `Restored ${count} item${count === 1 ? '' : 's'}${businesses > 1 ? ` in ${businesses} businesses` : ''}.`,
    invalidFile: 'That file is not valid JSON.',
  },

  shared: {
    title: 'Shared expenses',
    intro:
      'Enter things you use again and again once, then add them to any item. Change one here and every item that uses it follows.',
    unitsPerMonth: {
      label: 'About how many units do you make in a month?',
      hint: 'All your items together. A rough number is fine. It is used to share monthly bills, like rent, across your units.',
    },
    supplies: {
      title: 'Supplies you buy',
      empty: 'Nothing yet. Add something you buy and use in many items, like flour.',
      add: '+ Add a supply',
      summary: (price: string, quantity: number, unit: string) => `${price} for ${quantity} ${unit}`,
    },
    bills: {
      title: 'Monthly bills',
      empty: 'Nothing yet. Add rent, electricity or anything else that keeps the business running.',
      add: '+ Add a bill',
      spreadSummary: (monthly: string, perUnit: string) => `${monthly} a month, ${perUnit} per unit`,
      spreadNoUnits: (monthly: string) => `${monthly} a month. Fill in units per month above.`,
      perBatchSummary: (amount: string) => `${amount} per batch`,
    },
    help: {
      button: '? How does this work?',
      title: 'Two ways to share a bill',
      intro: 'Example: your rent is ₱10,000 a month, and one batch makes 5 units.',
      explanation: 'Explanation',
      spread: {
        title: 'Over my units each month',
        result: '₱25 per unit',
        body: 'Say you make about 400 units a month. Every unit carries a small slice of the rent, and the more you make, the smaller each slice.',
        math: '₱10,000 ÷ 400 = ₱25',
        batchNote: 'A batch of 5 units carries ₱125.',
      },
      perBatch: {
        title: 'A set amount per batch',
        result: '₱150 per batch',
        body: 'You decide that every batch carries ₱150, whatever else happens. That is ₱30 on each unit of a 5-unit batch. Good when you can’t guess your monthly units, or when the bill comes with each batch, like a permit or a delivery fee.',
      },
      tip: 'Not sure? Pick “over my units each month” for rent, electricity and internet. Remember to keep your units per month up to date.',
      close: 'Got it',
      closeLabel: 'Close',
    },
    edit: 'Edit',
    usedIn: (count: number) => (count === 0 ? 'Not used yet' : `Used in ${count} item${count === 1 ? '' : 's'}`),
    form: {
      addSupply: 'Add a supply',
      addBill: 'Add a bill',
      editTitle: (itemName: string) => `Edit ${itemName}`,
      name: { label: 'Name', supplyPlaceholder: 'e.g. Flour', billPlaceholder: 'e.g. Rent' },
      pricePaid: 'Price you paid',
      amountBought: 'Amount you bought',
      boughtIn: 'Bought in',
      boughtInPlaceholder: 'e.g. kg, pc, l',
      rule: {
        label: 'How should this be shared?',
        spread: 'Over my units each month',
        perBatch: 'A set amount per batch',
        spreadHint: 'Good for rent and other monthly bills. The monthly amount is divided by your units per month.',
        perBatchHint: 'You decide how much each batch carries.',
      },
      amountMonthly: 'Amount per month',
      amountBatch: 'Amount per batch',
      preview: (perUnit: string) => `That adds ${perUnit} to every unit.`,
      needUnits: 'Fill in “units per month” at the top of this page first.',
      save: 'Save',
      cancel: 'Cancel',
      delete: 'Delete',
      deleteConfirm: (itemName: string, usedCount: number) =>
        usedCount > 0
          ? `Delete ${itemName}? The ${usedCount} item${usedCount === 1 ? '' : 's'} using it keep its last value as their own expense, so their numbers don’t change. They just won’t follow the Shared list anymore.`
          : `Delete ${itemName}?`,
      errors: {
        nameRequired: 'Give it a name.',
        amountRequired: 'Enter an amount above zero.',
        quantityRequired: 'Enter how much you bought.',
        unitRequired: 'Enter a unit, like kg.',
      },
    },
  },

  /** What is still missing on a product. Shown on the Products list and in the form. */
  problems: {
    unnamedLine: 'An expense',
    lineNeedsName: 'An expense has no name yet.',
    lineNeedsAmount: (lineLabel: string) => `${lineLabel} has no amount yet. Remove it if it costs nothing.`,
    needsPricePaid: (lineLabel: string) => `${lineLabel}: enter the price you paid.`,
    needsAmountBought: (lineLabel: string) => `${lineLabel}: enter how much you got.`,
    needsAmountUsed: (lineLabel: string) => `${lineLabel}: enter how much you use.`,
    needsUnits: (lineLabel: string) => `${lineLabel}: pick a unit for both amounts.`,
    needsGramsPerCup: (lineLabel: string) => `${lineLabel}: enter how many grams one cup weighs.`,
    cannotConvert: (lineLabel: string, usedUnit: string, boughtUnit: string) =>
      `${lineLabel}: “${usedUnit}” can’t be converted to “${boughtUnit}”.`,
    needsName: 'Give this item a name.',
    needsYield: 'Enter how many units one batch makes.',
    noLines: 'Add at least one expense.',
  },

  simulator: {
    title: 'What if my costs change?',
    intro:
      'Try a change to see what happens to your price and profit. Nothing here is saved, and your items stay exactly as they are.',
    noProducts: 'You have no items yet. Add one, then come back to test changes.',
    noFinishedProducts: 'None of your items are finished yet. Finish one first, then you can test changes here.',
    addProduct: '+ New item',
    openProducts: 'Go to items',
    pickProduct: 'Item',
    costsTitle: 'Which costs change?',
    costsHint:
      'Choose up or down and type how many percent. Leave a cost blank if it stays the same. “All costs” changes everything at once, on top of any single change.',
    batchNote: (units: number) =>
      `This item makes ${units} ${units === 1 ? 'unit' : 'units'} per batch. Costs below are for the whole batch. The results are per unit.`,
    allCosts: 'All costs',
    up: '▲ Up',
    down: '▼ Down',
    directionLabel: 'Goes up or down',
    percentLabel: 'Percent',
    targetTitle: 'What if you want a different profit?',
    targetSaved: (savedValue: string) => `Your item uses ${savedValue} now. Change the number to test another one.`,
    resultsTitle: 'What happens',
    noChanges: 'Change a cost or the profit number above to see what happens.',
    noChange: 'No change',
    now: 'Now',
    ifChanged: 'What if',
    metrics: {
      costPerUnit: 'Cost per unit',
      suggestedPrice: 'Suggested price',
      profit: 'Profit per unit at the suggested price',
      keepPrice: (price: string) => `Profit per unit if you keep charging ${price}`,
      keepPriceLoss: '⚠ At this cost you would lose money on every one at your current price.',
      noSavedPrice:
        'You have not set a selling price for this item yet. Set one in the Pricing step to see what happens if you keep it.',
    },
    startOver: 'Start over',
    scenarios: {
      title: 'Saved scenarios',
      intro:
        'A scenario remembers what you typed, like “flour up 20%”. When you load it later, it is tried on your latest costs.',
      load: 'Load',
      delete: 'Delete',
      deleteConfirm: (name: string) => `Delete the scenario “${name}”?`,
      nameLabel: 'Scenario name (optional)',
      namePlaceholder: 'e.g. Flour goes up',
      save: 'Save scenario',
      saved: 'Scenario saved.',
      loaded: (name: string) => `Loaded “${name}” on your latest costs.`,
      skippedLines: (count: number) =>
        `${count} change${count === 1 ? ' was' : 's were'} left out because that expense is no longer on this item.`,
      targetSkipped: 'The saved profit number was left out because this item uses a different pricing style now.',
      allCosts: 'All costs',
      profit: 'Profit',
      unknownLine: 'Removed expense',
    },
    apply: {
      button: 'Apply to this item…',
      title: (name: string) => `Apply to ${name}`,
      intro: 'Choose what to save to this item. Nothing is saved until you tap Apply.',
      price: (to: string) => `Set the selling price to ${to}`,
      priceLower: 'This is lower than the price you charge now, so it is not ticked.',
      priceNow: (from: string | undefined) => (from ? `Now ${from}` : 'No selling price saved yet'),
      target: (label: string, to: string) => `Use ${to} as the ${label.toLowerCase()}`,
      targetNow: (from: string) => `Now ${from}`,
      ownCosts: 'Update this item’s own costs',
      ownCostsHint: 'Your item’s costs stay as they are unless you tick this.',
      sharedTitle: (name: string) => `${name} is a shared expense`,
      sharedChange: (from: string, to: string) =>
        `Changing it from ${from} to ${to} also changes what these items cost:`,
      sharedOthers: (names: string[], archived: number) =>
        `${names.length > 0 ? names.join(', ') : 'No other items'}${archived > 0 ? ` (and ${archived} archived)` : ''}.`,
      sharedPrices: 'Their selling prices stay as they are.',
      sharedTick: (name: string) => `Also change ${name} on the Shared page`,
      sharedNote: 'Not ticked: this item keeps using today’s price for it.',
      priceNote:
        'The price above already includes the shared cost change. Until you change it on the Shared page, this item still counts today’s cost.',
      nothing: 'Tick at least one thing to apply.',
      confirm: 'Apply',
      cancel: 'Cancel',
      applying: 'Applying…',
      done: (name: string) => `Applied to ${name}. Your price history was updated too.`,
      failed: 'Something went wrong, and nothing was changed.',
    },
    cannotCalculate: 'This item’s numbers can’t be calculated. Open it in Items to fix it.',
  },
}

export type Copy = typeof en
