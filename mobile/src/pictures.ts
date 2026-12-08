/**
 * Which icon in assets/items stands for a category or a room, matched on words
 * in its name. The first matching rule wins.
 */
type Rules = [RegExp, string][];

const CATEGORIES: Rules = [
  [/flour|grain|atta/i, 'grain'],
  [/lentil|bean|dal|pulse/i, 'toor-dal'],
  [/spice|masala|herb/i, 'chilli'],
  [/oil|fat|ghee/i, 'sunflower-oil'],
  [/rice/i, 'rice'],
  [/dairy|egg|milk/i, 'cheese'],
  [/vegetable/i, 'onion'],
  [/fruit/i, 'apple'],
  [/bread|bak/i, 'bread'],
  [/snack/i, 'snack'],
  [/nut/i, 'almonds'],
  [/beverage|drink/i, 'tea'],
  [/pantry|essential|basic/i, 'honey'],
  [/clean/i, 'broom'],
  [/toiletr/i, 'shampoo'],
  [/medicine/i, 'pill'],
  [/tool|hardware/i, 'tool'],
  [/electronic/i, 'plug'],
  [/stationery/i, 'pencil'],
  [/cloth/i, 'shirt'],
  [/document/i, 'document'],
];

const ROOMS: Rules = [
  [/fridge/i, 'fridge'],
  [/freezer/i, 'freezer'],
  [/kitchen/i, 'pot'],
  [/pantry|shel/i, 'shelf'],
  [/toilet/i, 'toilet'],
  [/bath|wash/i, 'bath'],
  [/bed/i, 'bed'],
  [/living|lounge/i, 'sofa'],
  [/doc|office|study|desk/i, 'document'],
  [/garage|tool/i, 'tool'],
  [/box|store|storage|loft|attic/i, 'box'],
];

export const categoryIcon = (category: string) => CATEGORIES.find(([m]) => m.test(category))?.[1] ?? 'box';

export const roomIcon = (room: string) => ROOMS.find(([m]) => m.test(room))?.[1] ?? 'home';
