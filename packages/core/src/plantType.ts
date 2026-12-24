// Recognises a plant from what was typed as its type. Feeding and light plans hang off it.

export type PlantType = 'pothos' | 'ivy' | 'peace_lily' | 'money_tree' | 'rubber_plant';

/**
 * The first match wins. "Devil's ivy" is a pothos and "baby rubber plant" isn't a rubber plant.
 * Several plants share a usual name, so a scientific name beside it can rule a type out.
 */
const TYPES: readonly (readonly [match: RegExp, type: PlantType])[] = [
  [/^(?!.*scindapsus).*(pothos|epipremnum|devil.?s ivy)/i, 'pothos'],
  [/english ivy|hedera|^\s*ivy\s*$/i, 'ivy'],
  [/peace lil|spathiphyllum/i, 'peace_lily'],
  [/^(?!.*crassula).*(money tree|pachira)/i, 'money_tree'],
  [/^(?!.*(baby|peperomia)).*rubber (plant|tree)|ficus elastica/i, 'rubber_plant'],
];

/** Null when it isn't one we have sources for. */
export function plantTypeOf(species: string): PlantType | null {
  return TYPES.find(([match]) => match.test(species))?.[1] ?? null;
}
