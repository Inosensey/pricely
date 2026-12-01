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
  editor: {
    backToProducts: '← Products',
    newProductTitle: 'New product',
    saveStatus: {
      idle: '',
      saving: 'Saving…',
      saved: 'Saved ✓',
      error: '✕ Could not save. Please try again.',
    },
    productNotFound: 'This product could not be found. It may have been removed by restoring a backup.',
    backToList: 'Back to products',
    steps: {
      details: 'Details',
      costs: 'Costs',
      pricing: 'Pricing',
      missingTooltip: 'Something is still missing here',
      missingLabel: 'has missing items',
    },
    footer: {
      costPerUnit: 'Cost per unit',
      wholeBatch: 'Whole batch',
      unit: 'unit',
      units: 'units',
      linesNotCounted: (count: number) => `⚠ ${count} line${count > 1 ? 's' : ''} not counted yet`,
      addLine: '+ Add line',
      back: 'Back',
      next: 'Next',
      done: 'Done',
    },
  },

  details: {
    title: 'Product details',
    autosaveNote: 'Everything saves automatically as you type.',
    name: { label: 'Product name', placeholder: 'Name your product', hint: 'Required.' },
    method: {
      label: 'How do you get this product?',
      make: 'I make it',
      buy: 'I buy it and resell it',
    },
    yield: {
      makeLabel: 'How many does one batch make?',
      buyLabel: 'How many did you buy?',
      makeHint: 'The number of finished items from one batch, like 5 pieces or 1 load. Costs get divided by this number.',
      buyHint: 'The number of items in your purchase, like 250. The total you paid gets divided by this number.',
    },
    category: { label: 'Category (optional)', placeholder: 'e.g. Best sellers' },
    sku: { label: 'SKU or code (optional)' },
    notes: { label: 'Notes (optional)' },
  },

  costs: {
    title: 'What does it cost?',
    intro:
      'Add everything it costs you to make or buy this, like supplies, electricity and your own time. Tap a line to edit it. The cost per unit at the bottom updates as you go.',
    batch: {
      makeLabel: 'One batch makes',
      buyLabel: 'You bought',
      notSet: 'Not set yet',
      unit: 'unit',
      units: 'units',
      explanation: '“Whole batch” costs cover all of these. “Each unit” costs are charged for every one.',
      change: 'Change',
    },
    empty: 'No cost lines yet. Tap “Add line” to start.',
    addLine: '+ Add line',
  },

  line: {
    unnamed: 'Unnamed line',
    thisLine: 'this line',
    wholeBatchShort: 'whole batch',
    eachUnitShort: 'each unit',
    needsAttention: 'needs attention',
    open: 'Edit',
    close: 'Close',
    name: { label: 'What is this cost?', placeholder: 'e.g. Supplies, Electricity, Rent' },
    type: {
      label: 'Type of cost',
      hint: 'Pick or type one, like supplies, labor or electricity. Shows where your money goes.',
    },
    appliesTo: {
      label: 'This cost is for',
      wholeBatch: 'Whole batch',
      eachUnit: 'Each unit',
      wholeBatchHint: 'Shared by all units made.',
      eachUnitHint: 'Charged again for every unit made.',
    },
    howToEnter: {
      label: 'How do you want to enter this cost?',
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
        'You paid ₱1,000 for a pack of 10, and this product uses 5 of them. Enter 1,000, then 10, then 5, and the cost is ₱500. The app only works out costs. It doesn’t track how much you have left, so the same purchase can be used in as many products as you like.',
      pricePaid: 'Price you paid',
      amountBought: 'Amount you bought',
      boughtIn: 'Bought in',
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
      hint: 'Optional. 5 means you lose 5% to spills or trimming, so this cost is 5% higher.',
    },
    remove: 'Remove this line',
    removeConfirm: (lineName: string) => `Remove ${lineName}? This can't be undone.`,
  },

  pricing: {
    title: 'What should it sell for?',
    intro: 'Compare three ways to set a price. Choose one, adjust its number, then decide the price you really charge.',
    toFill: {
      title: '⚠ Still to fill in',
      hint: 'Prices below may be wrong until these are done. Tap one to go there.',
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
      choose: 'Choose',
    },
    summary: {
      suggestedPrice: 'Suggested price',
      atYourPrice: 'At your price',
      profitPerUnit: 'Profit per unit',
      margin: 'margin',
      noPrice: '⚠ Fill in the costs and check the number above to see a price.',
      belowCost: '⚠ This price is below your cost.',
      belowMinimum: '⚠ This price is below your lowest accepted price.',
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
    template: {
      title: 'Reuse this setup',
      hint: 'Save your lines and pricing as a template, so the next similar product starts filled in.',
      nameLabel: 'Template name',
      save: 'Save as my template',
      saved: (templateName: string) => `Saved “${templateName}”. Find it when you start a new product.`,
    },
  },
}

export type Copy = typeof en
