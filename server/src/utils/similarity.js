/** Words that say nothing about what went wrong. */
const COMMON_WORDS = new Set(
  'about after again against because been before being between could does down during each error errors every fail failed failing fails from have into issue issues more most only other over problem problems some than that their them then there these they this through under until very were what when where which while will with would your'.split(
    ' ',
  ),
);

/** The meaningful words of a title. A plural and its singular count as the same word. */
export function keywords(text) {
  const words = text.toLowerCase().match(/[\p{L}\p{N}]{4,}/gu) ?? [];
  return new Set(words.filter((word) => !COMMON_WORDS.has(word)).map((word) => word.replace(/s$/, '')));
}

/**
 * Compares two incidents by service, tags and title words. Returns the reasons along with the
 * score, so people can judge the match themselves. Sharing only a service is too weak to mention.
 */
export function compareIncidents(incident, other) {
  const tags = incident.tags.filter((tag) => other.tags.includes(tag));
  const otherWords = keywords(other.title);
  const words = [...keywords(incident.title)].filter((word) => otherWords.has(word));
  if (tags.length + words.length === 0) return null;

  const isSameService = String(incident.serviceId) === String(other.serviceId);
  return {
    score: tags.length * 3 + words.length * 2 + (isSameService ? 2 : 0),
    reasons: [
      ...(isSameService ? ['same service'] : []),
      ...tags.map((tag) => `tag “${tag}”`),
      ...words.map((word) => `“${word}” in the title`),
    ],
  };
}
